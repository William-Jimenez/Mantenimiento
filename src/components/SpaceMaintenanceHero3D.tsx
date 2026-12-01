import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface SpaceMaintenanceHero3DProps {
  className?: string;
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

  // Faint orbital ellipses
  ctx.strokeStyle = 'rgba(237, 237, 243, 0.12)';
  ctx.lineWidth = 1 * dpr;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, -0.18, 0, Math.PI * 2);
  ctx.stroke();

  // Orbiting nodes
  for (let i = 0; i < 6; i++) {
    const a = angle + (i / 6) * Math.PI * 2;
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    ctx.strokeStyle = i % 3 === 0 ? '#5266eb' : '#ededf3';
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.arc(x, y, 10 * dpr, 0, Math.PI * 2);
    ctx.stroke();
  }
}

export function SpaceMaintenanceHero3D({ className = '' }: SpaceMaintenanceHero3DProps) {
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

    const pointer = { targetX: 0, targetY: 0, x: 0, y: 0 };

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointer.targetX = nx;
      pointer.targetY = ny;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });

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
        window.removeEventListener('pointermove', handlePointerMove);
      };
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 11.2);

    // Subtle cosmic studio lighting synchronized with the black hole's photon ring
    const ambient = new THREE.AmbientLight(0xdbe0f5, 0.65);
    scene.add(ambient);

    // Key light radiating from the black hole's accretion halo (off-center right on desktop)
    const coreLight = new THREE.PointLight(0xf6f3ec, 7.5, 24, 1.35);
    coreLight.position.set(1.65, 0.15, -1.2);
    scene.add(coreLight);

    // Cool Cobalt gravitational rim light
    const cobaltLight = new THREE.DirectionalLight(PALETTE.cobalt, 2.5);
    cobaltLight.position.set(-7, 4, 6);
    scene.add(cobaltLight);

    // Subtle ivory fill from top-right
    const ivoryLight = new THREE.DirectionalLight(PALETTE.steelEdge, 1.8);
    ivoryLight.position.set(8, 5, 7);
    scene.add(ivoryLight);

    // Shared refined anodized metallic materials (no garish plastic colors)
    const titaniumMat = new THREE.MeshStandardMaterial({
      color: PALETTE.titanium,
      metalness: 0.78,
      roughness: 0.32,
    });
    const graphiteMat = new THREE.MeshStandardMaterial({
      color: PALETTE.graphite,
      metalness: 0.62,
      roughness: 0.4,
    });
    const cobaltAccentMat = new THREE.MeshStandardMaterial({
      color: PALETTE.cobalt,
      emissive: PALETTE.cobalt,
      emissiveIntensity: 0.75,
      metalness: 0.35,
      roughness: 0.28,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: PALETTE.steelEdge,
      transparent: true,
      opacity: 0.42,
    });
    disposables.push(titaniumMat, graphiteMat, cobaltAccentMat, edgeMat);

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
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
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
    orbitalRig.add(dustCloud);

    // Subtle hairline orbital trajectory rings
    const ringGeo1 = new THREE.RingGeometry(4.95, 4.97, 96);
    ringGeo1.rotateX(Math.PI / 2);
    const ringMat1 = new THREE.MeshBasicMaterial({
      color: PALETTE.steelEdge,
      transparent: true,
      opacity: 0.09,
      side: THREE.DoubleSide,
    });
    disposables.push(ringGeo1, ringMat1);
    orbitalRig.add(new THREE.Mesh(ringGeo1, ringMat1));

    const ringGeo2 = new THREE.RingGeometry(6.35, 6.37, 112);
    ringGeo2.rotateX(Math.PI / 2);
    const ringMat2 = new THREE.MeshBasicMaterial({
      color: PALETTE.cobalt,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
    });
    disposables.push(ringGeo2, ringMat2);
    orbitalRig.add(new THREE.Mesh(ringGeo2, ringMat2));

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
    gear2.scale.setScalar(0.72);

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
    ];

    bodies.forEach((b) => {
      b.mesh.rotation.set(b.angle * 0.5, b.angle, 0.35);
      orbitalRig.add(b.mesh);
    });

    const positionBodies = (elapsed: number) => {
      // Align orbital center with the black hole on desktop, centered on narrow viewports
      const isWide = width >= 1024;
      orbitalRig.position.x = isWide ? 1.85 : 0;
      orbitalRig.position.y = isWide ? -0.1 : 0.2;
      coreLight.position.x = orbitalRig.position.x;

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

    // Initial render
    positionBodies(0);
    renderer.render(scene, camera);

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!isVisible || isTabHidden) return;

      if (!prefersReducedMotion) {
        elapsed += dt;
        dustCloud.rotation.y += dt * 0.045;
      }

      // Smooth pointer parallax on the orbital plane
      pointer.x += (pointer.targetX - pointer.x) * 0.04;
      pointer.y += (pointer.targetY - pointer.y) * 0.04;
      orbitalRig.rotation.y = pointer.x * 0.14;
      orbitalRig.rotation.x = 0.22 + pointer.y * 0.08;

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
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('visibilitychange', handleVisibility);
      disposables.forEach((d) => d.dispose());
      renderer?.dispose();
    };
  }, []);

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
