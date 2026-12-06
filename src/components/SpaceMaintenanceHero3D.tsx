import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface SpaceMaintenanceHero3DProps {
  className?: string;
  theme?: 'dark' | 'light';
}

const PALETTE = {
  titanium: 0x35374a,
  graphite: 0x222333,
  steelEdge: 0xededf3,
  ash: 0xc3c3cc,
  cobalt: 0x5266eb,
  warmRim: 0xf4efe6,
};

function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * 1. Maquinaria — Extruded 12-tooth machined industrial gear
 */
function createGearGroup(
  bodyMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();
  const teeth = 12;
  const steps = teeth * 4;
  const outerR = 0.68;
  const innerR = 0.54;
  const boreR = 0.22;

  const shape = new THREE.Shape();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const mod = i % 4;
    const r = mod === 0 || mod === 1 ? outerR : innerR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  const hole = new THREE.Path();
  hole.absarc(0, 0, boreR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.center();
  disposables.push(geo);

  const mesh = new THREE.Mesh(geo, bodyMat);
  group.add(mesh);

  const edges = new THREE.EdgesGeometry(geo, 28);
  disposables.push(edges);
  group.add(new THREE.LineSegments(edges, edgeMat));

  // Inner raised collar
  const collarGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.24, 24, 1, true);
  collarGeo.rotateX(Math.PI / 2);
  disposables.push(collarGeo);
  group.add(new THREE.Mesh(collarGeo, bodyMat));

  return group;
}

/**
 * 2. Herramienta — Sculpted 3D double-ended open wrench
 */
function createWrenchGroup(
  bodyMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();
  const pts: Array<[number, number]> = [
    [-0.12, 0.38],
    [-0.34, 0.56],
    [-0.36, 0.84],
    [-0.16, 0.98],
    [-0.16, 0.68],
    [0.16, 0.68],
    [0.16, 0.98],
    [0.36, 0.84],
    [0.34, 0.56],
    [0.12, 0.38],
    [0.12, -0.38],
    [0.31, -0.55],
    [0.33, -0.80],
    [0.14, -0.94],
    [0.14, -0.66],
    [-0.14, -0.66],
    [-0.14, -0.94],
    [-0.33, -0.80],
    [-0.31, -0.55],
    [-0.12, -0.38],
  ];

  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  geo.center();
  disposables.push(geo);

  group.add(new THREE.Mesh(geo, bodyMat));

  const edges = new THREE.EdgesGeometry(geo, 26);
  disposables.push(edges);
  group.add(new THREE.LineSegments(edges, edgeMat));

  return group;
}

/**
 * 3. Equipo tecnológico — Rack Server / Computing Module with Cobalt LEDs
 */
function createServerUnitGroup(
  bodyMat: THREE.Material,
  darkMat: THREE.Material,
  cobaltMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();

  const chassisGeo = new THREE.BoxGeometry(1.12, 0.36, 0.78);
  disposables.push(chassisGeo);
  group.add(new THREE.Mesh(chassisGeo, bodyMat));

  const chassisEdges = new THREE.EdgesGeometry(chassisGeo);
  disposables.push(chassisEdges);
  group.add(new THREE.LineSegments(chassisEdges, edgeMat));

  // Front drive bays
  const bayGeo = new THREE.BoxGeometry(0.24, 0.22, 0.04);
  disposables.push(bayGeo);
  for (let i = 0; i < 3; i++) {
    const bay = new THREE.Mesh(bayGeo, darkMat);
    bay.position.set(-0.34 + i * 0.28, 0, 0.39);
    group.add(bay);
  }

  // Cobalt status LED strip on right side of front bezel
  const ledGeo = new THREE.BoxGeometry(0.06, 0.06, 0.05);
  disposables.push(ledGeo);
  const led1 = new THREE.Mesh(ledGeo, cobaltMat);
  led1.position.set(0.42, 0.06, 0.39);
  group.add(led1);

  const led2 = new THREE.Mesh(ledGeo, cobaltMat);
  led2.position.set(0.42, -0.06, 0.39);
  group.add(led2);

  return group;
}

/**
 * 4. Instalación / Edificio — Architectural Facility Structural Block
 */
function createFacilityGroup(
  bodyMat: THREE.Material,
  darkMat: THREE.Material,
  cobaltMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();

  // Main architectural tower block
  const baseGeo = new THREE.BoxGeometry(0.76, 1.04, 0.76);
  disposables.push(baseGeo);
  group.add(new THREE.Mesh(baseGeo, darkMat));

  const baseEdges = new THREE.EdgesGeometry(baseGeo);
  disposables.push(baseEdges);
  group.add(new THREE.LineSegments(baseEdges, edgeMat));

  // Horizontal structural floor slabs
  const slabGeo = new THREE.BoxGeometry(0.84, 0.05, 0.84);
  disposables.push(slabGeo);
  for (let i = -1; i <= 1; i++) {
    const slab = new THREE.Mesh(slabGeo, bodyMat);
    slab.position.y = i * 0.32;
    group.add(slab);
  }

  // Rooftop HVAC / telemetry beacon cube
  const roofGeo = new THREE.BoxGeometry(0.32, 0.14, 0.32);
  disposables.push(roofGeo);
  const roof = new THREE.Mesh(roofGeo, bodyMat);
  roof.position.set(0.12, 0.59, -0.08);
  group.add(roof);

  const beaconGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  disposables.push(beaconGeo);
  const beacon = new THREE.Mesh(beaconGeo, cobaltMat);
  beacon.position.set(-0.2, 0.56, 0.18);
  group.add(beacon);

  return group;
}

/**
 * 5. Hardware — Machined 3D Hex Nut
 */
function createHexNutGroup(
  bodyMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.42;
    const y = Math.sin(a) * 0.42;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.21, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.center();
  disposables.push(geo);

  group.add(new THREE.Mesh(geo, bodyMat));
  const edges = new THREE.EdgesGeometry(geo, 26);
  disposables.push(edges);
  group.add(new THREE.LineSegments(edges, edgeMat));

  return group;
}

/**
 * 6. Herramienta de precisión — Machined Screwdriver
 */
function createScrewdriverGroup(
  bodyMat: THREE.Material,
  darkMat: THREE.Material,
  cobaltMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();

  // Ergonomic fluted handle
  const handleGeo = new THREE.CylinderGeometry(0.14, 0.12, 0.62, 8);
  disposables.push(handleGeo);
  const handle = new THREE.Mesh(handleGeo, darkMat);
  handle.position.y = -0.34;
  group.add(handle);

  const handleEdges = new THREE.EdgesGeometry(handleGeo, 25);
  disposables.push(handleEdges);
  const handleLines = new THREE.LineSegments(handleEdges, edgeMat);
  handleLines.position.y = -0.34;
  group.add(handleLines);

  // Cobalt accent collar ring
  const ringGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.06, 16);
  disposables.push(ringGeo);
  const ring = new THREE.Mesh(ringGeo, cobaltMat);
  ring.position.y = -0.02;
  group.add(ring);

  // Steel shaft
  const shaftGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.72, 12);
  disposables.push(shaftGeo);
  const shaft = new THREE.Mesh(shaftGeo, bodyMat);
  shaft.position.y = 0.36;
  group.add(shaft);

  // Flat tip
  const tipGeo = new THREE.BoxGeometry(0.11, 0.14, 0.03);
  disposables.push(tipGeo);
  const tip = new THREE.Mesh(tipGeo, bodyMat);
  tip.position.y = 0.76;
  group.add(tip);

  return group;
}

/**
 * 7. Martillo Técnico — Machinist Ball-Peen Hammer
 */
function createHammerGroup(
  bodyMat: THREE.Material,
  darkMat: THREE.Material,
  cobaltMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();

  // Handle
  const handleGeo = new THREE.CylinderGeometry(0.055, 0.072, 1.18, 12);
  disposables.push(handleGeo);
  const handle = new THREE.Mesh(handleGeo, darkMat);
  handle.position.y = -0.18;
  group.add(handle);

  // Cobalt grip collar
  const collarGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.08, 16);
  disposables.push(collarGeo);
  const collar = new THREE.Mesh(collarGeo, cobaltMat);
  collar.position.y = -0.58;
  group.add(collar);

  // Machined hammer head
  const headGeo = new THREE.BoxGeometry(0.72, 0.22, 0.22);
  disposables.push(headGeo);
  const head = new THREE.Mesh(headGeo, bodyMat);
  head.position.y = 0.44;
  group.add(head);

  const headEdges = new THREE.EdgesGeometry(headGeo);
  disposables.push(headEdges);
  const headLines = new THREE.LineSegments(headEdges, edgeMat);
  headLines.position.y = 0.44;
  group.add(headLines);

  // Striking face cap
  const capGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 16);
  capGeo.rotateZ(Math.PI / 2);
  disposables.push(capGeo);
  const cap = new THREE.Mesh(capGeo, bodyMat);
  cap.position.set(0.39, 0.44, 0);
  group.add(cap);

  return group;
}

/**
 * 8. Llave Allen — L-Shaped Hex Key
 */
function createHexKeyGroup(
  bodyMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();

  const longGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.08, 6);
  disposables.push(longGeo);
  const longArm = new THREE.Mesh(longGeo, bodyMat);
  longArm.position.set(-0.14, 0, 0);
  group.add(longArm);

  const longEdges = new THREE.EdgesGeometry(longGeo, 20);
  disposables.push(longEdges);
  const longLines = new THREE.LineSegments(longEdges, edgeMat);
  longLines.position.set(-0.14, 0, 0);
  group.add(longLines);

  const shortGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.44, 6);
  shortGeo.rotateZ(Math.PI / 2);
  disposables.push(shortGeo);
  const shortArm = new THREE.Mesh(shortGeo, bodyMat);
  shortArm.position.set(0.06, 0.50, 0);
  group.add(shortArm);

  return group;
}

/**
 * 9. Alicate Técnico — Mechanical Pliers
 */
function createPliersGroup(
  bodyMat: THREE.Material,
  darkMat: THREE.Material,
  cobaltMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();

  // Pivot joint
  const pivotGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.1, 16);
  pivotGeo.rotateX(Math.PI / 2);
  disposables.push(pivotGeo);
  const pivot = new THREE.Mesh(pivotGeo, cobaltMat);
  pivot.position.y = 0.14;
  group.add(pivot);

  // Two angled handles & jaws
  const handleGeo = new THREE.BoxGeometry(0.09, 0.72, 0.08);
  const jawGeo = new THREE.BoxGeometry(0.08, 0.42, 0.07);
  disposables.push(handleGeo, jawGeo);

  for (const dir of [-1, 1]) {
    const h = new THREE.Mesh(handleGeo, darkMat);
    h.position.set(dir * 0.16, -0.26, 0);
    h.rotation.z = dir * 0.24;
    group.add(h);

    const hLines = new THREE.LineSegments(new THREE.EdgesGeometry(handleGeo), edgeMat);
    hLines.position.copy(h.position);
    hLines.rotation.copy(h.rotation);
    disposables.push(hLines.geometry);
    group.add(hLines);

    const j = new THREE.Mesh(jawGeo, bodyMat);
    j.position.set(dir * 0.07, 0.36, 0);
    j.rotation.z = -dir * 0.14;
    group.add(j);
  }

  return group;
}

/**
 * 10. Multímetro / Sensor de Diagnóstico — Handheld Diagnostic Tester
 */
function createMultimeterGroup(
  bodyMat: THREE.Material,
  darkMat: THREE.Material,
  cobaltMat: THREE.Material,
  edgeMat: THREE.LineBasicMaterial,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const group = new THREE.Group();

  const bodyGeo = new THREE.BoxGeometry(0.56, 0.92, 0.18);
  disposables.push(bodyGeo);
  group.add(new THREE.Mesh(bodyGeo, darkMat));

  const bodyEdges = new THREE.EdgesGeometry(bodyGeo);
  disposables.push(bodyEdges);
  group.add(new THREE.LineSegments(bodyEdges, edgeMat));

  // Diagnostic Cobalt Screen
  const screenGeo = new THREE.BoxGeometry(0.42, 0.26, 0.03);
  disposables.push(screenGeo);
  const screen = new THREE.Mesh(screenGeo, cobaltMat);
  screen.position.set(0, 0.22, 0.09);
  group.add(screen);

  // Rotary selector dial
  const dialGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.05, 18);
  dialGeo.rotateX(Math.PI / 2);
  disposables.push(dialGeo);
  const dial = new THREE.Mesh(dialGeo, bodyMat);
  dial.position.set(0, -0.14, 0.09);
  group.add(dial);

  return group;
}

/**
 * Lightweight 2D Canvas orbital fallback if WebGL is unavailable
 */
function render2DFallback(
  canvas: HTMLCanvasElement,
  angle: number,
  dpr: number
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = Math.max(canvas.offsetWidth, 1);
  const h = Math.max(canvas.offsetHeight, 1);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const cx = canvas.width * 0.5;
  const cy = canvas.height * 0.5;
  const rx = canvas.width * 0.38;
  const ry = canvas.height * 0.24;

  // Crisp background stars for 2D fallback
  ctx.fillStyle = '#ededf3';
  for (let s = 0; s < 140; s++) {
    const sx = ((Math.sin(s * 91.7) * 43758.5) % 1 + 1) % 1;
    const sy = ((Math.sin(s * 47.3 + 2.1) * 29431.7) % 1 + 1) % 1;
    ctx.globalAlpha = 0.25 + (s % 5) * 0.14;
    ctx.fillRect(sx * canvas.width, sy * canvas.height, 1.5 * dpr, 1.5 * dpr);
  }

  // Faint orbital ellipses
  ctx.strokeStyle = 'rgba(237, 237, 243, 0.12)';
  ctx.lineWidth = 1 * dpr;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, -0.18, 0, Math.PI * 2);
  ctx.stroke();

  // Orbiting nodes
  for (let i = 0; i < 12; i++) {
    const a = angle + (i / 12) * Math.PI * 2;
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    ctx.strokeStyle = i % 3 === 0 ? '#5266eb' : '#ededf3';
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(x, y, 8 * dpr, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function SpaceMaintenanceHero3D({
  className = '',
  theme = 'dark',
}: SpaceMaintenanceHero3DProps) {
  const isLight = theme === 'light';
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let width = Math.max(container.clientWidth, 1);
    let height = Math.max(container.clientHeight, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    let renderer: THREE.WebGLRenderer | null = null;
    const disposables: Array<{ dispose: () => void }> = [];

    if (isWebGLAvailable()) {
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          alpha: true,
          antialias: true,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(dpr);
        renderer.setSize(width, height, false);
        renderer.setClearColor(0x000000, 0);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.1;
      } catch {
        renderer = null;
      }
    }

    if (!renderer) {
      let raf = 0;
      let t = 0;
      const drawFallback = () => {
        if (!prefersReducedMotion) t += 0.004;
        render2DFallback(canvas, t, dpr);
        if (!prefersReducedMotion) raf = requestAnimationFrame(drawFallback);
      };
      drawFallback();
      return () => {
        cancelAnimationFrame(raf);
      };
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 11.2);

    // Subtle cosmic studio lighting synchronized with the black hole's photon ring
    const ambient = new THREE.AmbientLight(isLight ? 0xffffff : 0xdbe0f5, isLight ? 1.35 : 0.65);
    scene.add(ambient);

    // Key light radiating from the black/white hole's accretion halo (off-center right on desktop)
    const coreLight = new THREE.PointLight(0xf6f3ec, isLight ? 5.5 : 7.5, 24, 1.35);
    coreLight.position.set(1.65, 0.15, -1.2);
    scene.add(coreLight);

    // Cool Cobalt gravitational rim light
    const cobaltLight = new THREE.DirectionalLight(PALETTE.cobalt, isLight ? 1.8 : 2.5);
    cobaltLight.position.set(-7, 4, 6);
    scene.add(cobaltLight);

    // Subtle ivory fill from top-right
    const ivoryLight = new THREE.DirectionalLight(PALETTE.steelEdge, isLight ? 2.2 : 1.8);
    ivoryLight.position.set(8, 5, 7);
    scene.add(ivoryLight);

    // Shared refined anodized metallic materials (no garish plastic colors)
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: isLight ? 0x6f778e : PALETTE.titanium,
      metalness: isLight ? 0.52 : 0.78,
      roughness: isLight ? 0.36 : 0.32,
    });
    const graphiteMat = new THREE.MeshStandardMaterial({
      color: isLight ? 0x4b5268 : PALETTE.graphite,
      metalness: isLight ? 0.45 : 0.62,
      roughness: isLight ? 0.42 : 0.4,
    });
    const cobaltAccentMat = new THREE.MeshStandardMaterial({
      color: PALETTE.cobalt,
      emissive: PALETTE.cobalt,
      emissiveIntensity: isLight ? 0.35 : 0.75,
      metalness: 0.35,
      roughness: 0.28,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: isLight ? 0x3b4259 : PALETTE.steelEdge,
      transparent: true,
      opacity: isLight ? 0.34 : 0.42,
    });
    disposables.push(titaniumMat, graphiteMat, cobaltAccentMat, edgeMat);

    // Deep-Space Full-Viewport Starfield (crisp pinpoint stars filling outer empty space)
    const starCount = 1400;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const cStarIvory = new THREE.Color(isLight ? 0x5c647d : PALETTE.steelEdge);
    const cStarAsh = new THREE.Color(isLight ? 0x9aa2b8 : PALETTE.ash);
    const cStarCobalt = new THREE.Color(isLight ? 0x5266eb : 0x9aa7f7);

    for (let i = 0; i < starCount; i++) {
      const s1 = Math.sin(i * 19.31 + 0.7) * 43758.5453;
      const rx = s1 - Math.floor(s1);
      const s2 = Math.sin(i * 53.17 + 2.3) * 24634.6345;
      const ry = s2 - Math.floor(s2);
      const s3 = Math.sin(i * 97.43 + 5.1) * 18394.2819;
      const rz = s3 - Math.floor(s3);

      starPositions[i * 3] = (rx - 0.5) * 34;
      starPositions[i * 3 + 1] = (ry - 0.5) * 20;
      starPositions[i * 3 + 2] = -3.5 - rz * 16;

      const c = i % 9 === 0 ? cStarCobalt : i % 3 === 0 ? cStarIvory : cStarAsh;
      const brightness = 0.45 + rz * 0.55;
      starColors[i * 3] = c.r * brightness;
      starColors[i * 3 + 1] = c.g * brightness;
      starColors[i * 3 + 2] = c.b * brightness;
    }

    const starGeo = new THREE.BufferGeometry();
    const baseStarPositions = new Float32Array(starPositions);
    const starPosAttr = new THREE.BufferAttribute(starPositions, 3);
    starGeo.setAttribute('position', starPosAttr);
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: isLight ? 0.06 : 0.055,
      vertexColors: true,
      transparent: true,
      opacity: isLight ? 0.62 : 0.88,
      depthWrite: false,
    });
    disposables.push(starGeo, starMat);
    const starfield = new THREE.Points(starGeo, starMat);
    scene.add(starfield);

    // Root orbital rig aligned with the black hole's accretion disk tilt (+15.5 deg)
    const orbitalRig = new THREE.Group();
    orbitalRig.rotation.z = 0.27;
    orbitalRig.rotation.x = 0.24;
    scene.add(orbitalRig);

    // Subtle gravitational dust / accretion stardust drifting around the event horizon
    const dustCount = 260;
    const dustPositions = new Float32Array(dustCount * 3);
    const dustColors = new Float32Array(dustCount * 3);
    const cIvory = new THREE.Color(PALETTE.steelEdge);
    const cCobalt = new THREE.Color(PALETTE.cobalt);
    const cAsh = new THREE.Color(PALETTE.ash);

    for (let i = 0; i < dustCount; i++) {
      const seed1 = Math.sin(i * 12.9898) * 43758.5453;
      const r1 = seed1 - Math.floor(seed1);
      const seed2 = Math.sin(i * 78.233 + 1.3) * 43758.5453;
      const r2 = seed2 - Math.floor(seed2);
      const seed3 = Math.sin(i * 39.425 + 4.7) * 43758.5453;
      const r3 = seed3 - Math.floor(seed3);

      const angle = r1 * Math.PI * 2;
      const radius = 2.6 + r2 * 6.4;
      const verticalSpread = (r3 - 0.5) * 1.35;

      dustPositions[i * 3] = Math.cos(angle) * radius;
      dustPositions[i * 3 + 1] = verticalSpread;
      dustPositions[i * 3 + 2] = Math.sin(angle) * radius * 0.72;

      const col = i % 7 === 0 ? cCobalt : i % 3 === 0 ? cIvory : cAsh;
      dustColors[i * 3] = col.r;
      dustColors[i * 3 + 1] = col.g;
      dustColors[i * 3 + 2] = col.b;
    }

    const dustGeo = new THREE.BufferGeometry();
    const baseDustPositions = new Float32Array(dustPositions);
    const dustPosAttr = new THREE.BufferAttribute(dustPositions, 3);
    dustGeo.setAttribute('position', dustPosAttr);
    dustGeo.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));
    const dustMat = new THREE.PointsMaterial({
      size: 0.045,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    disposables.push(dustGeo, dustMat);

    const dustCloud = new THREE.Points(dustGeo, dustMat);
    scene.add(dustCloud);

    // Orbiting 3D Maintenance Project Assets
    interface OrbitingBody {
      mesh: THREE.Group;
      radiusX: number;
      radiusZ: number;
      baseY: number;
      bobAmp: number;
      bobFreq: number;
      angle: number;
      orbitSpeed: number;
      rotSpeedX: number;
      rotSpeedY: number;
      rotSpeedZ: number;
    }

    const gear1 = createGearGroup(titaniumMat, edgeMat, disposables);
    gear1.scale.setScalar(1.08);

    const wrench = createWrenchGroup(titaniumMat, edgeMat, disposables);
    wrench.scale.setScalar(0.95);

    const server = createServerUnitGroup(
      titaniumMat,
      graphiteMat,
      cobaltAccentMat,
      edgeMat,
      disposables
    );
    server.scale.setScalar(0.96);

    const facility = createFacilityGroup(
      titaniumMat,
      graphiteMat,
      cobaltAccentMat,
      edgeMat,
      disposables
    );
    facility.scale.setScalar(0.86);

    const hexNut1 = createHexNutGroup(titaniumMat, edgeMat, disposables);
    hexNut1.scale.setScalar(0.82);

    const hexNut2 = createHexNutGroup(graphiteMat, edgeMat, disposables);
    hexNut2.scale.setScalar(0.68);

    const screwdriver = createScrewdriverGroup(
      titaniumMat,
      graphiteMat,
      cobaltAccentMat,
      edgeMat,
      disposables
    );
    screwdriver.scale.setScalar(0.95);

    const gear2 = createGearGroup(graphiteMat, edgeMat, disposables);
    gear2.scale.setScalar(0.76);

    const wrench2 = createWrenchGroup(graphiteMat, edgeMat, disposables);
    wrench2.scale.setScalar(0.78);

    const hammer = createHammerGroup(
      titaniumMat,
      graphiteMat,
      cobaltAccentMat,
      edgeMat,
      disposables
    );
    hammer.scale.setScalar(0.92);

    const hexKey = createHexKeyGroup(titaniumMat, edgeMat, disposables);
    hexKey.scale.setScalar(0.88);

    const pliers = createPliersGroup(
      titaniumMat,
      graphiteMat,
      cobaltAccentMat,
      edgeMat,
      disposables
    );
    pliers.scale.setScalar(0.9);

    const multimeter = createMultimeterGroup(
      titaniumMat,
      graphiteMat,
      cobaltAccentMat,
      edgeMat,
      disposables
    );
    multimeter.scale.setScalar(0.86);

    const screwdriver2 = createScrewdriverGroup(
      graphiteMat,
      titaniumMat,
      cobaltAccentMat,
      edgeMat,
      disposables
    );
    screwdriver2.scale.setScalar(0.76);

    const bodies: OrbitingBody[] = [
      // Outer left-front: Industrial Gear (Maquinaria)
      {
        mesh: gear1,
        radiusX: 5.5,
        radiusZ: 3.1,
        baseY: 0.9,
        bobAmp: 0.22,
        bobFreq: 0.7,
        angle: Math.PI * 0.88,
        orbitSpeed: 0.085,
        rotSpeedX: 0.0022,
        rotSpeedY: 0.0045,
        rotSpeedZ: 0.006,
      },
      // Right-front: Open Wrench (Herramienta)
      {
        mesh: wrench,
        radiusX: 5.8,
        radiusZ: 3.2,
        baseY: -0.65,
        bobAmp: 0.25,
        bobFreq: 0.62,
        angle: Math.PI * 0.14,
        orbitSpeed: 0.075,
        rotSpeedX: 0.0032,
        rotSpeedY: -0.0035,
        rotSpeedZ: 0.0024,
      },
      // Upper-right: Server Rack Module (Equipo tecnológico)
      {
        mesh: server,
        radiusX: 5.2,
        radiusZ: 3.0,
        baseY: 1.55,
        bobAmp: 0.18,
        bobFreq: 0.55,
        angle: -Math.PI * 0.22,
        orbitSpeed: 0.07,
        rotSpeedX: 0.0018,
        rotSpeedY: 0.0038,
        rotSpeedZ: 0.001,
      },
      // Lower-left: Facility Block (Instalación / Edificio)
      {
        mesh: facility,
        radiusX: 5.6,
        radiusZ: 3.1,
        baseY: -1.3,
        bobAmp: 0.2,
        bobFreq: 0.5,
        angle: Math.PI * 1.18,
        orbitSpeed: 0.068,
        rotSpeedX: 0.0015,
        rotSpeedY: -0.0032,
        rotSpeedZ: 0.0012,
      },
      // Far right-back: Precision Screwdriver
      {
        mesh: screwdriver,
        radiusX: 6.4,
        radiusZ: 3.6,
        baseY: 0.35,
        bobAmp: 0.26,
        bobFreq: 0.8,
        angle: Math.PI * 0.42,
        orbitSpeed: 0.09,
        rotSpeedX: -0.0028,
        rotSpeedY: 0.003,
        rotSpeedZ: -0.0038,
      },
      // Upper-left-back: Hex Nut 1
      {
        mesh: hexNut1,
        radiusX: 4.8,
        radiusZ: 2.7,
        baseY: 1.65,
        bobAmp: 0.24,
        bobFreq: 0.9,
        angle: Math.PI * 0.62,
        orbitSpeed: 0.105,
        rotSpeedX: 0.005,
        rotSpeedY: 0.004,
        rotSpeedZ: -0.002,
      },
      // Lower-right: Hex Nut 2
      {
        mesh: hexNut2,
        radiusX: 4.7,
        radiusZ: 2.8,
        baseY: -1.55,
        bobAmp: 0.19,
        bobFreq: 0.85,
        angle: -Math.PI * 0.42,
        orbitSpeed: 0.11,
        rotSpeedX: -0.004,
        rotSpeedY: 0.0052,
        rotSpeedZ: 0.003,
      },
      // Back left: Secondary Gear
      {
        mesh: gear2,
        radiusX: 6.3,
        radiusZ: 3.5,
        baseY: -0.25,
        bobAmp: 0.22,
        bobFreq: 0.65,
        angle: Math.PI * 1.56,
        orbitSpeed: 0.08,
        rotSpeedX: 0.0025,
        rotSpeedY: -0.003,
        rotSpeedZ: -0.0055,
      },
      // Outer upper-left: Machinist Hammer
      {
        mesh: hammer,
        radiusX: 7.1,
        radiusZ: 3.8,
        baseY: 1.9,
        bobAmp: 0.24,
        bobFreq: 0.58,
        angle: Math.PI * 0.74,
        orbitSpeed: 0.065,
        rotSpeedX: 0.0026,
        rotSpeedY: -0.0038,
        rotSpeedZ: 0.003,
      },
      // Outer lower-right: Mechanical Pliers
      {
        mesh: pliers,
        radiusX: 7.2,
        radiusZ: 3.9,
        baseY: -1.85,
        bobAmp: 0.2,
        bobFreq: 0.72,
        angle: -Math.PI * 0.12,
        orbitSpeed: 0.072,
        rotSpeedX: -0.002,
        rotSpeedY: 0.0042,
        rotSpeedZ: 0.0025,
      },
      // Mid-upper: Diagnostic Multimeter
      {
        mesh: multimeter,
        radiusX: 6.8,
        radiusZ: 3.4,
        baseY: 2.25,
        bobAmp: 0.21,
        bobFreq: 0.66,
        angle: Math.PI * 0.05,
        orbitSpeed: 0.062,
        rotSpeedX: 0.0018,
        rotSpeedY: 0.0034,
        rotSpeedZ: -0.0014,
      },
      // Inner-left: Hex Key (Llave Allen)
      {
        mesh: hexKey,
        radiusX: 4.4,
        radiusZ: 2.5,
        baseY: -1.95,
        bobAmp: 0.24,
        bobFreq: 0.92,
        angle: Math.PI * 1.36,
        orbitSpeed: 0.098,
        rotSpeedX: 0.0045,
        rotSpeedY: 0.0036,
        rotSpeedZ: -0.0028,
      },
      // Outer-right-upper: Secondary Wrench
      {
        mesh: wrench2,
        radiusX: 7.5,
        radiusZ: 3.7,
        baseY: 0.85,
        bobAmp: 0.22,
        bobFreq: 0.64,
        angle: Math.PI * 1.78,
        orbitSpeed: 0.078,
        rotSpeedX: -0.003,
        rotSpeedY: 0.0028,
        rotSpeedZ: 0.0034,
      },
      // Inner-right-lower: Secondary Screwdriver
      {
        mesh: screwdriver2,
        radiusX: 4.5,
        radiusZ: 2.6,
        baseY: 2.1,
        bobAmp: 0.23,
        bobFreq: 0.86,
        angle: Math.PI * 0.31,
        orbitSpeed: 0.095,
        rotSpeedX: 0.0034,
        rotSpeedY: -0.0042,
        rotSpeedZ: 0.0022,
      },
    ];

    bodies.forEach((b) => {
      b.mesh.rotation.set(b.angle * 0.5, b.angle, 0.35);
      orbitalRig.add(b.mesh);
    });

    const positionBodies = (elapsed: number) => {
      // Keep orbital center symmetrical behind the centered hero composition
      orbitalRig.position.x = 0;
      orbitalRig.position.y = 0.05;
      coreLight.position.x = 0;

      const aspectScale = Math.min(0.88, Math.max(0.54, width / 1380));

      for (const b of bodies) {
        const theta = b.angle + elapsed * b.orbitSpeed;
        b.mesh.position.x = Math.cos(theta) * b.radiusX * aspectScale;
        b.mesh.position.z = Math.sin(theta) * b.radiusZ - 0.5;
        b.mesh.position.y =
          b.baseY * 0.72 + Math.sin(elapsed * b.bobFreq + b.angle) * b.bobAmp;

        if (!prefersReducedMotion) {
          b.mesh.rotation.x += b.rotSpeedX;
          b.mesh.rotation.y += b.rotSpeedY;
          b.mesh.rotation.z += b.rotSpeedZ;
        }
      }
    };

    const handleResize = () => {
      if (!container || !renderer) return;
      width = Math.max(container.clientWidth, 1);
      height = Math.max(container.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      if (prefersReducedMotion) {
        positionBodies(0);
        renderer.render(scene, camera);
      }
    };

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);
    }
    window.addEventListener('resize', handleResize);

    let isVisible = true;
    let isTabHidden = typeof document !== 'undefined' ? document.hidden : false;

    let intersectionObserver: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((entry) => entry.isIntersecting);
        },
        { threshold: 0.02 }
      );
      intersectionObserver.observe(container);
    }

    const handleVisibility = () => {
      isTabHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const IMG_ASPECT = 1376 / 768;
    const BH_CENTER_U = 0.6486;
    const BH_CENTER_V = 0.5130;
    const BH_OCCLUDE_R = 0.122; // Event horizon radius (0.1149) + clean margin
    const TAN_HALF_FOV = Math.tan((42 * Math.PI) / 360);

    // Returns true if a 3D world point projects inside the black hole's pitch-black event horizon
    const isInsideEventHorizon = (wx: number, wy: number, wz: number): boolean => {
      const depth = camera.position.z - wz;
      if (depth <= 0.1) return false;
      const viewAspect = width / Math.max(height, 1);
      const ndcY = (wy - camera.position.y) / (depth * TAN_HALF_FOV);
      const ndcX = wx / (depth * TAN_HALF_FOV * viewAspect);
      const screenU = ndcX * 0.5 + 0.5;
      const screenV = ndcY * 0.5 + 0.5;
      let imgU = screenU;
      let imgV = screenV;
      if (viewAspect > IMG_ASPECT) {
        imgV = (screenV - 0.5) * (IMG_ASPECT / viewAspect) + 0.5;
      } else {
        imgU = (screenU - 0.5) * (viewAspect / IMG_ASPECT) + 0.5;
      }
      const rx = (imgU - BH_CENTER_U) * IMG_ASPECT;
      const ry = imgV - BH_CENTER_V;
      return rx * rx + ry * ry < BH_OCCLUDE_R * BH_OCCLUDE_R;
    };

    const updateStarsAndDust = (t: number) => {
      // Autonomous stellar drift + gravitational lensing & frame-dragging distortion
      // + strict event-horizon occlusion so zero stars ever appear inside the black hole
      const bhX = 3.2;
      const bhY = 0.25;
      const posArr = starPosAttr.array as Float32Array;
      for (let i = 0; i < starCount; i++) {
        const i3 = i * 3;
        let sx = baseStarPositions[i3] + t * 0.055;
        if (sx > 17) sx -= 34;
        let sy = baseStarPositions[i3 + 1] + t * 0.014;
        if (sy > 10) sy -= 20;
        let sz = baseStarPositions[i3 + 2];

        const dx = sx - bhX;
        const dy = sy - bhY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < 6.0) {
          const safeDist = Math.max(dist, 0.85);
          const theta = Math.atan2(dy, dx);
          const falloff = (1.0 - dist / 6.0) * (1.0 - dist / 6.0);
          const ringPhase = Math.sin(theta * 3.0 - t * 1.45 + 6.0 / safeDist);
          const radialPush = (0.72 / safeDist) * falloff * (1.0 + 0.28 * ringPhase);
          const swirlTangential = (0.58 / safeDist) * falloff * (1.15 + 0.55 * ringPhase);
          const ux = dx / safeDist;
          const uy = dy / safeDist;
          sx += ux * radialPush - uy * swirlTangential;
          sy += uy * radialPush + ux * swirlTangential;
        }

        if (isInsideEventHorizon(sx, sy, sz)) {
          sz = 999; // Completely occluded behind the pitch-black event horizon
        }

        posArr[i3] = sx;
        posArr[i3 + 1] = sy;
        posArr[i3 + 2] = sz;
      }
      starPosAttr.needsUpdate = true;

      // Orbit cosmic dust autonomously & occlude any particle entering the black hole core
      const dustAngleY = t * 0.04;
      const cosY = Math.cos(dustAngleY);
      const sinY = Math.sin(dustAngleY);
      const cosZ = Math.cos(0.27);
      const sinZ = Math.sin(0.27);
      const cosX = Math.cos(0.24);
      const sinX = Math.sin(0.24);
      const dustArr = dustPosAttr.array as Float32Array;
      for (let i = 0; i < dustCount; i++) {
        const i3 = i * 3;
        const bx = baseDustPositions[i3];
        const by = baseDustPositions[i3 + 1];
        const bz = baseDustPositions[i3 + 2];
        // Rotate around Y
        const x1 = bx * cosY + bz * sinY;
        const z1 = -bx * sinY + bz * cosY;
        // Apply orbital plane tilt (X then Z)
        const y2 = by * cosX - z1 * sinX;
        const z2 = by * sinX + z1 * cosX;
        const wx = x1 * cosZ - y2 * sinZ;
        const wy = x1 * sinZ + y2 * cosZ + 0.05;
        let wz = z2;

        if (isInsideEventHorizon(wx, wy, wz)) {
          wz = 999;
        }
        dustArr[i3] = wx;
        dustArr[i3 + 1] = wy;
        dustArr[i3 + 2] = wz;
      }
      dustPosAttr.needsUpdate = true;
    };

    // Initial render
    positionBodies(0);
    updateStarsAndDust(0);
    renderer.render(scene, camera);

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!isVisible || isTabHidden) return;

      if (!prefersReducedMotion) {
        elapsed += dt;
        updateStarsAndDust(elapsed);

        // Autonomous gentle cosmic drift for orbiting 3D tools (independent of mouse movement)
        orbitalRig.rotation.y = Math.cos(elapsed * 0.14) * 0.04;
        orbitalRig.rotation.x = 0.22 + Math.sin(elapsed * 0.18) * 0.03;
      }

      positionBodies(elapsed);
      renderer!.render(scene, camera);
    };

    if (!prefersReducedMotion) {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
      disposables.forEach((d) => d.dispose());
      renderer?.dispose();
    };
  }, [isLight]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden ${className}`}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}

export default SpaceMaintenanceHero3D;
