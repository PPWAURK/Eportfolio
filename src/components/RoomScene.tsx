'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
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
const STAND_HEIGHT = 1.08;
const BASE_AZIMUTH = -0.78;
/** Long lens from far away: reads as an isometric diorama. */
const CAMERA_DISTANCE = 8.6;
/** World-space window (metres) the camera must always show, so the whole room fits any stage shape. */
const FRAME_HEIGHT = 4.0;
const FRAME_WIDTH = 4.1;

/** Labels that open to the left of their dot, so neighbours do not overlap. */
const LABEL_ON_LEFT: Partial<Record<RoomHotspotKey, boolean>> = { cv: true, contact: true };

type V3 = [number, number, number];
type Pt = [number, number];
type StdExtra = THREE.MeshStandardMaterialParameters & { /** Use the colour as given, without the clay lift. */ raw?: boolean };
type ClickAction = 'pc' | 'led' | 'screen';

interface ToyOptions {
  color: string;
  x?: number;
  scale?: number;
  ears?: 'none' | 'bunny' | 'bear' | 'cat' | 'horn' | 'leaf';
  outfit?: string;
  belly?: string;
  accent?: string;
  turn?: number;
}

/* ---------- procedural textures (no image files) ---------- */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function toTexture(canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function paint(width: number, height: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = makeCanvas(width, height);
  draw(canvas.getContext('2d')!, width, height);
  return toTexture(canvas);
}

/** Chair mesh: the holes are transparent. */
function chairMeshTexture() {
  const meshMap = paint(128, 128, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.strokeStyle = '#4a4b58';
    c.lineWidth = 6;
    for (let i = -h; i < w + h; i += 16) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke();
      c.beginPath(); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke();
    }
  });
  meshMap.wrapS = meshMap.wrapT = THREE.RepeatWrapping;
  meshMap.repeat.set(10, 12);
  return meshMap;
}

function glowTexture() {
  return paint(128, 128, (c, w, h) => {
    const gradient = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
  });
}

/* ----- main screen: fantasy top-down game / desktop wallpaper ----- */
const GAME_W = 960;
const GAME_H = 540;

function gameWorldCanvas() {
  const canvas = makeCanvas(GAME_W, GAME_H);
  const c = canvas.getContext('2d')!;
  const random = rng(42);
  const sea = c.createLinearGradient(0, 0, GAME_W, GAME_H);
  sea.addColorStop(0, '#0e6fa8');
  sea.addColorStop(1, '#0a4d86');
  c.fillStyle = sea;
  c.fillRect(0, 0, GAME_W, GAME_H);
  const island = (x: number, y: number, rx: number, ry: number, shore: string, grass: string) => {
    c.fillStyle = 'rgba(120,220,235,0.35)';
    c.beginPath(); c.ellipse(x, y, rx + 22, ry + 18, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = shore;
    c.beginPath(); c.ellipse(x, y, rx + 8, ry + 7, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = grass;
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
  };
  island(330, 290, 250, 170, '#e9d79a', '#58b34a');
  island(720, 170, 150, 100, '#e9d79a', '#6cc04f');
  island(790, 430, 110, 70, '#e9d79a', '#4da646');
  island(110, 90, 80, 55, '#f0e2b0', '#7ac85a');
  c.fillStyle = '#3f9a3c'; // darker meadows
  for (let i = 0; i < 26; i++) {
    c.globalAlpha = 0.5;
    c.beginPath();
    c.ellipse(140 + random() * 380, 170 + random() * 240, 18 + random() * 40, 12 + random() * 26, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  c.strokeStyle = '#d9b877'; // dirt road
  c.lineWidth = 12;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(120, 330);
  c.bezierCurveTo(230, 240, 330, 380, 430, 290);
  c.bezierCurveTo(520, 220, 600, 250, 700, 180);
  c.stroke();
  c.strokeStyle = '#8a5a2b'; // bridge
  c.lineWidth = 16;
  c.beginPath(); c.moveTo(560, 240); c.lineTo(610, 215); c.stroke();
  for (let i = 0; i < 70; i++) { // forest
    const x = 120 + random() * 430, y = 150 + random() * 280;
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.beginPath(); c.ellipse(x + 4, y + 7, 9, 4, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = ['#1f7a33', '#2b8f3c', '#176b2c'][i % 3];
    c.beginPath(); c.arc(x, y, 8 + random() * 5, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.beginPath(); c.arc(x - 3, y - 3, 3, 0, Math.PI * 2); c.fill();
  }
  const house = (x: number, y: number, roof: string) => {
    c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(x - 12, y + 6, 30, 8);
    c.fillStyle = '#f3e6c8'; c.fillRect(x - 13, y - 8, 26, 16);
    c.fillStyle = roof;
    c.beginPath(); c.moveTo(x - 17, y - 8); c.lineTo(x, y - 24); c.lineTo(x + 17, y - 8); c.fill();
  };
  house(690, 160, '#d9483b'); house(740, 190, '#e2a63a'); house(770, 140, '#b0452f'); house(300, 250, '#d9483b');
  c.fillStyle = '#b9bcc6'; c.fillRect(400, 300, 60, 44); // castle
  c.fillStyle = '#8f93a0';
  for (let i = 0; i < 4; i++) c.fillRect(398 + i * 17, 290, 11, 12);
  c.fillStyle = '#6a4bd0';
  c.beginPath(); c.moveTo(418, 290); c.lineTo(430, 262); c.lineTo(442, 290); c.fill();
  c.fillStyle = '#3a3340'; c.fillRect(424, 324, 12, 20);
  const hero = (x: number, y: number, color: string) => {
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(x, y + 9, 8, 3, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = color; c.fillRect(x - 5, y - 4, 10, 12);
    c.fillStyle = '#ffd9b0'; c.beginPath(); c.arc(x, y - 9, 6, 0, Math.PI * 2); c.fill();
  };
  hero(360, 335, '#e23f6b'); hero(382, 342, '#3f8de2'); hero(340, 348, '#f2c230');
  // HUD
  c.fillStyle = 'rgba(10,14,28,0.72)';
  c.fillRect(16, 14, 220, 54);
  c.fillRect(GAME_W - 136, 14, 120, 120);
  c.fillRect(GAME_W / 2 - 170, GAME_H - 62, 340, 48);
  c.fillStyle = '#e84a5f'; c.fillRect(70, 26, 150, 10);
  c.fillStyle = '#3fa7e8'; c.fillRect(70, 44, 112, 10);
  c.fillStyle = '#ffd9b0'; c.beginPath(); c.arc(42, 41, 18, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2d8a3a'; c.fillRect(GAME_W - 128, 22, 104, 104);
  c.fillStyle = '#1a6fa8'; c.fillRect(GAME_W - 128, 22, 40, 104);
  c.fillStyle = '#fff'; c.beginPath(); c.arc(GAME_W - 70, 76, 4, 0, Math.PI * 2); c.fill();
  ['#e84a5f', '#f2c230', '#3fa7e8', '#7bd389', '#b27be8', '#f08a3c'].forEach((color, i) => {
    c.fillStyle = color;
    c.fillRect(GAME_W / 2 - 158 + i * 54, GAME_H - 54, 38, 32);
  });
  return canvas;
}

function wallpaperCanvas() {
  const canvas = makeCanvas(GAME_W, GAME_H);
  const c = canvas.getContext('2d')!;
  const sky = c.createLinearGradient(0, 0, 0, GAME_H);
  sky.addColorStop(0, '#1c2350');
  sky.addColorStop(0.55, '#c0567a');
  sky.addColorStop(1, '#f5b06a');
  c.fillStyle = sky;
  c.fillRect(0, 0, GAME_W, GAME_H);
  c.fillStyle = '#ffe9c2';
  c.beginPath(); c.arc(660, 300, 54, 0, Math.PI * 2); c.fill();
  const random = rng(9);
  ['#5b3a6e', '#3d2a57', '#231a3a'].forEach((color, layer) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, GAME_H);
    for (let x = 0; x <= GAME_W; x += 40) {
      c.lineTo(x, 320 + layer * 55 - Math.abs(Math.sin(x * 0.006 * (layer + 1) + layer)) * (110 - layer * 28) - random() * 14);
    }
    c.lineTo(GAME_W, GAME_H);
    c.fill();
  });
  c.fillStyle = 'rgba(12,12,22,0.75)'; // dock + icons
  c.fillRect(GAME_W / 2 - 190, GAME_H - 52, 380, 40);
  ['#ff5f57', '#febc2e', '#28c840', '#3fa7e8', '#b27be8', '#f1ead9', '#ff3b1f'].forEach((color, i) => {
    c.fillStyle = color;
    c.fillRect(GAME_W / 2 - 176 + i * 52, GAME_H - 46, 28, 28);
  });
  c.fillStyle = 'rgba(12,12,22,0.6)';
  c.fillRect(0, 0, GAME_W, 22);
  return canvas;
}

/** Portrait screen: dark-mode masonry feed. */
function feedTexture() {
  return paint(540, 960, (c, w, h) => {
    const random = rng(21);
    c.fillStyle = '#0f1014';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#191b22';
    c.fillRect(0, 0, w, 56);
    c.fillStyle = '#ff3b1f';
    c.beginPath(); c.arc(30, 28, 11, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2a2d38';
    c.fillRect(60, 16, 300, 24);
    const palette = ['#e84a5f', '#3fa7e8', '#f2c230', '#7bd389', '#b27be8', '#f08a3c', '#4dd0c8'];
    const columns = [72, 72, 72];
    for (let i = 0; i < 24; i++) {
      const column = columns.indexOf(Math.min(...columns));
      const x = 12 + column * 176;
      const height = 90 + random() * 150;
      const y = columns[column];
      c.fillStyle = '#1a1c24';
      c.fillRect(x, y, 164, height + 44);
      const gradient = c.createLinearGradient(x, y, x + 164, y + height);
      gradient.addColorStop(0, palette[i % palette.length]);
      gradient.addColorStop(1, palette[(i + 3) % palette.length]);
      c.fillStyle = gradient;
      c.fillRect(x, y, 164, height);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.beginPath(); c.arc(x + 40 + random() * 80, y + height * 0.55, 22 + random() * 18, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#8b8f9c';
      c.fillRect(x + 8, y + height + 10, 110 + random() * 40, 8);
      c.fillStyle = '#4b4f5c';
      c.fillRect(x + 8, y + height + 26, 70, 6);
      columns[column] += height + 54;
    }
  });
}

/** Framed fantasy map. */
function mapTexture() {
  return paint(768, 512, (c, w, h) => {
    const random = rng(77);
    c.fillStyle = '#d9c292';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      c.fillStyle = random() < 0.5 ? '#8a6a34' : '#f3e2b8';
      c.globalAlpha = 0.07;
      c.fillRect(random() * w, random() * h, 3 + random() * 6, 3 + random() * 6);
    }
    c.globalAlpha = 1;
    const land = (cx: number, cy: number, radius: number, points: number, color: string) => {
      c.beginPath();
      for (let i = 0; i <= points; i++) {
        const angle = (i / points) * Math.PI * 2;
        const r = radius * (0.65 + random() * 0.55);
        const x = cx + Math.cos(angle) * r * 1.35, y = cy + Math.sin(angle) * r;
        if (i) c.lineTo(x, y); else c.moveTo(x, y);
      }
      c.closePath();
      c.fillStyle = color;
      c.fill();
      c.strokeStyle = '#5a4322';
      c.lineWidth = 2.5;
      c.stroke();
    };
    land(250, 250, 130, 22, '#b89a5c');
    land(540, 200, 95, 18, '#a98b50');
    land(560, 390, 60, 14, '#b89a5c');
    land(120, 420, 45, 12, '#a98b50');
    c.strokeStyle = '#5a4322';
    c.lineWidth = 2;
    for (let i = 0; i < 16; i++) { // mountains
      const x = 170 + random() * 190, y = 200 + random() * 90;
      c.beginPath(); c.moveTo(x - 12, y + 10); c.lineTo(x, y - 12); c.lineTo(x + 12, y + 10); c.stroke();
    }
    c.setLineDash([8, 7]);
    c.strokeStyle = '#8c2f1f';
    c.beginPath(); c.moveTo(300, 300); c.bezierCurveTo(400, 340, 450, 230, 540, 220); c.stroke();
    c.setLineDash([]);
    c.fillStyle = '#8c2f1f';
    c.font = 'bold 26px serif';
    c.fillText('✕', 532, 230);
    c.translate(660, 420); // compass rose
    c.strokeStyle = '#5a4322';
    c.beginPath(); c.arc(0, 0, 38, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(5, -10); c.lineTo(0, i % 2 ? -26 : -46); c.lineTo(-5, -10); c.closePath();
      c.fillStyle = i % 2 ? '#b89a5c' : '#5a4322';
      c.fill();
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#4a3518';
    c.font = 'italic 30px serif';
    c.fillText('Terra Incognita', 40, 56);
    c.strokeStyle = '#6b4f27';
    c.lineWidth = 6;
    c.strokeRect(10, 10, w - 20, h - 20);
  });
}

interface SketchTools {
  stroke: (points: Pt[], width?: number) => void;
  arc: (cx: number, cy: number, rx: number, ry: number, from: number, to: number, steps?: number) => Pt[];
  place: (points: Pt[], cx: number, cy: number, angle?: number, scale?: number) => Pt[];
  oval: (cx: number, cy: number, rx: number, ry: number, angle?: number) => Pt[];
  mirror: (points: Pt[]) => Pt[];
  both: (points: Pt[], width?: number) => void;
  hatch: (from: Pt, to: Pt, count: number, dx: number, dy: number) => void;
}

/** Pencil sketch on paper. */
function sketchTexture(draw: (tools: SketchTools) => void) {
  const SCALE = 1.5, w = 420, h = 560; // drawn in a 420x560 space, rendered sharper
  return paint(w * SCALE, h * SCALE, (c) => {
    c.scale(SCALE, SCALE);
    c.fillStyle = '#f7f5ee';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#35353b';
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const random = rng(5);
    // every stroke is drawn twice with a small offset, like searching pencil lines
    const stroke: SketchTools['stroke'] = (points, width = 2.3) => {
      for (let pass = 0; pass < 2; pass++) {
        c.globalAlpha = pass ? 0.32 : 0.88;
        c.lineWidth = width * (pass ? 0.65 : 1);
        c.beginPath();
        points.forEach(([x, y], index) => {
          const px = x + (random() - 0.5) * (pass ? 4.5 : 1.4), py = y + (random() - 0.5) * (pass ? 4.5 : 1.4);
          if (index) c.lineTo(px, py); else c.moveTo(px, py);
        });
        c.stroke();
      }
      c.globalAlpha = 1;
    };
    const arc: SketchTools['arc'] = (cx, cy, rx, ry, from, to, steps = 18) =>
      Array.from({ length: steps + 1 }, (_, index): Pt => {
        const a = from + ((to - from) * index) / steps;
        return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
      });
    const place: SketchTools['place'] = (points, cx, cy, angle = 0, scale = 1) =>
      points.map(([x, y]): Pt => [
        cx + (x * Math.cos(angle) - y * Math.sin(angle)) * scale,
        cy + (x * Math.sin(angle) + y * Math.cos(angle)) * scale,
      ]);
    const oval: SketchTools['oval'] = (cx, cy, rx, ry, angle = 0) => place(arc(0, 0, rx, ry, 0, Math.PI * 2, 24), cx, cy, angle);
    const mirror: SketchTools['mirror'] = (points) => points.map(([x, y]): Pt => [w - x, y]);
    const both: SketchTools['both'] = (points, width) => {
      stroke(points, width);
      stroke(mirror(points), width);
    };
    const hatch: SketchTools['hatch'] = (from, to, count, dx, dy) => {
      for (let index = 0; index < count; index++) {
        const x = from[0] + ((to[0] - from[0]) * index) / count, y = from[1] + ((to[1] - from[1]) * index) / count;
        stroke([[x, y], [x + dx, y + dy]], 1.1);
      }
    };
    draw({ stroke, arc, place, oval, mirror, both, hatch });
  });
}

// Fan sketch after Ultraman Nexus: blade crest, slanted almond eyes, winged chest core.
const heroSketchTexture = () => sketchTexture(({ stroke, arc, oval, both, hatch }) => {
  stroke(arc(210, 250, 100, 138, 0, Math.PI * 2, 28), 0.7); // construction oval
  stroke([[210, 30], [210, 400]], 0.7);
  both([[210, 118], [168, 128], [136, 162], [122, 210], [122, 262], [134, 312], [160, 352], [190, 378], [210, 386]], 2.8); // helmet
  both([[210, 38], [202, 90], [198, 150], [202, 215], [210, 240]], 2.8); // tall crest
  both([[200, 200], [162, 158], [138, 168]]); // brow panels
  both([[196, 178], [170, 146]], 1.4);
  both(oval(163, 250, 37, 21, 0.42), 3); // eyes, outer corners raised
  both(oval(163, 250, 28, 13, 0.42), 1.4);
  both([[140, 244], [186, 258]], 1);
  both([[150, 236], [176, 266]], 1);
  both([[196, 270], [188, 312], [194, 338]]); // cheek seams
  both([[210, 240], [205, 300], [210, 314]], 1.8); // nose ridge
  stroke([[188, 338], [232, 338]], 2.6); // mouth
  stroke([[194, 352], [226, 352]]);
  stroke([[196, 366], [210, 373], [224, 366]]);
  both([[122, 222], [100, 206], [97, 268], [112, 300], [126, 292]]); // ear fins
  both([[106, 226], [106, 282]], 1.2);
  both([[176, 384], [170, 432]]); // neck
  stroke([[173, 404], [247, 404]], 1.4);
  stroke([[172, 418], [248, 418]], 1.4);
  both([[170, 432], [112, 452], [54, 498], [32, 556]], 2.6); // shoulders
  both([[112, 452], [72, 448], [42, 478], [54, 498]]); // shoulder armour
  both([[66, 462], [84, 486]], 1.2);
  both([[210, 522], [152, 464], [88, 452], [138, 494], [196, 548], [210, 556]], 2.8); // winged chest core
  both([[150, 474], [196, 528]], 1.2);
  stroke([[210, 498], [198, 520], [210, 544], [222, 520], [210, 498]], 2.4); // core gem
  both([[96, 520], [140, 556]], 1.6); // body lines
  hatch([128, 286], [150, 340], 8, 16, -12); // shading
  hatch([262, 300], [282, 340], 5, 14, -10);
  hatch([58, 510], [100, 548], 6, 14, -10);
});

// Fan sketch after Jett (Valorant): swept white hair, spiky ponytail, hooded jacket, floating kunai.
const agentSketchTexture = () => sketchTexture(({ stroke, arc, place, oval, both, hatch }) => {
  stroke(arc(212, 230, 78, 112, 0, Math.PI * 2, 28), 0.7); // construction oval
  stroke([[146, 196], [146, 262], [160, 306], [188, 340], [212, 352], [238, 338], [264, 304], [276, 258], [278, 196]], 2.6); // face
  stroke([[108, 214], [104, 160], [130, 112], [176, 84], [226, 78], [272, 96], [306, 136], [318, 192]], 2.8); // hair mass
  // fringe swept from the parting on the right
  stroke([[262, 104], [214, 122], [170, 160], [146, 214], [138, 262]], 2.6);
  stroke([[262, 104], [226, 140], [196, 186], [188, 226]]);
  stroke([[262, 104], [248, 150], [236, 196], [240, 222]]);
  stroke([[262, 104], [288, 140], [296, 196], [286, 250]], 2.6);
  stroke([[138, 262], [150, 236], [160, 262], [172, 228], [188, 226]]); // strand tips
  stroke([[240, 222], [252, 200], [262, 236], [274, 206], [286, 250]]);
  stroke([[108, 214], [110, 250], [122, 284], [136, 302], [138, 262]]); // short side locks
  stroke([[318, 192], [314, 240], [300, 282], [288, 298], [286, 250]]);
  stroke([[104, 160], [84, 150], [106, 186]], 1.8); // wind-blown tufts
  stroke([[130, 112], [112, 92], [140, 104]], 1.8);
  stroke([[176, 92], [200, 128]], 1.2);
  stroke([[228, 86], [236, 120]], 1.2);
  // spiky ponytail
  stroke(oval(294, 104, 10, 7, 0.5), 2);
  stroke([[290, 96], [326, 44], [380, 30], [354, 72], [402, 76], [370, 108], [404, 140], [356, 136], [366, 180], [322, 152], [304, 118]], 2.8);
  stroke([[306, 96], [350, 70]], 1.2);
  stroke([[312, 112], [362, 122]], 1.2);
  // eyes: sharp upper lids, confident brows
  both([[156, 262], [168, 252], [190, 252], [202, 262]], 3.2);
  both([[156, 262], [149, 255]], 2.4);
  both([[166, 278], [194, 278]], 1.2);
  both(arc(180, 264, 10, 12, -0.3, Math.PI + 0.3), 2);
  both(oval(180, 266, 4, 5), 2.6);
  both([[154, 236], [198, 245]], 2.8);
  stroke([[208, 296], [204, 305], [211, 309]], 1.6); // nose
  stroke([[194, 324], [212, 328], [232, 318]], 2.2); // smirk
  stroke([[206, 337], [221, 336]], 1.2);
  stroke([[190, 346], [188, 392]]); // neck
  stroke([[236, 342], [238, 392]]);
  stroke([[188, 380], [212, 391], [238, 380]]); // bodysuit collar
  // hooded cropped jacket
  both([[188, 392], [150, 372], [116, 392], [100, 440]], 2.6);
  both([[150, 372], [170, 420], [196, 450]]);
  both([[100, 440], [56, 470], [34, 556]], 2.6);
  stroke(arc(74, 488, 34, 28, Math.PI, Math.PI * 2), 2.4); // shoulder guard
  stroke([[40, 488], [108, 488]]);
  stroke(oval(74, 474, 4, 4), 1.4);
  stroke([[116, 470], [212, 520], [308, 470]], 2.4); // chest harness
  stroke([[200, 510], [224, 510], [224, 532], [200, 532], [200, 510]]);
  stroke([[212, 450], [212, 510]], 1.4);
  stroke([[212, 532], [212, 556]], 1.4);
  // floating throwing knives and wind
  const kunai = (cx: number, cy: number, angle: number, scale: number) => {
    stroke(place([[0, -34], [9, -4], [0, 10], [-9, -4], [0, -34]], cx, cy, angle, scale), 2.2);
    stroke(place([[0, -34], [0, 10]], cx, cy, angle, scale), 1);
    stroke(place([[0, 10], [0, 30]], cx, cy, angle, scale), 2.6);
    stroke(place(arc(0, 38, 7, 7, 0, Math.PI * 2, 12), cx, cy, angle, scale), 1.8);
  };
  kunai(56, 150, -0.5, 1.25);
  kunai(372, 262, 0.6, 1.1);
  kunai(356, 372, 1.0, 0.9);
  stroke(arc(70, 300, 42, 16, Math.PI * 0.1, Math.PI * 1.25), 1.2);
  stroke(arc(64, 318, 28, 10, Math.PI * 0.2, Math.PI * 1.2), 1);
  stroke(arc(356, 168, 34, 13, -Math.PI * 0.9, Math.PI * 0.2), 1.2);
  hatch([148, 286], [170, 326], 6, 12, -10); // cheek shading
  hatch([120, 400], [150, 440], 6, 14, -10);
});

const matLabelTexture = () => paint(256, 64, (c, w, h) => {
  c.clearRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.font = '700 26px "Helvetica Neue", Arial, sans-serif';
  c.fillText('WSH · STUDIO', 8, 30);
  c.font = '400 14px "Helvetica Neue", Arial, sans-serif';
  c.fillText('code × photo — est. 2026', 8, 52);
});
const dinerSignTexture = () => paint(128, 64, (c, w, h) => {
  c.fillStyle = '#f7c81e';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#c1281b';
  c.font = '900 40px Arial, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('DINER', w / 2, h / 2 + 2);
});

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
      // Transparent canvas: the page behind it is the backdrop, so the room sits on the site's own paper colour.
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      return; // WebGL unavailable: leave the stage empty.
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lowPower = window.matchMedia('(pointer: coarse)').matches;
    let pixelRatio = Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.className = styles.canvas;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
    const target = new THREE.Vector3(0, 0.68, 0.34);
    camera.position.setFromSpherical(new THREE.Spherical(CAMERA_DISTANCE, 1.02, BASE_AZIMUTH)).add(target);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.enableZoom = false; // never hijack page scroll
    // keep the camera on the open side of the room so the walls are never seen from behind
    controls.minAzimuthAngle = -1.38;
    controls.maxAzimuthAngle = 0.18;
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = 1.48;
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
        at?: V3,
      ) => {
        if (at) controls.target.set(...at);
        camera.position.setFromSpherical(new THREE.Spherical(distance, polar, azimuth)).add(controls.target);
        lastInteraction = Infinity; // pause the idle sway
      };
    }

    /* ================= helpers ================= */
    // Clay look: every colour is lifted and softened (no true blacks), everything is matte and non-metallic.
    const hsl = { h: 0, s: 0, l: 0 };
    const clayTone = (color: THREE.ColorRepresentation) => {
      const tone = new THREE.Color(color);
      tone.getHSL(hsl, THREE.SRGBColorSpace);
      const neutral = hsl.s < 0.12;
      const dark = hsl.l < 0.5;
      const hue = neutral ? (dark ? 0.67 : 0.1) : hsl.h; // greys lean cool when dark, warm when light
      const saturation = neutral ? (dark ? 0.1 : 0.32) : hsl.s * 0.8;
      return tone.setHSL(hue, saturation, 0.23 + hsl.l * 0.71, THREE.SRGBColorSpace);
    };
    const sharedMaterials = new Map<string, THREE.MeshStandardMaterial>();
    const std = (color: THREE.ColorRepresentation, roughness = 0.7, metalness = 0, extra: StdExtra = {}) => {
      const { raw, ...rest } = extra;
      const shareKey = Object.keys(extra).length === 0 && typeof color === 'string' ? `${color}/${roughness}/${metalness}` : null;
      const shared = shareKey ? sharedMaterials.get(shareKey) : undefined;
      if (shared) return shared;
      const material = new THREE.MeshStandardMaterial({
        color: raw || rest.map ? color : clayTone(color),
        roughness: Math.max(roughness, 0.62),
        metalness: Math.min(metalness, 0.04),
        ...rest,
      });
      if (shareKey) sharedMaterials.set(shareKey, material);
      return material;
    };
    const add = <T extends THREE.Object3D>(object: T, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
      object.position.set(x, y, z);
      parent.add(object);
      return object;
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
      const object = new THREE.Mesh(geometry, material);
      object.castShadow = shadow;
      object.receiveShadow = true;
      return add(object, parent, x, y, z);
    };
    // Every box is soft-edged: thin parts get fully rounded rims, big parts a 2 cm bevel.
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
    ) =>
      mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(0.02, Math.min(w, h, d) * 0.42)), material, parent, x, y, z, shadow);
    const rbox = (
      w: number,
      h: number,
      d: number,
      radius: number,
      material: THREE.Material,
      parent: THREE.Object3D,
      x = 0,
      y = 0,
      z = 0,
      shadow = true,
    ) =>
      mesh(
        new RoundedBoxGeometry(w, h, d, 4, Math.min(Math.max(radius * 1.8, 0.008), Math.min(w, h, d) * 0.45)),
        material,
        parent,
        x,
        y,
        z,
        shadow,
      );
    const cyl = (
      rTop: number,
      rBottom: number,
      h: number,
      material: THREE.Material,
      parent: THREE.Object3D,
      x = 0,
      y = 0,
      z = 0,
      segments = 24,
    ) => mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), material, parent, x, y, z);
    const ball = (radius: number, material: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) =>
      mesh(new THREE.SphereGeometry(radius, 24, 18), material, parent, x, y, z);
    const UP = new THREE.Vector3(0, 1, 0);
    const rod = (from: V3, to: V3, radius: number, material: THREE.Material, parent: THREE.Object3D) => {
      const a = new THREE.Vector3(...from);
      const b = new THREE.Vector3(...to);
      const direction = b.clone().sub(a);
      const object = mesh(new THREE.CylinderGeometry(radius, radius, direction.length(), 10), material, parent);
      object.position.copy(a).add(b).multiplyScalar(0.5);
      object.quaternion.setFromUnitVectors(UP, direction.normalize());
      return object;
    };
    const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => add(new THREE.Group(), parent, x, y, z);

    /* ================= live textures: main screen + desk clock ================= */
    const meshMap = chairMeshTexture();
    const glowMap = glowTexture();
    const gameBase = gameWorldCanvas();
    const wallpaperBase = wallpaperCanvas();
    const screenCanvas = makeCanvas(GAME_W, GAME_H);
    const screenContext = screenCanvas.getContext('2d')!;
    const screenMap = toTexture(screenCanvas);
    const sparkles = Array.from({ length: 36 }, (_, i) => ({ x: (i * 97) % GAME_W, y: (i * 53) % GAME_H, phase: i * 1.7 }));
    let screenMode: 'game' | 'desktop' = 'game';
    const drawMainScreen = (time: number) => {
      const c = screenContext;
      if (screenMode === 'desktop') {
        c.drawImage(wallpaperBase, 0, 0);
        const now = new Date();
        c.fillStyle = '#f1ead9';
        c.font = '600 14px sans-serif';
        c.textAlign = 'right';
        c.fillText(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, GAME_W - 12, 16);
        c.textAlign = 'left';
        c.fillText('Finder   File   Edit   View', 14, 16);
      } else {
        c.drawImage(gameBase, 0, 0);
        c.strokeStyle = 'rgba(255,255,255,0.3)'; // water ripples
        c.lineWidth = 2;
        for (let i = 0; i < 16; i++) {
          const x = ((i * 137 + time * 14) % (GAME_W + 80)) - 40;
          const y = 30 + ((i * 89) % (GAME_H - 60));
          const wave = Math.sin(time * 1.6 + i) * 3;
          if (y > 120 && y < 470 && x > 70 && x < 600) continue; // skip the big island
          c.beginPath(); c.moveTo(x, y + wave); c.quadraticCurveTo(x + 12, y - 5 + wave, x + 24, y + wave); c.stroke();
        }
        sparkles.forEach((sparkle, i) => { // drifting magic motes
          const x = (sparkle.x + time * (8 + (i % 5) * 3)) % GAME_W;
          const y = (sparkle.y - time * (6 + (i % 4) * 2) + GAME_H * 10) % GAME_H;
          c.globalAlpha = 0.35 + 0.45 * Math.sin(time * 3 + sparkle.phase);
          c.fillStyle = i % 3 ? '#fff6c2' : '#b8f0ff';
          c.fillRect(x, y, 3, 3);
        });
        c.globalAlpha = 0.25 + 0.2 * Math.sin(time * 2.4); // castle aura
        c.fillStyle = '#c9a0ff';
        c.beginPath(); c.arc(430, 300, 46 + Math.sin(time * 2.4) * 4, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 1;
      }
      screenMap.needsUpdate = true;
    };

    const clockCanvas = makeCanvas(320, 128);
    const clockMap = toTexture(clockCanvas);
    const drawClock = (now: Date) => {
      const c = clockCanvas.getContext('2d')!;
      c.fillStyle = '#050506';
      c.fillRect(0, 0, 320, 128);
      c.fillStyle = '#ffffff';
      c.font = '700 96px "Helvetica Neue", Arial, sans-serif';
      c.textBaseline = 'middle';
      c.textAlign = 'right';
      c.fillText(String(now.getHours()).padStart(2, '0'), 146, 68);
      c.textAlign = 'left';
      c.fillText(String(now.getMinutes()).padStart(2, '0'), 174, 68);
      if (now.getSeconds() % 2 === 0) { // colon blinks once a second
        c.fillRect(154, 42, 12, 12);
        c.fillRect(154, 80, 12, 12);
      }
      clockMap.needsUpdate = true;
    };

    const mapArt = mapTexture();
    const feedMap = feedTexture();
    const heroSketch = heroSketchTexture();
    const agentSketch = agentSketchTexture();
    const matLabel = matLabelTexture();
    const dinerSign = dinerSignTexture();

    /* ================= materials ================= */
    const walnut = std('#8b5639', 0.75, 0, { raw: true }); // walnut, as soft clay
    const walnutDark = std('#744630', 0.75, 0, { raw: true });
    const wallMat = std('#fbf5ea', 0.95, 0, { raw: true });
    const blackMetal = std('#17171a', 0.45, 0.6);
    const blackPlastic = std('#1c1c1f', 0.6);
    const whitePlastic = std('#f3f3f1', 0.45);
    const silver = std('#cfd3da', 0.5, 0, { raw: true }); // stays cool grey: the clay lift would turn it beige
    const bezel = std('#101012', 0.4);
    const fabricGrey = std('#6f6f7a', 0.95, 0, { raw: true });

    const rgbColor = new THREE.Color('#c9a0ff');
    const rgbMat = new THREE.MeshBasicMaterial({ color: rgbColor.clone() }); // fan rings, strips
    const ledMat = new THREE.MeshBasicMaterial({ color: '#ff2b20' });
    const mainScreenMat = new THREE.MeshBasicMaterial({ map: screenMap });
    const feedScreenMat = new THREE.MeshBasicMaterial({ map: feedMap });
    const clockMat = new THREE.MeshBasicMaterial({ map: clockMap });
    const matEdge = new THREE.MeshBasicMaterial({ color: '#5a3cff' });
    // Tinted pane rather than true transmission: no extra render pass, and it reads as soft plastic.
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#eef4ff',
      roughness: 0.12,
      metalness: 0,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bladeMat = std('#f4f4f8', 0.35, 0, { transparent: true, opacity: 0.55 });

    /* ================= room shell ================= */
    const WALL_Z = -0.72, WALL_X = 1.26, FLOOR_X0 = -1.3, FLOOR_Z1 = 1.45, WALL_H = 2.05;
    const roomWidth = WALL_X - FLOOR_X0, roomDepth = FLOOR_Z1 - WALL_Z;
    const floor = box(roomWidth + 0.08, 0.08, roomDepth + 0.08, std('#8d8a90', 0.95, 0, { raw: true }), scene,
      (WALL_X + FLOOR_X0) / 2 + 0.04, -0.04, (FLOOR_Z1 + WALL_Z) / 2 - 0.04, false);
    floor.receiveShadow = true;
    box(roomWidth + 0.08, WALL_H, 0.08, wallMat, scene, (WALL_X + FLOOR_X0) / 2 + 0.04, WALL_H / 2, WALL_Z - 0.04);
    box(0.08, WALL_H, roomDepth, wallMat, scene, WALL_X + 0.04, WALL_H / 2, (FLOOR_Z1 + WALL_Z) / 2);
    const skirting = std('#e4e1d8', 0.7);
    box(roomWidth, 0.07, 0.012, skirting, scene, (WALL_X + FLOOR_X0) / 2, 0.035, WALL_Z + 0.006, false);
    box(0.012, 0.07, roomDepth, skirting, scene, WALL_X - 0.006, 0.035, (FLOOR_Z1 + WALL_Z) / 2, false);
    // wall socket + switch
    rbox(0.008, 0.085, 0.085, 0.003, whitePlastic, scene, WALL_X - 0.004, 0.32, 1.12, false);
    rbox(0.085, 0.085, 0.008, 0.003, whitePlastic, scene, -1.12, 1.25, WALL_Z + 0.004, false);

    /* ================= sit / stand desk ================= */
    const DESK_W = 1.8, DESK_D = 0.72, DESK_X = -0.22, DESK_Z = -0.33;
    const desk = group(scene, DESK_X, SIT_HEIGHT, DESK_Z); // origin = centre of the desktop surface; rides up and down
    rbox(DESK_W, 0.03, DESK_D, 0.006, walnut, desk, 0, -0.015, 0);
    box(DESK_W - 0.2, 0.04, 0.05, blackMetal, desk, 0, -0.05, 0.05);
    const legInner = std('#26262a', 0.4, 0.7);
    [-1, 1].forEach((side) => {
      const x = side * (DESK_W / 2 - 0.16);
      box(0.05, 0.03, DESK_D - 0.12, blackMetal, desk, x, -0.045, 0);
      box(0.062, 0.64, 0.038, legInner, desk, x, -0.38, 0.02); // inner column rides with the top
      box(0.09, 0.6, 0.06, blackMetal, scene, DESK_X + x, 0.33, DESK_Z + 0.02); // outer column stays on the floor
      rbox(0.075, 0.03, DESK_D - 0.04, 0.008, blackMetal, scene, DESK_X + x, 0.015, DESK_Z);
    });
    rbox(0.11, 0.022, 0.03, 0.004, blackPlastic, desk, 0.5, -0.045, DESK_D / 2 - 0.02); // height controller
    box(0.9, 0.06, 0.12, blackMetal, desk, 0, -0.12, -DESK_D / 2 + 0.1); // cable tray

    // oversized desk mat with a faint glowing edge
    const MAT_W = 1.0, MAT_D = 0.44, MAT_X = -0.18, MAT_Z = 0.11;
    box(MAT_W + 0.008, 0.002, MAT_D + 0.008, matEdge, desk, MAT_X, 0.0012, MAT_Z, false);
    rbox(MAT_W, 0.004, MAT_D, 0.0015, std('#111113', 0.92), desk, MAT_X, 0.003, MAT_Z, false);
    const label = mesh(new THREE.PlaneGeometry(0.15, 0.0375),
      new THREE.MeshBasicMaterial({ map: matLabel, transparent: true, depthWrite: false }), desk,
      MAT_X + MAT_W / 2 - 0.1, 0.0056, MAT_Z + MAT_D / 2 - 0.04, false);
    label.rotation.x = -Math.PI / 2;

    // compact 75% keyboard
    const keyboard = group(desk, -0.26, 0.005, 0.16);
    keyboard.rotation.y = 0.08;
    box(0.326, 0.003, 0.122, rgbMat, keyboard, 0, 0.001, 0, false); // underglow
    rbox(0.32, 0.016, 0.116, 0.005, std('#2a2a2e', 0.5), keyboard, 0, 0.01, 0);
    {
      const rows = 5, columns = 15, pitch = 0.0198;
      const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(0.0168, 0.008, 0.0168, 2, 0.002), std('#ffffff', 0.55), rows * columns);
      const dummy = new THREE.Object3D();
      const tones = ['#3a3a40', '#3a3a40', '#55555d', '#e9e6dd', '#ff3b1f'];
      const random = rng(11);
      let index = 0;
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++) {
          if (row === rows - 1 && column > 3 && column < 10) continue; // space bar gap
          dummy.position.set((column - (columns - 1) / 2) * pitch, 0.022, (row - (rows - 1) / 2) * pitch);
          dummy.updateMatrix();
          keys.setMatrixAt(index, dummy.matrix);
          const accent = (row === 0 && column === 0) || (row === 2 && column === columns - 1);
          keys.setColorAt(index, new THREE.Color(accent ? tones[4] : random() < 0.18 ? tones[3] : tones[row % 3]));
          index++;
        }
      }
      keys.count = index;
      keys.castShadow = true;
      keyboard.add(keys);
      rbox(6 * pitch - 0.003, 0.008, 0.0168, 0.002, std('#55555d', 0.55), keyboard, 2.5 * pitch - (columns - 1) / 2 * pitch + 4 * pitch, 0.022, 2 * pitch);
    }
    // mouse
    const mouse = group(desk, 0.05, 0.005, 0.2);
    const mouseBody = ball(0.03, blackPlastic, mouse, 0, 0.014, 0);
    mouseBody.scale.set(1, 0.6, 1.75);
    cyl(0.004, 0.004, 0.008, std('#444448', 0.4), mouse, 0, 0.03, -0.022, 12).rotation.z = Math.PI / 2;

    /* ----- monitors on arms ----- */
    const SCREEN_Z = -0.2;
    function monitor(
      parent: THREE.Object3D,
      x: number,
      y: number,
      z: number,
      width: number,
      height: number,
      material: THREE.Material,
      yaw: number,
    ) {
      const screen = group(parent, x, y, z);
      screen.rotation.y = yaw;
      rbox(width + 0.044, height + 0.044, 0.04, 0.012, bezel, screen, 0, 0, 0);
      mesh(new THREE.PlaneGeometry(width, height), material, screen, 0, 0, 0.0204, false);
      rbox(0.1, 0.1, 0.03, 0.006, blackPlastic, screen, 0, 0, -0.022);
      return screen;
    }
    const mainScreen = monitor(desk, 0.06, 0.41, SCREEN_Z, 0.62, 0.35, mainScreenMat, 0);
    const sideScreen = monitor(desk, -0.5, 0.38, SCREEN_Z + 0.06, 0.32, 0.57, feedScreenMat, 0.38);
    function arm(baseX: number, target: THREE.Vector3) {
      const baseZ = -DESK_D / 2 + 0.05;
      box(0.07, 0.012, 0.09, blackMetal, desk, baseX, 0.006, baseZ);
      cyl(0.018, 0.018, 0.34, blackMetal, desk, baseX, 0.17, baseZ, 16);
      const top: V3 = [baseX, 0.32, baseZ];
      const elbow: V3 = [(baseX + target.x) / 2, 0.44, baseZ + 0.02];
      rod(top, elbow, 0.014, blackMetal, desk);
      rod(elbow, [target.x, target.y, target.z - 0.03], 0.014, blackMetal, desk);
      ball(0.02, blackMetal, desk, ...elbow);
    }
    arm(0.4, mainScreen.position);
    arm(-0.76, sideScreen.position);
    // monitor light bar + webcam
    cyl(0.012, 0.012, 0.42, blackMetal, mainScreen, 0, 0.212, 0.02, 14).rotation.z = Math.PI / 2;
    box(0.4, 0.003, 0.008, new THREE.MeshBasicMaterial({ color: '#fff1d6' }), mainScreen, 0, 0.201, 0.03, false);
    rbox(0.05, 0.024, 0.026, 0.006, blackPlastic, mainScreen, 0, 0.238, 0.0);

    /* ----- desk riser under the main screen: the silver mini PC and the clock are tucked below ----- */
    const RISER_W = 0.6, RISER_D = 0.22, RISER_H = 0.108, RISER_X = 0.04, RISER_Z = SCREEN_Z - 0.025;
    rbox(RISER_W, 0.022, RISER_D, 0.008, blackPlastic, desk, RISER_X, RISER_H - 0.011, RISER_Z);
    [-1, 1].forEach((side) => {
      rbox(0.022, RISER_H - 0.02, RISER_D - 0.02, 0.006, blackPlastic, desk, RISER_X + side * (RISER_W / 2 - 0.022), (RISER_H - 0.02) / 2, RISER_Z);
    });
    // Mac-mini-style PC: rounded silver slab on a dark foot, status light and ports on the front
    const mini = group(desk, RISER_X - 0.13, 0, RISER_Z + 0.012);
    cyl(0.078, 0.078, 0.006, blackPlastic, mini, 0, 0.003, 0, 32);
    rbox(0.19, 0.04, 0.19, 0.02, silver, mini, 0, 0.025, 0);
    const miniTop = mesh(new THREE.CircleGeometry(0.02, 24), std('#b4b9c2', 0.7, 0, { raw: true }), mini, 0, 0.0452, 0, false);
    miniTop.rotation.x = -Math.PI / 2;
    box(0.006, 0.006, 0.002, new THREE.MeshBasicMaterial({ color: '#ffffff' }), mini, 0.07, 0.024, 0.0955, false);
    [-0.07, -0.046].forEach((x) => box(0.014, 0.006, 0.002, std('#2a2a30', 0.6), mini, x, 0.024, 0.0955, false));
    const clock = group(desk, RISER_X + 0.15, 0, RISER_Z + 0.075);
    clock.rotation.y = -0.08;
    rbox(0.15, 0.062, 0.04, 0.006, blackPlastic, clock, 0, 0.031, 0);
    mesh(new THREE.PlaneGeometry(0.14, 0.052), clockMat, clock, 0, 0.031, 0.0206, false);
    // console dock between the riser and the PC case
    const dock = group(desk, 0.465, 0, SCREEN_Z + 0.03);
    dock.rotation.y = -0.2;
    rbox(0.175, 0.1, 0.05, 0.01, std('#202024', 0.55), dock, 0, 0.05, 0);
    rbox(0.165, 0.098, 0.012, 0.004, std('#0b0b0d', 0.25), dock, 0, 0.076, 0.004);
    rbox(0.034, 0.098, 0.014, 0.006, std('#2fb8d6', 0.5), dock, -0.1, 0.076, 0.004);
    rbox(0.034, 0.098, 0.014, 0.006, std('#ef4a4a', 0.5), dock, 0.1, 0.076, 0.004);

    /* ================= white panoramic PC case ================= */
    const CASE_W = 0.25, CASE_H = 0.46, CASE_D = 0.44;
    const pc = group(desk, 0.72, 0, -0.1);
    const pcShell = std('#f4f4f2', 0.35);
    rbox(CASE_W, 0.03, CASE_D, 0.008, pcShell, pc, 0, 0.015, 0);
    rbox(CASE_W, 0.03, CASE_D, 0.008, pcShell, pc, 0, CASE_H - 0.015, 0);
    box(0.014, CASE_H - 0.06, CASE_D, pcShell, pc, CASE_W / 2 - 0.007, CASE_H / 2, 0); // solid right side
    box(CASE_W, CASE_H - 0.06, 0.014, pcShell, pc, 0, CASE_H / 2, -CASE_D / 2 + 0.007); // solid rear
    box(0.012, CASE_H - 0.06, 0.012, pcShell, pc, -CASE_W / 2 + 0.006, CASE_H / 2, CASE_D / 2 - 0.006); // corner pillar
    // glass: front (+z) and left (-x) panels
    mesh(new THREE.PlaneGeometry(CASE_W - 0.012, CASE_H - 0.06), glass, pc, 0.006, CASE_H / 2, CASE_D / 2 - 0.002, false);
    const sideGlass = mesh(new THREE.PlaneGeometry(CASE_D - 0.012, CASE_H - 0.06), glass, pc, -CASE_W / 2 + 0.002, CASE_H / 2, -0.006, false);
    sideGlass.rotation.y = -Math.PI / 2;
    // internals
    const pcb = std('#18181c', 0.6);
    box(0.006, 0.32, 0.3, pcb, pc, CASE_W / 2 - 0.02, 0.25, -0.04); // motherboard
    box(0.012, 0.05, 0.05, std('#2a2a30', 0.4, 0.5), pc, CASE_W / 2 - 0.03, 0.34, -0.14);
    for (let i = 0; i < 4; i++) { // RAM with RGB tops
      box(0.03, 0.12, 0.006, std('#101014', 0.4), pc, CASE_W / 2 - 0.04, 0.3, 0.02 + i * 0.012);
      box(0.006, 0.12, 0.007, rgbMat, pc, CASE_W / 2 - 0.057, 0.3, 0.02 + i * 0.012, false);
    }
    // AIO pump + tubes
    const pump = cyl(0.036, 0.036, 0.03, std('#f2f2f0', 0.3), pc, CASE_W / 2 - 0.045, 0.3, -0.07, 28);
    pump.rotation.z = Math.PI / 2;
    const pumpRing = mesh(new THREE.TorusGeometry(0.03, 0.004, 8, 32), rgbMat, pc, CASE_W / 2 - 0.062, 0.3, -0.07, false);
    pumpRing.rotation.y = Math.PI / 2;
    [-0.012, 0.012].forEach((offset) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(CASE_W / 2 - 0.06, 0.31 + offset, -0.07),
        new THREE.Vector3(-0.02, 0.36 + offset, -0.03),
        new THREE.Vector3(-0.03, 0.41, 0.05 + offset),
        new THREE.Vector3(0.0, 0.425, 0.1 + offset),
      ]);
      mesh(new THREE.TubeGeometry(curve, 24, 0.007, 8), std('#eeeeee', 0.45), pc);
    });
    // graphics card
    const gpu = group(pc, 0.0, 0.17, -0.04);
    rbox(0.14, 0.05, 0.3, 0.008, std('#f0f0ee', 0.35), gpu, 0, 0, 0);
    box(0.142, 0.006, 0.26, rgbMat, gpu, 0, 0.027, 0, false);
    box(0.11, 0.006, 0.26, std('#1b1b1f', 0.4, 0.4), gpu, 0, -0.027, 0);
    [-0.08, 0.08].forEach((z) => cyl(0.04, 0.04, 0.004, std('#2a2a2e', 0.5), gpu, 0, -0.031, z, 24));
    rod([0.05, 0.2, 0.1], [0.1, 0.28, 0.12], 0.006, std('#ececec', 0.5), pc); // GPU power cables
    rod([0.03, 0.2, 0.1], [0.1, 0.26, 0.14], 0.006, std('#ececec', 0.5), pc);

    const spinners: THREE.Object3D[] = [];
    function fan(x: number, y: number, z: number, rotation: V3) {
      const holder = group(pc, x, y, z);
      holder.rotation.set(...rotation);
      mesh(new THREE.TorusGeometry(0.052, 0.006, 8, 40), whitePlastic, holder, 0, 0, 0, false).rotation.x = Math.PI / 2;
      mesh(new THREE.TorusGeometry(0.044, 0.0035, 8, 40), rgbMat, holder, 0, 0.004, 0, false).rotation.x = Math.PI / 2;
      const rotor = group(holder, 0, 0, 0);
      cyl(0.014, 0.014, 0.012, whitePlastic, rotor, 0, 0, 0, 16);
      mesh(new THREE.CircleGeometry(0.01, 16), rgbMat, rotor, 0, 0.0065, 0, false).rotation.x = -Math.PI / 2;
      for (let i = 0; i < 7; i++) {
        const pivot = group(rotor, 0, 0, 0);
        pivot.rotation.y = (i / 7) * Math.PI * 2;
        const blade = box(0.03, 0.002, 0.016, bladeMat, pivot, 0.028, 0, 0, false);
        blade.rotation.x = 0.45;
      }
      spinners.push(rotor);
    }
    [-0.13, -0.02, 0.09].forEach((z) => fan(-0.01, 0.045, z + 0.02, [0, 0, 0])); // bottom intake
    [-0.13, -0.02, 0.09].forEach((z) => fan(-0.01, CASE_H - 0.045, z + 0.02, [Math.PI, 0, 0])); // top radiator
    [0.14, 0.26, 0.38].forEach((y) => fan(CASE_W / 2 - 0.03, y, 0.15, [0, 0, Math.PI / 2])); // side intake
    fan(0, 0.32, -CASE_D / 2 + 0.03, [Math.PI / 2, 0, 0]); // rear exhaust
    box(0.2, 0.02, 0.34, std('#1a1a1d', 0.6), pc, -0.01, CASE_H - 0.07, 0.0); // radiator block

    // brick-built diner on top of the case
    const diner = group(pc, 0.0, CASE_H, -0.02);
    const brickRed = std('#c7281c', 0.35), brickWhite = std('#f5f3ee', 0.35), brickYellow = std('#f7c81e', 0.35);
    box(0.2, 0.008, 0.2, std('#6aa84f', 0.4), diner, 0, 0.004, 0);
    box(0.13, 0.05, 0.11, brickRed, diner, -0.015, 0.033, -0.02);
    box(0.13, 0.012, 0.11, brickWhite, diner, -0.015, 0.064, -0.02);
    box(0.15, 0.012, 0.13, brickRed, diner, -0.015, 0.076, -0.02);
    box(0.08, 0.03, 0.002, std('#9ad5f5', 0.1, 0.2), diner, -0.03, 0.036, 0.0362);
    box(0.022, 0.04, 0.002, std('#5a3a22', 0.6), diner, 0.03, 0.028, 0.0362);
    mesh(new THREE.PlaneGeometry(0.07, 0.035), new THREE.MeshBasicMaterial({ map: dinerSign }), diner, -0.015, 0.105, 0.046, false);
    box(0.074, 0.039, 0.006, brickRed, diner, -0.015, 0.105, 0.042);
    cyl(0.004, 0.004, 0.13, brickWhite, diner, 0.075, 0.073, 0.06, 10); // sign pole with one big arch
    const arch = mesh(new THREE.TorusGeometry(0.024, 0.007, 10, 24, Math.PI), brickYellow, diner, 0.075, 0.138, 0.06);
    arch.scale.y = 1.5;
    {
      const studs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 10), std('#6aa84f', 0.4), 36);
      const dummy = new THREE.Object3D();
      let index = 0;
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
        const x = -0.088 + i * 0.022, z = -0.088 + j * 0.022;
        if (x > -0.09 && x < 0.06 && z > -0.085 && z < 0.045) continue; // under the building
        if (index >= 36) continue;
        dummy.position.set(x, 0.01, z);
        dummy.updateMatrix();
        studs.setMatrixAt(index++, dummy.matrix);
      }
      studs.count = index;
      diner.add(studs);
    }
    // tiny brick tree + car
    cyl(0.004, 0.004, 0.03, std('#6b4423', 0.6), diner, -0.08, 0.023, 0.075, 8);
    ball(0.016, std('#2f8f3a', 0.5), diner, -0.08, 0.046, 0.075);
    rbox(0.04, 0.014, 0.02, 0.004, brickYellow, diner, 0.01, 0.017, 0.08);
    rbox(0.02, 0.01, 0.018, 0.003, brickWhite, diner, 0.008, 0.029, 0.08);

    // headphones on a stand beside the case
    const phones = group(desk, 0.5, 0, 0.22);
    phones.rotation.y = -0.5;
    cyl(0.05, 0.055, 0.012, blackMetal, phones, 0, 0.006, 0, 28);
    cyl(0.008, 0.008, 0.25, blackMetal, phones, 0, 0.13, 0, 12);
    rbox(0.07, 0.014, 0.03, 0.006, blackMetal, phones, 0, 0.258, 0);
    const band = mesh(new THREE.TorusGeometry(0.075, 0.009, 10, 32, Math.PI), blackPlastic, phones, 0, 0.2, 0);
    [-1, 1].forEach((side) => {
      const cup = cyl(0.042, 0.042, 0.03, blackPlastic, phones, side * 0.078, 0.185, 0, 28);
      cup.rotation.z = Math.PI / 2;
      const pad = mesh(new THREE.TorusGeometry(0.034, 0.012, 10, 28), std('#111113', 0.9), phones, side * 0.062, 0.185, 0);
      pad.rotation.y = Math.PI / 2;
    });
    band.position.y = 0.19;

    /* ================= ergonomic mesh chair (faces -z) ================= */
    const chair = group(scene, -0.3, 0, 0.62);
    chair.rotation.y = 0.4;
    cyl(0.045, 0.05, 0.05, blackMetal, chair, 0, 0.1, 0, 20);
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const tip: V3 = [Math.cos(angle) * 0.3, 0.06, Math.sin(angle) * 0.3];
      rod([0, 0.1, 0], tip, 0.016, blackMetal, chair);
      ball(0.026, blackPlastic, chair, tip[0], 0.028, tip[2]);
    }
    cyl(0.022, 0.022, 0.26, silver, chair, 0, 0.25, 0, 16);
    cyl(0.03, 0.03, 0.12, blackMetal, chair, 0, 0.2, 0, 16);
    box(0.2, 0.04, 0.2, blackMetal, chair, 0, 0.4, 0);
    rod([0.1, 0.4, 0], [0.24, 0.39, 0.02], 0.006, blackMetal, chair); // adjustment lever
    rbox(0.5, 0.07, 0.48, 0.03, std('#1b1b1e', 0.95), chair, 0, 0.455, -0.01);
    const chairMesh = new THREE.MeshStandardMaterial({
      color: '#ffffff', map: meshMap, roughness: 0.95, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide,
    });
    const back = group(chair, 0, 0.5, 0.22);
    back.rotation.x = 0.16; // reclined
    const BACK_R = 0.42;
    const backPanel = mesh(new THREE.CylinderGeometry(BACK_R, BACK_R, 0.56, 28, 1, true, -0.6, 1.2), chairMesh, back, 0, 0.36, -BACK_R + 0.02);
    backPanel.castShadow = true;
    const rim = (y: number) => {
      const curve = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => {
        const a = -0.6 + (1.2 * i) / 8;
        return new THREE.Vector3(Math.sin(a) * BACK_R, y, Math.cos(a) * BACK_R - BACK_R + 0.02);
      }));
      mesh(new THREE.TubeGeometry(curve, 20, 0.013, 8), blackPlastic, back);
    };
    rim(0.08); rim(0.64);
    [-1, 1].forEach((side) => {
      const a = side * 0.6;
      rod([Math.sin(a) * BACK_R, 0.08, Math.cos(a) * BACK_R - BACK_R + 0.02], [Math.sin(a) * BACK_R, 0.64, Math.cos(a) * BACK_R - BACK_R + 0.02], 0.013, blackPlastic, back);
    });
    rod([0, -0.08, -0.16], [0, 0.2, 0.05], 0.022, blackMetal, back); // spine
    rod([0, 0.2, 0.05], [0, 0.6, 0.05], 0.018, blackMetal, back);
    rbox(0.3, 0.09, 0.03, 0.012, std('#19191c', 0.9), back, 0, 0.2, 0.015); // lumbar support
    rod([0, 0.6, 0.05], [0, 0.76, 0.03], 0.012, blackMetal, back);
    const headrest = rbox(0.28, 0.12, 0.05, 0.02, std('#1b1b1e', 0.95), back, 0, 0.8, 0.0);
    headrest.rotation.x = -0.15;
    [-1, 1].forEach((side) => { // armrests
      rod([side * 0.25, 0.42, 0.02], [side * 0.29, 0.66, 0.02], 0.014, blackMetal, chair);
      rbox(0.075, 0.028, 0.26, 0.012, std('#202024', 0.8), chair, side * 0.29, 0.675, -0.03);
    });

    /* ================= walnut 2x4 cube shelf along the right wall ================= */
    const SH_D = 0.39, SH_L = 1.56, SH_H = 0.8, T = 0.03, COLS = 4, ROWS = 2;
    const shelf = group(scene, WALL_X - SH_D / 2 - 0.005, 0, WALL_Z + 0.02 + SH_L / 2); // open face looks toward -x
    box(SH_D, T, SH_L, walnut, shelf, 0, T / 2 + 0.02, 0);
    box(SH_D, T, SH_L, walnut, shelf, 0, SH_H - T / 2, 0);
    box(SH_D, T, SH_L - 2 * T, walnut, shelf, 0, SH_H / 2 + 0.01, 0);
    for (let i = 0; i <= COLS; i++) {
      box(SH_D, SH_H - 0.02, T, walnut, shelf, 0, SH_H / 2 + 0.01, -SH_L / 2 + T / 2 + (i * (SH_L - T)) / COLS);
    }
    box(0.006, SH_H - 0.04, SH_L - 0.02, walnutDark, shelf, SH_D / 2 - 0.003, SH_H / 2 + 0.01, 0); // back panel
    box(SH_D - 0.04, 0.02, SH_L - 0.04, blackPlastic, shelf, 0, 0.01, 0); // plinth
    const CELL_L = (SH_L - T) / COLS, CELL_H = (SH_H - 0.02 - 3 * T) / ROWS + 0.0;
    const cellPosition = (column: number, row: number) => ({
      z: -SH_L / 2 + T / 2 + (column + 0.5) * CELL_L,
      y: 0.02 + T + row * (CELL_H + T), // floor of the cell
    });
    const bin = (column: number, row: number) => {
      const { z, y } = cellPosition(column, row);
      rbox(SH_D - 0.05, CELL_H - 0.02, CELL_L - T - 0.02, 0.012, fabricGrey, shelf, -0.01, y + (CELL_H - 0.02) / 2, z);
      rbox(0.006, 0.02, 0.09, 0.003, std('#8a8a90', 0.5, 0.4), shelf, -SH_D / 2 + 0.016, y + CELL_H * 0.62, z);
    };
    const books = (column: number, row: number, seed: number, count = 9) => {
      const { z, y } = cellPosition(column, row);
      const random = rng(seed);
      const colors = ['#e84a5f', '#f2c230', '#3fa7e8', '#f5f3ee', '#1f1f24', '#7bd389', '#f08a3c', '#b27be8', '#2c4a8a'];
      let cursor = z - CELL_L / 2 + T / 2 + 0.012;
      for (let i = 0; i < count; i++) {
        const thickness = 0.014 + random() * 0.016;
        const height = CELL_H * (0.62 + random() * 0.28);
        const depth = 0.2 + random() * 0.06;
        if (cursor + thickness > z + CELL_L / 2 - T / 2 - 0.02) break;
        const book = box(depth, height, thickness, std(colors[Math.floor(random() * colors.length)], 0.7), shelf,
          -SH_D / 2 + depth / 2 + 0.03, y + height / 2, cursor + thickness / 2);
        if (i === count - 1 || random() < 0.12) book.rotation.x = -0.16; // one leaning book
        cursor += thickness + 0.002;
      }
    };
    bin(0, 0); bin(2, 0); bin(3, 1);
    books(1, 0, 4, 11); books(0, 1, 8, 10); books(2, 1, 15, 7);
    { // yellow storage box + small trinkets
      const { z, y } = cellPosition(3, 0);
      rbox(0.26, 0.16, 0.2, 0.01, std('#f2c230', 0.6), shelf, -0.03, y + 0.08, z - 0.05);
      rbox(0.27, 0.02, 0.21, 0.006, std('#d9ac18', 0.6), shelf, -0.03, y + 0.17, z - 0.05);
      rbox(0.1, 0.07, 0.1, 0.008, std('#f5f3ee', 0.5), shelf, -0.08, y + 0.035, z + 0.11);
      const coil = mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 24), blackPlastic, shelf, -0.08, y + 0.08, z + 0.11); // coiled cable
      coil.rotation.x = Math.PI / 2;
    }
    { // remaining shelf cell: figures, mug, cable
      const { z, y } = cellPosition(1, 1);
      cyl(0.035, 0.03, 0.08, std('#f5f3ee', 0.3), shelf, -0.08, y + 0.04, z - 0.1, 20);
      mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 16), std('#f5f3ee', 0.3), shelf, -0.08, y + 0.04, z - 0.138).rotation.y = Math.PI / 2;
      rbox(0.09, 0.12, 0.09, 0.008, std('#3fa7e8', 0.5), shelf, -0.07, y + 0.06, z + 0.02);
      rbox(0.09, 0.12, 0.09, 0.008, std('#e84a5f', 0.5), shelf, -0.07, y + 0.06, z + 0.12);
      const loop = mesh(new THREE.TorusGeometry(0.04, 0.006, 8, 24), std('#e9e6dd', 0.6), shelf, 0.06, y + 0.012, z - 0.02);
      loop.rotation.x = Math.PI / 2;
    }

    /* ----- designer toys along the shelf top ----- */
    const toyEye = std('#2a2730', 0.5, 0, { raw: true });
    const toyWhite = std('#fbfaf6', 0.8);
    function toy(z: number, options: ToyOptions) {
      const { color, x = -0.07, scale = 1, ears = 'none', outfit, belly, accent = '#ff8fa3', turn = 0 } = options;
      const figure = group(shelf, x, SH_H, z);
      figure.scale.setScalar(scale);
      figure.rotation.y = -Math.PI / 2 + turn; // look into the room
      const skin = std(color, 0.85);
      const cloth = outfit ? std(outfit, 0.7) : skin;
      const body = ball(0.034, cloth, figure, 0, 0.036, 0);
      body.scale.set(1, 1.1, 0.9);
      if (belly) ball(0.022, std(belly, 0.85), figure, 0, 0.034, 0.016).scale.set(1, 1.1, 0.6);
      const head = ball(0.042, skin, figure, 0, 0.098, 0);
      head.scale.set(1.05, 0.95, 0.95);
      [-1, 1].forEach((side) => {
        ball(0.0055, toyEye, figure, side * 0.016, 0.102, 0.038);
        ball(0.006, std(accent, 0.8), figure, side * 0.028, 0.09, 0.033).scale.set(1, 0.6, 0.4); // cheeks
        ball(0.012, cloth, figure, side * 0.036, 0.046, 0.004).scale.set(0.8, 1.4, 0.8); // arms
        ball(0.013, skin, figure, side * 0.017, 0.008, 0.012).scale.set(1, 0.7, 1.3); // feet
        if (ears === 'bunny') {
          const ear = mesh(new THREE.CapsuleGeometry(0.01, 0.06, 6, 12), skin, figure, side * 0.02, 0.165, -0.004);
          ear.rotation.z = -side * 0.16;
          mesh(new THREE.CapsuleGeometry(0.005, 0.045, 4, 8), std(accent, 0.8), figure, side * 0.02, 0.165, 0.004).rotation.z = -side * 0.16;
        } else if (ears === 'bear') {
          ball(0.014, skin, figure, side * 0.032, 0.132, 0);
        } else if (ears === 'cat') {
          const ear = mesh(new THREE.ConeGeometry(0.014, 0.026, 4), skin, figure, side * 0.028, 0.14, 0);
          ear.rotation.y = Math.PI / 4;
        } else if (ears === 'horn') {
          mesh(new THREE.ConeGeometry(0.008, 0.026, 10), std('#f5f3ee', 0.5), figure, side * 0.024, 0.142, 0).rotation.z = -side * 0.3;
        }
      });
      if (ears === 'leaf') { // sprout on a little sprite
        cyl(0.002, 0.002, 0.02, std('#2f8f3a', 0.6), figure, 0, 0.146, 0, 6);
        [-1, 1].forEach((side) => {
          ball(0.012, std('#4cc356', 0.6), figure, side * 0.012, 0.158, 0).scale.set(1.2, 0.35, 0.7);
        });
      }
      ball(0.004, toyEye, figure, 0, 0.094, 0.041); // nose
      return figure;
    }
    function bananaBuddy(z: number, scale = 1) { // tall yellow capsule monster
      const figure = group(shelf, -0.07, SH_H, z);
      figure.scale.setScalar(scale);
      figure.rotation.y = -Math.PI / 2;
      const yellow = std('#f6d32d', 0.7);
      const body = mesh(new THREE.CapsuleGeometry(0.03, 0.08, 8, 16), yellow, figure, 0, 0.075, 0);
      body.rotation.z = 0.1;
      mesh(new THREE.ConeGeometry(0.012, 0.03, 8), std('#7a5a1a', 0.6), figure, 0.014, 0.156, 0).rotation.z = -0.3;
      [-1, 1].forEach((side) => {
        ball(0.011, toyWhite, figure, side * 0.013, 0.1, 0.026);
        ball(0.005, toyEye, figure, side * 0.013, 0.1, 0.035);
        ball(0.011, yellow, figure, side * 0.036, 0.06, 0).scale.set(0.7, 1.5, 0.7);
        ball(0.012, std('#f08a3c', 0.7), figure, side * 0.014, 0.008, 0.01).scale.set(1, 0.6, 1.4);
      });
      const smile = mesh(new THREE.TorusGeometry(0.01, 0.0025, 6, 12, Math.PI), toyEye, figure, 0, 0.082, 0.029);
      smile.rotation.z = Math.PI;
      return figure;
    }
    function blindBox(z: number, outfit: string, hair: string, scale = 1) { // big-head vinyl figure in an outfit
      const figure = group(shelf, -0.06, SH_H, z);
      figure.scale.setScalar(scale);
      figure.rotation.y = -Math.PI / 2;
      const cloth = std(outfit, 0.6);
      const skin = std('#ffe1cc', 0.7);
      cyl(0.02, 0.028, 0.05, cloth, figure, 0, 0.04, 0, 16);
      [-1, 1].forEach((side) => {
        cyl(0.008, 0.009, 0.02, std('#2a2a2e', 0.6), figure, side * 0.011, 0.01, 0, 10);
        ball(0.009, cloth, figure, side * 0.026, 0.045, 0).scale.set(0.8, 1.6, 0.8);
        ball(0.006, toyEye, figure, side * 0.016, 0.098, 0.036).scale.set(1, 1.3, 0.5);
      });
      ball(0.042, skin, figure, 0, 0.1, 0).scale.set(1.05, 0.95, 0.95);
      const hairCap = mesh(new THREE.SphereGeometry(0.045, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), std(hair, 0.6), figure, 0, 0.106, -0.012);
      hairCap.rotation.x = -0.45; // tipped back so the face stays clear
      hairCap.scale.set(1.05, 1, 1);
      ball(0.012, std(hair, 0.6), figure, 0, 0.15, 0);
      return figure;
    }
    const toyStart = -SH_L / 2 + 0.52;
    toy(toyStart + 0.0, { color: '#f7f2e9', ears: 'bunny', accent: '#ffb3c1', scale: 1.15 });
    bananaBuddy(toyStart + 0.1, 1.05);
    toy(toyStart + 0.19, { color: '#7fd18b', ears: 'leaf', belly: '#d9f5d0', scale: 0.95 });
    blindBox(toyStart + 0.28, '#17171a', '#3a2a22', 1.05);
    toy(toyStart + 0.37, { color: '#f4b6c8', ears: 'bunny', accent: '#ff6f91', scale: 1.0, turn: 0.2 });
    blindBox(toyStart + 0.46, '#f5f3ee', '#f2c230', 1.0);
    toy(toyStart + 0.55, { color: '#c8a27a', ears: 'bear', belly: '#f2e2cc', scale: 1.1 });
    toy(toyStart + 0.64, { color: '#9cc9f2', ears: 'cat', belly: '#ffffff', scale: 0.95, turn: -0.2 });
    toy(toyStart + 0.73, { color: '#f6d32d', ears: 'horn', belly: '#fff3b0', accent: '#f08a3c', scale: 1.05 });
    blindBox(toyStart + 0.82, '#e84a5f', '#17171a', 0.95);
    toy(toyStart + 0.91, { color: '#b9a4f0', ears: 'bunny', accent: '#ffffff', scale: 0.9 });
    toy(toyStart + 0.99, { color: '#f5f3ee', ears: 'bear', outfit: '#17171a', scale: 0.85, turn: 0.25 });
    // small key-chain plush pair sitting in front
    toy(toyStart + 0.15, { color: '#ff9f68', ears: 'cat', x: -0.15, scale: 0.6, turn: 0.4 });
    toy(toyStart + 0.6, { color: '#8fd3c8', ears: 'bear', x: -0.15, scale: 0.6, turn: -0.3 });

    // framed fantasy map leaning against the wall
    const painting = group(shelf, SH_D / 2 - 0.045, SH_H + 0.2, -SH_L / 2 + 0.3);
    painting.rotation.y = -Math.PI / 2;
    const paintingTilt = group(painting, 0, 0, 0);
    paintingTilt.rotation.x = -0.13;
    mesh(new THREE.PlaneGeometry(0.5, 0.34), std('#ffffff', 0.85, 0, { map: mapArt }), paintingTilt, 0, 0, 0.012, false);
    box(0.56, 0.4, 0.016, std('#4a2f1c', 0.6), paintingTilt, 0, 0, 0);
    const frameWood = std('#c08a55', 0.75, 0, { raw: true });
    [-0.19, 0.19].forEach((y) => box(0.58, 0.035, 0.03, frameWood, paintingTilt, 0, y, 0.012));
    [-0.275, 0.275].forEach((x) => box(0.035, 0.415, 0.03, frameWood, paintingTilt, x, 0, 0.012));

    // black round mesh desk fan
    const deskFan = group(shelf, 0.04, SH_H, SH_L / 2 - 0.2);
    deskFan.rotation.y = -Math.PI / 2 - 0.35;
    cyl(0.07, 0.08, 0.016, blackPlastic, deskFan, 0, 0.008, 0, 28);
    cyl(0.012, 0.012, 0.1, blackMetal, deskFan, 0, 0.06, 0, 12);
    const cage = group(deskFan, 0, 0.21, 0.02);
    mesh(new THREE.TorusGeometry(0.115, 0.007, 10, 40), blackPlastic, cage);
    mesh(new THREE.TorusGeometry(0.115, 0.007, 10, 40), blackPlastic, cage, 0, 0, -0.05);
    for (let i = 0; i < 24; i++) { // radial grille wires
      const a = (i / 24) * Math.PI * 2;
      rod([0, 0, 0.012], [Math.cos(a) * 0.115, Math.sin(a) * 0.115, 0], 0.0016, blackMetal, cage);
    }
    [0.04, 0.078].forEach((r) => mesh(new THREE.TorusGeometry(r, 0.0016, 6, 32), blackMetal, cage, 0, 0, 0.008 - r * 0.07));
    cyl(0.022, 0.022, 0.01, blackPlastic, cage, 0, 0, 0.012, 20).rotation.x = Math.PI / 2;
    cyl(0.04, 0.045, 0.06, blackPlastic, cage, 0, 0, -0.06, 20).rotation.x = Math.PI / 2;
    const deskFanRotor = group(cage, 0, 0, -0.02);
    for (let i = 0; i < 5; i++) {
      const pivot = group(deskFanRotor, 0, 0, 0);
      pivot.rotation.z = (i / 5) * Math.PI * 2;
      box(0.085, 0.03, 0.002, std('#2a2a2e', 0.5), pivot, 0.055, 0, 0, false).rotation.x = 0.4;
    }

    /* ----- pencil sketches taped to the right wall ----- */
    function taped(texture: THREE.Texture, y: number, z: number, tilt: number) {
      const sheet = group(scene, WALL_X - 0.004, y, z);
      sheet.rotation.y = -Math.PI / 2;
      sheet.rotation.z = tilt;
      mesh(new THREE.PlaneGeometry(0.3, 0.4), std('#ffffff', 0.9, 0, { map: texture }), sheet, 0, 0, 0, false);
      const tape = std('#e8dfb8', 0.6, 0, { transparent: true, opacity: 0.85 });
      [[-0.13, 0.19, 0.5], [0.13, 0.19, -0.5]].forEach(([x, ty, rotation]) => {
        mesh(new THREE.PlaneGeometry(0.07, 0.022), tape, sheet, x, ty, 0.001, false).rotation.z = rotation;
      });
    }
    taped(heroSketch, 1.52, 0.2, 0.03);
    taped(agentSketch, 1.48, 0.62, -0.04);

    /* ================= LED strip: wall corner + shelf plinth ================= */
    const ledStrip = (w: number, d: number, x: number, z: number) => box(w, 0.008, d, ledMat, scene, x, 0.008, z, false);
    const shelfFrontX = WALL_X - SH_D - 0.012;
    ledStrip(0.012, SH_L, shelfFrontX, shelf.position.z); // along the shelf plinth
    ledStrip(0.012, FLOOR_Z1 - (shelf.position.z + SH_L / 2), WALL_X - 0.02, (FLOOR_Z1 + shelf.position.z + SH_L / 2) / 2); // wall beyond the shelf
    ledStrip(WALL_X - (DESK_X + DESK_W / 2) - SH_D, 0.012, (DESK_X + DESK_W / 2 + WALL_X - SH_D) / 2, WALL_Z + 0.02); // back corner
    const ledGlowMat = new THREE.MeshBasicMaterial({
      map: glowMap, color: '#ff2b20', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const ledGlow = mesh(new THREE.PlaneGeometry(0.9, SH_L + 0.9), ledGlowMat, scene, shelfFrontX - 0.12, 0.003, shelf.position.z + 0.15, false);
    ledGlow.rotation.x = -Math.PI / 2;
    ledGlow.receiveShadow = false;

    /* ================= lights ================= */
    const ambient = new THREE.AmbientLight('#fff6ea', 0.35);
    const hemi = new THREE.HemisphereLight('#fffaf0', '#f0d9bd', 0.85); // big soft fill, like a clay render
    scene.add(ambient, hemi);
    const sun = new THREE.DirectionalLight('#fff1dc', 2.5);
    sun.position.set(-2.6, 4.6, 3.4);
    sun.target.position.set(0.1, 0.5, 0.1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 5; // wide, soft penumbra
    sun.shadow.camera.left = sun.shadow.camera.bottom = -2.4;
    sun.shadow.camera.right = sun.shadow.camera.top = 2.4;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 12;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun, sun.target);

    const screenLight = new THREE.PointLight('#9fc4ff', 0, 2.4, 2);
    add(screenLight, desk, -0.1, 0.34, 0.22);
    const pcLight = new THREE.PointLight(rgbColor, 0, 1.6, 2);
    add(pcLight, pc, -0.02, 0.25, 0.02);
    const pcSpill = new THREE.PointLight(rgbColor, 0, 1.4, 2);
    add(pcSpill, pc, -0.3, 0.25, 0.3);
    const ledLight = new THREE.PointLight('#ff2b20', 0, 2.6, 2);
    add(ledLight, scene, shelfFrontX - 0.15, 0.1, shelf.position.z);
    const ledLight2 = new THREE.PointLight('#ff2b20', 0, 1.8, 2);
    add(ledLight2, scene, WALL_X - 0.2, 0.12, 1.2);

    /* ================= click targets: case RGB, LED strip, main screen ================= */
    const clickTargets: THREE.Object3D[] = [];
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitBox = (name: ClickAction, w: number, h: number, d: number, parent: THREE.Object3D, x: number, y: number, z: number) => {
      const target = mesh(new THREE.BoxGeometry(w, h, d), hitMat, parent, x, y, z, false);
      target.userData.action = name;
      clickTargets.push(target);
    };
    hitBox('pc', CASE_W + 0.02, CASE_H + 0.02, CASE_D + 0.02, pc, 0, CASE_H / 2, 0);
    hitBox('screen', 0.67, 0.4, 0.06, mainScreen, 0, 0, 0);
    hitBox('led', 0.1, 0.08, SH_L, scene, shelfFrontX, 0.04, shelf.position.z);
    hitBox('led', 0.1, 0.08, 0.7, scene, WALL_X - 0.04, 0.04, 1.15);

    /* ================= state ================= */
    const RGB_MODES: (string | null)[] = ['#c9a0ff', '#22d3ff', '#ffe3bf', null]; // lilac, cyber blue, warm white, off
    let rgbIndex = 0;
    let ledBreathing = false;
    const rgbTarget = new THREE.Color(RGB_MODES[0]!);
    let rgbPower = 1;
    let rgbPowerTarget = 1;
    const actions: Record<ClickAction, () => void> = {
      pc() {
        rgbIndex = (rgbIndex + 1) % RGB_MODES.length;
        const color = RGB_MODES[rgbIndex];
        if (color) rgbTarget.set(color);
        rgbPowerTarget = color ? 1 : 0;
      },
      led() {
        ledBreathing = !ledBreathing;
      },
      screen() {
        screenMode = screenMode === 'game' ? 'desktop' : 'game';
        drawMainScreen(performance.now() / 1000);
      },
    };

    /* ----- hotspots: anchors the HTML labels are pinned to ----- */
    const anchors: Record<RoomHotspotKey, THREE.Object3D> = {
      projects: add(new THREE.Object3D(), mainScreen, -0.17, 0.1, 0.03), // main monitor (left side, so the label stays off the PC case)
      cv: add(new THREE.Object3D(), sideScreen, 0, 0.14, 0.03), // portrait monitor
      photos: add(new THREE.Object3D(), paintingTilt, 0, 0.06, 0.03), // framed map on the shelf
      contact: add(new THREE.Object3D(), keyboard, 0, 0.04, 0), // keyboard
      about: add(new THREE.Object3D(), back, 0, 0.8, 0.04), // chair headrest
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

    /* ----- picking: a click is a press and release without a drag ----- */
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const pick = (event: PointerEvent): ClickAction | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(clickTargets, false)[0];
      return hit ? (hit.object.userData.action as ClickAction) : null;
    };
    let press: { x: number; y: number } | null = null;
    const onPointerDown = (event: PointerEvent) => {
      press = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      if (!press) return;
      const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);
      press = null;
      if (moved > 6 || flight) return;
      const action = pick(event);
      if (action) actions[action]();
    };
    const onPointerMove = (event: PointerEvent) => {
      if (event.buttons) return;
      host.dataset.hot = pick(event) ? 'true' : 'false';
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    /* ----- sizing / visibility ----- */
    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      // Widen the lens on narrow stages so the room's width still fits.
      const frame = Math.max(FRAME_HEIGHT, FRAME_WIDTH / camera.aspect);
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(frame / 2 / CAMERA_DISTANCE));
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

    /* ================= loop ================= */
    const timer = new THREE.Timer();
    const lerp = THREE.MathUtils.lerp;
    const offset = new THREE.Vector3();
    const spherical = new THREE.Spherical();
    let sampledFrames = 0;
    let sampledTime = 0;
    let nightMix = stateRef.current.night ? 1 : 0;
    let deskHeight = stateRef.current.standing ? STAND_HEIGHT : SIT_HEIGHT;
    let lastSecond = -1;
    let lastScreenDraw = -1;
    let raf = 0;
    drawClock(new Date());
    drawMainScreen(0);

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible || document.hidden) return;
      timer.update();
      const rawDt = timer.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const time = timer.getElapsed();

      // Adaptive quality: if the first second runs slow, drop the resolution.
      if (sampledFrames >= 0 && rawDt < 0.5) {
        sampledFrames += 1;
        if (sampledFrames > 20) sampledTime += rawDt;
        if (sampledFrames === 80) {
          if (sampledTime / 60 > 0.03) {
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
      chair.position.z += ((state.standing ? 1.02 : 0.62) - chair.position.z) * ease;
      chair.rotation.y += ((state.standing ? 0.95 : 0.4) - chair.rotation.y) * ease;

      // Day <-> night
      nightMix += ((state.night ? 1 : 0) - nightMix) * ease;
      const m = nightMix;
      ambient.intensity = lerp(0.35, 0.03, m);
      hemi.intensity = lerp(0.85, 0.03, m);
      sun.intensity = lerp(2.5, 0.05, m);
      renderer.toneMappingExposure = lerp(1.12, 1.3, m);
      scene.environmentIntensity = lerp(0.4, 0.06, m);

      // Case RGB: colour eases to the chosen mode and breathes softly
      rgbColor.lerp(rgbTarget, ease);
      rgbPower += (rgbPowerTarget - rgbPower) * ease;
      const breath = reducedMotion ? 1 : 0.82 + 0.18 * Math.sin(time * 1.6);
      rgbMat.color.copy(rgbColor).multiplyScalar(rgbPower * breath * lerp(1.0, 1.25, m));
      pcLight.color.copy(rgbColor);
      pcSpill.color.copy(rgbColor);
      pcLight.intensity = rgbPower * breath * lerp(0.05, 0.5, m);
      pcSpill.intensity = rgbPower * breath * lerp(0.0, 0.35, m);
      matEdge.color.copy(rgbColor).multiplyScalar(0.25 + 0.45 * m);

      // LED strip: steady or breathing
      const ledLevel = ledBreathing && !reducedMotion ? 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * 2.2)) : 1;
      ledMat.color.setRGB(1.0 * ledLevel, 0.17 * ledLevel, 0.125 * ledLevel);
      ledGlowMat.opacity = ledLevel * lerp(0.22, 0.75, m);
      ledLight.intensity = ledLevel * lerp(0.06, 0.9, m);
      ledLight2.intensity = ledLevel * lerp(0.03, 0.4, m);
      screenLight.intensity = lerp(0.04, 0.55, m);

      if (!reducedMotion) {
        spinners.forEach((rotor, i) => {
          rotor.rotation.y += dt * (22 + (i % 3) * 3) * (0.25 + 0.75 * rgbPower);
        });
        deskFanRotor.rotation.z += dt * 14;
        // Gentle idle sway once the visitor lets go.
        if (!flight && !interacting && performance.now() - lastInteraction > 2500) {
          offset.copy(camera.position).sub(controls.target);
          spherical.setFromVector3(offset);
          const goal = BASE_AZIMUTH + Math.sin(time * 0.22) * 0.26;
          spherical.theta += (goal - spherical.theta) * Math.min(1, dt * 0.6);
          offset.setFromSpherical(spherical);
          camera.position.copy(controls.target).add(offset);
        }
      }

      // Clock: redraw once a second (the colon blinks); main screen: ~10 fps
      const now = new Date();
      if (now.getSeconds() !== lastSecond) {
        lastSecond = now.getSeconds();
        drawClock(now);
        if (screenMode === 'desktop') drawMainScreen(time);
      }
      if (!reducedMotion && screenMode === 'game' && time - lastScreenDraw > 0.1) {
        lastScreenDraw = time;
        drawMainScreen(time);
      }

      // Camera dive toward the clicked object, then hand over to the page transition.
      if (flight) {
        flight.t = Math.min(1, flight.t + dt / 0.9);
        const k = flight.t * flight.t * (3 - 2 * flight.t);
        anchors[flight.key].getWorldPosition(anchorPosition);
        offset.copy(camera.position).sub(controls.target);
        controls.target.lerpVectors(flight.from, anchorPosition, k);
        offset.setLength(lerp(flight.distance, 2.4, k));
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

      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      flyRef.current = null;
      delete host.dataset.flying;
      delete host.dataset.hot;
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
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
