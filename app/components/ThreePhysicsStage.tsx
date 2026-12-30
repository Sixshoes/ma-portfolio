'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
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
  const size = 256;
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
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  for (let r = 24; r < 248; r += 18) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 54 === 0 ? '#a8a8a8' : '#646464';
    ctx.lineWidth = r % 54 === 0 ? 2 : 1;
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 32, cy + Math.sin(a) * 32);
    ctx.lineTo(cx + Math.cos(a) * 244, cy + Math.sin(a) * 244);
    ctx.strokeStyle = 'rgba(155,155,155,0.45)';
    ctx.lineWidth = 1;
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

/** 暗房光學漸層與微粒噪點全螢幕背景著色器（與 #102019 無縫融合且杜絕 UnrealBloomPass alpha 黑底問題） */
function createDarkroomBackdrop(): { mesh: THREE.Mesh; uniforms: { uTime: { value: number } } } {
  const uniforms = {
    uTime: { value: 0 },
    uBaseColor: { value: new THREE.Color('#0C1813') },
    uMidColor: { value: new THREE.Color('#132720') },
    uWarmSpot: { value: new THREE.Color('#2B2212') },
    uCoolLift: { value: new THREE.Color('#112936') },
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
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    mesh.geometry?.dispose();
    if (mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of materials) {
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

/** 01 · 一維金屬氧化物六角奈米柱陣列（WO₃ / ZnO [001]）— 陶瓷 PBR 微紋理、實體柔影與 HDR 金頂輝光 */
function buildNanorodsSpecimen(assets: SharedAssets, useShadows: boolean): SpecimenHandle {
  const group = new THREE.Group();
  const baseY = -1.05;

  // 藍寶石／FTO 精密蝕刻載台
  const subGeo = new THREE.CylinderGeometry(2.68, 2.82, 0.16, 64);
  const subMat = new THREE.MeshStandardMaterial({
    color: 0x0f1f18,
    metalness: 0.28,
    roughness: 0.68,
    bumpMap: assets.substrateBump ?? undefined,
    bumpScale: 0.025,
  });
  const substrate = new THREE.Mesh(subGeo, subMat);
  substrate.position.y = baseY - 0.08;
  substrate.receiveShadow = useShadows;
  group.add(substrate);

  // 外圈精密倒角金屬邊環
  const rimGeo = new THREE.TorusGeometry(2.67, 0.02, 12, 80);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x4b6e61,
    metalness: 0.66,
    roughness: 0.42,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = baseY + 0.005;
  group.add(rim);

  const ringMat = new THREE.LineBasicMaterial({
    color: 0x79b29d,
    transparent: true,
    opacity: 0.36,
  });
  for (const r of [1.1, 1.9, 2.48]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, baseY + 0.015, Math.sin(a) * r));
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat.clone()));
  }
  ringMat.dispose();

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
  const rodCaps: THREE.Mesh[] = [];
  const palette = [0x144b66, 0x1a5e58, 0x113a54, 0x1f6278];

  rodCoords.forEach((coord, idx) => {
    const rSeed = seededUnit(idx * 3.1 + 1.4);
    const height =
      coord.ring === 0 ? 2.58 : coord.ring === 1 ? 1.65 + rSeed * 0.84 : 0.94 + rSeed * 0.96;
    const radiusTop = coord.ring === 0 ? 0.245 : 0.172 + rSeed * 0.055;
    const radiusBot = radiusTop * 1.1;

    const geo = new THREE.CylinderGeometry(radiusTop, radiusBot, height, 6);
    const mat = new THREE.MeshStandardMaterial({
      color: palette[idx % palette.length],
      emissive: idx === 0 ? 0x0f3240 : 0x05141a,
      emissiveIntensity: idx === 0 ? 0.28 : 0.12,
      metalness: 0.46,
      roughness: 0.38,
      normalMap: assets.ceramicNormal ?? undefined,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: assets.ceramicRoughness ?? undefined,
    });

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
          power: 2.8,
          baseAlpha: 0.02,
          rimAlpha: 0.36,
        }),
      );
      fresMesh.position.y = height / 2;
      holder.add(fresMesh);
    }

    // HDR [001] 頂面金／青瓷帽（控制發光強度，呈現溫潤琥珀金微光不爆白）
    const isGoldCap = idx % 3 === 0;
    const capGeo = new THREE.CylinderGeometry(radiusTop * 0.96, radiusTop * 0.98, 0.055, 6);
    const capMat = new THREE.MeshStandardMaterial({
      color: isGoldCap ? 0xe8c766 : 0x62b0a4,
      emissive: isGoldCap ? 0xc88f28 : 0x216e66,
      emissiveIntensity: isGoldCap ? 0.58 : 0.14,
      metalness: 0.48,
      roughness: 0.42,
    });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = height + 0.024;
    cap.castShadow = useShadows;
    holder.add(cap);
    rodCaps.push(cap);

    // 精緻晶面稜線
    const edges = new THREE.EdgesGeometry(geo, 16);
    const edgeMat = new THREE.LineBasicMaterial({
      color: idx === 0 ? 0xf3df87 : 0x83b9da,
      transparent: true,
      opacity: idx === 0 ? 0.85 : 0.48,
    });
    const lines = new THREE.LineSegments(edges, edgeMat);
    lines.position.y = height / 2;
    holder.add(lines);
    wireSegments.push(lines);

    group.add(holder);
  });

  // 上升發光載子微粒
  const moteCount = 54;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSpeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const a = seededUnit(i * 7.3) * Math.PI * 2;
    const rad = 0.22 + seededUnit(i * 2.9) * 2.22;
    motePositions[i * 3] = Math.cos(a) * rad;
    motePositions[i * 3 + 1] = baseY + 0.2 + seededUnit(i * 11.1) * 3.2;
    motePositions[i * 3 + 2] = Math.sin(a) * rad;
    moteSpeeds[i] = 0.22 + seededUnit(i * 4.7) * 0.3;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xf7e7a1,
    size: 0.135,
    map: assets.glowTexture ?? undefined,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  group.add(new THREE.Points(moteGeo, moteMat));

  return {
    group,
    defaultTheta: 0.65,
    defaultPhi: 1.08,
    defaultRadius: 7.05,
    update: (elapsed, dt, controls) => {
      for (const seg of wireSegments) {
        seg.visible = controls.showLatticeWireframe;
      }
      if (!controls.reduceMotion) {
        rodCaps.forEach((cap, idx) => {
          const mat = cap.material as THREE.MeshStandardMaterial;
          const isGold = idx % 3 === 0;
          const base = isGold ? 0.84 : 0.28;
          mat.emissiveIntensity = base + Math.sin(elapsed * 2.0 + idx * 0.65) * 0.14;
        });
        if (controls.isPlaying) {
          const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = attr.array as Float32Array;
          for (let i = 0; i < moteCount; i++) {
            arr[i * 3 + 1] += moteSpeeds[i] * dt;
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

/** 02 · 二維凡德瓦鐵磁蜂巢晶格與自旋陣列 — GLSL 菲涅爾彩虹薄膜與高光自旋矢 */
function buildFerromagneticSpecimen(useShadows: boolean): SpecimenHandle {
  const group = new THREE.Group();
  type SpinNode = {
    arrowGroup: THREE.Group;
    shaftMat: THREE.MeshStandardMaterial;
    coneMat: THREE.MeshStandardMaterial;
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
    opacity: 0.48,
  });
  const interlayerMat = new THREE.LineBasicMaterial({
    color: 0x5d8d81,
    transparent: true,
    opacity: 0.26,
  });

  const positionsPerLayer: THREE.Vector3[][] = [[], []];

  layerYs.forEach((ly, layerIdx) => {
    // GLSL 菲涅爾光學二維薄膜層
    const plateGeo = new THREE.CylinderGeometry(2.58, 2.58, 0.036, 6);
    const plateMat = createFresnelShellMaterial({
      rimColor: layerIdx === 0 ? '#7FB3D5' : '#8ED1C6',
      coreColor: layerIdx === 0 ? '#123244' : '#18403A',
      power: 1.9,
      baseAlpha: 0.16,
      rimAlpha: 0.56,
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
        opacity: 0.52,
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
    group.add(new THREE.LineSegments(bondGeo, bondMat.clone()));

    const atomGeo = new THREE.SphereGeometry(0.145, 24, 24);
    const shaftGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.62, 12);
    const coneGeo = new THREE.ConeGeometry(0.095, 0.25, 16);

    pts.forEach((p, idx) => {
      const atomMat = new THREE.MeshPhysicalMaterial({
        color: layerIdx === 0 ? 0x7fb3d5 : 0x8ed1c6,
        emissive: layerIdx === 0 ? 0x16425b : 0x174d46,
        emissiveIntensity: 0.35,
        metalness: 0.62,
        roughness: 0.2,
        clearcoat: 0.85,
        clearcoatRoughness: 0.16,
      });
      const atom = new THREE.Mesh(atomGeo.clone(), atomMat);
      atom.position.copy(p);
      atom.castShadow = useShadows;
      group.add(atom);

      const arrowGroup = new THREE.Group();
      arrowGroup.position.copy(p);

      const shaftMat = new THREE.MeshStandardMaterial({
        color: 0xf3df87,
        emissive: 0xdba63d,
        emissiveIntensity: 0.52,
        metalness: 0.72,
        roughness: 0.22,
      });
      const coneMat = new THREE.MeshStandardMaterial({
        color: 0xf9ecb0,
        emissive: 0xebb74e,
        emissiveIntensity: 1.05,
        metalness: 0.76,
        roughness: 0.18,
      });

      const shaft = new THREE.Mesh(shaftGeo.clone(), shaftMat);
      shaft.position.y = 0.08;
      const cone = new THREE.Mesh(coneGeo.clone(), coneMat);
      cone.position.y = 0.46;
      arrowGroup.add(shaft, cone);
      group.add(arrowGroup);

      const seed = idx * 4.3 + layerIdx * 17.1;
      spinNodes.push({
        arrowGroup,
        shaftMat,
        coneMat,
        seedX: (seededUnit(seed) - 0.5) * 2.4,
        seedZ: (seededUnit(seed + 1.9) - 0.5) * 2.4,
        phase: seededUnit(seed + 3.1) * Math.PI * 2,
      });
    });

    atomGeo.dispose();
    shaftGeo.dispose();
    coneGeo.dispose();
  });

  bondMat.dispose();
  const interPts: number[] = [];
  const count = Math.min(positionsPerLayer[0].length, positionsPerLayer[1].length);
  for (let i = 0; i < count; i++) {
    const a = positionsPerLayer[0][i];
    const b = positionsPerLayer[1][i];
    interPts.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  const interGeo = new THREE.BufferGeometry();
  interGeo.setAttribute('position', new THREE.Float32BufferAttribute(interPts, 3));
  group.add(new THREE.LineSegments(interGeo, interlayerMat));

  const goldColor = new THREE.Color(0xf3df87);
  const goldEmissive = new THREE.Color(0xebb74e);
  const coralColor = new THREE.Color(0xe88d84);
  const coralEmissive = new THREE.Color(0xd15247);
  let orderFactor = 1;

  return {
    group,
    defaultTheta: 0.52,
    defaultPhi: 1.05,
    defaultRadius: 6.9,
    update: (elapsed, dt, controls) => {
      const target = controls.ferroOrdered ? 1 : 0;
      const step = controls.reduceMotion ? 1 : Math.min(1, dt * 6);
      orderFactor += (target - orderFactor) * step;

      for (const node of spinNodes) {
        const wave = controls.reduceMotion ? 0 : Math.sin(elapsed * 2.3 + node.phase) * 0.08;
        const disorderX =
          node.seedX + (controls.reduceMotion ? 0 : Math.sin(elapsed * 1.9 + node.phase) * 0.55);
        const disorderZ =
          node.seedZ + (controls.reduceMotion ? 0 : Math.cos(elapsed * 2.2 + node.phase) * 0.55);

        node.arrowGroup.rotation.x = THREE.MathUtils.lerp(disorderX, wave, orderFactor);
        node.arrowGroup.rotation.z = THREE.MathUtils.lerp(disorderZ, wave * 0.7, orderFactor);
        node.shaftMat.color.copy(coralColor).lerp(goldColor, orderFactor);
        node.shaftMat.emissive.copy(coralEmissive).lerp(goldEmissive, orderFactor);
        node.coneMat.color.copy(coralColor).lerp(goldColor, orderFactor);
        node.coneMat.emissive.copy(coralEmissive).lerp(goldEmissive, orderFactor);
        node.coneMat.emissiveIntensity =
          controls.reduceMotion ? 0.9 : 0.96 + Math.sin(elapsed * 2.4 + node.phase) * 0.16;
      }
    },
  };
}

/** 03 · 電致變色 WO₆ 八面體晶格與 Li⁺ 嵌脫動態 — Clearcoat 玻璃晶體與 HDR 金黃離子通道 */
function buildElectrochromicSpecimen(assets: SharedAssets): SpecimenHandle {
  const group = new THREE.Group();
  const frameGeo = new THREE.BoxGeometry(3.85, 2.55, 3.85);
  const frameEdges = new THREE.EdgesGeometry(frameGeo);
  const frameLines = new THREE.LineSegments(
    frameEdges,
    new THREE.LineBasicMaterial({ color: 0x7fb3d5, transparent: true, opacity: 0.34 }),
  );
  frameGeo.dispose();
  group.add(frameLines);

  const octMats: THREE.MeshPhysicalMaterial[] = [];
  const octEdgeMats: THREE.LineBasicMaterial[] = [];
  const coreMats: THREE.MeshStandardMaterial[] = [];

  const xs = [-1.1, 0, 1.1];
  const ys = [-0.55, 0.55];
  const zs = [-1.1, 0, 1.1];
  const octGeo = new THREE.OctahedronGeometry(0.46, 0);
  const coreGeo = new THREE.SphereGeometry(0.115, 16, 16);

  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        const octMat = new THREE.MeshPhysicalMaterial({
          color: 0xd7e6df,
          emissive: 0x103657,
          emissiveIntensity: 0.08,
          roughness: 0.22,
          metalness: 0.12,
          clearcoat: 1.0,
          clearcoatRoughness: 0.14,
          ior: 1.65,
          reflectivity: 0.9,
          normalMap: assets.ceramicNormal ?? undefined,
          normalScale: new THREE.Vector2(0.08, 0.08),
          transparent: true,
          opacity: 0.28,
        });
        octMats.push(octMat);

        const oct = new THREE.Mesh(octGeo.clone(), octMat);
        oct.position.set(x, y, z);
        oct.rotation.y = Math.PI / 4;
        group.add(oct);

        const edgeMat = new THREE.LineBasicMaterial({
          color: 0xe6ece8,
          transparent: true,
          opacity: 0.45,
        });
        octEdgeMats.push(edgeMat);
        const edge = new THREE.LineSegments(new THREE.EdgesGeometry(octGeo), edgeMat);
        edge.position.set(x, y, z);
        edge.rotation.y = Math.PI / 4;
        group.add(edge);

        const coreMat = new THREE.MeshStandardMaterial({
          color: 0xc8d9e6,
          emissive: 0x3b8bc4,
          emissiveIntensity: 0.45,
          metalness: 0.65,
          roughness: 0.22,
        });
        coreMats.push(coreMat);
        const core = new THREE.Mesh(coreGeo.clone(), coreMat);
        core.position.set(x, y, z);
        group.add(core);
      }
    }
  }
  octGeo.dispose();
  coreGeo.dispose();

  // 垂直 Li+ 擴散通道微光束
  const channelMats: THREE.LineBasicMaterial[] = [];
  for (const cx of [-0.55, 0.55]) {
    for (const cz of [-0.55, 0.55]) {
      const chMat = new THREE.LineBasicMaterial({
        color: 0xf3df87,
        transparent: true,
        opacity: 0.2,
      });
      channelMats.push(chMat);
      const chGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(cx, -1.25, cz),
        new THREE.Vector3(cx, 1.45, cz),
      ]);
      group.add(new THREE.Line(chGeo, chMat));
    }
  }

  type IonItem = {
    mesh: THREE.Mesh;
    outer: THREE.Vector3;
    inner: THREE.Vector3;
    phase: number;
  };
  const ions: IonItem[] = [];
  const ionGeo = new THREE.SphereGeometry(0.118, 20, 20);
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
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfae79c,
      emissive: 0xe6af3c,
      emissiveIntensity: 1.25,
      metalness: 0.45,
      roughness: 0.18,
    });
    const mesh = new THREE.Mesh(ionGeo.clone(), mat);
    mesh.position.copy(outer);
    group.add(mesh);
    ions.push({ mesh, outer, inner, phase: idx * 0.65 });
  });
  ionGeo.dispose();

  const bleachedOct = new THREE.Color(0xd7e6df);
  const coloredOct = new THREE.Color(0x16538a);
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

      octMats.forEach((mat) => {
        mat.color.copy(bleachedOct).lerp(coloredOct, currentBias);
        mat.opacity = THREE.MathUtils.lerp(0.24, 0.84, currentBias);
        mat.emissiveIntensity = THREE.MathUtils.lerp(0.06, 0.36, currentBias);
      });
      octEdgeMats.forEach((mat) => {
        mat.color.copy(bleachedEdge).lerp(coloredEdge, currentBias);
        mat.opacity = THREE.MathUtils.lerp(0.32, 0.78, currentBias);
      });
      coreMats.forEach((mat) => {
        mat.color.copy(bleachedCore).lerp(coloredCore, currentBias);
        mat.emissive.copy(bleachedCoreEm).lerp(coloredCoreEm, currentBias);
        mat.emissiveIntensity = THREE.MathUtils.lerp(0.25, 1.05, currentBias);
      });
      channelMats.forEach((m) => {
        m.opacity = THREE.MathUtils.lerp(0.08, 0.42, currentBias);
      });

      for (const ion of ions) {
        const hover = controls.reduceMotion ? 0 : Math.sin(elapsed * 2.2 + ion.phase) * 0.08;
        ion.mesh.position.lerpVectors(ion.outer, ion.inner, currentBias);
        ion.mesh.position.y += hover * (1 - currentBias * 0.65);
      }
    },
  };
}

/** 04 · 超級電容器雙電層離子充放電模型 — 多孔電極紋理、棚拍拉絲金屬集流片與流動脈衝 */
function buildSupercapacitorSpecimen(assets: SharedAssets, useShadows: boolean): SpecimenHandle {
  const group = new THREE.Group();

  const leftMat = new THREE.MeshStandardMaterial({
    color: 0x38463f,
    metalness: 0.45,
    roughness: 0.62,
    normalMap: assets.ceramicNormal ?? undefined,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: assets.ceramicRoughness ?? undefined,
  });
  const rightMat = new THREE.MeshStandardMaterial({
    color: 0x314554,
    metalness: 0.45,
    roughness: 0.62,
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
  plateGeo.dispose();
  group.add(leftPlate, rightPlate);

  // 高反射銅金／拉絲鋼集流板
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd49a3a,
    metalness: 0.9,
    roughness: 0.2,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x9ac4df,
    metalness: 0.88,
    roughness: 0.22,
  });
  const foilGeo = new THREE.BoxGeometry(0.08, 2.86, 2.74);
  const leftFoil = new THREE.Mesh(foilGeo.clone(), brassMat);
  leftFoil.position.x = -2.26;
  const rightFoil = new THREE.Mesh(foilGeo.clone(), steelMat);
  rightFoil.position.x = 2.26;
  foilGeo.dispose();
  group.add(leftFoil, rightFoil);

  // 隔離膜光學薄片
  const sepGeo = new THREE.PlaneGeometry(2.6, 2.7);
  const sepMat = createFresnelShellMaterial({
    rimColor: '#8ED1C6',
    coreColor: '#1F4B43',
    power: 2.0,
    baseAlpha: 0.05,
    rimAlpha: 0.24,
    doubleSide: true,
  });
  const separator = new THREE.Mesh(sepGeo, sepMat);
  separator.rotation.y = Math.PI / 2;
  group.add(separator);

  // 電場力線與流動電荷微脈衝
  const fieldMats: THREE.LineBasicMaterial[] = [];
  const pulses: Array<{ mesh: THREE.Mesh; rowY: number; colZ: number; offset: number }> = [];
  const pulseGeo = new THREE.SphereGeometry(0.045, 10, 10);
  const pulseMatBase = new THREE.MeshBasicMaterial({ color: 0xe6f8f4 });
  let pulseIdx = 0;

  for (let row = -1; row <= 1; row++) {
    for (let col = -1; col <= 1; col++) {
      const pts = [
        new THREE.Vector3(-1.82, row * 0.78, col * 0.75),
        new THREE.Vector3(1.82, row * 0.78, col * 0.75),
      ];
      const fMat = new THREE.LineBasicMaterial({
        color: 0xbfd3c8,
        transparent: true,
        opacity: 0.36,
      });
      fieldMats.push(fMat);
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), fMat));

      const pMesh = new THREE.Mesh(pulseGeo.clone(), pulseMatBase.clone());
      pMesh.position.set(0, row * 0.78, col * 0.75);
      group.add(pMesh);
      pulses.push({ mesh: pMesh, rowY: row * 0.78, colZ: col * 0.75, offset: pulseIdx * 0.17 });
      pulseIdx++;
    }
  }
  pulseGeo.dispose();
  pulseMatBase.dispose();

  type ElectrolyteIon = {
    mesh: THREE.Mesh;
    chargedPos: THREE.Vector3;
    dischargedPos: THREE.Vector3;
    phase: number;
  };
  const ions: ElectrolyteIon[] = [];
  const ionGeo = new THREE.SphereGeometry(0.112, 18, 18);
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

  for (let i = 0; i < 24; i++) {
    const r = Math.floor(i / 4);
    const c = i % 4;
    const cy = -0.98 + r * 0.39 + (c % 2) * 0.08;
    const cz = -0.88 + c * 0.58;

    const cat = new THREE.Mesh(ionGeo.clone(), cationMat.clone());
    const catCharged = new THREE.Vector3(1.62 - (i % 2) * 0.22, cy, cz);
    const catFree = new THREE.Vector3(
      (seededUnit(i * 3.7 + 1) - 0.5) * 2.9,
      (seededUnit(i * 5.3 + 2) - 0.5) * 2.1,
      (seededUnit(i * 7.1 + 3) - 0.5) * 2.0,
    );
    cat.position.copy(catCharged);
    group.add(cat);
    ions.push({ mesh: cat, chargedPos: catCharged, dischargedPos: catFree, phase: i * 0.45 });

    const an = new THREE.Mesh(ionGeo.clone(), anionMat.clone());
    const anCharged = new THREE.Vector3(-1.62 + (i % 2) * 0.22, cy, cz);
    const anFree = new THREE.Vector3(
      (seededUnit(i * 6.1 + 11) - 0.5) * 2.9,
      (seededUnit(i * 2.7 + 13) - 0.5) * 2.1,
      (seededUnit(i * 8.9 + 17) - 0.5) * 2.0,
    );
    an.position.copy(anCharged);
    group.add(an);
    ions.push({ mesh: an, chargedPos: anCharged, dischargedPos: anFree, phase: i * 0.52 + 2.0 });
  }
  ionGeo.dispose();
  cationMat.dispose();
  anionMat.dispose();

  let chargeFactor = 1;

  return {
    group,
    defaultTheta: 0.42,
    defaultPhi: 1.24,
    defaultRadius: 7.0,
    update: (elapsed, dt, controls) => {
      const target = controls.supercapCharging ? 1 : 0;
      const step = controls.reduceMotion ? 1 : Math.min(1, dt * 4.5);
      chargeFactor += (target - chargeFactor) * step;

      for (const ion of ions) {
        const jitter = controls.reduceMotion ? 0 : Math.sin(elapsed * 2.4 + ion.phase) * 0.09;
        ion.mesh.position.lerpVectors(ion.dischargedPos, ion.chargedPos, chargeFactor);
        ion.mesh.position.y += jitter * (1 - chargeFactor * 0.72);
      }
      fieldMats.forEach((m) => {
        m.opacity = THREE.MathUtils.lerp(0.08, 0.5, chargeFactor);
      });
      pulses.forEach((p) => {
        p.mesh.visible = chargeFactor > 0.25 && !controls.reduceMotion;
        const frac = (elapsed * 0.65 + p.offset) % 1;
        p.mesh.position.x = THREE.MathUtils.lerp(-1.82, 1.82, frac);
        const s = 0.7 + Math.sin(frac * Math.PI) * 0.6;
        p.mesh.scale.setScalar(s * chargeFactor);
      });
    },
  };
}

/** 05 · 量子電腦布洛赫球 — GLSL 菲涅爾光學玻璃球殼與漸淡拉莫進動輝光軌跡 */
function buildBlochSphereSpecimen(): SpecimenHandle {
  const group = new THREE.Group();
  const radius = 1.62;

  // GLSL 菲涅爾光學玻璃球殼（中心通透不混濁、邊緣清亮）
  const shellGeo = new THREE.SphereGeometry(radius, 56, 36);
  const shellMat = createFresnelShellMaterial({
    rimColor: '#9FD2F2',
    coreColor: '#163547',
    power: 2.5,
    baseAlpha: 0.04,
    rimAlpha: 0.52,
  });
  group.add(new THREE.Mesh(shellGeo, shellMat));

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
  group.add(makeRing(Math.PI / 2, 0, 0x89bee0, 0.34));
  group.add(makeRing(Math.PI / 2, Math.PI / 2, 0x89bee0, 0.34));

  const axisLen = 2.04;
  const makeAxis = (from: THREE.Vector3, to: THREE.Vector3, color: number) =>
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([from, to]),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.76 }),
    );
  group.add(makeAxis(new THREE.Vector3(0, -axisLen, 0), new THREE.Vector3(0, axisLen, 0), 0xe6ece8));
  group.add(makeAxis(new THREE.Vector3(-axisLen, 0, 0), new THREE.Vector3(axisLen, 0, 0), 0x8ed1c6));
  group.add(makeAxis(new THREE.Vector3(0, 0, -axisLen), new THREE.Vector3(0, 0, axisLen), 0x8ed1c6));

  const labels: Array<[string, [number, number, number], string]> = [
    ['|0⟩', [0, 2.14, 0], '#F3DF87'],
    ['|1⟩', [0, -2.14, 0], '#E88D84'],
    ['|+⟩', [0, 0, 2.18], '#BFD3C8'],
    ['|-⟩', [0, 0, -2.18], '#BFD3C8'],
    ['|i⟩', [2.18, 0, 0], '#A9BCD6'],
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
    dotGeo.clone(),
    new THREE.MeshBasicMaterial({ color: 0xe6ece8 }),
  );
  const northDot = new THREE.Mesh(
    dotGeo.clone(),
    new THREE.MeshStandardMaterial({
      color: 0xf7e49c,
      emissive: 0xe3ac3e,
      emissiveIntensity: 0.95,
    }),
  );
  northDot.position.y = radius;
  const southDot = new THREE.Mesh(
    dotGeo.clone(),
    new THREE.MeshStandardMaterial({
      color: 0xef9c93,
      emissive: 0xc95248,
      emissiveIntensity: 0.85,
    }),
  );
  southDot.position.y = -radius;
  dotGeo.dispose();
  group.add(originDot, northDot, southDot);

  // HDR 態向量箭頭 |ψ⟩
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

  let currentTheta = THREE.MathUtils.degToRad(52);
  let azimuth = 0.68;

  return {
    group,
    defaultTheta: 0.64,
    defaultPhi: 1.12,
    defaultRadius: 7.2,
    update: (_elapsed, dt, controls) => {
      const targetTheta = THREE.MathUtils.degToRad(controls.blochThetaDeg);
      const step = controls.reduceMotion ? 1 : Math.min(1, dt * 7);
      currentTheta += (targetTheta - currentTheta) * step;

      if (controls.isPlaying && !controls.reduceMotion) {
        azimuth += dt * 0.72;
      }

      const sinT = Math.sin(currentTheta);
      const cosT = Math.cos(currentTheta);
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
      return buildFerromagneticSpecimen(useShadows);
    case 2:
      return buildElectrochromicSpecimen(assets);
    case 3:
      return buildSupercapacitorSpecimen(assets, useShadows);
    default:
      return buildBlochSphereSpecimen();
  }
}

export function ThreePhysicsStage({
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
  const sceneRef = useRef<THREE.Scene | null>(null);
  const assetsRef = useRef<SharedAssets | null>(null);
  const useCinemaRef = useRef<boolean>(!isMobile && !reduceMotion);
  const orbitTargetRef = useRef({ theta: 0.65, phi: 1.08, radius: 7.05 });
  const orbitCurrentRef = useRef({ theta: 0.65, phi: 1.08, radius: 7.05 });
  const triggerRenderRef = useRef<() => void>(() => {});
  const resetCountRef = useRef(resetSignal);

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
        powerPreference: 'high-performance',
      });
    } catch {
      onFallbackRef.current?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);

    if (useCinema) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // 暗房光學漸層與微噪點底景（徹底消除 UnrealBloomPass 透明底與色階斷層問題）
    const backdrop = createDarkroomBackdrop();
    scene.add(backdrop.mesh);

    // 攝影棚柔光箱環境反射貼圖（收斂強度保留深邃暗部與金屬高光層次）
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = useCinema ? 0.34 : 0.42;

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 45);

    // 電影感明暗對比三點布光（主燈投射柔和實體陰影）
    const hemiLight = new THREE.HemisphereLight(0xdfe8e4, 0x0a1712, 0.28);
    const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.65);
    keyLight.position.set(4.8, 6.8, 5.2);
    if (useCinema) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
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

    const initialSpecimen = buildSpecimenByIndex(domainIndex, assets, useCinema);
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
        samples: renderer.capabilities.isWebGL2 ? 4 : 0,
      });
      composer = new EffectComposer(renderer, renderTarget);
      composer.setPixelRatio(dpr);
      composer.setSize(initW, initH);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(initW, initH),
        0.24,
        0.42,
        1.26,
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
        composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        composer.setSize(w, h);
        bloomPass.setSize(w, h);
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      updateSize();
      triggerRender();
    });
    resizeObserver.observe(container);

    let isVisible = true;
    let isTabVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let isDragging = false;
    let lastPointerX = 0;
    let lastPointerY = 0;
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const renderFrame = (dt: number) => {
      if (!renderer) return;
      const c = controlsRef.current;
      backdrop.uniforms.uTime.value = elapsed;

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

      activeSpecimenRef.current?.update(elapsed, dt, c);
      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      if (controlsRef.current.isPlaying && !controlsRef.current.reduceMotion) {
        elapsed += dt;
      }
      renderFrame(dt);

      const needsContinuous =
        (isVisible && isTabVisible && controlsRef.current.isPlaying && !controlsRef.current.reduceMotion) ||
        isDragging ||
        Math.abs(orbitTargetRef.current.theta - orbitCurrentRef.current.theta) > 0.002 ||
        Math.abs(orbitTargetRef.current.phi - orbitCurrentRef.current.phi) > 0.002 ||
        Math.abs(orbitTargetRef.current.radius - orbitCurrentRef.current.radius) > 0.004;

      if (needsContinuous && isVisible && isTabVisible) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const triggerRender = () => {
      if (!isVisible || !isTabVisible) return;
      if (!rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };
    triggerRenderRef.current = triggerRender;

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
      orbitTargetRef.current = {
        theta: sp.defaultTheta,
        phi: sp.defaultPhi,
        radius: sp.defaultRadius,
      };
      triggerRender();
    };

    const onPointerDown = (e: PointerEvent) => {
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
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('dblclick', onDoubleClick);
      canvas.removeEventListener('keydown', onCanvasKeyDown);

      if (activeSpecimenRef.current) {
        scene.remove(activeSpecimenRef.current.group);
        disposeObject3D(activeSpecimenRef.current.group, textureSet);
        activeSpecimenRef.current = null;
      }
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

  // 切換研究領域時僅替換 3D 標本並以顯微鏡調焦感平滑推近鏡頭
  useEffect(() => {
    const scene = sceneRef.current;
    const assets = assetsRef.current;
    if (!scene || !assets) return;
    if (activeSpecimenRef.current) {
      scene.remove(activeSpecimenRef.current.group);
      disposeObject3D(activeSpecimenRef.current.group, assets.textureSet);
      activeSpecimenRef.current = null;
    }
    const next = buildSpecimenByIndex(domainIndex, assets, useCinemaRef.current);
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
    orbitTargetRef.current = {
      theta: sp.defaultTheta,
      phi: sp.defaultPhi,
      radius: sp.defaultRadius,
    };
    triggerRenderRef.current();
  }, [resetSignal]);

  return (
    <div ref={containerRef} className="relative h-full w-full bg-[#102019]">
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
