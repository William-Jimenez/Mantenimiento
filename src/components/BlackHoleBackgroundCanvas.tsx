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
// 2. Streams ONLY the real photographic accretion-ring fibers via dual-phase seamless
//    tangential UV flow advection (zero artificial circles or procedural color overlays).
// 3. Applies subtle gravitational lensing distortion to nearby stars outside the rings.
const FRAGMENT_SHADER = `
precision highp float;

uniform sampler2D uTexture;
uniform vec2 uViewportRes;
uniform vec2 uImageRes;
uniform float uTime;
uniform float uIsLight;
uniform float uMotionEnabled;

varying vec2 vScreenUv;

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

  // Tangent direction along the tilted elliptical accretion disk
  vec2 ellipTanLocal = normalize(vec2(-ellipCoord.y / 3.85, ellipCoord.x * 3.85) + vec2(1e-5));
  vec2 ellipTan = vec2(
    ellipTanLocal.x * ct - ellipTanLocal.y * st,
    ellipTanLocal.x * st + ellipTanLocal.y * ct
  );

  // Tangent direction along the circular gravitationally-lensed photon halo
  vec2 circTan = normalize(vec2(-rel.y, rel.x) + vec2(1e-5));

  // Smoothly blend equatorial disk flow and circular lensed-arch flow
  float equatorialWeight = exp(-pow(diskPos.y / 0.09, 2.0)) * smoothstep(rHorizon * 0.68, rHorizon * 1.12, abs(diskPos.x));
  vec2 flowDir = normalize(mix(circTan, ellipTan, clamp(equatorialWeight, 0.0, 0.85)));
  vec2 flowUvDir = vec2(flowDir.x / imgAspect, flowDir.y);

  // Base sample to identify ONLY the real photographic accretion disk & lensed halo
  vec3 baseCol = texture2D(uTexture, clamp(imgUv, 0.001, 0.999)).rgb;
  float baseLum = dot(baseCol, vec3(0.299, 0.587, 0.114));
  float diskSignal = mix(baseLum, 1.0 - baseLum, uIsLight);

  // Strictly outside the stationary dark core, except the front equatorial beam
  float outsideCore = smoothstep(rHorizon * 0.94, rHorizon * 1.07, r);
  float frontBeamMask = exp(-pow((diskPos.y + 0.006) / 0.024, 2.0)) * smoothstep(0.10, 0.35, diskSignal);
  float ringZone = clamp(max(outsideCore, frontBeamMask), 0.0, 1.0);
  float radialEnvelope = smoothstep(0.66, 0.14, rEllip) * smoothstep(0.08, 0.32, diskSignal);
  float ringMask = ringZone * radialEnvelope;

  // Keplerian differential angular speed (inner rings orbit faster than outer bands)
  float keplerSpeed = clamp(0.12 / pow(max(r, rHorizon * 0.95), 0.8), 0.14, 0.72);
  float t = uTime * uMotionEnabled;

  // 1) Pure dual-phase seamless flow-map advection streaming the real photographic ring fibers
  float flowCycle = t * 0.36;
  float phase0 = fract(flowCycle);
  float phase1 = fract(flowCycle + 0.5);
  float flowBlend = abs(2.0 * phase0 - 1.0);

  float flowAmp = 0.032 * keplerSpeed * ringMask * uMotionEnabled;
  vec2 uvFlow0 = imgUv - flowUvDir * ((phase0 - 0.5) * flowAmp);
  vec2 uvFlow1 = imgUv - flowUvDir * ((phase1 - 0.5) * flowAmp);

  // 2) Subtle gravitational lensing distortion of nearby stars outside the rings
  float starZone = smoothstep(rHorizon * 1.06, rHorizon * 1.32, r) * (1.0 - smoothstep(0.32, 0.62, r));
  float starOnly = starZone * (1.0 - clamp(ringMask * 1.35, 0.0, 0.88));
  float ringWave1 = sin(theta * 3.0 - t * 1.5 + 8.5 / max(r, 0.14));
  float ringWave2 = cos(theta * 5.0 - t * 2.1 - 6.0 / max(r, 0.14));

  vec2 radialUvDir = normalize(rel + vec2(1e-5));
  radialUvDir = vec2(radialUvDir.x / imgAspect, radialUvDir.y);
  float lensStrength = (0.009 / pow(max(r / rHorizon, 1.05), 1.6)) * starOnly * uMotionEnabled;
  vec2 starDistortUv =
    flowUvDir * (lensStrength * (1.35 + 0.65 * ringWave1)) +
    radialUvDir * (lensStrength * 0.55 * ringWave2);

  vec3 col0 = texture2D(uTexture, clamp(uvFlow0 + starDistortUv, 0.001, 0.999)).rgb;
  vec3 col1 = texture2D(uTexture, clamp(uvFlow1 + starDistortUv, 0.001, 0.999)).rgb;
  vec3 finalCol = mix(col0, col1, flowBlend);

  if (uIsLight < 0.5) {
    finalCol = clamp((finalCol - 0.5) * 1.08 + 0.5, 0.0, 1.0);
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

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    let prefersReducedMotion = motionQuery ? motionQuery.matches : false;
    let isTabHidden = typeof document !== 'undefined' ? document.hidden : false;
    let isInViewport = true;
    let rafId = 0;
    const startTime = performance.now();

    const drawFrame = (elapsedSeconds: number) => {
      if (disposed || !textureLoaded) return;
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(uTexture, 0);
      gl.uniform2f(uViewportRes, canvas.width, canvas.height);
      gl.uniform2f(uImageRes, imgWidth, imgHeight);
      gl.uniform1f(uTime, prefersReducedMotion ? 0.0 : elapsedSeconds);
      gl.uniform1f(uIsLight, isLightTheme ? 1.0 : 0.0);
      gl.uniform1f(uMotionEnabled, prefersReducedMotion ? 0.0 : 1.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const render = (now: number) => {
      rafId = 0;
      if (disposed || !textureLoaded || isTabHidden || !isInViewport) return;
      drawFrame((now - startTime) * 0.001);
      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    const syncPlayback = () => {
      if (disposed || !textureLoaded) return;
      if (isTabHidden || !isInViewport) {
        stopLoop();
        return;
      }
      if (prefersReducedMotion) {
        stopLoop();
        drawFrame(0);
        return;
      }
      if (!rafId) {
        rafId = requestAnimationFrame(render);
      }
    };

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
      syncPlayback();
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
      if (prefersReducedMotion && textureLoaded && isInViewport && !isTabHidden) {
        drawFrame(0);
      }
    };

    resize();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(resize);
      ro.observe(canvas);
    }
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          isInViewport = entries.some((entry) => entry.isIntersecting);
          syncPlayback();
        },
        { threshold: 0.01 }
      );
      io.observe(canvas);
    }
    window.addEventListener('resize', resize);

    const onVis = () => {
      isTabHidden = document.hidden;
      syncPlayback();
    };
    document.addEventListener('visibilitychange', onVis);

    const onMotionChange = (ev: MediaQueryListEvent) => {
      prefersReducedMotion = ev.matches;
      syncPlayback();
    };
    motionQuery?.addEventListener?.('change', onMotionChange);

    return () => {
      disposed = true;
      stopLoop();
      ro?.disconnect();
      io?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVis);
      motionQuery?.removeEventListener?.('change', onMotionChange);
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
