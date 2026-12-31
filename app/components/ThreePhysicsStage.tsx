'use client';

import React, { memo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { THEME_VT_STATE_EVENT } from '@/app/ThemeContext';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export type ThreePhysicsStageProps = {
  domainIndex: number;
  electrochromicBias: number;
  ferroOrdered: boolean;
  supercapCharging: boolean;
  blochThetaDeg: number;
  showLatticeWireframe: boolean;
  isPlaying: boolean;
  resetSignal: number;
  isMobile: boolean;
  reduceMotion: boolean;
  onWebGLFallback?: () => void;
};

type DynamicControlState = {
  electrochromicBias: number;
  ferroOrdered: boolean;
  supercapCharging: boolean;
  blochThetaDeg: number;
  showLatticeWireframe: boolean;
  isPlaying: boolean;
  reduceMotion: boolean;
};

type SharedAssets = {
  glowTexture: THREE.CanvasTexture | null;
  ceramicNormal: THREE.CanvasTexture | null;
  ceramicRoughness: THREE.CanvasTexture | null;
  substrateBump: THREE.CanvasTexture | null;
  textureSet: Set<THREE.Texture>;
};

type SpecimenHandle = {
  group: THREE.Group;
  update: (elapsed: number, dt: number, controls: DynamicControlState) => void;
  defaultTheta: number;
  defaultPhi: number;
  defaultRadius: number;
};

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** 建立柔和徑向發光載子微粒貼圖 */
function createSoftGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,250,235,1)');
  grad.addColorStop(0.32, 'rgba(243,223,135,0.72)');
  grad.addColorStop(1, 'rgba(243,223,135,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** 建立程序化陶瓷／金屬氧化物微晶顆粒法線與粗糙度貼圖（消除塑膠平滑感） */
function createCeramicMicroTextures(): {
  normal: THREE.CanvasTexture | null;
  roughness: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') return { normal: null, roughness: null };
  const size = 128;
  const height = new Float32Array(size * size);

  // 多頻率平滑結晶微紋理高度場
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const n1 = Math.sin(x * 0.21 + y * 0.07) * Math.cos(y * 0.19 - x * 0.05) * 0.35;
      const n2 = seededUnit(x * 13.7 + y * 29.3) * 0.55;
      const streak = Math.sin(x * 0.65) * 0.12;
      height[idx] = 0.5 + (n1 + n2 + streak) * 0.32;
    }
  }

  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const normCtx = normCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d');

  if (!normCtx || !roughCtx) return { normal: null, roughness: null };

  const normImg = normCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const strength = 2.4;

  for (let y = 0; y < size; y++) {
    const yUp = (y - 1 + size) % size;
    const yDn = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xLt = (x - 1 + size) % size;
      const xRt = (x + 1) % size;
      const dx = (height[y * size + xRt] - height[y * size + xLt]) * strength;
      const dy = (height[yDn * size + x] - height[yUp * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1);
      const p = (y * size + x) * 4;
      normImg.data[p] = Math.round((-dx / len * 0.5 + 0.5) * 255);
      normImg.data[p + 1] = Math.round((-dy / len * 0.5 + 0.5) * 255);
      normImg.data[p + 2] = Math.round((1 / len * 0.5 + 0.5) * 255);
      normImg.data[p + 3] = 255;

      const rv = Math.max(0, Math.min(255, Math.round((0.55 + (height[y * size + x] - 0.5) * 0.65) * 255)));
      roughImg.data[p] = rv;
      roughImg.data[p + 1] = rv;
      roughImg.data[p + 2] = rv;
      roughImg.data[p + 3] = 255;
    }
  }

  normCtx.putImageData(normImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const normal = new THREE.CanvasTexture(normCanvas);
  normal.wrapS = THREE.RepeatWrapping;
  normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(2, 3);
  normal.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2, 3);
  roughness.needsUpdate = true;

  return { normal, roughness };
}

/** 建立藍寶石／FTO 晶圓載台同心蝕刻凹凸貼圖 */
function createSubstrateEtchTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  for (let r = 12; r < 124; r += 9) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 27 === 0 ? '#a8a8a8' : '#646464';
    ctx.lineWidth = r % 27 === 0 ? 1.5 : 0.75;
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 16, cy + Math.sin(a) * 16);
    ctx.lineTo(cx + Math.cos(a) * 122, cy + Math.sin(a) * 122);
    ctx.strokeStyle = 'rgba(155,155,155,0.45)';
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** 建立極點精靈標籤（維持清晰單色不誤觸發 Bloom 溢出） */
function createTextSprite(text: string, color: string): THREE.Sprite | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '600 40px "JetBrains Mono", ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.68, 0.34, 1);
  return sprite;
}

type BackdropUniforms = {
  uTime: { value: number };
  uBaseColor: { value: THREE.Color };
  uMidColor: { value: THREE.Color };
  uWarmSpot: { value: THREE.Color };
  uCoolLift: { value: THREE.Color };
};

type DomainStudioPalette = {
  base: THREE.Color;
  mid: THREE.Color;
  warm: THREE.Color;
  cool: THREE.Color;
  fill: THREE.Color;
  rim: THREE.Color;
};

const DOMAIN_STUDIO_PALETTES: readonly DomainStudioPalette[] = [
  // 0 · 一維奈米材料 — 深礦物青綠棚拍
  {
    base: new THREE.Color('#0A1A1A'),
    mid: new THREE.Color('#142F2E'),
    warm: new THREE.Color('#3B2E14'),
    cool: new THREE.Color('#133A4E'),
    fill: new THREE.Color('#63A7CF'),
    rim: new THREE.Color('#F3DF87'),
  },
  // 1 · 二維鐵磁材料 — 深松林玉綠棚拍
  {
    base: new THREE.Color('#091916'),
    mid: new THREE.Color('#132E28'),
    warm: new THREE.Color('#2A2C1B'),
    cool: new THREE.Color('#16424A'),
    fill: new THREE.Color('#6EC2B5'),
    rim: new THREE.Color('#F0D88A'),
  },
  // 2 · 電致變色 — 基準（實際於每幀依 bias 在透光青灰與深普魯士靛藍間漸變）
  {
    base: new THREE.Color('#0B1B29'),
    mid: new THREE.Color('#133146'),
    warm: new THREE.Color('#3A2F14'),
    cool: new THREE.Color('#1A4E82'),
    fill: new THREE.Color('#69A9D8'),
    rim: new THREE.Color('#F3DF87'),
  },
  // 3 · 超級電容器 — 暖炭銅與冷鋼分色棚拍
  {
    base: new THREE.Color('#131112'),
    mid: new THREE.Color('#1D2522'),
    warm: new THREE.Color('#402C18'),
    cool: new THREE.Color('#193242'),
    fill: new THREE.Color('#83B4CE'),
    rim: new THREE.Color('#E8B25D'),
  },
  // 4 · 量子電腦 — 深子夜天文台棚拍
  {
    base: new THREE.Color('#0A121C'),
    mid: new THREE.Color('#12202E'),
    warm: new THREE.Color('#2F291A'),
    cool: new THREE.Color('#19354F'),
    fill: new THREE.Color('#8AB2D8'),
    rim: new THREE.Color('#F3DF87'),
  },
];

const EC_BLEACHED_BASE = new THREE.Color('#142A32');
const EC_BLEACHED_MID = new THREE.Color('#22404A');
const EC_BLEACHED_COOL = new THREE.Color('#2B5B6E');
const EC_BLEACHED_WARM = new THREE.Color('#38321F');
const EC_COLORED_BASE = new THREE.Color('#081320');
const EC_COLORED_MID = new THREE.Color('#0F2740');
const EC_COLORED_COOL = new THREE.Color('#1A4E82');
const EC_COLORED_WARM = new THREE.Color('#3A2F14');
const FERRO_ORDERED_WARM = new THREE.Color('#26301D');
const FERRO_THERMAL_WARM = new THREE.Color('#46211D');
const FERRO_ORDERED_RIM = new THREE.Color('#F0D88A');
const FERRO_THERMAL_RIM = new THREE.Color('#E88D84');

/** 暗房光學漸層與微粒噪點全螢幕背景著色器（隨領域與物理狀態平滑變換） */
function createDarkroomBackdrop(): { mesh: THREE.Mesh; uniforms: BackdropUniforms } {
  const uniforms: BackdropUniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: DOMAIN_STUDIO_PALETTES[0].base.clone() },
    uMidColor: { value: DOMAIN_STUDIO_PALETTES[0].mid.clone() },
    uWarmSpot: { value: DOMAIN_STUDIO_PALETTES[0].warm.clone() },
    uCoolLift: { value: DOMAIN_STUDIO_PALETTES[0].cool.clone() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    transparent: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uBaseColor;
      uniform vec3 uMidColor;
      uniform vec3 uWarmSpot;
      uniform vec3 uCoolLift;
      varying vec2 vUv;

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
        vec2 c = vUv - vec2(0.5);
        float centerLift = exp(-dot(c * vec2(1.15, 1.35), c * vec2(1.15, 1.35)) * 2.5);
        vec3 col = mix(uBaseColor, uMidColor, centerLift);

        // 棚拍右上暖金柔光暈
        vec2 warmD = vUv - vec2(0.84, 0.86);
        float warmGlow = exp(-dot(warmD, warmD) * 4.5);
        col += uWarmSpot * warmGlow * 0.2;

        // 中心光學鋼藍補光
        vec2 coolD = vUv - vec2(0.46, 0.44);
        float coolGlow = exp(-dot(coolD, coolD) * 4.2);
        col += uCoolLift * coolGlow * 0.18;

        // 極柔和四角暗角
        float vig = smoothstep(0.95, 0.22, length(c * vec2(1.32, 1.25)));
        col *= mix(0.76, 1.0, vig);

        // 細微底片噪點僅用於消除暗部色階斷層
        float grain = (hash12(gl_FragCoord.xy + fract(uTime * 0.1) * 100.0) - 0.5) * 0.005;
        col = max(vec3(0.0), col + grain);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  return { mesh, uniforms };
}

/** 建立客製 GLSL 菲涅爾光學薄膜／玻璃著色器（透亮中央＋優雅掠射光邊） */
function createFresnelShellMaterial(options: {
  rimColor: string;
  coreColor: string;
  power?: number;
  baseAlpha?: number;
  rimAlpha?: number;
  doubleSide?: boolean;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRimColor: { value: new THREE.Color(options.rimColor) },
      uCoreColor: { value: new THREE.Color(options.coreColor) },
      uPower: { value: options.power ?? 2.6 },
      uBaseAlpha: { value: options.baseAlpha ?? 0.06 },
      uRimAlpha: { value: options.rimAlpha ?? 0.58 },
    },
    transparent: true,
    depthWrite: false,
    side: options.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRimColor;
      uniform vec3 uCoreColor;
      uniform float uPower;
      uniform float uBaseAlpha;
      uniform float uRimAlpha;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float ndv = abs(dot(normalize(vNormalView), normalize(vViewDir)));
        float fresnel = pow(clamp(1.0 - ndv, 0.0, 1.0), uPower);
        vec3 col = mix(uCoreColor, uRimColor * 1.18, fresnel);
        float alpha = mix(uBaseAlpha, uRimAlpha, fresnel);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function disposeMaterial(mat: THREE.Material) {
  const withMaps = mat as THREE.Material & {
    map?: THREE.Texture | null;
    normalMap?: THREE.Texture | null;
    roughnessMap?: THREE.Texture | null;
    bumpMap?: THREE.Texture | null;
  };
  withMaps.map?.dispose();
  withMaps.normalMap?.dispose();
  withMaps.roughnessMap?.dispose();
  withMaps.bumpMap?.dispose();
  mat.dispose();
}

function disposeObject3D(root: THREE.Object3D, sharedTextures: Set<THREE.Texture>) {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of materials) {
        if (disposedMats.has(m)) continue;
        disposedMats.add(m);
        const withMaps = m as THREE.Material & {
          map?: THREE.Texture | null;
          normalMap?: THREE.Texture | null;
          roughnessMap?: THREE.Texture | null;
          bumpMap?: THREE.Texture | null;
        };
        if (withMaps.map && sharedTextures.has(withMaps.map)) withMaps.map = null;
        if (withMaps.normalMap && sharedTextures.has(withMaps.normalMap)) withMaps.normalMap = null;
        if (withMaps.roughnessMap && sharedTextures.has(withMaps.roughnessMap)) withMaps.roughnessMap = null;
        if (withMaps.bumpMap && sharedTextures.has(withMaps.bumpMap)) withMaps.bumpMap = null;
        disposeMaterial(m);
      }
    }
  });
}

/** 01 · 一維金屬氧化物六角奈米柱陣列（WO₃ / ZnO [001]）— 虹彩陶瓷 PBR、錐切晶冠與雙層黃銅載台 */
function buildNanorodsSpecimen(assets: SharedAssets, useShadows: boolean): SpecimenHandle {
  const group = new THREE.Group();
  const baseY = -1.05;

  // 雙層精密倒角黃銅與深藍寶石光學夾頭載台
  const brassBaseGeo = new THREE.CylinderGeometry(2.86, 2.94, 0.08, 64);
  const brassBaseMat = new THREE.MeshStandardMaterial({
    color: 0xb78b3d,
    metalness: 0.86,
    roughness: 0.28,
  });
  const brassBase = new THREE.Mesh(brassBaseGeo, brassBaseMat);
  brassBase.position.y = baseY - 0.18;
  brassBase.receiveShadow = useShadows;
  group.add(brassBase);

  const subGeo = new THREE.CylinderGeometry(2.68, 2.8, 0.14, 64);
  const subMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1f1c,
    metalness: 0.34,
    roughness: 0.42,
    clearcoat: 0.55,
    clearcoatRoughness: 0.3,
    bumpMap: assets.substrateBump ?? undefined,
    bumpScale: 0.025,
  });
  const substrate = new THREE.Mesh(subGeo, subMat);
  substrate.position.y = baseY - 0.07;
  substrate.receiveShadow = useShadows;
  group.add(substrate);

  // 外圈精密倒角黃銅邊環
  const rimGeo = new THREE.TorusGeometry(2.67, 0.022, 12, 80);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x7aa497,
    metalness: 0.78,
    roughness: 0.28,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = baseY + 0.005;
  group.add(rim);

  // 蝕刻徑向刻度線與同心量測環
  const tickPts: number[] = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const r0 = i % 3 === 0 ? 2.3 : 2.42;
    const r1 = 2.58;
    tickPts.push(Math.cos(a) * r0, baseY + 0.012, Math.sin(a) * r0);
    tickPts.push(Math.cos(a) * r1, baseY + 0.012, Math.sin(a) * r1);
  }
  const tickGeo = new THREE.BufferGeometry();
  tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPts, 3));
  group.add(
    new THREE.LineSegments(
      tickGeo,
      new THREE.LineBasicMaterial({ color: 0xf3df87, transparent: true, opacity: 0.32 }),
    ),
  );

  const ringMat = new THREE.LineBasicMaterial({
    color: 0x79b29d,
    transparent: true,
    opacity: 0.38,
  });
  for (const r of [1.1, 1.9, 2.52]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, baseY + 0.015, Math.sin(a) * r));
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
  }

  // 中央主柱底部柔光能量盤
  if (assets.glowTexture) {
    const baseGlowGeo = new THREE.PlaneGeometry(1.75, 1.75);
    const baseGlowMat = new THREE.MeshBasicMaterial({
      map: assets.glowTexture,
      color: 0xf3df87,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const baseGlow = new THREE.Mesh(baseGlowGeo, baseGlowMat);
    baseGlow.rotation.x = -Math.PI / 2;
    baseGlow.position.y = baseY + 0.018;
    group.add(baseGlow);
  }

  const rodCoords: Array<{ x: number; z: number; ring: number }> = [{ x: 0, z: 0, ring: 0 }];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.15;
    rodCoords.push({ x: Math.cos(a) * 0.88, z: Math.sin(a) * 0.88, ring: 1 });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rad = i % 2 === 0 ? 1.66 : 1.78;
    rodCoords.push({ x: Math.cos(a) * rad, z: Math.sin(a) * rad, ring: 2 });
  }

  const wireSegments: THREE.LineSegments[] = [];
  const palette = [0x14536f, 0x1b6862, 0x12405c, 0x226e84];

  // 共用柱身、晶冠與稜線材質（由 57 份材質收斂為 11 份）
  const centerRodMat = new THREE.MeshPhysicalMaterial({
    color: palette[0],
    emissive: 0x113847,
    emissiveIntensity: 0.34,
    metalness: 0.42,
    roughness: 0.28,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
    iridescence: 0.35,
    iridescenceIOR: 1.45,
    normalMap: assets.ceramicNormal ?? undefined,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughnessMap: assets.ceramicRoughness ?? undefined,
  });
  const outerRodMats = palette.map(
    (col) =>
      new THREE.MeshPhysicalMaterial({
        color: col,
        emissive: 0x05161e,
        emissiveIntensity: 0.14,
        metalness: 0.42,
        roughness: 0.28,
        clearcoat: 0.72,
        clearcoatRoughness: 0.18,
        iridescence: 0.35,
        iridescenceIOR: 1.45,
        normalMap: assets.ceramicNormal ?? undefined,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughnessMap: assets.ceramicRoughness ?? undefined,
      }),
  );
  const goldCapMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2d374,
    emissive: 0xc88f28,
    emissiveIntensity: 0.72,
    metalness: 0.62,
    roughness: 0.24,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
  });
  const tealCapMat = new THREE.MeshPhysicalMaterial({
    color: 0x76c5b8,
    emissive: 0x24766d,
    emissiveIntensity: 0.28,
    metalness: 0.62,
    roughness: 0.24,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
  });
  const goldCrownLineMat = new THREE.LineBasicMaterial({
    color: 0xfff0b8,
    transparent: true,
    opacity: 0.72,
  });
  const tealCrownLineMat = new THREE.LineBasicMaterial({
    color: 0xb3eae1,
    transparent: true,
    opacity: 0.55,
  });
  const centerEdgeMat = new THREE.LineBasicMaterial({
    color: 0xf3df87,
    transparent: true,
    opacity: 0.88,
  });
  const outerEdgeMat = new THREE.LineBasicMaterial({
    color: 0x83b9da,
    transparent: true,
    opacity: 0.48,
  });

  rodCoords.forEach((coord, idx) => {
    const rSeed = seededUnit(idx * 3.1 + 1.4);
    const height =
      coord.ring === 0 ? 2.52 : coord.ring === 1 ? 1.62 + rSeed * 0.82 : 0.92 + rSeed * 0.92;
    const radiusTop = coord.ring === 0 ? 0.245 : 0.172 + rSeed * 0.055;
    const radiusBot = radiusTop * 1.1;

    const geo = new THREE.CylinderGeometry(radiusTop, radiusBot, height, 6);
    const mat = idx === 0 ? centerRodMat : outerRodMats[idx % outerRodMats.length];

    const holder = new THREE.Group();
    holder.position.set(coord.x, baseY, coord.z);
    const radialAngle = Math.atan2(coord.z, coord.x);
    const tilt = coord.ring === 0 ? 0 : (0.04 + rSeed * 0.12) * (coord.ring === 2 ? 1.25 : 0.7);
    holder.rotation.z = -Math.cos(radialAngle) * tilt;
    holder.rotation.x = Math.sin(radialAngle) * tilt;
    holder.rotation.y = seededUnit(idx * 5.7) * Math.PI * 0.5;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = height / 2;
    mesh.castShadow = useShadows;
    mesh.receiveShadow = useShadows;
    holder.add(mesh);

    // 主柱專屬 GLSL 菲涅爾光邊包覆
    if (idx === 0) {
      const fresGeo = new THREE.CylinderGeometry(radiusTop * 1.03, radiusBot * 1.03, height * 1.005, 6);
      const fresMesh = new THREE.Mesh(
        fresGeo,
        createFresnelShellMaterial({
          rimColor: '#F3DF87',
          coreColor: '#1B4965',
          power: 2.6,
          baseAlpha: 0.02,
          rimAlpha: 0.42,
        }),
      );
      fresMesh.position.y = height / 2;
      holder.add(fresMesh);
    }

    // 斜切六角纖鋅礦 [001] 椎體晶冠
    const isGoldCap = idx % 3 === 0;
    const crownH = 0.15;
    const capGeo = new THREE.CylinderGeometry(radiusTop * 0.62, radiusTop * 1.01, crownH, 6);
    const cap = new THREE.Mesh(capGeo, isGoldCap ? goldCapMat : tealCapMat);
    cap.position.y = height + crownH / 2;
    cap.castShadow = useShadows;
    holder.add(cap);

    // 晶冠稜線與柱身晶面稜線
    const crownEdges = new THREE.EdgesGeometry(capGeo, 14);
    const crownLine = new THREE.LineSegments(
      crownEdges,
      isGoldCap ? goldCrownLineMat : tealCrownLineMat,
    );
    crownLine.position.y = height + crownH / 2;
    holder.add(crownLine);
    wireSegments.push(crownLine);

    const edges = new THREE.EdgesGeometry(geo, 16);
    const lines = new THREE.LineSegments(edges, idx === 0 ? centerEdgeMat : outerEdgeMat);
    lines.position.y = height / 2;
    holder.add(lines);
    wireSegments.push(lines);

    group.add(holder);
  });

  // 螺旋上升雙色發光載子微粒（金與青）
  const moteCount = 60;
  const motePositions = new Float32Array(moteCount * 3);
  const moteColors = new Float32Array(moteCount * 3);
  const moteSpeeds = new Float32Array(moteCount);
  const moteAngles = new Float32Array(moteCount);
  const moteRadii = new Float32Array(moteCount);
  const goldCol = new THREE.Color('#F7E7A1');
  const cyanCol = new THREE.Color('#7FC8E2');
  for (let i = 0; i < moteCount; i++) {
    const a = seededUnit(i * 7.3) * Math.PI * 2;
    const rad = 0.25 + seededUnit(i * 2.9) * 2.25;
    moteAngles[i] = a;
    moteRadii[i] = rad;
    motePositions[i * 3] = Math.cos(a) * rad;
    motePositions[i * 3 + 1] = baseY + 0.2 + seededUnit(i * 11.1) * 3.2;
    motePositions[i * 3 + 2] = Math.sin(a) * rad;
    moteSpeeds[i] = 0.2 + seededUnit(i * 4.7) * 0.28;
    const c = i % 3 === 0 ? cyanCol : goldCol;
    moteColors[i * 3] = c.r;
    moteColors[i * 3 + 1] = c.g;
    moteColors[i * 3 + 2] = c.b;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteColors, 3));
  const moteMat = new THREE.PointsMaterial({
    vertexColors: true,
    size: 0.145,
    map: assets.glowTexture ?? undefined,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  group.add(new THREE.Points(moteGeo, moteMat));

  return {
    group,
    defaultTheta: 0.65,
    defaultPhi: 1.08,
    defaultRadius: 7.15,
    update: (elapsed, dt, controls) => {
      for (const seg of wireSegments) {
        seg.visible = controls.showLatticeWireframe;
      }
      if (!controls.reduceMotion) {
        goldCapMat.emissiveIntensity = 0.72 + Math.sin(elapsed * 2.0) * 0.14;
        tealCapMat.emissiveIntensity = 0.28 + Math.sin(elapsed * 2.0 + 1.4) * 0.1;
        if (controls.isPlaying) {
          const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = attr.array as Float32Array;
          for (let i = 0; i < moteCount; i++) {
            moteAngles[i] += dt * (i % 2 === 0 ? 0.22 : -0.18);
            const r = moteRadii[i] + Math.sin(elapsed * 0.8 + i) * 0.04;
            arr[i * 3] = Math.cos(moteAngles[i]) * r;
            arr[i * 3 + 1] += moteSpeeds[i] * dt;
            arr[i * 3 + 2] = Math.sin(moteAngles[i]) * r;
            if (arr[i * 3 + 1] > baseY + 3.45) {
              arr[i * 3 + 1] = baseY + 0.16;
            }
          }
          attr.needsUpdate = true;
        }
      }
    },
  };
}

/** 02 · 二維凡德瓦鐵磁蜂巢晶格與自旋陣列 — 進動光環、偶極磁力線與層間交換脈衝 */
function buildFerromagneticSpecimen(assets: SharedAssets, useShadows: boolean): SpecimenHandle {
  const group = new THREE.Group();
  type SpinNode = {
    arrowGroup: THREE.Group;
    halo: THREE.Mesh;
    seedX: number;
    seedZ: number;
    phase: number;
  };
  const spinNodes: SpinNode[] = [];
  const layerYs = [-0.62, 0.62];
  const spacing = 0.88;
  const bondMat = new THREE.LineBasicMaterial({
    color: 0x98ddd1,
    transparent: true,
    opacity: 0.52,
  });
  const interlayerMats: THREE.LineBasicMaterial[] = [];

  const positionsPerLayer: THREE.Vector3[][] = [[], []];
  const atomGeo = new THREE.SphereGeometry(0.145, 24, 24);
  const shaftGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.62, 12);
  const coneGeo = new THREE.ConeGeometry(0.095, 0.25, 16);
  const precessRingGeo = new THREE.TorusGeometry(0.16, 0.0085, 6, 28);
  const ligandRingGeo = new THREE.TorusGeometry(0.24, 0.007, 6, 24);

  const layerAtomMats = [
    new THREE.MeshPhysicalMaterial({
      color: 0x7fb3d5,
      emissive: 0x16425b,
      emissiveIntensity: 0.38,
      metalness: 0.62,
      roughness: 0.18,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
    }),
    new THREE.MeshPhysicalMaterial({
      color: 0x8ed1c6,
      emissive: 0x174d46,
      emissiveIntensity: 0.38,
      metalness: 0.62,
      roughness: 0.18,
      clearcoat: 0.9,
      clearcoatRoughness: 0.14,
    }),
  ];
  const ligandMats = [
    new THREE.MeshBasicMaterial({
      color: 0x7fb3d5,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
    new THREE.MeshBasicMaterial({
      color: 0x8ed1c6,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  ];
  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0xf3df87,
    emissive: 0xdba63d,
    emissiveIntensity: 0.56,
    metalness: 0.72,
    roughness: 0.2,
  });
  const coneMat = new THREE.MeshStandardMaterial({
    color: 0xf9ecb0,
    emissive: 0xebb74e,
    emissiveIntensity: 1.05,
    metalness: 0.76,
    roughness: 0.18,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xf3df87,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const tipGlowMat = assets.glowTexture
    ? new THREE.SpriteMaterial({
        map: assets.glowTexture,
        color: 0xf3df87,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    : null;

  layerYs.forEach((ly, layerIdx) => {
    // GLSL 菲涅爾光學二維薄膜層
    const plateGeo = new THREE.CylinderGeometry(2.58, 2.58, 0.036, 6);
    const plateMat = createFresnelShellMaterial({
      rimColor: layerIdx === 0 ? '#7FB3D5' : '#8ED1C6',
      coreColor: layerIdx === 0 ? '#123244' : '#18403A',
      power: 1.9,
      baseAlpha: 0.16,
      rimAlpha: 0.6,
      doubleSide: true,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.y = ly;
    group.add(plate);

    // 蜂巢六邊形金屬框線
    const plateEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(plateGeo, 20),
      new THREE.LineBasicMaterial({
        color: layerIdx === 0 ? 0x7fb3d5 : 0x8ed1c6,
        transparent: true,
        opacity: 0.58,
      }),
    );
    plateEdge.position.y = ly;
    group.add(plateEdge);

    const pts: THREE.Vector3[] = [];
    for (let q = -1; q <= 1; q++) {
      for (let r = -1; r <= 1; r++) {
        const x = spacing * (Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r);
        const z = spacing * (1.5 * r);
        if (Math.hypot(x, z) > 2.2) continue;
        pts.push(new THREE.Vector3(x, ly, z));
      }
    }
    const extraAngles = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2 + Math.PI / 6);
    extraAngles.forEach((a) => {
      const candidate = new THREE.Vector3(Math.cos(a) * 1.72, ly, Math.sin(a) * 1.72);
      if (pts.every((p) => p.distanceTo(candidate) > 0.65)) {
        pts.push(candidate);
      }
    });
    positionsPerLayer[layerIdx] = pts;

    const bondPts: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = pts[i].distanceTo(pts[j]);
        if (d > 0.5 && d < 1.62) {
          bondPts.push(pts[i].x, pts[i].y, pts[i].z, pts[j].x, pts[j].y, pts[j].z);
        }
      }
    }
    const bondGeo = new THREE.BufferGeometry();
    bondGeo.setAttribute('position', new THREE.Float32BufferAttribute(bondPts, 3));
    group.add(new THREE.LineSegments(bondGeo, bondMat));

    pts.forEach((p, idx) => {
      const atom = new THREE.Mesh(atomGeo, layerAtomMats[layerIdx]);
      atom.position.copy(p);
      atom.castShadow = useShadows;
      group.add(atom);

      const ligandRing = new THREE.Mesh(ligandRingGeo, ligandMats[layerIdx]);
      ligandRing.position.copy(p);
      ligandRing.rotation.x = Math.PI / 2;
      group.add(ligandRing);

      const arrowGroup = new THREE.Group();
      arrowGroup.position.copy(p);

      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.y = 0.08;
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.y = 0.46;

      const halo = new THREE.Mesh(precessRingGeo, haloMat);
      halo.position.y = 0.55;
      halo.rotation.x = Math.PI / 2;

      arrowGroup.add(shaft, cone, halo);

      if (tipGlowMat) {
        const tipGlow = new THREE.Sprite(tipGlowMat);
        tipGlow.scale.set(0.38, 0.38, 1);
        tipGlow.position.y = 0.52;
        arrowGroup.add(tipGlow);
      }

      group.add(arrowGroup);

      const seed = idx * 4.3 + layerIdx * 17.1;
      spinNodes.push({
        arrowGroup,
        halo,
        seedX: (seededUnit(seed) - 0.5) * 2.4,
        seedZ: (seededUnit(seed + 1.9) - 0.5) * 2.4,
        phase: seededUnit(seed + 3.1) * Math.PI * 2,
      });
    });
  });

  // 層間凡德瓦交換耦合脈衝線 J⊥
  const count = Math.min(positionsPerLayer[0].length, positionsPerLayer[1].length);
  for (let i = 0; i < count; i++) {
    const a = positionsPerLayer[0][i];
    const b = positionsPerLayer[1][i];
    const m = new THREE.LineBasicMaterial({
      color: 0x79cdb9,
      transparent: true,
      opacity: 0.28,
    });
    interlayerMats.push(m);
    const interGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
    group.add(new THREE.Line(interGeo, m));
  }

  // 6 條對稱 3D 磁偶極場弧線（T < Tc 秩序態亮起、T > Tc 熱擾動淡出）
  const dipoleMats: THREE.LineBasicMaterial[] = [];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ca * 1.48, -0.78, sa * 1.48),
      new THREE.Vector3(ca * 2.38, -0.92, sa * 2.38),
      new THREE.Vector3(ca * 2.82, 0, sa * 2.82),
      new THREE.Vector3(ca * 2.38, 0.92, sa * 2.38),
      new THREE.Vector3(ca * 1.48, 0.78, sa * 1.48),
    ]);
    const pts = curve.getPoints(42);
    const dMat = new THREE.LineBasicMaterial({
      color: i % 2 === 0 ? 0xf3df87 : 0x8ed1c6,
      transparent: true,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    dipoleMats.push(dMat);
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), dMat));
  }

  const goldColor = new THREE.Color(0xf3df87);
  const goldEmissive = new THREE.Color(0xebb74e);
  const coralColor = new THREE.Color(0xe88d84);
  const coralEmissive = new THREE.Color(0xd15247);
  let orderFactor = 1;

  return {
    group,
    defaultTheta: 0.52,
    defaultPhi: 1.05,
    defaultRadius: 7.05,
    update: (elapsed, dt, controls) => {
      const target = controls.ferroOrdered ? 1 : 0;
      const step = controls.reduceMotion ? 1 : Math.min(1, dt * 6);
      orderFactor += (target - orderFactor) * step;

      shaftMat.color.copy(coralColor).lerp(goldColor, orderFactor);
      shaftMat.emissive.copy(coralEmissive).lerp(goldEmissive, orderFactor);
      coneMat.color.copy(coralColor).lerp(goldColor, orderFactor);
      coneMat.emissive.copy(coralEmissive).lerp(goldEmissive, orderFactor);
      coneMat.emissiveIntensity = controls.reduceMotion
        ? 0.9
        : 0.96 + Math.sin(elapsed * 2.4) * 0.14;
      haloMat.color.copy(coralColor).lerp(goldColor, orderFactor);
      haloMat.opacity = THREE.MathUtils.lerp(0.24, 0.46, orderFactor);
      if (tipGlowMat) {
        tipGlowMat.color.copy(coralColor).lerp(goldColor, orderFactor);
      }

      for (const node of spinNodes) {
        const wave = controls.reduceMotion ? 0 : Math.sin(elapsed * 2.3 + node.phase) * 0.08;
        const disorderX =
          node.seedX + (controls.reduceMotion ? 0 : Math.sin(elapsed * 1.9 + node.phase) * 0.55);
        const disorderZ =
          node.seedZ + (controls.reduceMotion ? 0 : Math.cos(elapsed * 2.2 + node.phase) * 0.55);

        node.arrowGroup.rotation.x = THREE.MathUtils.lerp(disorderX, wave, orderFactor);
        node.arrowGroup.rotation.z = THREE.MathUtils.lerp(disorderZ, wave * 0.7, orderFactor);
        const haloScale =
          THREE.MathUtils.lerp(1.22, 1.0, orderFactor) +
          (controls.reduceMotion ? 0 : Math.sin(elapsed * 2.6 + node.phase) * 0.08);
        node.halo.scale.setScalar(haloScale);
      }

      interlayerMats.forEach((m, idx) => {
        const pulse = controls.reduceMotion ? 0 : Math.sin(elapsed * 2.1 + idx * 0.7) * 0.12;
        m.opacity = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(0.1, 0.36, orderFactor) + pulse * orderFactor,
          0.06,
          0.55,
        );
      });

      dipoleMats.forEach((m, idx) => {
        const pulse = controls.reduceMotion ? 0 : Math.sin(elapsed * 1.4 + idx * 1.05) * 0.08;
        m.opacity = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(0.05, 0.46, orderFactor) + pulse * orderFactor,
          0.04,
          0.62,
        );
      });
    },
  };
}

/** 03 · 電致變色 WO₆ 八面體晶格與 Li⁺ 嵌脫動態 — L 型光學角架、虹彩晶體與光暈離子 */
function buildElectrochromicSpecimen(assets: SharedAssets): SpecimenHandle {
  const group = new THREE.Group();

  // 8 組極簡光學電池 L 型邊角框（取代雜亂滿框線籠）
  const hx = 1.92;
  const hy = 1.28;
  const hz = 1.92;
  const arm = 0.44;
  const cornerPts: number[] = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * hx;
        const y = sy * hy;
        const z = sz * hz;
        cornerPts.push(x, y, z, x - sx * arm, y, z);
        cornerPts.push(x, y, z, x, y - sy * arm, z);
        cornerPts.push(x, y, z, x, y, z - sz * arm);
      }
    }
  }
  const cornerGeo = new THREE.BufferGeometry();
  cornerGeo.setAttribute('position', new THREE.Float32BufferAttribute(cornerPts, 3));
  group.add(
    new THREE.LineSegments(
      cornerGeo,
      new THREE.LineBasicMaterial({ color: 0x9ecce8, transparent: true, opacity: 0.56 }),
    ),
  );

  const octMat = new THREE.MeshPhysicalMaterial({
    color: 0xe3f0ec,
    emissive: 0x103657,
    emissiveIntensity: 0.08,
    roughness: 0.18,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    iridescence: 0.55,
    iridescenceIOR: 1.48,
    ior: 1.65,
    reflectivity: 0.92,
    normalMap: assets.ceramicNormal ?? undefined,
    normalScale: new THREE.Vector2(0.08, 0.08),
    transparent: true,
    opacity: 0.24,
  });
  const octEdgeMat = new THREE.LineBasicMaterial({
    color: 0xe6ece8,
    transparent: true,
    opacity: 0.45,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xc8d9e6,
    emissive: 0x3b8bc4,
    emissiveIntensity: 0.45,
    metalness: 0.65,
    roughness: 0.22,
  });

  const xs = [-1.1, 0, 1.1];
  const ys = [-0.55, 0.55];
  const zs = [-1.1, 0, 1.1];
  const octGeo = new THREE.OctahedronGeometry(0.46, 0);
  const octEdgesGeo = new THREE.EdgesGeometry(octGeo);
  const coreGeo = new THREE.SphereGeometry(0.115, 16, 16);

  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        const oct = new THREE.Mesh(octGeo, octMat);
        oct.position.set(x, y, z);
        oct.rotation.y = Math.PI / 4;
        group.add(oct);

        const edge = new THREE.LineSegments(octEdgesGeo, octEdgeMat);
        edge.position.set(x, y, z);
        edge.rotation.y = Math.PI / 4;
        group.add(edge);

        const core = new THREE.Mesh(coreGeo, coreMat);
        core.position.set(x, y, z);
        group.add(core);
      }
    }
  }

  // 共用氧原子 O²⁻ 珍珠節點（合併為單一 InstancedMesh，僅 1 次繪製呼叫）
  const oxPositions: THREE.Vector3[] = [];
  for (const y of ys) {
    for (const x of [-0.55, 0.55]) {
      for (const z of zs) oxPositions.push(new THREE.Vector3(x, y, z));
    }
  }
  for (const x of xs) {
    for (const z of zs) oxPositions.push(new THREE.Vector3(x, 0, z));
  }
  const oxGeo = new THREE.SphereGeometry(0.052, 12, 12);
  const oxMat = new THREE.MeshPhysicalMaterial({
    color: 0xeff6f3,
    emissive: 0x204d66,
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.15,
    clearcoat: 0.9,
  });
  const oxInstanced = new THREE.InstancedMesh(oxGeo, oxMat, oxPositions.length);
  const oxDummy = new THREE.Object3D();
  oxPositions.forEach((pos, idx) => {
    oxDummy.position.copy(pos);
    oxDummy.updateMatrix();
    oxInstanced.setMatrixAt(idx, oxDummy.matrix);
  });
  oxInstanced.instanceMatrix.needsUpdate = true;
  group.add(oxInstanced);

  // 垂直 Li+ 擴散通道微光束與流動電荷脈衝
  const channelMat = new THREE.LineBasicMaterial({
    color: 0xf3df87,
    transparent: true,
    opacity: 0.2,
  });
  const channelPulses: Array<{ sprite: THREE.Sprite; cx: number; cz: number; phase: number }> = [];
  const shaftCoords: Array<[number, number]> = [
    [-0.55, -0.55],
    [-0.55, 0.55],
    [0.55, -0.55],
    [0.55, 0.55],
  ];
  shaftCoords.forEach(([cx, cz], sIdx) => {
    const chGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(cx, -1.25, cz),
      new THREE.Vector3(cx, 1.45, cz),
    ]);
    group.add(new THREE.Line(chGeo, channelMat));

    if (assets.glowTexture) {
      for (let p = 0; p < 2; p++) {
        const sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: assets.glowTexture,
            color: 0xf8e69a,
            transparent: true,
            opacity: 0.65,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        sp.scale.set(0.28, 0.28, 1);
        sp.position.set(cx, 0, cz);
        group.add(sp);
        channelPulses.push({ sprite: sp, cx, cz, phase: sIdx * 0.23 + p * 0.5 });
      }
    }
  });

  type IonItem = {
    holder: THREE.Group;
    outer: THREE.Vector3;
    inner: THREE.Vector3;
    phase: number;
  };
  const ions: IonItem[] = [];
  const ionGeo = new THREE.SphereGeometry(0.116, 20, 20);
  const ionMat = new THREE.MeshStandardMaterial({
    color: 0xfae79c,
    emissive: 0xe6af3c,
    emissiveIntensity: 1.25,
    metalness: 0.45,
    roughness: 0.18,
  });
  const ionHaloMat = assets.glowTexture
    ? new THREE.SpriteMaterial({
        map: assets.glowTexture,
        color: 0xf6de85,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    : null;
  const innerSites: THREE.Vector3[] = [];
  for (const x of [-0.55, 0.55]) {
    for (const z of [-0.55, 0.55]) {
      innerSites.push(new THREE.Vector3(x, 0, z));
      innerSites.push(new THREE.Vector3(x, 0.55, z));
      innerSites.push(new THREE.Vector3(x, -0.55, z));
    }
  }
  innerSites.forEach((inner, idx) => {
    const outer = new THREE.Vector3(
      inner.x * 2.35,
      1.72 + (idx % 3) * 0.22,
      inner.z * 2.35,
    );
    const holder = new THREE.Group();
    holder.position.copy(outer);
    holder.add(new THREE.Mesh(ionGeo, ionMat));

    if (ionHaloMat) {
      const halo = new THREE.Sprite(ionHaloMat);
      halo.scale.set(0.52, 0.52, 1);
      holder.add(halo);
    }

    group.add(holder);
    ions.push({ holder, outer, inner, phase: idx * 0.65 });
  });

  const bleachedOct = new THREE.Color(0xe3f0ec);
  const coloredOct = new THREE.Color(0x0f4c8a);
  const bleachedEdge = new THREE.Color(0xe6ece8);
  const coloredEdge = new THREE.Color(0x88ccff);
  const bleachedCore = new THREE.Color(0xc8d9e6);
  const coloredCore = new THREE.Color(0xf6e289);
  const bleachedCoreEm = new THREE.Color(0x2a6991);
  const coloredCoreEm = new THREE.Color(0xdca235);
  let currentBias = 0.68;

  return {
    group,
    defaultTheta: 0.72,
    defaultPhi: 1.08,
    defaultRadius: 7.25,
    update: (elapsed, dt, controls) => {
      const step = controls.reduceMotion ? 1 : Math.min(1, dt * 6.5);
      currentBias += (controls.electrochromicBias - currentBias) * step;

      octMat.color.copy(bleachedOct).lerp(coloredOct, currentBias);
      octMat.opacity = THREE.MathUtils.lerp(0.24, 0.86, currentBias);
      octMat.emissiveIntensity = THREE.MathUtils.lerp(0.06, 0.4, currentBias);
      octEdgeMat.color.copy(bleachedEdge).lerp(coloredEdge, currentBias);
      octEdgeMat.opacity = THREE.MathUtils.lerp(0.32, 0.82, currentBias);
      coreMat.color.copy(bleachedCore).lerp(coloredCore, currentBias);
      coreMat.emissive.copy(bleachedCoreEm).lerp(coloredCoreEm, currentBias);
      coreMat.emissiveIntensity = THREE.MathUtils.lerp(0.25, 1.08, currentBias);
      channelMat.opacity = THREE.MathUtils.lerp(0.08, 0.48, currentBias);
      if (ionHaloMat) {
        ionHaloMat.opacity = THREE.MathUtils.lerp(0.42, 0.78, currentBias);
      }

      for (const cp of channelPulses) {
        cp.sprite.visible = currentBias > 0.12 && !controls.reduceMotion;
        const frac = (elapsed * 0.55 + cp.phase) % 1;
        cp.sprite.position.set(cp.cx, THREE.MathUtils.lerp(1.42, -1.22, frac), cp.cz);
        const s = 0.18 + Math.sin(frac * Math.PI) * 0.18;
        cp.sprite.scale.set(s, s, 1);
        (cp.sprite.material as THREE.SpriteMaterial).opacity = Math.sin(frac * Math.PI) * currentBias * 0.72;
      }

      for (const ion of ions) {
        const hover = controls.reduceMotion ? 0 : Math.sin(elapsed * 2.2 + ion.phase) * 0.08;
        ion.holder.position.lerpVectors(ion.outer, ion.inner, currentBias);
        ion.holder.position.y += hover * (1 - currentBias * 0.65);
      }
    },
  };
}

/** 04 · 超級電容器雙電層離子充放電模型 — 多孔電極微鰭片、極耳端子與亥姆霍茲雙電層光幕 */
function buildSupercapacitorSpecimen(assets: SharedAssets, useShadows: boolean): SpecimenHandle {
  const group = new THREE.Group();

  const leftMat = new THREE.MeshStandardMaterial({
    color: 0x3b4b43,
    metalness: 0.48,
    roughness: 0.58,
    normalMap: assets.ceramicNormal ?? undefined,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: assets.ceramicRoughness ?? undefined,
  });
  const rightMat = new THREE.MeshStandardMaterial({
    color: 0x33495a,
    metalness: 0.48,
    roughness: 0.58,
    normalMap: assets.ceramicNormal ?? undefined,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: assets.ceramicRoughness ?? undefined,
  });
  const plateGeo = new THREE.BoxGeometry(0.34, 2.7, 2.6);
  const leftPlate = new THREE.Mesh(plateGeo.clone(), leftMat);
  leftPlate.position.x = -2.05;
  leftPlate.castShadow = useShadows;
  leftPlate.receiveShadow = useShadows;
  const rightPlate = new THREE.Mesh(plateGeo.clone(), rightMat);
  rightPlate.position.x = 2.05;
  rightPlate.castShadow = useShadows;
  rightPlate.receiveShadow = useShadows;
  group.add(leftPlate, rightPlate);

  // 兩側內壁各 7 條垂直多孔奈米氧化物微鰭片（共用幾何與電極材質）
  const finGeo = new THREE.BoxGeometry(0.08, 2.58, 0.14);
  for (let i = 0; i < 7; i++) {
    const fz = -1.05 + i * 0.35;
    const finL = new THREE.Mesh(finGeo, leftMat);
    finL.position.set(-1.84, 0, fz);
    finL.castShadow = useShadows;
    const finR = new THREE.Mesh(finGeo, rightMat);
    finR.position.set(1.84, 0, fz);
    finR.castShadow = useShadows;
    group.add(finL, finR);
  }

  // 高反射銅金／拉絲鋼集流板與頂部金屬極耳端子（共用幾何與材質）
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xdca13e,
    metalness: 0.92,
    roughness: 0.18,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x9ecae6,
    metalness: 0.9,
    roughness: 0.2,
  });
  const foilGeo = new THREE.BoxGeometry(0.08, 2.86, 2.74);
  const leftFoil = new THREE.Mesh(foilGeo, brassMat);
  leftFoil.position.x = -2.26;
  const rightFoil = new THREE.Mesh(foilGeo, steelMat);
  rightFoil.position.x = 2.26;

  const tabGeo = new THREE.BoxGeometry(0.08, 0.44, 0.62);
  const leftTab = new THREE.Mesh(tabGeo, brassMat);
  leftTab.position.set(-2.26, 1.62, 0.42);
  const rightTab = new THREE.Mesh(tabGeo, steelMat);
  rightTab.position.set(2.26, 1.62, -0.42);
  group.add(leftFoil, rightFoil, leftTab, rightTab);

  // 極耳極性精靈標籤
  const plusSp = createTextSprite('+', '#F3DF87');
  if (plusSp) {
    plusSp.position.set(-2.26, 2.02, 0.42);
    plusSp.scale.set(0.54, 0.27, 1);
    group.add(plusSp);
  }
  const minusSp = createTextSprite('−', '#A9D4EE');
  if (minusSp) {
    minusSp.position.set(2.26, 2.02, -0.42);
    minusSp.scale.set(0.54, 0.27, 1);
    group.add(minusSp);
  }

  // 兩側內壁亥姆霍茲雙電層光膜（隨充電強度亮起）
  const edlLeftMat = createFresnelShellMaterial({
    rimColor: '#EF9A91',
    coreColor: '#A93F36',
    power: 1.5,
    baseAlpha: 0.14,
    rimAlpha: 0.45,
    doubleSide: true,
  });
  const edlRightMat = createFresnelShellMaterial({
    rimColor: '#F3DF87',
    coreColor: '#B38327',
    power: 1.5,
    baseAlpha: 0.14,
    rimAlpha: 0.45,
    doubleSide: true,
  });
  const edlPlaneGeo = new THREE.PlaneGeometry(2.58, 2.66);
  const edlLeft = new THREE.Mesh(edlPlaneGeo, edlLeftMat);
  edlLeft.rotation.y = Math.PI / 2;
  edlLeft.position.x = -1.72;
  const edlRight = new THREE.Mesh(edlPlaneGeo, edlRightMat);
  edlRight.rotation.y = Math.PI / 2;
  edlRight.position.x = 1.72;
  group.add(edlLeft, edlRight);

  // 隔離膜光學薄片
  const sepGeo = new THREE.PlaneGeometry(2.6, 2.7);
  const sepMat = createFresnelShellMaterial({
    rimColor: '#8ED1C6',
    coreColor: '#1F4B43',
    power: 2.0,
    baseAlpha: 0.05,
    rimAlpha: 0.28,
    doubleSide: true,
  });
  const separator = new THREE.Mesh(sepGeo, sepMat);
  separator.rotation.y = Math.PI / 2;
  group.add(separator);

  // 電場力線與流動電荷微脈衝（共用材質與幾何）
  const fieldMat = new THREE.LineBasicMaterial({
    color: 0xbfd3c8,
    transparent: true,
    opacity: 0.36,
  });
  const pulses: Array<{ mesh: THREE.Mesh; rowY: number; colZ: number; offset: number }> = [];
  const pulseGeo = new THREE.SphereGeometry(0.05, 10, 10);
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xeafbf7 });
  let pulseIdx = 0;

  for (let row = -1; row <= 1; row++) {
    for (let col = -1; col <= 1; col++) {
      const pts = [
        new THREE.Vector3(-1.82, row * 0.78, col * 0.75),
        new THREE.Vector3(1.82, row * 0.78, col * 0.75),
      ];
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), fieldMat));

      const pMesh = new THREE.Mesh(pulseGeo, pulseMat);
      pMesh.position.set(0, row * 0.78, col * 0.75);
      group.add(pMesh);
      pulses.push({ mesh: pMesh, rowY: row * 0.78, colZ: col * 0.75, offset: pulseIdx * 0.17 });
      pulseIdx++;
    }
  }

  type ElectrolyteIon = {
    holder: THREE.Group;
    chargedPos: THREE.Vector3;
    dischargedPos: THREE.Vector3;
    phase: number;
  };
  const ions: ElectrolyteIon[] = [];
  const ionGeo = new THREE.SphereGeometry(0.108, 18, 18);
  const cationMat = new THREE.MeshStandardMaterial({
    color: 0xf7e38f,
    emissive: 0xe0a835,
    emissiveIntensity: 1.05,
    metalness: 0.4,
    roughness: 0.2,
  });
  const anionMat = new THREE.MeshStandardMaterial({
    color: 0xef9a91,
    emissive: 0xc84e43,
    emissiveIntensity: 0.92,
    metalness: 0.4,
    roughness: 0.22,
  });
  const catGlowMat = assets.glowTexture
    ? new THREE.SpriteMaterial({
        map: assets.glowTexture,
        color: 0xf7e38f,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    : null;
  const anGlowMat = assets.glowTexture
    ? new THREE.SpriteMaterial({
        map: assets.glowTexture,
        color: 0xef9a91,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    : null;

  for (let i = 0; i < 24; i++) {
    const r = Math.floor(i / 4);
    const c = i % 4;
    const cy = -0.98 + r * 0.39 + (c % 2) * 0.08;
    const cz = -0.88 + c * 0.58;

    const catHolder = new THREE.Group();
    catHolder.add(new THREE.Mesh(ionGeo, cationMat));
    if (catGlowMat) {
      const catGlow = new THREE.Sprite(catGlowMat);
      catGlow.scale.set(0.36, 0.36, 1);
      catHolder.add(catGlow);
    }
    const catCharged = new THREE.Vector3(1.54 - (i % 2) * 0.22, cy, cz);
    const catFree = new THREE.Vector3(
      (seededUnit(i * 3.7 + 1) - 0.5) * 2.8,
      (seededUnit(i * 5.3 + 2) - 0.5) * 2.1,
      (seededUnit(i * 7.1 + 3) - 0.5) * 2.0,
    );
    catHolder.position.copy(catCharged);
    group.add(catHolder);
    ions.push({ holder: catHolder, chargedPos: catCharged, dischargedPos: catFree, phase: i * 0.45 });

    const anHolder = new THREE.Group();
    anHolder.add(new THREE.Mesh(ionGeo, anionMat));
    if (anGlowMat) {
      const anGlow = new THREE.Sprite(anGlowMat);
      anGlow.scale.set(0.36, 0.36, 1);
      anHolder.add(anGlow);
    }
    const anCharged = new THREE.Vector3(-1.54 + (i % 2) * 0.22, cy, cz);
    const anFree = new THREE.Vector3(
      (seededUnit(i * 6.1 + 11) - 0.5) * 2.8,
      (seededUnit(i * 2.7 + 13) - 0.5) * 2.1,
      (seededUnit(i * 8.9 + 17) - 0.5) * 2.0,
    );
    anHolder.position.copy(anCharged);
    group.add(anHolder);
    ions.push({ holder: anHolder, chargedPos: anCharged, dischargedPos: anFree, phase: i * 0.52 + 2.0 });
  }

  let chargeFactor = 1;

  return {
    group,
    defaultTheta: 0.42,
    defaultPhi: 1.24,
    defaultRadius: 7.25,
    update: (elapsed, dt, controls) => {
      const target = controls.supercapCharging ? 1 : 0;
      const step = controls.reduceMotion ? 1 : Math.min(1, dt * 4.5);
      chargeFactor += (target - chargeFactor) * step;

      for (const ion of ions) {
        const jitter = controls.reduceMotion ? 0 : Math.sin(elapsed * 2.4 + ion.phase) * 0.09;
        ion.holder.position.lerpVectors(ion.dischargedPos, ion.chargedPos, chargeFactor);
        ion.holder.position.y += jitter * (1 - chargeFactor * 0.72);
      }
      edlLeftMat.uniforms.uBaseAlpha.value = THREE.MathUtils.lerp(0.02, 0.16, chargeFactor);
      edlLeftMat.uniforms.uRimAlpha.value = THREE.MathUtils.lerp(0.05, 0.48, chargeFactor);
      edlRightMat.uniforms.uBaseAlpha.value = THREE.MathUtils.lerp(0.02, 0.16, chargeFactor);
      edlRightMat.uniforms.uRimAlpha.value = THREE.MathUtils.lerp(0.05, 0.48, chargeFactor);
      fieldMat.opacity = THREE.MathUtils.lerp(0.08, 0.5, chargeFactor);
      pulses.forEach((p) => {
        p.mesh.visible = chargeFactor > 0.25 && !controls.reduceMotion;
        const frac = (elapsed * 0.65 + p.offset) % 1;
        p.mesh.position.x = THREE.MathUtils.lerp(-1.82, 1.82, frac);
        const s = 0.7 + Math.sin(frac * Math.PI) * 0.62;
        p.mesh.scale.setScalar(s * chargeFactor);
      });
    },
  };
}

/** 05 · 量子電腦布洛赫球 — 渾天黃銅經緯量測環、極機率光帽與真空微塵 */
function buildBlochSphereSpecimen(assets: SharedAssets): SpecimenHandle {
  const group = new THREE.Group();
  const radius = 1.62;

  // GLSL 菲涅爾光學玻璃球殼（中心通透不混濁、邊緣清亮）
  const shellGeo = new THREE.SphereGeometry(radius, 56, 36);
  const shellMat = createFresnelShellMaterial({
    rimColor: '#9FD2F2',
    coreColor: '#163547',
    power: 2.5,
    baseAlpha: 0.04,
    rimAlpha: 0.54,
  });
  group.add(new THREE.Mesh(shellGeo, shellMat));

  // 外環精密渾天黃銅經緯量測框架與 24 刻度線
  const gimbalR = 1.88;
  const gimbalGeo = new THREE.TorusGeometry(gimbalR, 0.015, 10, 96);
  const gimbalMat = new THREE.MeshStandardMaterial({
    color: 0xd0a24c,
    metalness: 0.88,
    roughness: 0.24,
  });
  const gimbalEqu = new THREE.Mesh(gimbalGeo, gimbalMat);
  gimbalEqu.rotation.x = Math.PI / 2;
  const gimbalMer = new THREE.Mesh(gimbalGeo, gimbalMat);
  gimbalMer.rotation.y = Math.PI / 4;
  group.add(gimbalEqu, gimbalMer);

  const tickPts: number[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const len = i % 3 === 0 ? 0.14 : 0.075;
    tickPts.push(
      Math.cos(a) * (gimbalR - len), 0, Math.sin(a) * (gimbalR - len),
      Math.cos(a) * gimbalR, 0, Math.sin(a) * gimbalR,
    );
    const mx = Math.cos(a) * (gimbalR - len);
    const my = Math.sin(a) * (gimbalR - len);
    const mx2 = Math.cos(a) * gimbalR;
    const my2 = Math.sin(a) * gimbalR;
    const cosY = Math.cos(Math.PI / 4);
    const sinY = Math.sin(Math.PI / 4);
    tickPts.push(
      mx * cosY, my, -mx * sinY,
      mx2 * cosY, my2, -mx2 * sinY,
    );
  }
  const tickGeo = new THREE.BufferGeometry();
  tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPts, 3));
  group.add(
    new THREE.LineSegments(
      tickGeo,
      new THREE.LineBasicMaterial({ color: 0xf3df87, transparent: true, opacity: 0.42 }),
    ),
  );

  const makeRing = (rotX: number, rotY: number, color: number, opacity: number) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
    }
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity }),
    );
    line.rotation.x = rotX;
    line.rotation.y = rotY;
    return line;
  };
  group.add(makeRing(0, 0, 0xc7dcd1, 0.72));
  group.add(makeRing(Math.PI / 2, 0, 0x89bee0, 0.36));
  group.add(makeRing(Math.PI / 2, Math.PI / 2, 0x89bee0, 0.36));

  const axisLen = 2.08;
  const makeAxis = (from: THREE.Vector3, to: THREE.Vector3, color: number) =>
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([from, to]),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.76 }),
    );
  group.add(makeAxis(new THREE.Vector3(0, -axisLen, 0), new THREE.Vector3(0, axisLen, 0), 0xe6ece8));
  group.add(makeAxis(new THREE.Vector3(-axisLen, 0, 0), new THREE.Vector3(axisLen, 0, 0), 0x8ed1c6));
  group.add(makeAxis(new THREE.Vector3(0, 0, -axisLen), new THREE.Vector3(0, 0, axisLen), 0x8ed1c6));

  const labels: Array<[string, [number, number, number], string]> = [
    ['|0⟩', [0, 2.22, 0], '#F3DF87'],
    ['|1⟩', [0, -2.22, 0], '#E88D84'],
    ['|+⟩', [0, 0, 2.22], '#BFD3C8'],
    ['|-⟩', [0, 0, -2.22], '#BFD3C8'],
    ['|i⟩', [2.22, 0, 0], '#A9BCD6'],
  ];
  for (const [txt, pos, col] of labels) {
    const sp = createTextSprite(txt, col);
    if (sp) {
      sp.position.set(pos[0], pos[1], pos[2]);
      group.add(sp);
    }
  }

  const dotGeo = new THREE.SphereGeometry(0.068, 16, 16);
  const originDot = new THREE.Mesh(
    dotGeo,
    new THREE.MeshBasicMaterial({ color: 0xe6ece8 }),
  );
  const northDot = new THREE.Mesh(
    dotGeo,
    new THREE.MeshStandardMaterial({
      color: 0xf7e49c,
      emissive: 0xe3ac3e,
      emissiveIntensity: 0.95,
    }),
  );
  northDot.position.y = radius;
  const southDot = new THREE.Mesh(
    dotGeo,
    new THREE.MeshStandardMaterial({
      color: 0xef9c93,
      emissive: 0xc95248,
      emissiveIntensity: 0.85,
    }),
  );
  southDot.position.y = -radius;
  group.add(originDot, northDot, southDot);

  // 動態極機率光帽（隨 θ 顯示 |0⟩ cos²(θ/2) 與 |1⟩ sin²(θ/2) 強度）
  let northProbHalo: THREE.Sprite | null = null;
  let southProbHalo: THREE.Sprite | null = null;
  if (assets.glowTexture) {
    northProbHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: assets.glowTexture,
        color: 0xf3df87,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    northProbHalo.position.y = radius;
    southProbHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: assets.glowTexture,
        color: 0xe88d84,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    southProbHalo.position.y = -radius;
    group.add(northProbHalo, southProbHalo);
  }

  // HDR 態向量箭頭 |ψ⟩ 與光子輝光光環
  const statePivot = new THREE.Group();
  const shaftLen = radius - 0.24;
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, shaftLen, 16),
    new THREE.MeshStandardMaterial({
      color: 0xf5e293,
      emissive: 0xdca539,
      emissiveIntensity: 0.72,
      metalness: 0.65,
      roughness: 0.22,
    }),
  );
  shaft.position.y = shaftLen / 2;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.115, 0.28, 20),
    new THREE.MeshStandardMaterial({
      color: 0xf9ecb2,
      emissive: 0xebb545,
      emissiveIntensity: 1.05,
      metalness: 0.68,
      roughness: 0.18,
    }),
  );
  cone.position.y = radius - 0.14;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 20, 20),
    new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: 0xf5d678,
      emissiveIntensity: 1.65,
      roughness: 0.1,
    }),
  );
  beacon.position.y = radius;
  statePivot.add(shaft, cone, beacon);
  if (assets.glowTexture) {
    const beaconHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: assets.glowTexture,
        color: 0xfff2bc,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    beaconHalo.scale.set(0.62, 0.62, 1);
    beaconHalo.position.y = radius;
    statePivot.add(beaconHalo);
  }
  group.add(statePivot);

  // 赤道投影與垂直輔助線
  const dropGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, radius, 0),
  ]);
  group.add(
    new THREE.Line(
      dropGeo,
      new THREE.LineBasicMaterial({ color: 0xf3df87, transparent: true, opacity: 0.5 }),
    ),
  );
  const projGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 0),
  ]);
  group.add(
    new THREE.Line(
      projGeo,
      new THREE.LineBasicMaterial({ color: 0x8ed1c6, transparent: true, opacity: 0.72 }),
    ),
  );

  // 方位角基底輔助環
  const latPts = new Float32Array(97 * 3);
  const latGeo = new THREE.BufferGeometry();
  latGeo.setAttribute('position', new THREE.BufferAttribute(latPts, 3));
  group.add(
    new THREE.Line(
      latGeo,
      new THREE.LineBasicMaterial({ color: 0xf3df87, transparent: true, opacity: 0.2 }),
    ),
  );

  // 拉莫進動漸淡輝光拖尾弧
  const trailSegs = 48;
  const trailPos = new Float32Array((trailSegs + 1) * 3);
  const trailCol = new Float32Array((trailSegs + 1) * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  const trailMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Line(trailGeo, trailMat));

  // 36 顆量子真空環境微塵（球殼緩慢浮動）
  const dustCount = 36;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    const r = 2.1 + seededUnit(i * 4.1 + 1.2) * 1.05;
    const u = seededUnit(i * 8.3 + 2.5) * 2 - 1;
    const phi = seededUnit(i * 5.7 + 3.9) * Math.PI * 2;
    const s = Math.sqrt(Math.max(0, 1 - u * u));
    dustPos[i * 3] = r * s * Math.cos(phi);
    dustPos[i * 3 + 1] = r * u;
    dustPos[i * 3 + 2] = r * s * Math.sin(phi);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xa9cde6,
      size: 0.085,
      map: assets.glowTexture ?? undefined,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }),
  );
  group.add(dustPoints);

  let currentTheta = THREE.MathUtils.degToRad(52);
  let azimuth = 0.68;

  return {
    group,
    defaultTheta: 0.64,
    defaultPhi: 1.12,
    defaultRadius: 7.45,
    update: (_elapsed, dt, controls) => {
      const targetTheta = THREE.MathUtils.degToRad(controls.blochThetaDeg);
      const step = controls.reduceMotion ? 1 : Math.min(1, dt * 7);
      currentTheta += (targetTheta - currentTheta) * step;

      if (controls.isPlaying && !controls.reduceMotion) {
        azimuth += dt * 0.72;
        dustPoints.rotation.y += dt * 0.08;
      }

      const sinT = Math.sin(currentTheta);
      const cosT = Math.cos(currentTheta);
      const p0 = Math.pow(Math.cos(currentTheta / 2), 2);
      const p1 = Math.pow(Math.sin(currentTheta / 2), 2);

      if (northProbHalo) {
        const s0 = 0.24 + p0 * 0.64;
        northProbHalo.scale.set(s0, s0, 1);
        (northProbHalo.material as THREE.SpriteMaterial).opacity = 0.14 + p0 * 0.74;
      }
      if (southProbHalo) {
        const s1 = 0.24 + p1 * 0.64;
        southProbHalo.scale.set(s1, s1, 1);
        (southProbHalo.material as THREE.SpriteMaterial).opacity = 0.14 + p1 * 0.74;
      }

      const tipX = radius * sinT * Math.sin(azimuth);
      const tipY = radius * cosT;
      const tipZ = radius * sinT * Math.cos(azimuth);

      statePivot.rotation.set(0, azimuth, 0);
      statePivot.rotateX(currentTheta);

      const dropAttr = dropGeo.getAttribute('position') as THREE.BufferAttribute;
      dropAttr.setXYZ(0, tipX, tipY, tipZ);
      dropAttr.setXYZ(1, tipX, 0, tipZ);
      dropAttr.needsUpdate = true;

      const projAttr = projGeo.getAttribute('position') as THREE.BufferAttribute;
      projAttr.setXYZ(0, 0, 0, 0);
      projAttr.setXYZ(1, tipX, 0, tipZ);
      projAttr.needsUpdate = true;

      const ringR = radius * sinT;
      const ringAttr = latGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = ringAttr.array as Float32Array;
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        arr[i * 3] = Math.cos(a) * ringR;
        arr[i * 3 + 1] = tipY;
        arr[i * 3 + 2] = Math.sin(a) * ringR;
      }
      ringAttr.needsUpdate = true;

      // 更新拉莫進動輝光拖尾
      const tPosAttr = trailGeo.getAttribute('position') as THREE.BufferAttribute;
      const tColAttr = trailGeo.getAttribute('color') as THREE.BufferAttribute;
      const arcSpan = 1.65;
      for (let i = 0; i <= trailSegs; i++) {
        const t = i / trailSegs;
        const a = azimuth - (1 - t) * arcSpan;
        tPosAttr.setXYZ(i, ringR * Math.sin(a), tipY, ringR * Math.cos(a));
        const glow = t * t * 1.15;
        tColAttr.setXYZ(i, 0.96 * glow, 0.84 * glow, 0.44 * glow);
      }
      tPosAttr.needsUpdate = true;
      tColAttr.needsUpdate = true;
    },
  };
}

function buildSpecimenByIndex(
  index: number,
  assets: SharedAssets,
  useShadows: boolean,
): SpecimenHandle {
  switch (index % 5) {
    case 0:
      return buildNanorodsSpecimen(assets, useShadows);
    case 1:
      return buildFerromagneticSpecimen(assets, useShadows);
    case 2:
      return buildElectrochromicSpecimen(assets);
    case 3:
      return buildSupercapacitorSpecimen(assets, useShadows);
    default:
      return buildBlochSphereSpecimen(assets);
  }
}

function ThreePhysicsStageComponent({
  domainIndex,
  electrochromicBias,
  ferroOrdered,
  supercapCharging,
  blochThetaDeg,
  showLatticeWireframe,
  isPlaying,
  resetSignal,
  isMobile,
  reduceMotion,
  onWebGLFallback,
}: ThreePhysicsStageProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const controlsRef = useRef<DynamicControlState>({
    electrochromicBias,
    ferroOrdered,
    supercapCharging,
    blochThetaDeg,
    showLatticeWireframe,
    isPlaying,
    reduceMotion,
  });
  const onFallbackRef = useRef(onWebGLFallback);
  const activeSpecimenRef = useRef<SpecimenHandle | null>(null);
  const specimenCacheRef = useRef<Map<number, SpecimenHandle>>(new Map());
  const sceneRef = useRef<THREE.Scene | null>(null);
  const assetsRef = useRef<SharedAssets | null>(null);
  const useCinemaRef = useRef<boolean>(!isMobile && !reduceMotion);
  const orbitTargetRef = useRef({ theta: 0.65, phi: 1.08, radius: 7.05 });
  const orbitCurrentRef = useRef({ theta: 0.65, phi: 1.08, radius: 7.05 });
  const triggerRenderRef = useRef<() => void>(() => {});
  const resetCountRef = useRef(resetSignal);
  const domainIndexRef = useRef(domainIndex);
  const specimenEnterRef = useRef(1);
  const prevDomainRef = useRef(domainIndex);
  const shadowDirtyRef = useRef(true);
  const lastInteractionRef = useRef(0);

  useEffect(() => {
    controlsRef.current = {
      electrochromicBias,
      ferroOrdered,
      supercapCharging,
      blochThetaDeg,
      showLatticeWireframe,
      isPlaying,
      reduceMotion,
    };
    lastInteractionRef.current = performance.now();
    triggerRenderRef.current();
  }, [
    electrochromicBias,
    ferroOrdered,
    supercapCharging,
    blochThetaDeg,
    showLatticeWireframe,
    isPlaying,
    reduceMotion,
  ]);

  useEffect(() => {
    onFallbackRef.current = onWebGLFallback;
  }, [onWebGLFallback]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const useCinema = !isMobile && !reduceMotion;
    useCinemaRef.current = useCinema;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: false,
        antialias: true,
        powerPreference: 'default',
      });
    } catch {
      onFallbackRef.current?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1 : 1.25);
    renderer.setPixelRatio(dpr);

    if (useCinema) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
    }

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 暗房光學漸層與微噪點底景（隨領域與物理狀態平滑變換）
    const backdrop = createDarkroomBackdrop();
    scene.add(backdrop.mesh);

    // 攝影棚柔光箱環境反射貼圖（提升 PBR 清漆、金屬與虹彩薄膜質感）
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = useCinema ? 0.56 : 0.52;

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 45);

    // 電影感明暗對比三點布光（主燈投射柔和實體陰影）
    const hemiLight = new THREE.HemisphereLight(0xdfe8e4, 0x0a1712, 0.28);
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
    keyLight.position.set(4.8, 6.8, 5.2);
    if (useCinema) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
      keyLight.shadow.camera.near = 1.5;
      keyLight.shadow.camera.far = 18;
      keyLight.shadow.camera.left = -4.2;
      keyLight.shadow.camera.right = 4.2;
      keyLight.shadow.camera.top = 4.2;
      keyLight.shadow.camera.bottom = -4.2;
    }
    const fillLight = new THREE.DirectionalLight(0x5fa2cc, 0.55);
    fillLight.position.set(-5.2, 2.0, -3.5);
    const rimLight = new THREE.DirectionalLight(0xf3df87, 0.52);
    rimLight.position.set(0.4, -3.0, -5.2);
    scene.add(hemiLight, keyLight, fillLight, rimLight);

    // 建立共用程序化貼圖快取
    const glowTexture = createSoftGlowTexture();
    const ceramic = createCeramicMicroTextures();
    const substrateBump = createSubstrateEtchTexture();
    const textureSet = new Set<THREE.Texture>();
    if (glowTexture) textureSet.add(glowTexture);
    if (ceramic.normal) textureSet.add(ceramic.normal);
    if (ceramic.roughness) textureSet.add(ceramic.roughness);
    if (substrateBump) textureSet.add(substrateBump);

    const assets: SharedAssets = {
      glowTexture,
      ceramicNormal: ceramic.normal,
      ceramicRoughness: ceramic.roughness,
      substrateBump,
      textureSet,
    };
    assetsRef.current = assets;

    const specimenCache = specimenCacheRef.current;
    const initialSpecimen = buildSpecimenByIndex(domainIndex, assets, useCinema);
    specimenCache.set(domainIndex, initialSpecimen);
    activeSpecimenRef.current = initialSpecimen;
    scene.add(initialSpecimen.group);
    orbitTargetRef.current = {
      theta: initialSpecimen.defaultTheta,
      phi: initialSpecimen.defaultPhi,
      radius: initialSpecimen.defaultRadius,
    };
    orbitCurrentRef.current = { ...orbitTargetRef.current };

    // 4x MSAA 半浮點選擇性泛光後製管線（僅桌機啟用）
    let composer: EffectComposer | null = null;
    let renderTarget: THREE.WebGLRenderTarget | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let outputPass: OutputPass | null = null;

    const initW = Math.max(container.clientWidth, 1);
    const initH = Math.max(container.clientHeight, 1);
    camera.aspect = initW / initH;
    camera.updateProjectionMatrix();
    renderer.setSize(initW, initH, false);

    if (useCinema) {
      renderTarget = new THREE.WebGLRenderTarget(initW, initH, {
        type: THREE.HalfFloatType,
        samples: renderer.capabilities.isWebGL2 ? 2 : 0,
      });
      composer = new EffectComposer(renderer, renderTarget);
      composer.setPixelRatio(dpr);
      composer.setSize(initW, initH);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(initW / 4)), Math.max(1, Math.floor(initH / 4))),
        0.3,
        0.5,
        1.08,
      );
      composer.addPass(bloomPass);
      outputPass = new OutputPass();
      composer.addPass(outputPass);
    }

    const updateSize = () => {
      if (!renderer || !container) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (composer && bloomPass) {
        composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1 : 1.25));
        composer.setSize(w, h);
        bloomPass.setSize(Math.max(1, Math.floor(w / 4)), Math.max(1, Math.floor(h / 4)));
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      updateSize();
      triggerRender();
    });
    resizeObserver.observe(container);

    let isVisible = true;
    let isTabVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let isVtPaused = false;
    let isDragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let rafId = 0;
    let lastRenderTime = performance.now();
    let elapsed = 0;
    let shadowNeedsFinalBake = true;

    const targetBase = new THREE.Color();
    const targetMid = new THREE.Color();
    const targetWarm = new THREE.Color();
    const targetCool = new THREE.Color();
    const targetFill = new THREE.Color();
    const targetRim = new THREE.Color();

    const renderFrame = (dt: number) => {
      if (!renderer) return;
      const c = controlsRef.current;
      backdrop.uniforms.uTime.value = elapsed;

      // 依當前領域與物理控制項平滑插值棚拍暗房色溫與補光／輪廓光
      const dIdx = Math.max(0, Math.min(DOMAIN_STUDIO_PALETTES.length - 1, domainIndexRef.current));
      const pal = DOMAIN_STUDIO_PALETTES[dIdx];
      targetBase.copy(pal.base);
      targetMid.copy(pal.mid);
      targetWarm.copy(pal.warm);
      targetCool.copy(pal.cool);
      targetFill.copy(pal.fill);
      targetRim.copy(pal.rim);

      if (dIdx === 1) {
        targetWarm.copy(c.ferroOrdered ? FERRO_ORDERED_WARM : FERRO_THERMAL_WARM);
        targetRim.copy(c.ferroOrdered ? FERRO_ORDERED_RIM : FERRO_THERMAL_RIM);
      } else if (dIdx === 2) {
        const b = THREE.MathUtils.clamp(c.electrochromicBias, 0, 1);
        targetBase.copy(EC_BLEACHED_BASE).lerp(EC_COLORED_BASE, b);
        targetMid.copy(EC_BLEACHED_MID).lerp(EC_COLORED_MID, b);
        targetCool.copy(EC_BLEACHED_COOL).lerp(EC_COLORED_COOL, b);
        targetWarm.copy(EC_BLEACHED_WARM).lerp(EC_COLORED_WARM, b);
      }

      const colorStep = c.reduceMotion ? 1 : Math.min(1, dt * 4.5);
      backdrop.uniforms.uBaseColor.value.lerp(targetBase, colorStep);
      backdrop.uniforms.uMidColor.value.lerp(targetMid, colorStep);
      backdrop.uniforms.uWarmSpot.value.lerp(targetWarm, colorStep);
      backdrop.uniforms.uCoolLift.value.lerp(targetCool, colorStep);
      fillLight.color.lerp(targetFill, colorStep);
      rimLight.color.lerp(targetRim, colorStep);

      if (!isDragging && c.isPlaying && !c.reduceMotion) {
        orbitTargetRef.current.theta += dt * 0.22;
      }

      const damp = c.reduceMotion ? 1 : Math.min(1, dt * 8.0);
      orbitCurrentRef.current.theta +=
        (orbitTargetRef.current.theta - orbitCurrentRef.current.theta) * damp;
      orbitCurrentRef.current.phi +=
        (orbitTargetRef.current.phi - orbitCurrentRef.current.phi) * damp;
      orbitCurrentRef.current.radius +=
        (orbitTargetRef.current.radius - orbitCurrentRef.current.radius) * damp;

      const { theta, phi, radius } = orbitCurrentRef.current;
      camera.position.set(
        radius * Math.sin(phi) * Math.sin(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.cos(theta),
      );
      camera.lookAt(0, 0, 0);

      // 切換標本時的柔和顯微鏡調焦浮現動畫
      if (c.reduceMotion) {
        specimenEnterRef.current = 1;
      } else if (specimenEnterRef.current < 1) {
        specimenEnterRef.current = Math.min(1, specimenEnterRef.current + dt / 0.45);
      }
      const sp = activeSpecimenRef.current;
      if (sp) {
        const ease = 1 - Math.pow(1 - specimenEnterRef.current, 3);
        sp.group.scale.setScalar(0.92 + 0.08 * ease);
        sp.group.position.y = -0.14 * (1 - ease);
        sp.update(elapsed, dt, c);
      }

      if (useCinema) {
        if (shadowDirtyRef.current) {
          renderer.shadowMap.needsUpdate = true;
          shadowDirtyRef.current = false;
          shadowNeedsFinalBake = specimenEnterRef.current < 1;
        } else if (specimenEnterRef.current >= 1 && shadowNeedsFinalBake) {
          renderer.shadowMap.needsUpdate = true;
          shadowNeedsFinalBake = false;
        }
      }

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      const isInteractive =
        isDragging ||
        specimenEnterRef.current < 0.999 ||
        now - lastInteractionRef.current < 450 ||
        Math.abs(orbitTargetRef.current.theta - orbitCurrentRef.current.theta) > 0.002 ||
        Math.abs(orbitTargetRef.current.phi - orbitCurrentRef.current.phi) > 0.002 ||
        Math.abs(orbitTargetRef.current.radius - orbitCurrentRef.current.radius) > 0.004;

      if (!isInteractive && now - lastRenderTime < 32) {
        if (
          isVisible &&
          isTabVisible &&
          !isVtPaused &&
          controlsRef.current.isPlaying &&
          !controlsRef.current.reduceMotion
        ) {
          rafId = window.requestAnimationFrame(tick);
        }
        return;
      }

      const dt = Math.min(0.06, Math.max(0.001, (now - lastRenderTime) / 1000));
      lastRenderTime = now;
      if (controlsRef.current.isPlaying && !controlsRef.current.reduceMotion) {
        elapsed += dt;
      }
      renderFrame(dt);

      const needsContinuous =
        (isVisible &&
          isTabVisible &&
          !isVtPaused &&
          controlsRef.current.isPlaying &&
          !controlsRef.current.reduceMotion) ||
        isInteractive;

      if (needsContinuous && isVisible && isTabVisible && !isVtPaused) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const triggerRender = () => {
      if (!isVisible || !isTabVisible || isVtPaused) return;
      if (!rafId) {
        lastRenderTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };
    triggerRenderRef.current = triggerRender;

    const onVtState = (e: Event) => {
      const active = Boolean((e as CustomEvent<{ active?: boolean }>).detail?.active);
      isVtPaused = active;
      if (active) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        triggerRender();
      }
    };
    window.addEventListener(THEME_VT_STATE_EVENT, onVtState);

    renderFrame(0.016);
    triggerRender();

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        if (isVisible) triggerRender();
        else if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(container);

    const onVisibility = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible && isVisible) triggerRender();
      else if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      onFallbackRef.current?.();
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    let activePointerId: number | null = null;
    let activePointerType = '';
    let startPointerX = 0;
    let startPointerY = 0;
    let dragCommitted = false;

    const resetOrbitView = () => {
      const sp = activeSpecimenRef.current;
      if (!sp) return;
      lastInteractionRef.current = performance.now();
      orbitTargetRef.current = {
        theta: sp.defaultTheta,
        phi: sp.defaultPhi,
        radius: sp.defaultRadius,
      };
      triggerRender();
    };

    const onPointerDown = (e: PointerEvent) => {
      lastInteractionRef.current = performance.now();
      activePointerId = e.pointerId;
      activePointerType = e.pointerType;
      startPointerX = e.clientX;
      startPointerY = e.clientY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      if (e.pointerType !== 'touch') {
        isDragging = true;
        dragCommitted = true;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          /* ignore synthetic pointer events */
        }
        triggerRender();
      } else {
        // 觸控先不鎖定指標，待水平滑動明顯大於垂直才接管 3D 旋轉，避免搶走頁面捲動
        isDragging = false;
        dragCommitted = false;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      if (!dragCommitted) {
        if (activePointerType !== 'touch') return;
        const totalDx = e.clientX - startPointerX;
        const totalDy = e.clientY - startPointerY;
        if (Math.hypot(totalDx, totalDy) < 8) return;
        if (Math.abs(totalDx) > Math.abs(totalDy) * 1.2) {
          dragCommitted = true;
          isDragging = true;
          lastPointerX = e.clientX;
          lastPointerY = e.clientY;
          try {
            canvas.setPointerCapture(e.pointerId);
          } catch {
            /* ignore */
          }
        } else {
          activePointerId = null;
          isDragging = false;
          dragCommitted = false;
          return;
        }
      }
      if (!isDragging) return;
      lastInteractionRef.current = performance.now();
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      orbitTargetRef.current.theta -= dx * 0.0085;
      orbitTargetRef.current.phi = THREE.MathUtils.clamp(
        orbitTargetRef.current.phi - dy * 0.0075,
        0.28,
        Math.PI - 0.28,
      );
      triggerRender();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      const wasCommitted = dragCommitted;
      activePointerId = null;
      dragCommitted = false;
      isDragging = false;
      if (wasCommitted) {
        try {
          canvas.releasePointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
        triggerRender();
      }
    };

    const onDoubleClick = () => {
      resetOrbitView();
    };

    const onCanvasKeyDown = (e: KeyboardEvent) => {
      lastInteractionRef.current = performance.now();
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        orbitTargetRef.current.theta += 0.22;
        triggerRender();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        orbitTargetRef.current.theta -= 0.22;
        triggerRender();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        orbitTargetRef.current.phi = THREE.MathUtils.clamp(
          orbitTargetRef.current.phi - 0.16,
          0.28,
          Math.PI - 0.28,
        );
        triggerRender();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        orbitTargetRef.current.phi = THREE.MathUtils.clamp(
          orbitTargetRef.current.phi + 0.16,
          0.28,
          Math.PI - 0.28,
        );
        triggerRender();
      } else if (e.key === 'r' || e.key === 'R' || e.key === '0') {
        e.preventDefault();
        resetOrbitView();
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('dblclick', onDoubleClick);
    canvas.addEventListener('keydown', onCanvasKeyDown);

    return () => {
      triggerRenderRef.current = () => {};
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener(THEME_VT_STATE_EVENT, onVtState);
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('dblclick', onDoubleClick);
      canvas.removeEventListener('keydown', onCanvasKeyDown);

      for (const sp of specimenCache.values()) {
        scene.remove(sp.group);
        disposeObject3D(sp.group, textureSet);
      }
      specimenCache.clear();
      activeSpecimenRef.current = null;
      scene.remove(backdrop.mesh);
      backdrop.mesh.geometry.dispose();
      (backdrop.mesh.material as THREE.Material).dispose();

      glowTexture?.dispose();
      ceramic.normal?.dispose();
      ceramic.roughness?.dispose();
      substrateBump?.dispose();

      bloomPass?.dispose();
      outputPass?.dispose();
      composer?.dispose();
      renderTarget?.dispose();

      scene.environment = null;
      envTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
      renderer?.dispose();

      sceneRef.current = null;
      assetsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile, reduceMotion]);

  // 切換研究領域時快取並重用 3D 標本（首次建立後零重複幾何與貼圖編譯），卸載時統一釋放 GPU 資源
  useEffect(() => {
    domainIndexRef.current = domainIndex;
    const isSwitch = prevDomainRef.current !== domainIndex;
    prevDomainRef.current = domainIndex;
    const scene = sceneRef.current;
    const assets = assetsRef.current;
    if (!scene || !assets) return;
    if (!isSwitch && activeSpecimenRef.current) return;
    if (activeSpecimenRef.current) {
      scene.remove(activeSpecimenRef.current.group);
      activeSpecimenRef.current = null;
    }
    let next = specimenCacheRef.current.get(domainIndex);
    if (!next) {
      next = buildSpecimenByIndex(domainIndex, assets, useCinemaRef.current);
      specimenCacheRef.current.set(domainIndex, next);
    }
    shadowDirtyRef.current = true;
    lastInteractionRef.current = performance.now();
    if (!controlsRef.current.reduceMotion) {
      specimenEnterRef.current = 0;
      next.group.scale.setScalar(0.92);
      next.group.position.y = -0.14;
    } else {
      specimenEnterRef.current = 1;
      next.group.scale.setScalar(1);
      next.group.position.y = 0;
    }
    activeSpecimenRef.current = next;
    scene.add(next.group);
    orbitTargetRef.current = {
      theta: next.defaultTheta,
      phi: next.defaultPhi,
      radius: next.defaultRadius,
    };
    if (!controlsRef.current.reduceMotion) {
      orbitCurrentRef.current.radius = next.defaultRadius + 0.85;
    }
    triggerRenderRef.current();
  }, [domainIndex]);

  useEffect(() => {
    if (resetSignal === resetCountRef.current) return;
    resetCountRef.current = resetSignal;
    const sp = activeSpecimenRef.current;
    if (!sp) return;
    lastInteractionRef.current = performance.now();
    orbitTargetRef.current = {
      theta: sp.defaultTheta,
      phi: sp.defaultPhi,
      radius: sp.defaultRadius,
    };
    triggerRenderRef.current();
  }, [resetSignal]);

  return (
    <div ref={containerRef} className="relative h-full w-full bg-[#081012]">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="application"
        aria-label="3D 物理標本畫布，可使用方向鍵旋轉，按 R 鍵重設視角 / Interactive 3D specimen canvas. Use arrow keys to rotate, press R to reset view."
        className="block h-full w-full cursor-grab touch-pan-y select-none active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#F3DF87]"
      />
    </div>
  );
}

export const ThreePhysicsStage = memo(ThreePhysicsStageComponent);
