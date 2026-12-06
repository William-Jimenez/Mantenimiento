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
// 2. Renders unmistakable, continuously swirling logarithmic-spiral turbulent plasma clouds
//    and advected accretion-ring fibers with Keplerian differential rotation (inner rings spin
//    faster than outer rings), seam-free across 360 degrees.
// 3. Applies real-time gravitational lensing & frame-dragging distortion to nearby stars
//    driven by the spinning rings.
const FRAGMENT_SHADER = `
precision highp float;

uniform sampler2D uTexture;
uniform vec2 uViewportRes;
uniform vec2 uImageRes;
uniform float uTime;
uniform float uIsLight;
uniform float uMotionEnabled;

varying vec2 vScreenUv;

// Smooth 2D value noise + 4-octave turbulent fBM
float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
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

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * vnoise(p);
    p = rot * p * 2.07 + vec2(13.1, 7.7);
    amp *= 0.5;
  }
  return v;
}

// Seamless 360-degree logarithmic spiral turbulence (zero seam at +-PI)
float spiralTurbulence(float angle, float radius, float spiralTightness, float spinOffset, float radialFreq) {
  float a1 = angle + spiralTightness * log(max(radius, 0.03)) - spinOffset;
  vec2 q1 = vec2(cos(a1), sin(a1)) * (1.8 + radius * radialFreq);
  float n1 = fbm(q1);

  float a2 = angle * 2.0 + (spiralTightness * 1.35) * log(max(radius, 0.03)) - spinOffset * 1.45;
  vec2 q2 = vec2(cos(a2), sin(a2)) * (2.6 + radius * radialFreq * 1.45) + vec2(n1 * 1.35, -n1 * 0.95);
  float n2 = fbm(q2);

  return clamp(n1 * 0.45 + n2 * 0.55, 0.0, 1.0);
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

  // Elliptical disk coordinates (wide sweeping arms, thin oblique plane)
  vec2 ellipCoord = vec2(diskPos.x, diskPos.y * 3.85);
  float rEllip = length(ellipCoord);
  float diskAngle = atan(ellipCoord.y, ellipCoord.x);

  // Tangent direction along the tilted elliptical accretion disk
  vec2 ellipTanLocal = normalize(vec2(-ellipCoord.y / 3.85, ellipCoord.x * 3.85) + vec2(1e-5));
  vec2 ellipTan = vec2(
    ellipTanLocal.x * ct - ellipTanLocal.y * st,
    ellipTanLocal.x * st + ellipTanLocal.y * ct
  );

  // Tangent direction along the circular gravitationally-lensed photon halo
  vec2 circTan = normalize(vec2(-rel.y, rel.x) + vec2(1e-5));

  // Smoothly blend equatorial disk flow and circular lensed-arch flow
  float equatorialWeight = exp(-pow(diskPos.y / 0.095, 2.0)) * smoothstep(rHorizon * 0.65, rHorizon * 1.12, abs(diskPos.x));
  vec2 flowDir = normalize(mix(circTan, ellipTan, clamp(equatorialWeight, 0.0, 0.88)));
  vec2 flowUvDir = vec2(flowDir.x / imgAspect, flowDir.y);

  // Base sample to identify the real photographic accretion disk & lensed halo
  vec3 baseCol = texture2D(uTexture, clamp(imgUv, 0.001, 0.999)).rgb;
  float baseLum = dot(baseCol, vec3(0.299, 0.587, 0.114));
  float diskSignal = mix(baseLum, 1.0 - baseLum, uIsLight);

  // Masks: strictly outside the stationary jet-black event horizon, except the front crossing beam
  float outsideCore = smoothstep(rHorizon * 0.92, rHorizon * 1.05, r);
  float frontBeamMask = exp(-pow((diskPos.y + 0.006) / 0.026, 2.0)) * smoothstep(0.08, 0.35, diskSignal);
  float ringZone = clamp(max(outsideCore, frontBeamMask), 0.0, 1.0);
  float radialEnvelope = smoothstep(0.68, 0.13, rEllip) * smoothstep(0.05, 0.28, diskSignal);
  float ringMask = ringZone * radialEnvelope;

  // Keplerian differential angular speed (inner rings orbit visibly faster than outer bands)
  float keplerEq = 0.52 + 0.78 / pow(max(rEllip, 0.08) + 0.06, 0.75);
  float keplerHalo = 0.45 + 0.62 / pow(max(r, 0.09) + 0.05, 0.7);
  float t = uTime * uMotionEnabled;

  // 1) Dual-phase seamless flow-map advection streaming the real photographic ring fibers
  float flowCycle = t * 0.42;
  float phase0 = fract(flowCycle);
  float phase1 = fract(flowCycle + 0.5);
  float flowBlend = abs(2.0 * phase0 - 1.0);

  float flowAmp = 0.068 * clamp(keplerEq * 0.26, 0.18, 0.85) * ringMask * uMotionEnabled;
  vec2 uvFlow0 = imgUv - flowUvDir * ((phase0 - 0.5) * flowAmp);
  vec2 uvFlow1 = imgUv - flowUvDir * ((phase1 - 0.5) * flowAmp);

  // 2) Gravitational lensing & frame-dragging distortion of nearby stars driven by the spinning rings
  float starZone = smoothstep(rHorizon * 1.04, rHorizon * 1.30, r) * (1.0 - smoothstep(0.30, 0.64, r));
  float starOnly = starZone * (1.0 - clamp(ringMask * 1.25, 0.0, 0.82));
  float ringWave1 = sin(theta * 3.0 - t * 1.85 + 9.0 / max(r, 0.13));
  float ringWave2 = cos(theta * 5.0 - t * 2.55 - 6.5 / max(r, 0.13));

  vec2 radialUvDir = normalize(rel + vec2(1e-5));
  radialUvDir = vec2(radialUvDir.x / imgAspect, radialUvDir.y);
  float lensStrength = (0.0115 / pow(max(r / rHorizon, 1.04), 1.55)) * starOnly * uMotionEnabled;
  vec2 starDistortUv =
    flowUvDir * (lensStrength * (1.45 + 0.75 * ringWave1)) +
    radialUvDir * (lensStrength * 0.60 * ringWave2);

  vec3 col0 = texture2D(uTexture, clamp(uvFlow0 + starDistortUv, 0.001, 0.999)).rgb;
  vec3 col1 = texture2D(uTexture, clamp(uvFlow1 + starDistortUv, 0.001, 0.999)).rgb;
  vec3 finalCol = mix(col0, col1, flowBlend);

  // 3) Unmistakable swirling spiral plasma clouds & turbulent bands orbiting in real time
  float eqSwirl = spiralTurbulence(diskAngle, rEllip, 4.6, t * keplerEq * 0.58, 7.5);
  float haloSwirl = spiralTurbulence(theta, r, 3.8, t * keplerHalo * 0.52, 8.5);
  float swirlField = mix(haloSwirl, eqSwirl, clamp(equatorialWeight * 1.15, 0.0, 1.0));

  // Crisp contrasty plasma wisps (bright streams & dark dust lanes sweeping around the core)
  float plasmaBands = smoothstep(0.24, 0.78, swirlField) * 2.0 - 1.0;

  // Inner photon-ring relativistic pulse (very subtle living shimmer right on the razor-thin ring)
  float photonRing = exp(-pow((r - rHorizon * 1.01) / 0.011, 2.0));
  float photonShimmer = sin(theta * 2.0 - t * 1.6) * 0.5 + 0.5;

  // Apply swirling plasma bands & photon shimmer respecting each theme's exact palette
  float bandStrength = 0.34 * ringMask * uMotionEnabled;
  if (uIsLight > 0.5) {
    // Light Mode: swirling deep obsidian, cobalt & crisp silver-white clouds inside the rings
    vec3 lightShift = vec3(
      plasmaBands * bandStrength * 0.85,
      plasmaBands * bandStrength * 0.92,
      plasmaBands * bandStrength * 1.08
    );
    // Subtle dark-cobalt crispness on the spinning photon ring
    vec3 photonTint = vec3(-0.08, -0.06, 0.04) * photonRing * photonShimmer * uMotionEnabled;
    finalCol = clamp(finalCol + lightShift + photonTint, 0.0, 1.0);
  } else {
    // Dark Mode: blazing silver-gold-cobalt swirling plasma clouds & glowing photon ring
    vec3 darkBase = clamp((finalCol - 0.5) * 1.08 + 0.5, 0.0, 1.0);
    // Warm inner core plasma -> cool cobalt outer spiral wisps
    float innerHeat = smoothstep(0.36, 0.13, r);
    vec3 plasmaTint = mix(vec3(0.84, 0.90, 1.14), vec3(1.10, 1.03, 0.92), innerHeat);
    vec3 darkShift = plasmaTint * (plasmaBands * bandStrength);
    vec3 photonGlow = vec3(0.18, 0.17, 0.15) * photonRing * (0.45 + 0.55 * photonShimmer) * uMotionEnabled;
    finalCol = clamp(darkBase + darkShift + photonGlow, 0.0, 1.0);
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
