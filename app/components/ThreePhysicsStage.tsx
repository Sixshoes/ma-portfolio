'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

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

type SpecimenHandle = {
  group: THREE.Group;
  update: (elapsed: number, dt: number, controls: DynamicControlState) => void;
  defaultTheta: number;
  defaultPhi: number;
  defaultRadius: number;
};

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
  grad.addColorStop(0.35, 'rgba(243,223,135,0.65)');
  grad.addColorStop(1, 'rgba(243,223,135,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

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

function disposeMaterial(mat: THREE.Material) {
  const withMap = mat as THREE.Material & { map?: THREE.Texture | null };
  if (withMap.map) {
    withMap.map.dispose();
  }
  mat.dispose();
}

function disposeObject3D(root: THREE.Object3D, sharedTextures: Set<THREE.Texture>) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh & {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of materials) {
        const withMap = m as THREE.Material & { map?: THREE.Texture | null };
        if (withMap.map && sharedTextures.has(withMap.map)) {
          withMap.map = null;
        }
        disposeMaterial(m);
      }
    }
  });
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** 01 · 一維金屬氧化物六角奈米柱陣列（WO₃ / ZnO [001]） */
function buildNanorodsSpecimen(glowTexture: THREE.Texture | null): SpecimenHandle {
  const group = new THREE.Group();
  const baseY = -1.05;

  // 結晶基板與座標刻環
  const subGeo = new THREE.CylinderGeometry(2.65, 2.78, 0.16, 48);
  const subMat = new THREE.MeshStandardMaterial({
    color: 0x162b23,
    metalness: 0.35,
    roughness: 0.62,
  });
  const substrate = new THREE.Mesh(subGeo, subMat);
  substrate.position.y = baseY - 0.08;
  group.add(substrate);

  const ringMat = new THREE.LineBasicMaterial({
    color: 0x5c8c78,
    transparent: true,
    opacity: 0.42,
  });
  for (const r of [1.1, 1.9, 2.52]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, baseY + 0.015, Math.sin(a) * r));
    }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat.clone()));
  }
  ringMat.dispose();

  // 六角晶柱座標：中心 1 根 + 內環 6 根 + 外環 12 根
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
  const rodMaterials: THREE.MeshStandardMaterial[] = [];
  const rodCaps: THREE.Mesh[] = [];
  const palette = [0x1f5f7a, 0x2a6f68, 0x1b4965, 0x357a8c];

  rodCoords.forEach((coord, idx) => {
    const rSeed = seededUnit(idx * 3.1 + 1.4);
    const height =
      coord.ring === 0 ? 2.55 : coord.ring === 1 ? 1.65 + rSeed * 0.82 : 0.92 + rSeed * 0.95;
    const radiusTop = coord.ring === 0 ? 0.24 : 0.17 + rSeed * 0.055;
    const radiusBot = radiusTop * 1.1;

    const geo = new THREE.CylinderGeometry(radiusTop, radiusBot, height, 6);
    const mat = new THREE.MeshStandardMaterial({
      color: palette[idx % palette.length],
      emissive: idx === 0 ? 0x1b4f5c : 0x0b2229,
      emissiveIntensity: idx === 0 ? 0.55 : 0.28,
      metalness: 0.48,
      roughness: 0.3,
    });
    rodMaterials.push(mat);

    const holder = new THREE.Group();
    holder.position.set(coord.x, baseY, coord.z);
    const radialAngle = Math.atan2(coord.z, coord.x);
    const tilt = coord.ring === 0 ? 0 : (0.04 + rSeed * 0.12) * (coord.ring === 2 ? 1.25 : 0.7);
    holder.rotation.z = -Math.cos(radialAngle) * tilt;
    holder.rotation.x = Math.sin(radialAngle) * tilt;
    holder.rotation.y = seededUnit(idx * 5.7) * Math.PI * 0.5;

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = height / 2;
    holder.add(mesh);

    // [001] 頂面高光晶面帽
    const capGeo = new THREE.CylinderGeometry(radiusTop * 0.96, radiusTop * 0.96, 0.05, 6);
    const capMat = new THREE.MeshStandardMaterial({
      color: idx % 3 === 0 ? 0xf3df87 : 0x8ed1c6,
      emissive: idx % 3 === 0 ? 0xc88a2b : 0x2a6f68,
      emissiveIntensity: 0.45,
      metalness: 0.65,
      roughness: 0.22,
    });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = height + 0.02;
    holder.add(cap);
    rodCaps.push(cap);

    // [001] 稜線線框
    const edges = new THREE.EdgesGeometry(geo, 16);
    const edgeMat = new THREE.LineBasicMaterial({
      color: idx === 0 ? 0xf3df87 : 0x7fb3d5,
      transparent: true,
      opacity: idx === 0 ? 0.92 : 0.62,
    });
    const lines = new THREE.LineSegments(edges, edgeMat);
    lines.position.y = height / 2;
    holder.add(lines);
    wireSegments.push(lines);

    group.add(holder);
  });

  // 上升發光載子微粒
  const moteCount = 46;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSpeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    const a = seededUnit(i * 7.3) * Math.PI * 2;
    const rad = 0.25 + seededUnit(i * 2.9) * 2.15;
    motePositions[i * 3] = Math.cos(a) * rad;
    motePositions[i * 3 + 1] = baseY + 0.2 + seededUnit(i * 11.1) * 3.1;
    motePositions[i * 3 + 2] = Math.sin(a) * rad;
    moteSpeeds[i] = 0.22 + seededUnit(i * 4.7) * 0.28;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xf3df87,
    size: 0.12,
    map: glowTexture ?? undefined,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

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
        const pulse = 0.35 + Math.sin(elapsed * 2.1) * 0.16;
        rodCaps.forEach((cap, idx) => {
          const mat = cap.material as THREE.MeshStandardMaterial;
          mat.emissiveIntensity = pulse + (idx % 3 === 0 ? 0.15 : 0);
        });
        if (controls.isPlaying) {
          const attr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
          const arr = attr.array as Float32Array;
          for (let i = 0; i < moteCount; i++) {
            arr[i * 3 + 1] += moteSpeeds[i] * dt;
            if (arr[i * 3 + 1] > baseY + 3.45) {
              arr[i * 3 + 1] = baseY + 0.18;
            }
          }
          attr.needsUpdate = true;
        }
      }
    },
  };
}

/** 02 · 二維凡德瓦鐵磁蜂巢晶格與自旋陣列（CrI₃ / CrTe₂） */
function buildFerromagneticSpecimen(): SpecimenHandle {
  const group = new THREE.Group();
  type SpinNode = {
    arrowGroup: THREE.Group;
    shaftMat: THREE.MeshStandardMaterial;
    coneMat: THREE.MeshStandardMaterial;
    seedX: number;
    seedZ: number;
    phase: number;
    layerIdx: number;
  };
  const spinNodes: SpinNode[] = [];
  const layerYs = [-0.62, 0.62];
  const spacing = 0.88;
  const bondMat = new THREE.LineBasicMaterial({
    color: 0x8ed1c6,
    transparent: true,
    opacity: 0.45,
  });
  const interlayerMat = new THREE.LineBasicMaterial({
    color: 0x5d8d81,
    transparent: true,
    opacity: 0.25,
  });

  const positionsPerLayer: THREE.Vector3[][] = [[], []];

  layerYs.forEach((ly, layerIdx) => {
    // 蜂巢型層狀薄膜底面
    const plateGeo = new THREE.CylinderGeometry(2.55, 2.55, 0.04, 6);
    const plateMat = new THREE.MeshStandardMaterial({
      color: layerIdx === 0 ? 0x1b4965 : 0x2a6f68,
      transparent: true,
      opacity: 0.16,
      roughness: 0.5,
      metalness: 0.2,
      depthWrite: false,
    });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.y = ly;
    group.add(plate);

    // 建置 3x3 區域內的六角晶格金屬節點
    const pts: THREE.Vector3[] = [];
    for (let q = -1; q <= 1; q++) {
      for (let r = -1; r <= 1; r++) {
        const x = spacing * (Math.sqrt(3) * q + (Math.sqrt(3) / 2) * r);
        const z = spacing * (1.5 * r);
        if (Math.hypot(x, z) > 2.2) continue;
        pts.push(new THREE.Vector3(x, ly, z));
      }
    }
    // 補充外圈三個蜂巢頂點形成均衡對稱視圖
    const extraAngles = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2 + Math.PI / 6);
    extraAngles.forEach((a) => {
      const candidate = new THREE.Vector3(Math.cos(a) * 1.72, ly, Math.sin(a) * 1.72);
      if (pts.every((p) => p.distanceTo(candidate) > 0.65)) {
        pts.push(candidate);
      }
    });
    positionsPerLayer[layerIdx] = pts;

    // 鄰近化學鍵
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

    // 原子球與自旋箭頭
    const atomGeo = new THREE.SphereGeometry(0.145, 20, 20);
    const shaftGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.62, 10);
    const coneGeo = new THREE.ConeGeometry(0.092, 0.24, 12);

    pts.forEach((p, idx) => {
      const atomMat = new THREE.MeshStandardMaterial({
        color: layerIdx === 0 ? 0x7fb3d5 : 0x8ed1c6,
        emissive: layerIdx === 0 ? 0x1b4965 : 0x1d524c,
        emissiveIntensity: 0.4,
        metalness: 0.55,
        roughness: 0.25,
      });
      const atom = new THREE.Mesh(atomGeo.clone(), atomMat);
      atom.position.copy(p);
      group.add(atom);

      const arrowGroup = new THREE.Group();
      arrowGroup.position.copy(p);

      const shaftMat = new THREE.MeshStandardMaterial({
        color: 0xf3df87,
        emissive: 0xc88a2b,
        emissiveIntensity: 0.35,
        metalness: 0.62,
        roughness: 0.26,
      });
      const coneMat = shaftMat.clone();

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
        layerIdx,
      });
    });

    atomGeo.dispose();
    shaftGeo.dispose();
    coneGeo.dispose();
  });

  // 層間弱凡德瓦交互作用線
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
  const goldEmissive = new THREE.Color(0xc88a2b);
  const coralColor = new THREE.Color(0xe88d84);
  const coralEmissive = new THREE.Color(0x9e3b33);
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
        const orderedX = wave;
        const orderedZ = wave * 0.7;

        node.arrowGroup.rotation.x = THREE.MathUtils.lerp(disorderX, orderedX, orderFactor);
        node.arrowGroup.rotation.z = THREE.MathUtils.lerp(disorderZ, orderedZ, orderFactor);
        node.shaftMat.color.copy(coralColor).lerp(goldColor, orderFactor);
        node.shaftMat.emissive.copy(coralEmissive).lerp(goldEmissive, orderFactor);
        node.coneMat.color.copy(node.shaftMat.color);
        node.coneMat.emissive.copy(node.shaftMat.emissive);
      }
    },
  };
}

/** 03 · 電致變色 WO₆ 八面體晶格與 Li⁺ 嵌脫動態 */
function buildElectrochromicSpecimen(): SpecimenHandle {
  const group = new THREE.Group();
  const frameGeo = new THREE.BoxGeometry(3.85, 2.55, 3.85);
  const frameEdges = new THREE.EdgesGeometry(frameGeo);
  const frameLines = new THREE.LineSegments(
    frameEdges,
    new THREE.LineBasicMaterial({ color: 0x7fb3d5, transparent: true, opacity: 0.35 }),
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
  const coreGeo = new THREE.SphereGeometry(0.11, 12, 12);

  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        const octMat = new THREE.MeshPhysicalMaterial({
          color: 0xd7e6df,
          emissive: 0x103657,
          emissiveIntensity: 0.08,
          roughness: 0.25,
          metalness: 0.15,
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
          emissive: 0x1b4965,
          emissiveIntensity: 0.25,
          metalness: 0.5,
          roughness: 0.3,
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

  // 可嵌入晶格間隙之 Li+ 離子
  type IonItem = {
    mesh: THREE.Mesh;
    outer: THREE.Vector3;
    inner: THREE.Vector3;
    phase: number;
  };
  const ions: IonItem[] = [];
  const ionGeo = new THREE.SphereGeometry(0.115, 16, 16);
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
      color: 0xf3df87,
      emissive: 0xc88a2b,
      emissiveIntensity: 0.65,
      metalness: 0.45,
      roughness: 0.22,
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
  const coloredEdge = new THREE.Color(0x7fc4f5);
  const bleachedCore = new THREE.Color(0xc8d9e6);
  const coloredCore = new THREE.Color(0xf3df87);
  let currentBias = 0.65;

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
        mat.opacity = THREE.MathUtils.lerp(0.24, 0.86, currentBias);
        mat.emissiveIntensity = THREE.MathUtils.lerp(0.06, 0.42, currentBias);
      });
      octEdgeMats.forEach((mat) => {
        mat.color.copy(bleachedEdge).lerp(coloredEdge, currentBias);
        mat.opacity = THREE.MathUtils.lerp(0.36, 0.82, currentBias);
      });
      coreMats.forEach((mat) => {
        mat.color.copy(bleachedCore).lerp(coloredCore, currentBias);
        mat.emissiveIntensity = THREE.MathUtils.lerp(0.2, 0.65, currentBias);
      });

      for (const ion of ions) {
        const hover = controls.reduceMotion ? 0 : Math.sin(elapsed * 2.2 + ion.phase) * 0.08;
        ion.mesh.position.lerpVectors(ion.outer, ion.inner, currentBias);
        ion.mesh.position.y += hover * (1 - currentBias * 0.65);
      }
    },
  };
}

/** 04 · 超級電容器雙電層離子充放電模型 */
function buildSupercapacitorSpecimen(): SpecimenHandle {
  const group = new THREE.Group();

  // 左正電極板 (+)、右負電極板 (-)
  const leftMat = new THREE.MeshStandardMaterial({
    color: 0x3b4942,
    metalness: 0.42,
    roughness: 0.65,
  });
  const rightMat = new THREE.MeshStandardMaterial({
    color: 0x334756,
    metalness: 0.42,
    roughness: 0.65,
  });
  const plateGeo = new THREE.BoxGeometry(0.34, 2.7, 2.6);
  const leftPlate = new THREE.Mesh(plateGeo.clone(), leftMat);
  leftPlate.position.x = -2.05;
  const rightPlate = new THREE.Mesh(plateGeo.clone(), rightMat);
  rightPlate.position.x = 2.05;
  plateGeo.dispose();
  group.add(leftPlate, rightPlate);

  // 集流板金屬背片
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc88a2b,
    metalness: 0.72,
    roughness: 0.28,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x7fb3d5,
    metalness: 0.68,
    roughness: 0.3,
  });
  const foilGeo = new THREE.BoxGeometry(0.08, 2.86, 2.74);
  const leftFoil = new THREE.Mesh(foilGeo.clone(), brassMat);
  leftFoil.position.x = -2.26;
  const rightFoil = new THREE.Mesh(foilGeo.clone(), steelMat);
  rightFoil.position.x = 2.26;
  foilGeo.dispose();
  group.add(leftFoil, rightFoil);

  // 隔離膜虛線平面
  const sepGeo = new THREE.PlaneGeometry(2.6, 2.7);
  const sepMat = new THREE.MeshBasicMaterial({
    color: 0x8ed1c6,
    transparent: true,
    opacity: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const separator = new THREE.Mesh(sepGeo, sepMat);
  separator.rotation.y = Math.PI / 2;
  group.add(separator);

  // 電場力線
  const fieldMats: THREE.LineBasicMaterial[] = [];
  for (let row = -1; row <= 1; row++) {
    for (let col = -1; col <= 1; col++) {
      const pts = [
        new THREE.Vector3(-1.82, row * 0.78, col * 0.75),
        new THREE.Vector3(1.82, row * 0.78, col * 0.75),
      ];
      const fMat = new THREE.LineBasicMaterial({
        color: 0xbfd3c8,
        transparent: true,
        opacity: 0.35,
      });
      fieldMats.push(fMat);
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), fMat));
    }
  }

  type ElectrolyteIon = {
    mesh: THREE.Mesh;
    chargedPos: THREE.Vector3;
    dischargedPos: THREE.Vector3;
    phase: number;
  };
  const ions: ElectrolyteIon[] = [];
  const ionGeo = new THREE.SphereGeometry(0.11, 14, 14);
  const cationMat = new THREE.MeshStandardMaterial({
    color: 0xf3df87,
    emissive: 0xc88a2b,
    emissiveIntensity: 0.52,
    metalness: 0.35,
    roughness: 0.25,
  });
  const anionMat = new THREE.MeshStandardMaterial({
    color: 0xe88d84,
    emissive: 0x9e3b33,
    emissiveIntensity: 0.48,
    metalness: 0.35,
    roughness: 0.25,
  });

  // 24 正離子 (向右負極貼合) + 24 負離子 (向左正極貼合)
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
    },
  };
}

/** 05 · 量子電腦布洛赫球 |ψ⟩ = cos(θ/2)|0⟩ + e^(iφ)sin(θ/2)|1⟩ */
function buildBlochSphereSpecimen(): SpecimenHandle {
  const group = new THREE.Group();
  const radius = 1.62;

  // 半透明球殼
  const shellGeo = new THREE.SphereGeometry(radius, 40, 28);
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0x7fb3d5,
    transparent: true,
    opacity: 0.14,
    roughness: 0.25,
    metalness: 0.1,
    depthWrite: false,
  });
  group.add(new THREE.Mesh(shellGeo, shellMat));

  // 赤道與兩條經線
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
  group.add(makeRing(0, 0, 0xbfd3c8, 0.72));
  group.add(makeRing(Math.PI / 2, 0, 0x7fb3d5, 0.35));
  group.add(makeRing(Math.PI / 2, Math.PI / 2, 0x7fb3d5, 0.35));

  // 正交坐標軸 (Z 朝上對應 |0⟩)
  const axisLen = 2.08;
  const makeAxis = (from: THREE.Vector3, to: THREE.Vector3, color: number) =>
    new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([from, to]),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.75 }),
    );
  group.add(makeAxis(new THREE.Vector3(0, -axisLen, 0), new THREE.Vector3(0, axisLen, 0), 0xe6ece8));
  group.add(makeAxis(new THREE.Vector3(-axisLen, 0, 0), new THREE.Vector3(axisLen, 0, 0), 0x8ed1c6));
  group.add(makeAxis(new THREE.Vector3(0, 0, -axisLen), new THREE.Vector3(0, 0, axisLen), 0x8ed1c6));

  // 極點標籤精靈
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

  // 原點球與極點球
  const dotGeo = new THREE.SphereGeometry(0.065, 14, 14);
  const originDot = new THREE.Mesh(
    dotGeo.clone(),
    new THREE.MeshBasicMaterial({ color: 0xe6ece8 }),
  );
  const northDot = new THREE.Mesh(
    dotGeo.clone(),
    new THREE.MeshBasicMaterial({ color: 0xf3df87 }),
  );
  northDot.position.y = radius;
  const southDot = new THREE.Mesh(
    dotGeo.clone(),
    new THREE.MeshBasicMaterial({ color: 0xe88d84 }),
  );
  southDot.position.y = -radius;
  dotGeo.dispose();
  group.add(originDot, northDot, southDot);

  // 態向量箭頭 |ψ⟩
  const statePivot = new THREE.Group();
  const shaftLen = radius - 0.24;
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, shaftLen, 12),
    new THREE.MeshStandardMaterial({
      color: 0xf3df87,
      emissive: 0xc88a2b,
      emissiveIntensity: 0.58,
      metalness: 0.55,
      roughness: 0.24,
    }),
  );
  shaft.position.y = shaftLen / 2;
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.115, 0.28, 16),
    new THREE.MeshStandardMaterial({
      color: 0xf3df87,
      emissive: 0xc88a2b,
      emissiveIntensity: 0.65,
      metalness: 0.55,
      roughness: 0.22,
    }),
  );
  cone.position.y = radius - 0.14;
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff6e2 }),
  );
  beacon.position.y = radius;
  statePivot.add(shaft, cone, beacon);
  group.add(statePivot);

  // 赤道投影線與垂直輔助線
  const dropGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, radius, 0),
  ]);
  const dropLine = new THREE.Line(
    dropGeo,
    new THREE.LineBasicMaterial({ color: 0xf3df87, transparent: true, opacity: 0.55 }),
  );
  group.add(dropLine);

  const projGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, 0),
  ]);
  const projLine = new THREE.Line(
    projGeo,
    new THREE.LineBasicMaterial({ color: 0x8ed1c6, transparent: true, opacity: 0.72 }),
  );
  group.add(projLine);

  // 方位角進動軌跡環
  const latPts = new Float32Array(97 * 3);
  const latGeo = new THREE.BufferGeometry();
  latGeo.setAttribute('position', new THREE.BufferAttribute(latPts, 3));
  const latRing = new THREE.Line(
    latGeo,
    new THREE.LineBasicMaterial({ color: 0xf3df87, transparent: true, opacity: 0.28 }),
  );
  group.add(latRing);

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
    },
  };
}

function buildSpecimenByIndex(
  index: number,
  glowTexture: THREE.Texture | null,
): SpecimenHandle {
  switch (index % 5) {
    case 0:
      return buildNanorodsSpecimen(glowTexture);
    case 1:
      return buildFerromagneticSpecimen();
    case 2:
      return buildElectrochromicSpecimen();
    case 3:
      return buildSupercapacitorSpecimen();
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
  const glowTexRef = useRef<THREE.CanvasTexture | null>(null);
  const sharedTexturesRef = useRef<Set<THREE.Texture>>(new Set());
  const orbitTargetRef = useRef({ theta: 0.65, phi: 1.08, radius: 6.2 });
  const orbitCurrentRef = useRef({ theta: 0.65, phi: 1.08, radius: 6.2 });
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

  // 主 WebGL 渲染器生命週期：僅掛載一次，避免切換參數重建 Context
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onFallbackRef.current?.();
      return;
    }

    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);

    // 三點攝影棚布光，適配講堂深墨綠底色 (#13261F)
    const hemiLight = new THREE.HemisphereLight(0xf4f1ea, 0x162b23, 0.85);
    const keyLight = new THREE.DirectionalLight(0xfff6e2, 2.0);
    keyLight.position.set(4.5, 6.2, 5.2);
    const fillLight = new THREE.DirectionalLight(0x7fb3d5, 1.05);
    fillLight.position.set(-5.2, 1.8, -3.5);
    const rimLight = new THREE.DirectionalLight(0xf3df87, 0.9);
    rimLight.position.set(0.5, -3.2, -5.0);
    scene.add(hemiLight, keyLight, fillLight, rimLight);

    const glowTex = createSoftGlowTexture();
    glowTexRef.current = glowTex;
    const sharedTextures = new Set<THREE.Texture>();
    if (glowTex) sharedTextures.add(glowTex);
    sharedTexturesRef.current = sharedTextures;

    const initialSpecimen = buildSpecimenByIndex(domainIndex, glowTex);
    activeSpecimenRef.current = initialSpecimen;
    scene.add(initialSpecimen.group);
    orbitTargetRef.current = {
      theta: initialSpecimen.defaultTheta,
      phi: initialSpecimen.defaultPhi,
      radius: initialSpecimen.defaultRadius,
    };
    orbitCurrentRef.current = { ...orbitTargetRef.current };

    const updateSize = () => {
      if (!renderer || !container) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    updateSize();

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
      if (!isDragging && c.isPlaying && !c.reduceMotion) {
        orbitTargetRef.current.theta += dt * 0.24;
      }

      const damp = c.reduceMotion ? 1 : Math.min(1, dt * 8.5);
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
      renderer.render(scene, camera);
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
        Math.abs(orbitTargetRef.current.phi - orbitCurrentRef.current.phi) > 0.002;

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

    // 首次立即繪製一幀確保靜態與 reduced-motion 狀態有完整畫面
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

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* ignore synthetic pointer events */
      }
      triggerRender();
    };

    const onPointerMove = (e: PointerEvent) => {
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
      if (!isDragging) return;
      isDragging = false;
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      triggerRender();
    };

    const onDoubleClick = () => {
      const sp = activeSpecimenRef.current;
      if (!sp) return;
      orbitTargetRef.current = {
        theta: sp.defaultTheta,
        phi: sp.defaultPhi,
        radius: sp.defaultRadius,
      };
      triggerRender();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('dblclick', onDoubleClick);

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
      if (activeSpecimenRef.current) {
        scene.remove(activeSpecimenRef.current.group);
        disposeObject3D(activeSpecimenRef.current.group, sharedTextures);
        activeSpecimenRef.current = null;
      }
      if (glowTex) glowTex.dispose();
      renderer?.dispose();
      sceneRef.current = null;
      glowTexRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMobile]);

  // 切換研究領域時僅替換 3D 標本並完整釋放舊幾何與材質記憶體
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (activeSpecimenRef.current) {
      scene.remove(activeSpecimenRef.current.group);
      disposeObject3D(activeSpecimenRef.current.group, sharedTexturesRef.current);
      activeSpecimenRef.current = null;
    }
    const next = buildSpecimenByIndex(domainIndex, glowTexRef.current);
    activeSpecimenRef.current = next;
    scene.add(next.group);
    orbitTargetRef.current = {
      theta: next.defaultTheta,
      phi: next.defaultPhi,
      radius: next.defaultRadius,
    };
    triggerRenderRef.current();
  }, [domainIndex]);

  // 重置視角按鈕觸發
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
    <div ref={containerRef} className="relative h-full w-full">
      <canvas
        ref={canvasRef}
        className="block h-full w-full cursor-grab touch-pan-y select-none active:cursor-grabbing"
      />
    </div>
  );
}
