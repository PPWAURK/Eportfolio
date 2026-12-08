'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import styles from './RoomScene.module.css';

export type RoomHotspotKey = 'projects' | 'photos' | 'about' | 'cv' | 'contact';

export interface RoomHotspot {
  key: RoomHotspotKey;
  label: string;
}

interface RoomSceneProps {
  /** Labels pinned to objects in the room; clicking one flies the camera in, then calls onHotspot. */
  hotspots?: RoomHotspot[];
  onHotspot?: (key: RoomHotspotKey) => void;
  /** Desk raised to standing height. */
  standing: boolean;
  /** Night ambience: room lights down, screens and RGB take over. */
  night: boolean;
}

const SIT_HEIGHT = 0.74;
const STAND_HEIGHT = 1.1;
const BASE_AZIMUTH = -0.82;

/* ---------- procedural textures ---------- */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function canvasTexture(canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function woodTexture(base: string, dark: string, light: string, seed: number, planks = 0) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d')!;
  const r = rng(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < 280; i++) {
    const y = r() * c.height;
    const amp = r() * 5;
    const phase = r() * Math.PI * 2;
    const freq = 0.004 + r() * 0.008;
    g.globalAlpha = 0.04 + r() * 0.11;
    g.strokeStyle = r() > 0.45 ? dark : light;
    g.lineWidth = 0.6 + r() * 2.4;
    g.beginPath();
    for (let x = 0; x <= c.width; x += 32) {
      const yy = y + Math.sin(x * freq + phase) * amp;
      if (x === 0) g.moveTo(x, yy);
      else g.lineTo(x, yy);
    }
    g.stroke();
  }
  if (planks > 0) {
    const rowH = c.height / planks;
    g.globalAlpha = 0.5;
    g.strokeStyle = dark;
    g.lineWidth = 2;
    for (let row = 0; row < planks; row++) {
      g.beginPath();
      g.moveTo(0, row * rowH);
      g.lineTo(c.width, row * rowH);
      g.stroke();
      const jointX = r() * c.width;
      g.beginPath();
      g.moveTo(jointX, row * rowH);
      g.lineTo(jointX, (row + 1) * rowH);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  const texture = canvasTexture(c);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function codeScreenTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 576;
  const g = c.getContext('2d')!;
  const r = rng(7);
  g.fillStyle = '#0d1117';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#161b22';
  g.fillRect(0, 0, c.width, 34);
  g.fillRect(0, 34, 190, c.height);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((color, i) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(22 + i * 22, 17, 6, 0, Math.PI * 2);
    g.fill();
  });
  g.fillStyle = '#30363d';
  for (let i = 0; i < 14; i++) g.fillRect(20 + (i % 3) * 12, 58 + i * 26, 70 + r() * 70, 9);
  const palette = ['#ff7b72', '#79c0ff', '#d2a8ff', '#a5d6ff', '#7ee787', '#c9d1d9', '#ffa657'];
  for (let line = 0; line < 19; line++) {
    const y = 58 + line * 26;
    g.fillStyle = '#484f58';
    g.fillRect(206, y, 16, 9);
    if (r() < 0.12) continue;
    let x = 244 + Math.floor(r() * 4) * 26;
    const tokens = 1 + Math.floor(r() * 5);
    for (let t = 0; t < tokens && x < 900; t++) {
      const w = 26 + r() * 110;
      g.fillStyle = palette[Math.floor(r() * palette.length)];
      g.fillRect(x, y, w, 9);
      x += w + 12;
    }
  }
  g.fillStyle = '#ff3b1f';
  g.fillRect(0, c.height - 22, c.width, 22);
  return canvasTexture(c);
}

function landscapeTexture(
  seed: number,
  sky: [string, string, string],
  width = 1024,
  height = 576,
  layers = ['#6a5a78', '#4a4263', '#2f2c48', '#17172b'],
) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const g = c.getContext('2d')!;
  const r = rng(seed);
  const gradient = g.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, sky[0]);
  gradient.addColorStop(0.55, sky[1]);
  gradient.addColorStop(1, sky[2]);
  g.fillStyle = gradient;
  g.fillRect(0, 0, width, height);
  const sunX = width * (0.3 + r() * 0.4);
  const sunY = height * 0.52;
  const glow = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, height * 0.5);
  glow.addColorStop(0, 'rgba(255,244,214,0.95)');
  glow.addColorStop(0.12, 'rgba(255,214,150,0.55)');
  glow.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, width, height);
  layers.forEach((color, i) => {
    const baseY = height * (0.5 + i * 0.11);
    const amp = height * (0.11 - i * 0.012);
    const p1 = r() * 6.28;
    const p2 = r() * 6.28;
    const p3 = r() * 6.28;
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(0, height);
    for (let x = 0; x <= width; x += 8) {
      const u = x / width;
      const ridge =
        Math.sin(u * 5.1 + p1) * 0.55 + Math.sin(u * 12.7 + p2) * 0.3 + Math.sin(u * 31 + p3) * 0.12;
      g.lineTo(x, baseY - ridge * amp);
    }
    g.lineTo(width, height);
    g.closePath();
    g.fill();
  });
  return canvasTexture(c);
}

function galleryScreenTexture() {
  const c = document.createElement('canvas');
  c.width = 576;
  c.height = 1024;
  const g = c.getContext('2d')!;
  const r = rng(5);
  g.fillStyle = '#14141c';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#ff3b1f';
  g.fillRect(28, 30, 150, 22);
  g.fillStyle = '#2a2a36';
  g.fillRect(200, 34, 220, 14);
  const cols = 3;
  const gap = 14;
  const tile = (c.width - 56 - gap * (cols - 1)) / cols;
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < cols; col++) {
      const x = 28 + col * (tile + gap);
      const y = 84 + row * (tile * 0.86 + gap);
      const hue = Math.floor(r() * 360);
      const fill = g.createLinearGradient(x, y, x + tile, y + tile);
      fill.addColorStop(0, `hsl(${hue} 70% 55%)`);
      fill.addColorStop(1, `hsl(${(hue + 60) % 360} 60% 22%)`);
      g.fillStyle = fill;
      g.fillRect(x, y, tile, tile * 0.86);
    }
  }
  return canvasTexture(c);
}

function clockTexture() {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 104;
  const g = c.getContext('2d')!;
  g.fillStyle = '#050506';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#c4ffe9';
  g.font = 'bold 86px "Space Mono", "Courier New", monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('12:28', c.width / 2, c.height / 2 + 4);
  return canvasTexture(c);
}

function sketchTexture(seed: number) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 180;
  const g = c.getContext('2d')!;
  const r = rng(seed);
  g.fillStyle = '#f6f5f0';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#8b8f9c';
  g.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.arc(128 + (r() - 0.5) * 60, 90 + (r() - 0.5) * 40, 12 + r() * 38, r() * 6.28, r() * 6.28);
    g.stroke();
  }
  return canvasTexture(c);
}

function floorTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const r = rng(77);
  g.fillStyle = '#8b8b8e';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    g.globalAlpha = 0.03 + r() * 0.05;
    g.fillStyle = r() > 0.5 ? '#ffffff' : '#000000';
    g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3);
  }
  g.globalAlpha = 0.55;
  g.strokeStyle = '#6f6f73';
  g.lineWidth = 3;
  g.strokeRect(0, 0, 512, 512);
  g.globalAlpha = 1;
  const texture = canvasTexture(c);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Soft spotlight backdrop; the canvas edges are feathered into the page in CSS. */
function backdropTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const gradient = g.createRadialGradient(128, 140, 0, 128, 140, 190);
  gradient.addColorStop(0, '#5a4c3c');
  gradient.addColorStop(0.55, '#2c251d');
  gradient.addColorStop(1, '#17130f');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 256, 256);
  return canvasTexture(c);
}

function perforatedTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ecece9';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#34343a';
  [
    [16, 16],
    [48, 48],
  ].forEach(([x, y]) => {
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fill();
  });
  const texture = canvasTexture(c);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function meshFabricTexture(bg = '#17171a', line = '#474750', repeatX = 30, repeatY = 36) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = line;
  g.lineWidth = 3;
  for (let i = 0; i <= 64; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 64);
    g.moveTo(0, i);
    g.lineTo(64, i);
    g.stroke();
  }
  const texture = canvasTexture(c);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

// Which side of its dot each label opens on, so neighbours do not collide.
const LABEL_ON_LEFT: Partial<Record<RoomHotspotKey, boolean>> = { cv: true, contact: true };

/* ---------- component ---------- */

export default function RoomScene({ standing, night, hotspots, onHotspot }: RoomSceneProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ standing, night });
  const labelRefs = useRef<Partial<Record<RoomHotspotKey, HTMLButtonElement | null>>>({});
  const onHotspotRef = useRef(onHotspot);
  const flyRef = useRef<((key: RoomHotspotKey) => void) | null>(null);

  useEffect(() => {
    stateRef.current = { standing, night };
    onHotspotRef.current = onHotspot;
  }, [standing, night, onHotspot]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); // MSAA comes from the composer target
    } catch {
      return; // WebGL unavailable: leave the stage empty.
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Touch devices get a lighter pipeline: no ambient-occlusion pass, lower resolution.
    const lowPower = window.matchMedia('(pointer: coarse)').matches;
    let pixelRatio = Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.5;
    renderer.domElement.className = styles.canvas;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.background = backdropTexture();

    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    const target = new THREE.Vector3(0.1, 0.8, 0.3);
    camera.position.setFromSpherical(new THREE.Spherical(7.1, 1.1, BASE_AZIMUTH)).add(target);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(target);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.enableZoom = false; // never hijack page scroll
    controls.minAzimuthAngle = -1.35;
    controls.maxAzimuthAngle = 0.3;
    controls.minPolarAngle = 0.55;
    controls.maxPolarAngle = 1.5;
    // OrbitControls sets touch-action:none; keep vertical page scrolling on touch.
    renderer.domElement.style.touchAction = 'pan-y';

    let interacting = false;
    let lastInteraction = -Infinity;
    const onStart = () => {
      interacting = true;
    };
    const onEnd = () => {
      interacting = false;
      lastInteraction = performance.now();
    };
    controls.addEventListener('start', onStart);
    controls.addEventListener('end', onEnd);

    if (process.env.NODE_ENV !== 'production') {
      // Dev-only close-up hook: window.__roomView(azimuth, polar, distance, [x, y, z])
      (window as unknown as Record<string, unknown>).__roomView = (
        azimuth: number,
        polar: number,
        distance: number,
        at?: [number, number, number],
      ) => {
        if (at) controls.target.set(...at);
        camera.position.setFromSpherical(new THREE.Spherical(distance, polar, azimuth)).add(controls.target);
        lastInteraction = Infinity; // pause the idle sway
      };
    }

    /* ----- helpers ----- */
    const add = <T extends THREE.Object3D>(obj: T, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
      obj.position.set(x, y, z);
      parent.add(obj);
      return obj;
    };
    const mesh = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      parent: THREE.Object3D,
      x = 0,
      y = 0,
      z = 0,
      shadow = true,
    ) => {
      const m = new THREE.Mesh(geometry, material);
      m.castShadow = shadow;
      m.receiveShadow = shadow;
      return add(m, parent, x, y, z);
    };
    const box = (
      w: number,
      h: number,
      d: number,
      material: THREE.Material,
      parent: THREE.Object3D,
      x = 0,
      y = 0,
      z = 0,
      shadow = true,
    ) => mesh(new THREE.BoxGeometry(w, h, d), material, parent, x, y, z, shadow);
    const Y_AXIS = new THREE.Vector3(0, 1, 0);
    const rod = (
      from: THREE.Vector3,
      to: THREE.Vector3,
      radius: number,
      material: THREE.Material,
      parent: THREE.Object3D,
    ) => {
      const dir = to.clone().sub(from);
      const m = mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), 12), material, parent);
      m.position.copy(from).add(to).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(Y_AXIS, dir.normalize());
      return m;
    };
    const std = (color: number | string, roughness = 0.7, metalness = 0) =>
      new THREE.MeshStandardMaterial({ color, roughness, metalness });

    /* ----- materials ----- */
    const deskWoodMap = woodTexture('#7a4a2c', '#4a2a17', '#a26a41', 11);
    const deskWood = new THREE.MeshStandardMaterial({ map: deskWoodMap, bumpMap: deskWoodMap, bumpScale: 0.5, roughness: 0.5 });
    const shelfWoodMap = woodTexture('#6f4329', '#432615', '#93603b', 31);
    const shelfWood = new THREE.MeshStandardMaterial({ map: shelfWoodMap, bumpMap: shelfWoodMap, bumpScale: 0.5, roughness: 0.55 });
    const floorMap = floorTexture();
    floorMap.repeat.set(2.45 / 0.6, 2.0 / 0.6); // 60 cm tiles
    const floorMat = new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.85 });
    /** Self-lit surface; values above 1 feed the bloom pass. */
    const glowing = (map: THREE.Texture, gain = 0.8) => {
      const material = new THREE.MeshBasicMaterial({ map });
      material.color.setScalar(gain);
      return material;
    };
    const wallMat = std('#e2e0d9', 0.95);
    const blackMetal = std('#17171a', 0.45, 0.6);
    const blackPlastic = std('#1b1b1f', 0.6);
    const white = std('#f3f3f1', 0.4);
    const whiteGloss = std('#fafafa', 0.25, 0.1);
    const darkPcb = std('#15161b', 0.6, 0.2);
    const glass = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.13,
      roughness: 0.03,
      envMapIntensity: 1.6,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rgb = new THREE.MeshBasicMaterial({ color: 0x00c8ff });
    const glowWhite = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.45, 1.2) });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      transparent: true,
      opacity: 0.8,
    });
    const seatMap = meshFabricTexture('#232327', '#33333a', 26, 26);
    const fabric = new THREE.MeshStandardMaterial({ map: seatMap, bumpMap: seatMap, bumpScale: 0.6, roughness: 0.95 });
    const chrome = std('#b9bcc2', 0.2, 0.9);
    const chairMesh = new THREE.MeshStandardMaterial({
      map: meshFabricTexture(),
      roughness: 0.9,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });

    /* ----- room shell ----- */
    box(2.45, 0.08, 2.0, floorMat, scene, 0.075, -0.04, 0.45);
    box(2.45, 2.0, 0.08, wallMat, scene, 0.075, 1.0, -0.51);
    box(0.08, 2.0, 1.92, wallMat, scene, 1.26, 1.0, 0.49);
    box(2.37, 0.07, 0.015, white, scene, 0.035, 0.035, -0.463);
    box(0.015, 0.07, 1.92, white, scene, 1.213, 0.035, 0.49);

    /* ----- standing desk ----- */
    const desk = add(new THREE.Group(), scene, 0, SIT_HEIGHT, 0); // origin = desktop surface
    mesh(new RoundedBoxGeometry(1.6, 0.03, 0.75, 3, 0.008), deskWood, desk, 0, -0.015, 0);
    // Under-top frame: crossbar, side rails, motor housings
    box(1.2, 0.03, 0.07, blackMetal, desk, 0, -0.045, 0);
    [-0.6, 0.6].forEach((x) => {
      box(0.05, 0.03, 0.62, blackMetal, desk, x, -0.045, 0);
      box(0.1, 0.055, 0.1, blackMetal, desk, x, -0.058, 0);
      box(0.06, 0.62, 0.04, blackMetal, desk, x, -0.34, 0); // inner column rides with the top
      box(0.085, 0.6, 0.06, blackMetal, scene, x, 0.33, 0); // outer column stays on the floor
      box(0.097, 0.02, 0.072, blackPlastic, scene, x, 0.622, 0);
      mesh(new RoundedBoxGeometry(0.08, 0.03, 0.68, 2, 0.01), blackMetal, scene, x, 0.021, 0);
      [-0.3, 0.3].forEach((z) => mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 12), blackPlastic, scene, x, 0.004, z));
    });
    // Control panel: height readout and preset buttons
    mesh(new RoundedBoxGeometry(0.16, 0.022, 0.04, 2, 0.006), blackPlastic, desk, 0.56, -0.041, 0.352);
    box(0.034, 0.011, 0.001, glowWhite, desk, 0.505, -0.041, 0.3725, false);
    for (let i = 0; i < 4; i++) box(0.012, 0.01, 0.002, std('#3a3a40', 0.4), desk, 0.547 + i * 0.022, -0.041, 0.3725, false);
    // Cable tray under the back edge, with a power strip
    box(0.9, 0.006, 0.13, blackMetal, desk, -0.05, -0.13, -0.29);
    box(0.9, 0.05, 0.006, blackMetal, desk, -0.05, -0.105, -0.228);
    box(0.9, 0.05, 0.006, blackMetal, desk, -0.05, -0.105, -0.352);
    [-0.45, 0.35].forEach((x) => box(0.02, 0.1, 0.006, blackMetal, desk, x, -0.08, -0.352));
    mesh(new RoundedBoxGeometry(0.3, 0.03, 0.05, 2, 0.008), white, desk, -0.12, -0.112, -0.29);
    box(0.014, 0.004, 0.02, new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 0.25, 0.15) }), desk, -0.25, -0.096, -0.29, false);

    // Oversized desk mat, compact keyboard, mouse
    box(1.18, 0.003, 0.62, std('#19191c', 0.95), desk, -0.15, 0.0015, 0.045);
    const keyboard = add(new THREE.Group(), desk, -0.2, 0.003, 0.2);
    keyboard.rotation.y = 0.12;
    box(0.292, 0.003, 0.108, rgb, keyboard, 0, 0.002, 0, false);
    mesh(new RoundedBoxGeometry(0.285, 0.014, 0.1, 2, 0.005), std('#2c2c30', 0.5), keyboard, 0, 0.01, 0);
    const keyGeometry = new THREE.BoxGeometry(0.016, 0.007, 0.016);
    const keySlots: [number, number][] = [];
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 14; col++) {
        if (row === 3 && col >= 4 && col <= 9) continue; // space bar goes here
        keySlots.push([row, col]);
      }
    }
    const keys = new THREE.InstancedMesh(keyGeometry, std('#ffffff', 0.55), keySlots.length);
    const keyMatrix = new THREE.Matrix4();
    const keyTones = [new THREE.Color('#4b4b52'), new THREE.Color('#6d6d76'), new THREE.Color('#d6d4cc')];
    keySlots.forEach(([row, col], i) => {
      keyMatrix.setPosition((col - 6.5) * 0.0195, 0.02, (row - 1.5) * 0.0195);
      keys.setMatrixAt(i, keyMatrix);
      const edge = col === 0 || col >= 12;
      keys.setColorAt(i, keyTones[edge ? 0 : (row === 0 && col === 1) || (row === 2 && col === 11) ? 2 : 1]);
    });
    keys.castShadow = true;
    box(6 * 0.0195 - 0.0035, 0.007, 0.016, std('#6d6d76', 0.55), keyboard, 0, 0.02, 1.5 * 0.0195);
    // Coiled cable running back under the riser
    const cableMat = std('#e6d9a8', 0.7);
    const cablePath = [
      new THREE.Vector3(-0.19, 0.012, 0.148),
      new THREE.Vector3(-0.27, 0.007, 0.09),
      new THREE.Vector3(-0.25, 0.007, 0.0),
      new THREE.Vector3(-0.17, 0.007, -0.07),
      new THREE.Vector3(-0.13, 0.02, -0.14),
    ];
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePath), 40, 0.0035, 8), cableMat, desk);
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cablePath.slice(1, 4)), 24, 0.0075, 10), cableMat, desk);
    keyboard.add(keys);
    const mouse = mesh(new THREE.SphereGeometry(0.03, 20, 14), std('#141416', 0.4), desk, 0.13, 0.016, 0.1);
    mouse.scale.set(1, 0.6, 1.7);
    const wheel = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.007, 12), std('#3c3c42', 0.6), desk, 0.13, 0.0305, 0.076, false);
    wheel.rotation.z = Math.PI / 2;

    // Action camera on a mini tripod (front-left corner)
    const cam = add(new THREE.Group(), desk, -0.52, 0, 0.26);
    cam.rotation.y = 0.5;
    const DOWN_AXIS = new THREE.Vector3(0, 1, 0);
    for (let k = 0; k < 3; k++) {
      const angle = (k / 3) * Math.PI * 2 + 0.5;
      const dir = new THREE.Vector3(Math.cos(angle) * 0.045, -0.06, Math.sin(angle) * 0.045);
      const leg = mesh(new THREE.CylinderGeometry(0.0045, 0.0035, dir.length(), 8), blackPlastic, cam, dir.x / 2, 0.03, dir.z / 2);
      leg.quaternion.setFromUnitVectors(DOWN_AXIS, dir.clone().normalize().negate());
    }
    mesh(new THREE.SphereGeometry(0.011, 12, 10), blackMetal, cam, 0, 0.062, 0);
    mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.035, 10), blackPlastic, cam, 0, 0.08, 0);
    mesh(new RoundedBoxGeometry(0.064, 0.046, 0.03, 2, 0.006), std('#1f1f23', 0.55), cam, 0, 0.12, 0);
    const lens = mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.01, 20), blackMetal, cam, 0.014, 0.124, 0.018, false);
    lens.rotation.x = Math.PI / 2;
    const lensGlass = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.011, 20), std('#0a1220', 0.05, 0.9), cam, 0.014, 0.124, 0.0185, false);
    lensGlass.rotation.x = Math.PI / 2;
    box(0.016, 0.012, 0.001, std('#0c0c10', 0.2), cam, -0.016, 0.126, 0.0155, false);
    box(0.004, 0.004, 0.001, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 0.2, 0.15) }), cam, -0.024, 0.107, 0.0155, false);

    // Portrait monitor on the left
    const portrait = add(new THREE.Group(), desk, -0.57, 0.02, -0.1);
    portrait.rotation.y = 0.42;
    mesh(new RoundedBoxGeometry(0.36, 0.615, 0.02, 2, 0.006), blackPlastic, portrait, 0, 0.345, 0);
    mesh(
      new THREE.PlaneGeometry(0.3375, 0.6),
      glowing(galleryScreenTexture()),
      portrait,
      0,
      0.345,
      0.0105,
      false,
    );

    // Main monitor on a riser, with the mini PC and clock tucked underneath
    const RISER = 0.102;
    box(0.56, 0.014, 0.21, blackPlastic, desk, 0, RISER - 0.007, -0.2);
    [-0.273, 0.273].forEach((x) => box(0.014, RISER - 0.014, 0.21, blackPlastic, desk, x, (RISER - 0.014) / 2, -0.2));
    mesh(new RoundedBoxGeometry(0.13, 0.05, 0.13, 3, 0.012), std('#c9cbcf', 0.35, 0.7), desk, -0.13, 0.025, -0.2);
    box(0.17, 0.06, 0.035, blackPlastic, desk, 0.07, 0.03, -0.07);
    mesh(
      new THREE.PlaneGeometry(0.16, 0.052),
      glowing(clockTexture(), 1.6),
      desk,
      0.07,
      0.03,
      -0.052,
      false,
    );
    const monitor = add(new THREE.Group(), desk, 0, 0.07, -0.17);
    mesh(new RoundedBoxGeometry(0.615, 0.36, 0.02, 2, 0.006), blackPlastic, monitor, 0, 0.31, 0);
    mesh(
      new THREE.PlaneGeometry(0.6, 0.3375),
      glowing(codeScreenTexture()),
      monitor,
      0,
      0.314,
      0.0105,
      false,
    );
    // Monitor light bar + webcam
    const bar = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.44, 12), blackPlastic, monitor, 0, 0.505, 0.025);
    bar.rotation.z = Math.PI / 2;
    box(0.07, 0.024, 0.03, blackPlastic, monitor, 0, 0.53, 0.0);
    box(0.4, 0.003, 0.008, glowWhite, monitor, 0, 0.4945, 0.03, false);
    const camLens = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.004, 16), std('#0a1220', 0.05, 0.9), monitor, 0, 0.53, 0.016, false);
    camLens.rotation.x = Math.PI / 2;
    box(0.006, 0.002, 0.001, glowWhite, monitor, 0.285, 0.137, 0.0105, false); // power LED
    box(0.002, 0.006, 0.001, glowWhite, portrait, 0.172, 0.06, 0.0105, false);
    // Mini PC front: status LED and ports
    box(0.004, 0.004, 0.001, glowWhite, desk, -0.085, 0.018, -0.1345, false);
    [-0.165, -0.145].forEach((x) => box(0.012, 0.005, 0.001, std('#0c0c10', 0.3), desk, x, 0.018, -0.1345, false));

    // Gas-spring monitor arms, clamped to the back edge of the desk. Both screens float.
    const armMat = std('#101012', 0.45, 0.5);
    const UP = new THREE.Vector3(0, 1, 0);
    const tube = (from: THREE.Vector3, to: THREE.Vector3, radius: number) => {
      const dir = to.clone().sub(from);
      const m = mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), 14), armMat, desk);
      m.position.copy(from).add(to).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(UP, dir.normalize());
    };
    const joint = (at: THREE.Vector3, radius: number) =>
      mesh(new THREE.SphereGeometry(radius, 16, 12), armMat, desk, at.x, at.y, at.z);
    const monitorArm = (screen: THREE.Group, centerY: number, baseX: number, elbow: THREE.Vector3) => {
      // VESA plate and tilt head ride with the screen
      box(0.11, 0.11, 0.012, armMat, screen, 0, centerY, -0.016);
      box(0.05, 0.05, 0.05, armMat, screen, 0, centerY, -0.045);
      const head = new THREE.Vector3(0, centerY, -0.07).applyEuler(screen.rotation).add(screen.position);
      const baseZ = -0.335;
      box(0.1, 0.012, 0.075, armMat, desk, baseX, 0.006, baseZ);
      box(0.06, 0.075, 0.02, armMat, desk, baseX, -0.03, -0.385); // clamp jaw behind the edge
      box(0.06, 0.012, 0.06, armMat, desk, baseX, -0.062, -0.355);
      const shoulder = new THREE.Vector3(baseX, 0.15, baseZ);
      mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.15, 16), armMat, desk, baseX, 0.075, baseZ);
      tube(shoulder, elbow, 0.019);
      tube(elbow, head, 0.023);
      joint(shoulder, 0.03);
      joint(elbow, 0.031);
      joint(head, 0.028);
    };
    monitorArm(portrait, 0.345, -0.72, new THREE.Vector3(-0.75, 0.37, -0.31));
    monitorArm(monitor, 0.31, 0.34, new THREE.Vector3(0.37, 0.46, -0.33));

    // Headphones on a stand, in front of the case
    const phones = add(new THREE.Group(), desk, 0.7, 0, 0.25);
    phones.rotation.y = 0.6;
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 24), blackPlastic, phones, 0, 0.005, 0);
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.25, 10), blackPlastic, phones, 0, 0.13, 0);
    mesh(new THREE.TorusGeometry(0.075, 0.011, 8, 24, Math.PI), blackPlastic, phones, 0, 0.19, 0);
    mesh(new THREE.TorusGeometry(0.07, 0.014, 8, 20, 1.2).rotateZ(Math.PI / 2 - 0.6), std('#232327', 0.9), phones, 0, 0.19, 0);
    [-0.075, 0.075].forEach((x) => {
      const cup = mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 20), blackPlastic, phones, x, 0.17, 0);
      cup.rotation.z = Math.PI / 2;
      const cushion = mesh(new THREE.TorusGeometry(0.03, 0.013, 10, 24), std('#232327', 0.9), phones, x - Math.sign(x) * 0.02, 0.17, 0);
      cushion.rotation.y = Math.PI / 2;
    });

    const screenGlow = add(new THREE.PointLight(0xa9c8ff, 0, 2.2), desk, -0.17, 0.34, 0.22);
    const biasLight = add(new THREE.PointLight(0x00c8ff, 0, 2.5), desk, -0.17, 0.3, -0.33);

    /* ----- white panoramic ("fish tank") PC case ----- */
    const CASE_W = 0.28;
    const CASE_H = 0.46;
    const CASE_D = 0.45;
    const pc = add(new THREE.Group(), desk, 0.63, 0, -0.1);
    const glassH = CASE_H - 0.06 - 0.018;
    const glassY = 0.06 + glassH / 2;
    box(CASE_W, 0.06, CASE_D, white, pc, 0, 0.03, 0);
    box(CASE_W, 0.018, CASE_D, white, pc, 0, CASE_H - 0.009, 0);
    box(CASE_W, glassH, 0.012, white, pc, 0, glassY, -CASE_D / 2 + 0.006);
    box(0.012, glassH, CASE_D, white, pc, CASE_W / 2 - 0.006, glassY, 0);
    box(0.006, glassH, CASE_D - 0.012, white, pc, 0.06, glassY, 0); // motherboard tray
    box(0.08, glassH, 0.008, white, pc, 0.1, glassY, CASE_D / 2 - 0.004);
    box(0.2, glassH, 0.004, glass, pc, -0.04, glassY, CASE_D / 2 - 0.002, false);
    box(0.004, glassH, CASE_D, glass, pc, -CASE_W / 2 + 0.002, glassY, 0, false);

    box(0.004, 0.26, 0.25, darkPcb, pc, 0.055, 0.27, -0.06, false); // motherboard
    // GPU
    box(0.11, 0.05, 0.26, whiteGloss, pc, -0.003, 0.185, -0.07, false);
    box(0.002, 0.008, 0.22, rgb, pc, -0.059, 0.2, -0.04, false);
    // AIO pump + tubes + radiator
    const pump = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.03, 28), white, pc, 0.036, 0.31, -0.09, false);
    pump.rotation.z = Math.PI / 2;
    const pumpRing = mesh(new THREE.TorusGeometry(0.027, 0.003, 8, 32), rgb, pc, 0.02, 0.31, -0.09, false);
    pumpRing.rotation.y = Math.PI / 2;
    [-0.012, 0.012].forEach((dz) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.022, 0.335, -0.09 + dz),
        new THREE.Vector3(-0.02, 0.37, -0.05 + dz),
        new THREE.Vector3(-0.04, 0.4, 0.0 + dz),
      ]);
      mesh(new THREE.TubeGeometry(curve, 16, 0.006, 8), blackPlastic, pc, 0, 0, 0, false);
    });
    box(0.12, 0.027, 0.39, blackMetal, pc, -0.04, CASE_H - 0.018 - 0.0135, 0, false);
    // RAM
    for (let i = 0; i < 4; i++) {
      const z = 0.0 + i * 0.012;
      box(0.03, 0.13, 0.006, darkPcb, pc, 0.038, 0.31, z, false);
      box(0.004, 0.13, 0.006, rgb, pc, 0.021, 0.31, z, false);
    }

    // Motherboard dressing: VRM heatsinks, M.2 cover, 24-pin, pump face
    box(0.02, 0.1, 0.03, whiteGloss, pc, 0.043, 0.33, -0.155, false);
    box(0.02, 0.028, 0.11, whiteGloss, pc, 0.043, 0.384, -0.09, false);
    for (let i = 0; i < 5; i++) box(0.022, 0.1, 0.002, std('#c9c9ce', 0.3, 0.6), pc, 0.043, 0.33, -0.167 + i * 0.006, false);
    box(0.008, 0.026, 0.13, whiteGloss, pc, 0.049, 0.238, -0.08, false);
    box(0.02, 0.07, 0.014, white, pc, 0.045, 0.3, 0.074, false);
    const pumpFace = mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.002, 24), std('#0c0c10', 0.15, 0.4), pc, 0.0195, 0.31, -0.09, false);
    pumpFace.rotation.z = Math.PI / 2;
    // GPU backplate, support bracket and sleeved power cables
    box(0.075, 0.002, 0.18, std('#d7d7dc', 0.35, 0.3), pc, -0.003, 0.211, -0.07, false);
    mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 8), std('#c9c9ce', 0.3, 0.7), pc, -0.03, 0.11, 0.045, false);
    for (let i = 0; i < 3; i++) {
      const dz = i * 0.009;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.02, 0.21, 0.02 + dz),
        new THREE.Vector3(0.012, 0.245, 0.04 + dz),
        new THREE.Vector3(0.05, 0.252, 0.062 + dz),
      ]);
      mesh(new THREE.TubeGeometry(curve, 12, 0.0035, 6), white, pc, 0, 0, 0, false);
    }
    // Black glass borders, top vent, front I/O
    const trim = std('#0e0e11', 0.3);
    [0.066, CASE_H - 0.024].forEach((y) => {
      box(0.2, 0.012, 0.002, trim, pc, -0.04, y, CASE_D / 2 - 0.0055, false);
      box(0.002, 0.012, CASE_D - 0.01, trim, pc, -CASE_W / 2 + 0.0055, y, 0, false);
    });
    const ventMap = perforatedTexture();
    ventMap.repeat.set(10, 26);
    box(0.13, 0.002, 0.37, new THREE.MeshStandardMaterial({ map: ventMap, roughness: 0.5 }), pc, -0.05, CASE_H + 0.001, 0, false);
    mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.003, 16), rgb, pc, 0.1, CASE_H + 0.0015, 0.19, false);
    mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 16), white, pc, 0.1, CASE_H + 0.002, 0.19, false);
    [0.15, 0.125].forEach((z) => box(0.012, 0.002, 0.006, trim, pc, 0.1, CASE_H + 0.001, z, false));

    // RGB fans (built with their axis along +Y)
    const spinners: THREE.Object3D[] = [];
    const frameGeometry = new THREE.TorusGeometry(0.055, 0.006, 8, 36).rotateX(Math.PI / 2);
    const ringGeometry = new THREE.TorusGeometry(0.0475, 0.003, 8, 36).rotateX(Math.PI / 2);
    const hubGeometry = new THREE.CylinderGeometry(0.017, 0.017, 0.016, 18);
    const bladeGeometry = new THREE.BoxGeometry(0.03, 0.002, 0.02);
    const makeFan = (x: number, y: number, z: number) => {
      const fan = add(new THREE.Group(), pc, x, y, z);
      mesh(frameGeometry, white, fan, 0, 0, 0, false);
      mesh(ringGeometry, rgb, fan, 0, 0, 0, false);
      const rotor = add(new THREE.Group(), fan);
      mesh(hubGeometry, white, rotor, 0, 0, 0, false);
      for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2;
        const blade = mesh(bladeGeometry, bladeMat, rotor, Math.cos(angle) * 0.03, 0, -Math.sin(angle) * 0.03, false);
        blade.rotation.set(0.45, angle, 0, 'YXZ');
      }
      spinners.push(rotor);
      return fan;
    };
    [-0.14, 0, 0.14].forEach((z) => {
      makeFan(-0.04, 0.075, z);
      makeFan(-0.04, CASE_H - 0.018 - 0.027 - 0.014, z);
    });
    makeFan(-0.04, 0.33, -CASE_D / 2 + 0.03).rotation.x = Math.PI / 2;
    [0.13, 0.25, 0.37].forEach((y) => {
      makeFan(0.04, y, 0.15).rotation.z = Math.PI / 2; // side intake column
    });

    // Brick build sitting on top of the case
    box(0.2, 0.008, 0.2, std('#d8c690', 0.6), pc, 0, CASE_H + 0.004, -0.06);
    const studs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 10), std('#d8c690', 0.6), 100);
    const studMatrix = new THREE.Matrix4();
    for (let i = 0; i < 100; i++) {
      studMatrix.setPosition(((i % 10) - 4.5) * 0.02, CASE_H + 0.01, (Math.floor(i / 10) - 4.5) * 0.02 - 0.06);
      studs.setMatrixAt(i, studMatrix);
    }
    pc.add(studs);
    box(0.022, 0.04, 0.002, std('#6b3f22', 0.6), pc, -0.045, CASE_H + 0.028, -0.029, false); // door
    box(0.024, 0.022, 0.002, std('#9fd3ef', 0.2), pc, -0.008, CASE_H + 0.05, -0.029, false); // window
    box(0.028, 0.026, 0.001, std('#f4f4f0', 0.5), pc, -0.008, CASE_H + 0.05, -0.0295, false);
    mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 8), std('#6b3f22', 0.7), pc, 0.07, CASE_H + 0.023, -0.13, false);
    mesh(new THREE.ConeGeometry(0.024, 0.05, 10), std('#3aa856', 0.7), pc, 0.07, CASE_H + 0.06, -0.13);
    box(0.09, 0.07, 0.08, std('#c8402f', 0.5), pc, -0.03, CASE_H + 0.043, -0.07);
    const roof = mesh(new THREE.ConeGeometry(0.075, 0.05, 4), std('#f2c230', 0.5), pc, -0.03, CASE_H + 0.103, -0.07);
    roof.rotation.y = Math.PI / 4;
    (
      [
        [0.06, 0.03, '#2f6fd0'],
        [0.07, -0.04, '#f2c230'],
        [0.03, -0.12, '#3aa856'],
        [-0.07, 0.01, '#f4f4f0'],
      ] as [number, number, string][]
    ).forEach(([x, z, color], i) => {
      box(0.03, 0.03 + i * 0.012, 0.03, std(color, 0.5), pc, x, CASE_H + 0.008 + (0.03 + i * 0.012) / 2, z - 0.06);
    });
    const caseLight = add(new THREE.PointLight(0x00c8ff, 0, 1.4), pc, -0.05, 0.25, 0.02);

    /* ----- ergonomic chair (faces -Z) ----- */
    const chair = add(new THREE.Group(), scene, -0.32, 0, 0.78);
    chair.rotation.y = 0.45;
    // Five-star base: spokes slope from the hub down to twin-wheel casters
    mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.05, 20), blackMetal, chair, 0, 0.115, 0);
    for (let i = 0; i < 5; i++) {
      const arm = add(new THREE.Group(), chair);
      arm.rotation.y = (i / 5) * Math.PI * 2 + 0.3;
      const spoke = mesh(new RoundedBoxGeometry(0.3, 0.026, 0.05, 2, 0.01), blackMetal, arm, 0.165, 0.092, 0);
      spoke.rotation.z = -0.12;
      mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 8), blackMetal, arm, 0.31, 0.064, 0);
      box(0.032, 0.018, 0.036, blackPlastic, arm, 0.312, 0.05, 0);
      [-0.015, 0.015].forEach((dz) => {
        const wheel = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 16), blackPlastic, arm, 0.318, 0.026, dz);
        wheel.rotation.x = Math.PI / 2;
      });
    }
    // Gas lift, tilt mechanism and its levers
    mesh(new THREE.CylinderGeometry(0.03, 0.033, 0.14, 16), blackMetal, chair, 0, 0.2, 0);
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 16), chrome, chair, 0, 0.34, 0);
    box(0.2, 0.045, 0.24, blackPlastic, chair, 0, 0.412, 0);
    [-0.05, 0.06].forEach((z) => {
      const lever = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 8), blackMetal, chair, 0.16, 0.41, z);
      lever.rotation.z = Math.PI / 2;
      mesh(new RoundedBoxGeometry(0.04, 0.008, 0.026, 2, 0.003), blackPlastic, chair, 0.23, 0.41, z);
    });
    // Seat: hard shell under a woven cushion
    mesh(new RoundedBoxGeometry(0.46, 0.022, 0.44, 3, 0.01), blackPlastic, chair, 0, 0.436, 0);
    mesh(new RoundedBoxGeometry(0.5, 0.07, 0.48, 5, 0.032), fabric, chair, 0, 0.475, 0);
    // Height-adjustable armrests on brackets
    [-0.29, 0.29].forEach((x) => {
      box(0.1, 0.02, 0.06, blackMetal, chair, x * 0.86, 0.428, 0.03);
      box(0.038, 0.12, 0.058, blackPlastic, chair, x, 0.49, 0.03);
      box(0.026, 0.12, 0.044, blackMetal, chair, x, 0.6, 0.03);
      box(0.004, 0.02, 0.02, std('#3a3a40', 0.4), chair, x + Math.sign(x) * 0.02, 0.53, 0.03, false);
      mesh(new RoundedBoxGeometry(0.09, 0.03, 0.27, 4, 0.014), std('#1f1f23', 0.85), chair, x, 0.675, -0.02);
    });
    // Reclined mesh back on a Y-frame
    const back = add(new THREE.Group(), chair, 0, 0.47, 0.22);
    back.rotation.x = 0.14;
    const R = 0.42;
    const ARC = 1.1;
    const sideX = Math.sin(ARC / 2) * R;
    const sideZ = Math.cos(ARC / 2) * R - R;
    mesh(new THREE.CylinderGeometry(R, R, 0.58, 28, 1, true, -ARC / 2, ARC), chairMesh, back, 0, 0.41, -R);
    const arcGeometry = new THREE.TorusGeometry(R, 0.014, 8, 28, ARC)
      .rotateZ(Math.PI / 2 - ARC / 2)
      .rotateX(Math.PI / 2);
    mesh(arcGeometry, blackPlastic, back, 0, 0.7, -R);
    mesh(arcGeometry, blackPlastic, back, 0, 0.12, -R);
    [-1, 1].forEach((side) => {
      mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.58, 10), blackPlastic, back, side * sideX, 0.41, sideZ);
      [0.7, 0.12].forEach((y) => mesh(new THREE.SphereGeometry(0.016, 10, 8), blackPlastic, back, side * sideX, y, sideZ));
      rod(new THREE.Vector3(side * 0.02, 0.08, 0.04), new THREE.Vector3(side * sideX, 0.44, sideZ + 0.012), 0.013, blackPlastic, back);
      // lumbar height knobs
      const knob = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 12), std('#3a3a40', 0.4), back, side * (sideX + 0.012), 0.24, sideZ);
      knob.rotation.z = Math.PI / 2;
    });
    mesh(
      new THREE.CylinderGeometry(R - 0.02, R - 0.02, 0.13, 20, 1, true, -0.4, 0.8),
      new THREE.MeshStandardMaterial({ color: '#111114', roughness: 0.8, side: THREE.DoubleSide }),
      back,
      0,
      0.24,
      -R,
    );
    box(0.07, 0.5, 0.03, blackPlastic, back, 0, 0.17, 0.035);
    box(0.07, 0.03, 0.22, blackPlastic, back, 0, -0.07, -0.07);
    // Headrest on a two-prong mount
    [-0.03, 0.03].forEach((x) =>
      rod(new THREE.Vector3(x, 0.68, 0.01), new THREE.Vector3(x * 1.6, 0.86, 0.012), 0.008, blackMetal, back),
    );
    mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.14, 20, 1, true, -0.42, 0.84),
      new THREE.MeshStandardMaterial({ map: seatMap, color: '#c8c8d0', roughness: 0.95, side: THREE.DoubleSide }),
      back,
      0,
      0.9,
      -0.3,
    );
    const headArc = new THREE.TorusGeometry(0.3, 0.011, 8, 20, 0.84).rotateZ(Math.PI / 2 - 0.42).rotateX(Math.PI / 2);
    mesh(headArc, blackPlastic, back, 0, 0.97, -0.3);
    mesh(headArc, blackPlastic, back, 0, 0.83, -0.3);

    /* ----- cube shelf along the right wall ----- */
    const SH_L = 1.5;
    const SH_H = 0.92;
    const SH_D = 0.39;
    const T = 0.035;
    const cellW = (SH_L - 5 * T) / 4;
    const cellH = (SH_H - 4 * T) / 3;
    const shelf = add(new THREE.Group(), scene, 1.02, 0, 0.28);
    box(SH_D, T, SH_L, shelfWood, shelf, 0, SH_H - T / 2, 0);
    box(SH_D, T, SH_L, shelfWood, shelf, 0, T / 2, 0);
    for (let i = 0; i < 5; i++) {
      box(SH_D, SH_H - 2 * T, T, shelfWood, shelf, 0, SH_H / 2, -SH_L / 2 + T / 2 + i * (cellW + T));
    }
    for (let j = 1; j < 3; j++) {
      box(SH_D - 0.006, T, SH_L - 2 * T, shelfWood, shelf, 0.003, T / 2 + j * (cellH + T), 0);
    }
    box(0.008, SH_H - 2 * T, SH_L - 2 * T, std('#2a1a10', 0.9), shelf, SH_D / 2 - 0.004, SH_H / 2, 0);
    const cell = (col: number, row: number): [number, number] => [
      -SH_L / 2 + T + cellW / 2 + col * (cellW + T),
      T + cellH / 2 + row * (cellH + T),
    ];
    const binMap = meshFabricTexture('#5d5f66', '#6d6f78', 10, 8);
    const binMat = new THREE.MeshStandardMaterial({ map: binMap, bumpMap: binMap, bumpScale: 0.5, roughness: 0.95 });
    const binHandle = std('#3f4046', 0.8);
    (
      [
        [0, 0],
        [2, 0],
        [1, 1],
        [3, 1],
        [3, 2],
      ] as [number, number][]
    ).forEach(([col, row]) => {
      const [z, y] = cell(col, row);
      mesh(new RoundedBoxGeometry(SH_D - 0.05, cellH - 0.03, cellW - 0.03, 2, 0.008), binMat, shelf, -0.01, y - 0.01, z);
      box(0.004, 0.022, 0.1, binHandle, shelf, -0.01 - (SH_D - 0.05) / 2 - 0.002, y + 0.03, z);
    });
    const bookColors = ['#d9d2c0', '#7fb4b0', '#c96a4a', '#e8e4d8', '#3f5d8a', '#b7c7a0'];
    (
      [
        [1, 0],
        [2, 2],
        [3, 0],
      ] as [number, number][]
    ).forEach(([col, row], n) => {
      const [z, y] = cell(col, row);
      bookColors.forEach((color, i) => {
        const h = cellH * (0.62 + ((i * 7 + n * 3) % 5) * 0.07);
        box(0.24, h, 0.026, std(color, 0.8), shelf, -0.03, y - cellH / 2 + h / 2, z - cellW / 2 + 0.03 + i * 0.031);
      });
    });
    {
      const [z, y] = cell(1, 2);
      box(0.26, 0.15, 0.25, std('#e3b63a', 0.7), shelf, -0.03, y - cellH / 2 + 0.075, z);
      const slot = std('#8f6c12', 0.8);
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 4; c++) {
          box(0.004, 0.032, 0.042, slot, shelf, -0.161, y - cellH / 2 + 0.048 + r * 0.056, z + (c - 1.5) * 0.058, false);
        }
      }
    }
    {
      // Blind boxes and a mug in the middle cell
      const [z, y] = cell(2, 1);
      const base = y - cellH / 2;
      const carton = std('#e9e7df', 0.8);
      box(0.12, 0.08, 0.09, carton, shelf, -0.06, base + 0.04, z - 0.08);
      box(0.1, 0.06, 0.08, std('#2b2b30', 0.8), shelf, -0.06, base + 0.11, z - 0.075);
      box(0.11, 0.07, 0.08, std('#2b2b30', 0.8), shelf, -0.06, base + 0.035, z + 0.02);
      box(0.06, 0.03, 0.001, std('#d9a441', 0.6), shelf, -0.121, base + 0.04, z - 0.08, false);
      mesh(new THREE.CylinderGeometry(0.035, 0.032, 0.075, 20), white, shelf, -0.09, base + 0.0375, z + 0.11);
      const handle = mesh(new THREE.TorusGeometry(0.02, 0.006, 8, 16), white, shelf, -0.09, base + 0.04, z + 0.147);
      handle.rotation.y = Math.PI / 2;
    }

    // On top: a framed landscape leaning on the wall, a bottle, and the plush crowd
    const painting = add(new THREE.Group(), shelf, SH_D / 2 - 0.05, SH_H + 0.225, -0.38);
    painting.rotation.y = -Math.PI / 2;
    const paintingTilt = add(new THREE.Group(), painting);
    paintingTilt.rotation.x = -0.14;
    const frameMat = std('#7a735c', 0.4, 0.5);
    box(0.64, 0.45, 0.014, std('#2b2620', 0.8), paintingTilt, 0, 0, 0);
    [-0.215, 0.215].forEach((y) => box(0.66, 0.026, 0.03, frameMat, paintingTilt, 0, y, 0.006));
    [-0.317, 0.317].forEach((x) => box(0.026, 0.456, 0.03, frameMat, paintingTilt, x, 0, 0.006));
    mesh(
      new THREE.PlaneGeometry(0.608, 0.404),
      new THREE.MeshStandardMaterial({
        map: landscapeTexture(17, ['#6b5326', '#b8975a', '#dcc48c'], 512, 350, ['#a48a52', '#8a6f3d', '#6d5529', '#4d3a1a']),
        roughness: 0.7,
      }),
      paintingTilt,
      0,
      0,
      0.011,
      false,
    );
    const bottle = mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.2, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xdff1ff, transparent: true, opacity: 0.45, roughness: 0.1 }),
      shelf,
      -0.06,
      SH_H + 0.1,
      -0.12,
    );
    mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.025, 12), std('#2f6fd0', 0.5), bottle, 0, 0.112, 0);
    mesh(new THREE.CylinderGeometry(0.0355, 0.0355, 0.06, 16), std('#e9f1f7', 0.6), bottle, 0, 0.0, 0, false);
    mesh(new THREE.CylinderGeometry(0.0358, 0.0358, 0.014, 16), std('#2f6fd0', 0.6), bottle, 0, 0.012, 0, false);
    // Reed diffuser
    const diffuser = add(new THREE.Group(), shelf, 0.08, SH_H, -0.03);
    mesh(
      new THREE.CylinderGeometry(0.026, 0.03, 0.06, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xe8c27a, transparent: true, opacity: 0.6, roughness: 0.08 }),
      diffuser,
      0,
      0.03,
      0,
    );
    mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.014, 12), std('#2a2622', 0.5), diffuser, 0, 0.067, 0);
    [
      [0.03, 0.02],
      [-0.03, 0.01],
      [0.01, -0.03],
      [-0.015, 0.03],
      [0.035, -0.015],
    ].forEach(([dx, dz]) =>
      rod(new THREE.Vector3(0, 0.02, 0), new THREE.Vector3(dx, 0.2, dz), 0.0018, std('#5a4630', 0.9), diffuser),
    );
    // Small product carton among the plushes
    const carton = mesh(new RoundedBoxGeometry(0.11, 0.05, 0.07, 2, 0.004), std('#f1f0ec', 0.7), shelf, -0.1, SH_H + 0.025, 0.52);
    carton.rotation.y = 0.3;
    box(0.06, 0.02, 0.001, std('#2b2b30', 0.6), carton, 0, 0, 0.0355, false);

    const eyeMat = std('#0c0c0e', 0.3);
    const plush = (x: number, z: number, color: string, scale: number, ears: 'round' | 'long' | 'none', turn = 0) => {
      const toy = add(new THREE.Group(), shelf, x, SH_H, z);
      toy.scale.setScalar(scale);
      toy.rotation.y = -Math.PI / 2 + turn; // face the room
      const fur = std(color, 1);
      const pale = std(new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.55).getStyle(), 1);
      const body = mesh(new THREE.SphereGeometry(0.05, 18, 14), fur, toy, 0, 0.058, 0);
      body.scale.set(1, 1.15, 0.9);
      const belly = mesh(new THREE.SphereGeometry(0.036, 14, 10), pale, toy, 0, 0.055, 0.02, false);
      belly.scale.set(1, 1.1, 0.62);
      mesh(new THREE.SphereGeometry(0.046, 18, 14), fur, toy, 0, 0.143, 0);
      const muzzle = mesh(new THREE.SphereGeometry(0.017, 12, 10), pale, toy, 0, 0.132, 0.036, false);
      muzzle.scale.set(1.25, 0.8, 0.7);
      mesh(new THREE.SphereGeometry(0.0045, 8, 6), eyeMat, toy, 0, 0.137, 0.049, false);
      [-1, 1].forEach((side) => {
        if (ears === 'round') {
          mesh(new THREE.SphereGeometry(0.017, 10, 8), fur, toy, side * 0.032, 0.183, 0);
          mesh(new THREE.SphereGeometry(0.01, 8, 6), pale, toy, side * 0.032, 0.183, 0.01, false);
        }
        if (ears === 'long') {
          const ear = mesh(new THREE.CapsuleGeometry(0.011, 0.055, 4, 8), fur, toy, side * 0.024, 0.21, 0);
          ear.rotation.z = -side * 0.18;
        }
        mesh(new THREE.SphereGeometry(0.006, 8, 6), eyeMat, toy, side * 0.017, 0.149, 0.041, false);
        const arm = mesh(new THREE.CapsuleGeometry(0.013, 0.03, 4, 8), fur, toy, side * 0.05, 0.075, 0.012);
        arm.rotation.z = side * 0.55;
        const foot = mesh(new THREE.SphereGeometry(0.02, 10, 8), fur, toy, side * 0.026, 0.014, 0.034);
        foot.scale.set(1, 0.7, 1.25);
      });
    };
    plush(-0.05, 0.02, '#c9d23c', 1.5, 'none', 0.2);
    plush(0.06, 0.2, '#3f8fc4', 0.9, 'round', -0.1);
    plush(-0.06, 0.2, '#f1ede4', 0.95, 'long', 0.3);
    plush(0.04, 0.34, '#d8b99a', 1.1, 'long', 0);
    plush(0.05, 0.46, '#c9a98c', 1.1, 'long', -0.2);
    plush(-0.07, 0.4, '#e89ab0', 0.7, 'round', 0.4);
    plush(0.03, 0.58, '#1b1b1e', 1.15, 'round', 0.1);
    plush(-0.06, 0.66, '#a9d8c0', 0.85, 'round', -0.3);
    plush(0.07, 0.7, '#f4f2ec', 1.0, 'none', 0.2);

    // Pencil sketches taped to the wall
    [
      [1.35, 0.3, 3],
      [1.2, 0.68, 8],
    ].forEach(([y, z, seed]) => {
      const sheet = mesh(
        new THREE.PlaneGeometry(0.3, 0.21),
        new THREE.MeshStandardMaterial({ map: sketchTexture(seed), roughness: 0.9 }),
        scene,
        1.218,
        y,
        z,
        false,
      );
      sheet.rotation.set(0, -Math.PI / 2, seed % 2 ? 0.05 : -0.04, 'YXZ');
      const tape = new THREE.MeshStandardMaterial({ color: '#e7dcae', transparent: true, opacity: 0.75, roughness: 0.6 });
      [-1, 1].forEach((side) => box(0.05, 0.016, 0.0006, tape, sheet, side * 0.13, 0.098, 0.0008, false).rotation.z = side * -0.5);
    });

    // LED strip on the floor along the shelf
    box(0.012, 0.006, SH_L, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff4a2a).multiplyScalar(3) }), scene, 0.812, 0.004, 0.28, false);
    const ledLight = add(new THREE.PointLight(0xff4a2a, 0, 2.2), scene, 0.68, 0.1, 0.5);
    const beads = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.006, 0.004, 0.012),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.2, 0.5) }),
      44,
    );
    const beadMatrix = new THREE.Matrix4();
    for (let i = 0; i < 44; i++) {
      beadMatrix.setPosition(0.812, 0.008, 0.28 - SH_L / 2 + 0.02 + i * ((SH_L - 0.04) / 43));
      beads.setMatrixAt(i, beadMatrix);
    }
    scene.add(beads);

    // Wall fittings: light switch by the entrance side, socket with a plug by the desk
    mesh(new RoundedBoxGeometry(0.006, 0.085, 0.085, 2, 0.002), white, scene, 1.217, 1.12, 1.25, false);
    box(0.004, 0.045, 0.03, whiteGloss, scene, 1.213, 1.12, 1.25, false);
    mesh(new RoundedBoxGeometry(0.085, 0.085, 0.006, 2, 0.002), white, scene, -0.98, 0.32, -0.467, false);
    mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 16).rotateX(Math.PI / 2), blackPlastic, scene, -0.98, 0.32, -0.45, false);
    mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.98, 0.32, -0.435),
          new THREE.Vector3(-0.97, 0.12, -0.4),
          new THREE.Vector3(-0.85, 0.012, -0.4),
          new THREE.Vector3(-0.66, 0.012, -0.36),
        ]),
        24,
        0.005,
        8,
      ),
      blackPlastic,
      scene,
    );

    // Drawing tablet at the left edge of the desk
    const tablet = mesh(new RoundedBoxGeometry(0.17, 0.008, 0.24, 2, 0.003), std('#2a2a2e', 0.4, 0.5), desk, -0.69, 0.008, 0.12);
    tablet.rotation.y = 0.08;
    box(0.156, 0.001, 0.224, std('#07080c', 0.08, 0.2), tablet, 0, 0.0045, 0, false);

    /* ----- lights ----- */
    const hemi = new THREE.HemisphereLight(0xfff4e2, 0x6b5a48, 1);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff0d8, 1.5);
    sun.position.set(-2.6, 4.2, 3.2);
    sun.target.position.copy(target);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -2.1;
    sun.shadow.camera.right = sun.shadow.camera.top = 2.1;
    sun.shadow.radius = 4;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 12;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);

    const daySun = new THREE.Color(0xfff0d8);
    const nightSun = new THREE.Color(0x7388c8);
    const rgbColor = new THREE.Color();

    /* ----- post-processing: MSAA -> ambient occlusion -> bloom -> tone mapping ----- */
    const composer = new EffectComposer(
      renderer,
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
    );
    composer.addPass(new RenderPass(scene, camera));
    const ao = new GTAOPass(scene, camera);
    ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1, thickness: 1, scale: 1.25, samples: 16 });
    ao.enabled = !lowPower;
    composer.addPass(ao);
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.55, 1.05);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    /* ----- hotspots: anchors the HTML labels are pinned to ----- */
    const anchors: Record<RoomHotspotKey, THREE.Object3D> = {
      projects: add(new THREE.Object3D(), desk, 0.02, 0.56, -0.17), // main monitor
      cv: add(new THREE.Object3D(), desk, -0.6, 0.7, -0.1), // portrait monitor
      photos: add(new THREE.Object3D(), paintingTilt, 0, 0.1, 0.03), // framed landscape on the shelf
      contact: add(new THREE.Object3D(), desk, -0.3, 0.04, 0.22), // keyboard
      about: add(new THREE.Object3D(), chair, 0, 0.62, 0.3), // chair back
    };
    const anchorKeys = Object.keys(anchors) as RoomHotspotKey[];
    const anchorPosition = new THREE.Vector3();
    let flight: { key: RoomHotspotKey; from: THREE.Vector3; distance: number; t: number } | null = null;
    flyRef.current = (key) => {
      if (flight) return;
      if (reducedMotion) {
        onHotspotRef.current?.(key);
        return;
      }
      flight = {
        key,
        from: controls.target.clone(),
        distance: camera.position.distanceTo(controls.target),
        t: 0,
      };
      controls.enabled = false;
      host.dataset.flying = 'true';
    };

    /* ----- sizing / visibility ----- */
    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
      camera.aspect = width / height;
      camera.fov = camera.aspect < 0.9 ? 42 : camera.aspect < 1.4 ? 33 : 26;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    resize();

    let visible = true;
    const intersectionObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    intersectionObserver.observe(host);

    /* ----- loop ----- */
    const timer = new THREE.Timer();
    let sampledFrames = 0;
    let sampledTime = 0;
    const offset = new THREE.Vector3();
    const spherical = new THREE.Spherical();
    let nightMix = stateRef.current.night ? 1 : 0;
    let deskHeight = stateRef.current.standing ? STAND_HEIGHT : SIT_HEIGHT;
    let raf = 0;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible || document.hidden) return;
      timer.update();
      const rawDt = timer.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = timer.getElapsed();

      // Adaptive quality: if the first second runs slow, drop the AO pass and resolution.
      if (sampledFrames >= 0 && rawDt < 0.5) {
        sampledFrames += 1;
        if (sampledFrames > 20) sampledTime += rawDt;
        if (sampledFrames === 80) {
          if (sampledTime / 60 > 0.03) {
            ao.enabled = false;
            pixelRatio = Math.min(pixelRatio, 1.25);
            resize();
          }
          sampledFrames = -1;
        }
      }
      const state = stateRef.current;
      const ease = reducedMotion ? 1 : 1 - Math.exp(-dt * 3.2);

      // Desk height + chair pulled back while standing
      deskHeight += ((state.standing ? STAND_HEIGHT : SIT_HEIGHT) - deskHeight) * ease;
      desk.position.y = deskHeight;
      chair.position.z += ((state.standing ? 1.2 : 0.78) - chair.position.z) * ease;
      chair.rotation.y += ((state.standing ? 0.9 : 0.45) - chair.rotation.y) * ease;

      // Day <-> night
      nightMix += ((state.night ? 1 : 0) - nightMix) * ease;
      const m = nightMix;
      hemi.intensity = 0.3 - 0.285 * m;
      sun.intensity = 1.5 - 1.47 * m;
      sun.color.copy(daySun).lerp(nightSun, m);
      scene.environmentIntensity = 0.3 - 0.275 * m;
      scene.backgroundIntensity = 1 - 0.55 * m;
      screenGlow.intensity = 0.05 + 0.6 * m;
      caseLight.intensity = 0.03 + 0.4 * m;
      biasLight.intensity = 0.45 * m;
      ledLight.intensity = 0.05 + 0.55 * m;
      bloom.strength = 0.3 + 0.4 * m;

      rgbColor.setHSL(0.84 + Math.sin(elapsed * 0.4) * 0.06, 1, 0.62); // pink <-> purple
      rgb.color.copy(rgbColor).multiplyScalar(2.2);
      caseLight.color.copy(rgbColor);
      biasLight.color.copy(rgbColor);

      if (!reducedMotion) {
        spinners.forEach((rotor) => {
          rotor.rotation.y += dt * 9;
        });
        // Gentle idle sway once the visitor lets go.
        if (!flight && !interacting && performance.now() - lastInteraction > 2500) {
          offset.copy(camera.position).sub(controls.target);
          spherical.setFromVector3(offset);
          const goal = BASE_AZIMUTH + Math.sin(elapsed * 0.22) * 0.3;
          spherical.theta += (goal - spherical.theta) * Math.min(1, dt * 0.6);
          offset.setFromSpherical(spherical);
          camera.position.copy(controls.target).add(offset);
        }
      }

      // Camera dive toward the clicked object, then hand over to the page transition.
      if (flight) {
        flight.t = Math.min(1, flight.t + dt / 0.9);
        const k = flight.t * flight.t * (3 - 2 * flight.t);
        anchors[flight.key].getWorldPosition(anchorPosition);
        offset.copy(camera.position).sub(controls.target);
        controls.target.lerpVectors(flight.from, anchorPosition, k);
        offset.setLength(THREE.MathUtils.lerp(flight.distance, 2.4, k));
        camera.position.copy(controls.target).add(offset);
        camera.lookAt(controls.target);
        if (flight.t === 1) {
          const { key } = flight;
          flight = null; // the camera stays where it landed; the route change unmounts the scene
          onHotspotRef.current?.(key);
        }
      } else {
        controls.update();
      }

      // Pin each label to its object.
      const width = host.clientWidth;
      const height = host.clientHeight;
      anchorKeys.forEach((key) => {
        const label = labelRefs.current[key];
        if (!label) return;
        anchors[key].getWorldPosition(anchorPosition).project(camera);
        const x = (anchorPosition.x * 0.5 + 0.5) * width;
        const y = (-anchorPosition.y * 0.5 + 0.5) * height;
        label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });

      composer.render(dt);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      flyRef.current = null;
      delete host.dataset.flying;
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      controls.removeEventListener('start', onStart);
      controls.removeEventListener('end', onEnd);
      controls.dispose();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material: THREE.Material & { map?: THREE.Texture | null }) => {
          material.map?.dispose();
          material.dispose();
        });
      });
      ao.dispose();
      bloom.dispose();
      composer.dispose();
      (scene.background as THREE.Texture).dispose();
      timer.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return (
    <div ref={hostRef} className={styles.stage}>
      {hotspots?.map((hotspot) => (
        <button
          key={hotspot.key}
          ref={(element) => {
            labelRefs.current[hotspot.key] = element;
          }}
          type="button"
          className={LABEL_ON_LEFT[hotspot.key] ? `${styles.hotspot} ${styles.hotspotLeft}` : styles.hotspot}
          onClick={() => flyRef.current?.(hotspot.key)}
        >
          <span className={styles.hotspotDot} aria-hidden="true" />
          <span className={styles.hotspotLabel}>{hotspot.label}</span>
        </button>
      ))}
    </div>
  );
}
