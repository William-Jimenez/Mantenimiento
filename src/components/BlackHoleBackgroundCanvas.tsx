import React, { useEffect, useRef, useState } from 'react';

interface BlackHoleBackgroundCanvasProps {
  isLightTheme: boolean;
  className?: string;
}

const VERTEX_SHADER = `
attribute vec2 aPosition;
varying vec2 vScreenUv;
void main() {
  vScreenUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

// Real-time GPU shader over the exact photographic black hole texture:
// 1. Keeps the black hole event horizon completely stationary (never wobbles or moves).
// 2. Streams the real accretion-disk & photon-ring fibers in continuous Keplerian differential
//    rotation using dual-phase seamless flow-map advection (inner rings spin faster than outer).
// 3. Applies real-time gravitational lensing & frame-dragging distortion to nearby stars
//    driven by the rotating rings.
const FRAGMENT_SHADER = `
precision highp float;

uniform sampler2D uTexture;
uniform vec2 uViewportRes;
uniform vec2 uImageRes;
uniform float uTime;
uniform float uIsLight;
uniform float uMotionEnabled;

varying vec2 vScreenUv;

// Smooth 2D value noise for relativistic plasma filaments
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Compute exact object-cover object-center UV mapping
vec2 coverUv(vec2 screenUv, vec2 viewRes, vec2 imgRes) {
  float viewAspect = viewRes.x / max(viewRes.y, 1.0);
  float imgAspect = imgRes.x / max(imgRes.y, 1.0);
  vec2 uv = screenUv;
  if (viewAspect > imgAspect) {
    float scale = imgAspect / viewAspect;
    uv.y = (uv.y - 0.5) * scale + 0.5;
  } else {
    float scale = viewAspect / imgAspect;
    uv.x = (uv.x - 0.5) * scale + 0.5;
  }
  return uv;
}

void main() {
  vec2 imgUv = coverUv(vScreenUv, uViewportRes, uImageRes);
  float imgAspect = uImageRes.x / max(uImageRes.y, 1.0);

  // Exact stationary black hole center & event horizon radius (measured pixel-accurately)
  vec2 bhCenter = vec2(0.6486, 0.5130);
  float rHorizon = 0.1149; // 88.25 / 768

  // Aspect-corrected vector from stationary black hole center (units = image height)
  vec2 rel = vec2((imgUv.x - bhCenter.x) * imgAspect, imgUv.y - bhCenter.y);
  float r = length(rel);
  float theta = atan(rel.y, rel.x);

  // Rotate into the accretion disk's natural +18 deg tilt plane
  float tilt = 0.31416; // +18.0 deg in Y-up UV space
  float ct = cos(tilt);
  float st = sin(tilt);
  vec2 diskPos = vec2(
    rel.x * ct + rel.y * st,
    -rel.x * st + rel.y * ct
  );

  // Elliptical disk distance (wide sweeping arms, thin vertical cross-section)
  vec2 ellipCoord = vec2(diskPos.x, diskPos.y * 3.85);
  float rEllip = length(ellipCoord);

  // Tangent direction along the tilted elliptical accretion disk (counter-clockwise orbital flow)
  vec2 ellipTanLocal = normalize(vec2(-ellipCoord.y / 3.85, ellipCoord.x * 3.85) + vec2(1e-5));
  vec2 ellipTan = vec2(
    ellipTanLocal.x * ct - ellipTanLocal.y * st,
    ellipTanLocal.x * st + ellipTanLocal.y * ct
  );

  // Tangent direction along the circular gravitational-lensing photon halo
  vec2 circTan = normalize(vec2(-rel.y, rel.x) + vec2(1e-5));

  // Blend smoothly between elliptical disk flow (in the flat equatorial plane)
  // and circular photon-ring flow (around the upper/lower lensed arcs)
  float equatorialWeight = exp(-pow(diskPos.y / 0.085, 2.0)) * smoothstep(rHorizon * 0.72, rHorizon * 1.15, abs(diskPos.x));
  vec2 flowDir = normalize(mix(circTan, ellipTan, clamp(equatorialWeight, 0.0, 0.85)));

  // Convert flow direction back to UV space
  vec2 flowUvDir = vec2(flowDir.x / imgAspect, flowDir.y);

  // Base un-distorted sample to identify ring luminance/darkness accurately
  vec3 baseCol = texture2D(uTexture, clamp(imgUv, 0.001, 0.999)).rgb;
  float baseLum = dot(baseCol, vec3(0.299, 0.587, 0.114));

  // Ring presence mask (strictly outside the stationary dark core, except the front equatorial beam)
  float diskSignal = mix(baseLum, 1.0 - baseLum, uIsLight);
  float outsideCore = smoothstep(rHorizon * 0.90, rHorizon * 1.06, r);
  float frontBeamMask = exp(-pow((diskPos.y + 0.006) / 0.028, 2.0)) * smoothstep(0.0, 0.25, diskSignal);
  float ringZone = clamp(max(outsideCore, frontBeamMask), 0.0, 1.0);
  float radialEnvelope = smoothstep(0.66, 0.14, rEllip) * smoothstep(0.06, 0.30, diskSignal);
  float ringMask = ringZone * radialEnvelope;

  // Keplerian differential angular speed: inner rings orbit visibly faster than outer rings
  float keplerSpeed = clamp(0.115 / pow(max(r, rHorizon * 0.95), 0.85), 0.12, 0.72);
  float tFlow = uTime * 0.34 * uMotionEnabled;

  // Dual-phase seamless flow-map advection along the real ring fibers
  float phase0 = fract(tFlow);
  float phase1 = fract(tFlow + 0.5);
  float flowBlend = abs(2.0 * phase0 - 1.0);

  float flowAmp = 0.022 * keplerSpeed * ringMask * uMotionEnabled;
  vec2 uvFlow0 = imgUv - flowUvDir * ((phase0 - 0.5) * flowAmp);
  vec2 uvFlow1 = imgUv - flowUvDir * ((phase1 - 0.5) * flowAmp);

  // Gravitational lensing & frame-dragging distortion of nearby stars driven by the spinning rings:
  // Active in the surrounding starfield outside the event horizon, peaking near the rings and fading outward.
  float starZone = smoothstep(rHorizon * 1.05, rHorizon * 1.32, r) * (1.0 - smoothstep(0.32, 0.62, r));
  float starOnly = starZone * (1.0 - clamp(ringMask * 1.35, 0.0, 0.85));
  float ringWave = sin(theta * 3.0 - uTime * 1.45 * uMotionEnabled + 8.5 / max(r, 0.14));
  float ringWave2 = cos(theta * 5.0 - uTime * 2.15 * uMotionEnabled - 6.0 / max(r, 0.14));

  // Tangential Einstein-arc stretch + radial gravitational ripple near the rotating rings
  vec2 radialUvDir = normalize(rel + vec2(1e-5));
  radialUvDir = vec2(radialUvDir.x / imgAspect, radialUvDir.y);
  float lensStrength = (0.0085 / pow(max(r / rHorizon, 1.05), 1.65)) * starOnly * uMotionEnabled;
  vec2 starDistortUv =
    flowUvDir * (lensStrength * (1.35 + 0.65 * ringWave)) +
    radialUvDir * (lensStrength * 0.55 * ringWave2);

  vec3 col0 = texture2D(uTexture, clamp(uvFlow0 + starDistortUv, 0.001, 0.999)).rgb;
  vec3 col1 = texture2D(uTexture, clamp(uvFlow1 + starDistortUv, 0.001, 0.999)).rgb;
  vec3 finalCol = mix(col0, col1, flowBlend);

  // Subtle relativistic plasma filament sheen orbiting along the rings (Keplerian differential spin)
  float orbitalAngle = theta - uTime * (0.42 + 0.55 * keplerSpeed) * uMotionEnabled;
  float n1 = vnoise(vec2(orbitalAngle * 4.5, r * 28.0));
  float n2 = vnoise(vec2(orbitalAngle * 9.0 - uTime * 0.45 * uMotionEnabled, rEllip * 34.0));
  float filament = (n1 * 0.6 + n2 * 0.4 - 0.5) * 2.0;

  // Modulate brightness subtly along the flowing plasma streams without changing the palette
  float sheenAmt = filament * 0.11 * ringMask * uMotionEnabled;
  if (uIsLight > 0.5) {
    // In Light Mode, deepen/brighten the obsidian-cobalt ring bands subtly
    finalCol = clamp(finalCol + vec3(sheenAmt * 0.85, sheenAmt * 0.92, sheenAmt * 1.08), 0.0, 1.0);
  } else {
    // In Dark Mode, add subtle golden-silver-cobalt relativistic shimmer & slight contrast boost
    finalCol = clamp((finalCol - 0.5) * 1.08 + 0.5 + vec3(sheenAmt * 1.05, sheenAmt * 1.0, sheenAmt * 0.95), 0.0, 1.0);
  }

  gl_FragColor = vec4(finalCol, 1.0);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function BlackHoleBackgroundCanvas({
  isLightTheme,
  className = '',
}: BlackHoleBackgroundCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglReady, setWebglReady] = useState(false);

  const imageSrc = isLightTheme
    ? '/assets/hero-space-white.jpg?v=5'
    : '/assets/hero-space-blackhole.jpg';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl =
      (canvas.getContext('webgl', {
        alpha: false,
        antialias: true,
        powerPreference: 'high-performance',
      }) as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);

    if (!gl) {
      setWebglReady(false);
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      setWebglReady(false);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setWebglReady(false);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setWebglReady(false);
      return;
    }

    gl.useProgram(program);

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(program, 'aPosition');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTexture = gl.getUniformLocation(program, 'uTexture');
    const uViewportRes = gl.getUniformLocation(program, 'uViewportRes');
    const uImageRes = gl.getUniformLocation(program, 'uImageRes');
    const uTime = gl.getUniformLocation(program, 'uTime');
    const uIsLight = gl.getUniformLocation(program, 'uIsLight');
    const uMotionEnabled = gl.getUniformLocation(program, 'uMotionEnabled');

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let imgWidth = 1376;
    let imgHeight = 768;
    let textureLoaded = false;
    let disposed = false;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (disposed) return;
      imgWidth = img.naturalWidth || 1376;
      imgHeight = img.naturalHeight || 768;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      textureLoaded = true;
      setWebglReady(true);
    };
    img.src = imageSrc;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(canvas.clientWidth, 1);
      const h = Math.max(canvas.clientHeight, 1);
      const targetW = Math.round(w * dpr);
      const targetH = Math.round(h * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(canvas);
    }
    window.addEventListener('resize', resize);

    let isTabHidden = typeof document !== 'undefined' ? document.hidden : false;
    const onVis = () => {
      isTabHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVis);

    let rafId = 0;
    const startTime = performance.now();

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      if (!textureLoaded || isTabHidden) return;

      const elapsed = (now - startTime) * 0.001;
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(uTexture, 0);
      gl.uniform2f(uViewportRes, canvas.width, canvas.height);
      gl.uniform2f(uImageRes, imgWidth, imgHeight);
      gl.uniform1f(uTime, elapsed);
      gl.uniform1f(uIsLight, isLightTheme ? 1.0 : 0.0);
      gl.uniform1f(uMotionEnabled, prefersReducedMotion ? 0.0 : 1.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
      gl.deleteTexture(texture);
      gl.deleteBuffer(posBuf);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [imageSrc, isLightTheme]);

  return (
    <div className={`relative w-full h-full ${className}`}>
      {/* Fallback / instant initial paint underneath WebGL canvas */}
      <img
        src={imageSrc}
        alt=""
        className={`w-full h-full object-cover object-center ${
          isLightTheme ? 'opacity-100' : 'opacity-100 contrast-[1.08]'
        }`}
      />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`absolute inset-0 w-full h-full block transition-opacity duration-300 ${
          webglReady ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}

export default BlackHoleBackgroundCanvas;
