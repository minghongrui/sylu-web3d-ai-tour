import { installR59, r59SurfaceFinish, clearR59Trees } from './r59Repairs.js';
import { installR60, r60SurfaceFinish, clearR60Trees } from './r60Repairs.js';
import { installR61, r61SurfaceFinish, clearR61Trees } from './r61Repairs.js';
import { installR62, r62SurfaceFinish, clearR62Trees } from './r62Repairs.js';
import { installR63, r63SurfaceFinish, clearR63Trees } from './r63Repairs.js';
import { installR64, r64SurfaceFinish, clearR64Trees } from './r64Repairs.js';
import { installR65, r65SurfaceFinish, clearR65Trees } from './r65Repairs.js';
import { installR66, r66SurfaceFinish, clearR66Trees } from './r66Repairs.js';
import { installR67, r67SurfaceFinish, clearR67Trees } from './r67Repairs.js';
import { installR68, r68SurfaceFinish, clearR68Trees } from './r68Repairs.js';
import { installR58, r58SurfaceFinish, clearR58Trees } from './r58Repairs.js';
import { installR57, r57SurfaceFinish, clearR57Trees } from './r57Repairs.js';
import { installR56, b15Finish, clearR56Trees } from './r56Repairs.js';
import { localPins, lawnFinish, clearRoadTrees, installR55 } from './r55Repairs.js';
import { clearLanding, installSetback } from './r54Setback.js';
import { clearAxis, installRepairs } from './r53Repairs.js';
import { limitWalk, clearLakeTree, fixField, installLandmarks, horizon } from './r52Landmarks.js';
import { installHallGround, clearHallProxies, installTransit, installBoundary, clearDormWalk } from './r46Boundary.js';
import { installNorthGround } from './r45Ground.js';
import { installRoute } from './r42Route.js';
import { installPlaza } from './r41Plaza.js';
import { installPerimeter } from './r40Perimeter.js';
import replacedSigns from './replaceSigns.json';
import finishes from './finish.json';
/**
 * 沈阳理工大学 1:1 数字孪生 Web3D / VR 核心引擎
 * - 加载 Draco 压缩的真实 1:1 校园 GLB（含 33 个建筑群、兵器广场、2025 歼-5、校史碑与城市天际线）
 * - GPU InstancedMesh 渲染 4,533 株真实坐标校园乔灌木（9 个树种差异化树冠 + 微风摆动）
 * - 实时琴湖水面波光着色器 + 党政楼广场动态喷泉水柱粒子系统
 * - 晴空 / 金色黄昏 / 璀璨夜景 三时段实时天光与地标景观灯效
 * - 支持 Orbit 自由鸟瞰 / 第一人称 WASD 漫步 / 一键兵工思政巡礼 / 双目 Stereo VR & WebXR
 */

import { installArchitecture, installSouthAxis, installPhotoDetails, lightColonnade, installBuildingShells, installScienceHall } from './architecture.js';
import { installCampusRepairs } from './r32Campus.js';
import { installPaving } from './r33Paving.js';
import { installDiningHall } from './r31Dining.js';
import { installYifanCourt, moveYifanShrubs } from './r30Yifan.js';
import { installR29Ground } from './r29Ground.js';
import { applyR28Cleanup } from './r28Cleanup.js';
import replacedMaterials from './architecture.json';
import { repairTerrain, installRoads } from './terrain.js';
import terrainEdits from './terrain.json';
import { bindPointFocus, pickView } from './pointFocus.js';
import { batchStaticCampus, mergeStaticCampus } from './staticCampus.js';
import { loadCampusModels } from './assetLoader.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { StereoEffect } from 'three/examples/jsm/effects/StereoEffect.js';
import { LANDMARKS, OVERVIEW_CAM, MINIMAP_BOUNDS } from '../data/landmarks.js';

// Fine, low-contrast aggregate. Mipmaps average the grain at aerial distances.
function roadSurface() {
  let seed = 4837;
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const v = (seed >>> 24) / 255;
    const grey = 89 + 30 * v + (v > .97 ? 20 : 0);
    pixels.set([grey, grey, grey + 1, 255], i);
  }
  const tex = new THREE.DataTexture(pixels, size, size);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// Procedural crisp equirectangular sky canvas texture (zero external HDRI download!)
function createSkyTexture(mode) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);

  if (mode === 'day') {
    g.addColorStop(0.0, '#1e5ba8');
    g.addColorStop(0.24, '#4688d6');
    g.addColorStop(0.45, '#8ec2f0');
    g.addColorStop(0.51, '#d9ecfa');
    g.addColorStop(0.56, '#c7d3dc');
    g.addColorStop(1.0, '#6c7c89');
  } else if (mode === 'sunset') {
    g.addColorStop(0.0, '#17254a');
    g.addColorStop(0.2, '#47436e');
    g.addColorStop(0.38, '#b85b52');
    g.addColorStop(0.47, '#f29e57');
    g.addColorStop(0.52, '#ffd68c');
    g.addColorStop(0.58, '#876355');
    g.addColorStop(1.0, '#2a2229');
  } else {
    g.addColorStop(0.0, '#040814');
    g.addColorStop(0.25, '#09142b');
    g.addColorStop(0.46, '#132544');
    g.addColorStop(0.52, '#1d3252');
    g.addColorStop(0.6, '#0d1626');
    g.addColorStop(1.0, '#05080f');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft Shenyang clouds or stars
  if (mode === 'night') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 340; i++) {
      const x = (Math.sin(i * 127.1) * 0.5 + 0.5) * 1024;
      const y = (Math.cos(i * 311.7) * 0.5 + 0.5) * 220;
      const r = (i % 5 === 0) ? 1.5 : 0.85;
      ctx.globalAlpha = 0.35 + (i % 7) * 0.09;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    const cloudColor = mode === 'day' ? '255,255,255' : '255,204,148';
    for (let i = 0; i < 42; i++) {
      const cx = ((i * 97) % 1024);
      const cy = 62 + ((i * 53) % 165);
      const rx = 45 + (i % 6) * 22;
      const ry = 10 + (i % 4) * 6;
      const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
      rg.addColorStop(0, `rgba(${cloudColor},${mode === 'day' ? 0.52 : 0.42})`);
      rg.addColorStop(0.55, `rgba(${cloudColor},${mode === 'day' ? 0.22 : 0.16})`);
      rg.addColorStop(1, `rgba(${cloudColor},0)`);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Procedural crisp botanical leaf-cluster alpha texture for realistic WebGL foliage crowns (R57 512px)
function createLeafClusterTexture(kind = 'broadleaf') {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const palettes = {
    broadleaf: ['#2a5022', '#356629', '#457b33', '#5a913e', '#6da648'],
    willow:    ['#366128', '#467a32', '#5b923d', '#73a94c', '#87bc5a'],
    plum:      ['#4b1d2b', '#612637', '#783044', '#8e3d53', '#a34a62'],
    conifer:   ['#18351e', '#204526', '#28562f', '#326939', '#3d7a42'],
  };
  const pal = palettes[kind] || palettes.broadleaf;

  // Draw crisp layered botanical pointed leaves radiating from twigs with realistic fine gaps (R60 finer broadleaf scale #130)
  const leafCount = kind === 'conifer' ? 320 : (kind === 'broadleaf' ? 340 : 260);
  let seed = kind.charCodeAt(0) * 97 + 13;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Subtle dark central twigs
  ctx.strokeStyle = 'rgba(54, 40, 28, 0.58)';
  ctx.lineWidth = 4;
  for (let b = 0; b < 7; b++) {
    const a = (b / 7) * Math.PI * 2 + rand() * 0.5;
    ctx.beginPath();
    ctx.moveTo(256, 256);
    ctx.lineTo(256 + Math.cos(a) * 150, 256 + Math.sin(a) * 150);
    ctx.stroke();
  }

  for (let i = 0; i < leafCount; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.62) * 194;
    const x = 256 + Math.cos(ang) * dist;
    const y = 256 + Math.sin(ang) * dist;
    const rot = ang + (rand() - 0.5) * 1.4;
    const shadeIdx = Math.min(pal.length - 1, Math.floor((dist / 200) * 2.5 + rand() * 2.8));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = pal[shadeIdx];
    ctx.beginPath();
    if (kind === 'conifer') {
      ctx.ellipse(0, 0, 22 + rand() * 14, 5.0 + rand() * 3, 0, 0, Math.PI * 2);
    } else if (kind === 'willow') {
      ctx.ellipse(0, 0, 26 + rand() * 12, 6.5 + rand() * 3, 0, 0, Math.PI * 2);
    } else {
      const rx = 10 + rand() * 6;
      const ry = 5.2 + rand() * 3.2;
      ctx.moveTo(-rx, 0);
      ctx.quadraticCurveTo(0, -ry * 1.22, rx, 0);
      ctx.quadraticCurveTo(0, ry * 1.22, -rx, 0);
      ctx.closePath();
    }
    ctx.fill();
    if (kind !== 'conifer') {
      ctx.strokeStyle = 'rgba(215, 240, 170, 0.22)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Procedural scrolling water ripple normal map for crystal-clear Qinhu Lake reflections
function createWaterNormalMap() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      // Phase modulation breaks up repeating stripes; integer frequencies
      // keep both edges tileable as the normal map scrolls.
      const a = u + 0.28 * Math.sin(2 * v + u) + 0.16 * Math.sin(4 * v - 2 * u);
      const b = v + 0.18 * Math.cos(3 * u - v) + 0.11 * Math.sin(u + 5 * v);
      const dx = 0.09 * Math.cos(5 * a + 3 * b) + 0.06 * Math.sin(13 * a - 7 * b)
        + 0.04 * Math.cos(21 * u + 16 * v);
      const dy = 0.12 * Math.sin(2 * a + 9 * b) + 0.07 * Math.cos(7 * a - 15 * b)
        + 0.03 * Math.sin(9 * u + 34 * v);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((dx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * 0.5 + 0.5) * 255);
      data[idx + 2] = 242;
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

// Build a botanical multi-card leafy crown geometry (organic silhouette, airy light penetration, crisp leaves!)
function createLeafyCrownGeo(stretchY = 1.0, cardCount = 14) {
  const positions = [];
  const normals = [];
  const uvs = [];

  const q = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const center = new THREE.Vector3();

  // Base unit quad corners (2 triangles)
  const quadPos = [
    [-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0],
    [-0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0],
  ];
  const quadUV = [
    [0, 0], [1, 0], [1, 1],
    [0, 0], [1, 1], [0, 1],
  ];

  // Golden-angle sphere distribution of angled foliage sprigs
  for (let i = 0; i < cardCount; i++) {
    const t = (i + 0.5) / cardCount;
    const phi = Math.acos(1 - 2 * t);
    const theta = i * 2.3999632;
    const rad = i < 3 ? 0.22 : 0.42 + (i % 3) * 0.12;
    center.set(
      Math.sin(phi) * Math.cos(theta) * rad,
      Math.cos(phi) * rad * stretchY,
      Math.sin(phi) * Math.sin(theta) * rad
    );
    const scale = i < 3 ? 1.15 : 0.88 + (i % 4) * 0.1;
    euler.set(
      (Math.sin(i * 3.7) * 0.65),
      theta + (i % 2) * 1.1,
      (Math.cos(i * 2.3) * 0.55)
    );
    q.setFromEuler(euler);

    for (let k = 0; k < 6; k++) {
      v.set(quadPos[k][0] * scale, quadPos[k][1] * scale * (0.85 + 0.15 * stretchY), 0)
        .applyQuaternion(q)
        .add(center);
      positions.push(v.x, v.y, v.z);
      // Spherical outward normal so sunlight wraps softly across the whole crown (no harsh card seams!)
      n.copy(v).add(new THREE.Vector3(0, 0.35, 0)).normalize();
      normals.push(n.x, n.y, n.z);
      uvs.push(quadUV[k][0], quadUV[k][1]);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

function createConiferCrownGeo() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const tiers = [
    { y: 0.18, r: 0.92, s: 1.05 },
    { y: 0.38, r: 0.78, s: 0.92 },
    { y: 0.58, r: 0.60, s: 0.78 },
    { y: 0.76, r: 0.42, s: 0.62 },
    { y: 0.92, r: 0.24, s: 0.42 },
  ];
  const quadPos = [
    [-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0],
    [-0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0],
  ];
  const quadUV = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();

  tiers.forEach((tier, ti) => {
    const blades = 3;
    for (let b = 0; b < blades; b++) {
      const yaw = (b / blades) * Math.PI + ti * 0.55;
      // Angled bough planes
      e.set(0.32, yaw, 0);
      q.setFromEuler(e);
      for (let k = 0; k < 6; k++) {
        v.set(quadPos[k][0] * tier.r * 2.0, quadPos[k][1] * tier.s * 0.55, 0).applyQuaternion(q);
        v.y += tier.y;
        positions.push(v.x, v.y, v.z);
        n.set(v.x, 0.6, v.z).normalize();
        normals.push(n.x, n.y, n.z);
        uvs.push(quadUV[k][0], quadUV[k][1]);
      }
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

export class CampusScene {
  constructor({ rootEl, pinsEl, minimapCanvas, onProgress, onReady, onLandmarkFocus, onNavModeChange, onTourCaption, onError, onArrive }) {
    this.rootEl = rootEl;
    this.onError = onError || console.error;
    this.onArrive = onArrive || (() => {});
    this.uiDirty = true;
    this.lastView = new THREE.Matrix4();
    this.tourPaused = false;
    this.pinsEl = pinsEl;
    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
    this.onProgress = onProgress || (() => {});
    this.onReady = onReady || (() => {});
    this.onLandmarkFocus = onLandmarkFocus || (() => {});
    this.onNavModeChange = onNavModeChange || (() => {});
    this.onTourCaption = onTourCaption || (() => {});

    this.isMobile = this._detectMobile();
    this.perfTier = this.isMobile ? 'mobile' : 'desktop';
    this.qualityPreset = this.isMobile ? 'fast' : 'balanced'; // 'balanced' | 'ultra' | 'fast'

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.navMode = 'orbit'; // 'orbit' | 'fpv' | 'tour' | 'vr'
    this.timeOfDay = 'day'; // 'day' | 'sunset' | 'night'
    this.pinsVisible = true;
    this.autoRotate = false;
    this.activeLandmarkId = null;

    // Smooth flight tween
    this.flight = null;

    // First-person movement state
    this.keys = new Set();
    this.fpvYaw = 0;
    this.fpvPitch = 0;
    this.fpvDragging = false;
    this.lastPointer = { x: 0, y: 0 };

    // Auto-tour state
    this.tourIndex = 0;
    this.tourTimer = 0;
    this.tourDwell = 6.5;

    // Scene references
    this.waterMeshes = [];
    this.nightLights = [];
    this.windowMaterials = new Map();
    this.colonnadeLight = { value: 0 };
    this.floraGroup = new THREE.Group();
    this.floraGroup.name = 'GPU_Instanced_Flora';
    this.fountainParticles = null;
    this.pinElements = new Map();
    this.minimapBgImg = new Image();
    this.minimapBgLoaded = false;
    this.minimapBgImg.onload = () => {
      this.minimapBgLoaded = true;
      this.uiDirty = true;
    };
    this.minimapBgImg.src = './assets/renders/REG_TopDownPlan.jpg';

    // Scratch math objects reused inside _animate() to avoid per-frame GC allocations
    this._tmpProj = new THREE.Vector3();
    this._tmpFwd = new THREE.Vector3();
    this._tmpRight = new THREE.Vector3();
    this._tmpUp = new THREE.Vector3(0, 1, 0);
    this._tmpVec = new THREE.Vector3();
    this._tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._cachedBlockers = [];
    this._cachedSafeTop = 84;
    this._lastMinimapDraw = 0;
    this._minimapPending = false;
    this._minimapStaticCanvas = null;
    this._minimapStaticKey = '';

    this._initRenderer();
    this._initSceneAndLights();
    this._initFountain();
    this._initControlsAndInput();
    this._build3DPins();
    this._loadAssets();

  }

  _detectMobile() {
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (window.innerWidth <= 820 && coarse);
  }

  _targetMaxDpr() {
    if (this.qualityPreset === 'ultra') return this.isMobile ? 1.5 : 2.0;
    if (this.qualityPreset === 'fast') return this.isMobile ? 1.25 : 1.5;
    return this.isMobile ? 1.25 : 1.5;
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      logarithmicDepthBuffer: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._targetMaxDpr()));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    // Nothing casting a shadow moves. Refresh only on scene or sun changes.
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
    });
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.xr.enabled = true;
    this.rootEl.appendChild(this.renderer.domElement);

    this.stereoEffect = new StereoEffect(this.renderer);
    this.stereoEffect.setSize(window.innerWidth, window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.8, 9000);
    this.camera.position.set(...OVERVIEW_CAM.pos);
  }

  _initSceneAndLights() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xc4ddf4, 0.00042);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.skyTextures = {
      day: createSkyTexture('day'),
      sunset: createSkyTexture('sunset'),
      night: createSkyTexture('night'),
    };
    this.envMaps = {};

    // Hemisphere + directional sun light
    this.hemiLight = new THREE.HemisphereLight(0xd9eeff, 0x6f7a68, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff7e6, 2.35);
    this.sunLight.position.set(-280, 420, 260);
    this.sunLight.castShadow = true;
    // Static shadow map (autoUpdate=false) renders once: keep 2048px across all tiers to prevent Library roof shadow-acne!
    const shadowRes = 2048;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 40;
    this.sunLight.shadow.camera.far = 1600;
    const d = 480;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.sunLight.shadow.normalBias = 0.34;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle cool fill light opposite sun for crisp architectural facade contrast
    this.fillLight = new THREE.DirectionalLight(0x9bc4f2, 0.45);
    this.fillLight.position.set(340, 180, -320);
    this.scene.add(this.fillLight);

    // Warm landmark architectural accent lights (activated in sunset/night!)
    const nightAnchors = [
      [0, 38, 0, 0xffc86b, 260, 180],         // Library Dome & J-5
      [154, 40, 162, 0xffbe63, 240, 210],     // Zhixuetang ABC
      [-382, 34, -229, 0xffca72, 220, 175],   // Admin & Fountain Plaza
      [-187, 26, 190, 0xffd284, 210, 145],    // Weapon Plaza
      [620, 34, 12, 0xffce7d, 250, 195],      // Yifan Hall
      [382, 24, -145, 0x77c4ff, 190, 165],    // Qinhu & Qinfan
      [0, 20, -331, 0xffca6b, 160, 110],      // North Gate
      [381, 32, 95, 0xe8f3ff, 220, 180],      // Longxiang Stadium
    ];
    for (const [x, y, z, col, dist, inten] of nightAnchors) {
      const pl = new THREE.PointLight(col, 0, dist, 1.5);
      pl.position.set(x, y, z);
      pl.userData.maxIntensity = inten;
      this.scene.add(pl);
      this.nightLights.push(pl);
    }

    this.scene.add(this.floraGroup);
    this.setTimeOfDay('day');
  }

  _initFountain() {
    // Live multi-ring animated fountain at Admin Building Plaza (-382, 0.9, -229) (R62 crisp fine spray preserving deep teal water!)
    const count = 560;
    const positions = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const center = new THREE.Vector3(-382.0, 0.95, -229.0);

    for (let i = 0; i < count; i++) {
      const ring = i % 3;
      const angle = (i / count) * Math.PI * 2 * 17;
      const r0 = ring === 0 ? 0.30 : ring === 1 ? 2.1 : 4.2;
      const speedY = ring === 0 ? 8.2 : ring === 1 ? 5.8 : 4.2;
      const outV = ring === 0 ? 0.55 : ring === 1 ? 1.25 : 1.45;

      positions[i * 3] = center.x + Math.cos(angle) * r0;
      positions[i * 3 + 1] = center.y;
      positions[i * 3 + 2] = center.z + Math.sin(angle) * r0;

      vel[i * 3] = Math.cos(angle) * outV;
      vel[i * 3 + 1] = speedY + (i % 7) * 0.18;
      vel[i * 3 + 2] = Math.sin(angle) * outV;
      phases[i] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const alpha = new Uint8Array(64 * 64 * 4);
    for (let i = 0; i < alpha.length / 4; i++) {
      const r = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 31.5;
      const v = Math.round(255 * Math.max(0, 1 - r * r) ** 2.4);
      alpha[i * 4] = alpha[i * 4 + 1] = alpha[i * 4 + 2] = 255;
      alpha[i * 4 + 3] = v;
    }
    const mist = new THREE.DataTexture(alpha, 64, 64, THREE.RGBAFormat);
    mist.magFilter = THREE.LinearFilter;
    mist.needsUpdate = true;
    const mat = new THREE.PointsMaterial({
      color: 0xd8eef8,
      size: 0.18,
      sizeAttenuation: true,
      alphaMap: mist,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.scene.add(pts);
    this.fountainParticles = { pts, vel, phases, center, count };
  }

  _initControlsAndInput() {
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.maxPolarAngle = Math.PI * 0.492;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 1250;
    this.controls.target.set(...OVERVIEW_CAM.target);
    this.controls.update();

    // Interrupt automatic flight/tour on user mouse drag or wheel
    this.controls.addEventListener('start', () => {
      if (this.navMode === 'orbit') {
        this.flight = null;
      }
    });

    // Keyboard listeners for First-Person WASD walk
    window.addEventListener('keydown', (e) => {
      if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
      this.keys.add(e.code);
      if (e.code === 'Escape') {
        if (this.navMode === 'fpv' || this.navMode === 'tour' || this.navMode === 'vr') {
          this.setNavMode('orbit');
        }
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));

    const dom = this.renderer.domElement;
    bindPointFocus(dom, () => this.navMode === 'orbit' && !!this.campusRoot, event => {
      const view = pickView(event, dom, this.camera, this.campusRoot, this.controls.getDistance());
      if (!view) return;
      this.activeLandmarkId = null;
      this.showingAlternate = false;
      this.onLandmarkFocus(null);
      this._startFlight(view.position, view.target, .85);
    });

    // Pointer look for FPV mode
    dom.addEventListener('pointerdown', (e) => {
      if (this.navMode === 'fpv') {
        this.fpvDragging = true;
        this.lastPointer = { x: e.clientX, y: e.clientY };
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (this.navMode === 'fpv' && this.fpvDragging) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.lastPointer = { x: e.clientX, y: e.clientY };
        this.fpvYaw -= dx * 0.0032;
        this.fpvPitch = Math.max(-0.55, Math.min(0.65, this.fpvPitch - dy * 0.0028));
      }
    });
    window.addEventListener('pointerup', () => {
      this.fpvDragging = false;
    });

    // UI changes can occlude pins even while the camera is stationary.
    const invalidate = () => {
      this.uiDirty = true;
      this._frameViewport();
    };
    const observer = new ResizeObserver(invalidate);
    document.querySelectorAll('.top-bar, .side-panel, .edge-reopen, .landmark-card, #minimap-box, .tour-hud, .fpv-hud').forEach((el) => observer.observe(el));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.fpvDragging = false;
    });
    window.addEventListener('pointercancel', () => { this.fpvDragging = false; });

    // Resize
    window.addEventListener('resize', () => {
      this.uiDirty = true;
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.isMobile = this._detectMobile();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._targetMaxDpr()));
      this._frameViewport();
      this.renderer.setSize(w, h);
      this.stereoEffect.setSize(w, h);
    });
  }

  // Keep the focal point in the visible part of a portrait screen.
  _frameViewport() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const card = document.getElementById('landmark-card').getBoundingClientRect();
    const isSheet = card.width >= w - 24 && card.height > 0 && card.top > h * 0.4;
    const top = document.querySelector('.top-bar').getBoundingClientRect().bottom;
    this.camera.aspect = w / h;
    this.camera.zoom = this.navMode === 'vr' ? 1 : Math.min(1, Math.max(0.56, 1.18 * w / h));
    const frameGate = this.navMode === 'orbit' && this.activeLandmarkId === 'north_gate'
      && this.welcomeParts?.[0]?.visible && card.width > 0;
    if (frameGate) {
      // Retain both 21 m spans in the usable area beside or above the card.
      this.camera.zoom = Math.min(this.camera.zoom, 0.655 * (w - (isSheet ? 0 : card.width)) / h);
    }
    const southFraming = this.navMode === 'orbit' && card.width > 0 &&
      ['south_gate_motto', 'zhixuetang'].includes(this.activeLandmarkId);
    if (southFraming) {
      const closeStone = this.activeLandmarkId === 'south_gate_motto' && !this.showingAlternate;
      const framing = closeStone ? .91 : this.activeLandmarkId === 'zhixuetang' && this.showingAlternate ? .75 : .49;
      this.camera.zoom = Math.min(this.camera.zoom, framing * (w - (isSheet ? 0 : card.width)) / h);
    }
    const portal = ['yifan_hall','admin_fountain'].includes(this.activeLandmarkId) && this.navMode === 'orbit' && card.width > 0;
    if (portal && this.showingAlternate) this.camera.zoom = Math.min(this.camera.zoom, .73 * (w - (isSheet ? 0 : card.width)) / h);
    if (isSheet) {
      this.camera.setViewOffset(w, h, 0, (h - top - card.top) / 2, w, h);
    } else if (frameGate || southFraming || portal) {
      this.camera.setViewOffset(w, h, -card.width * .38, 0, w, h);
    } else {
      this.camera.clearViewOffset();
    }
  }

  _build3DPins() {
    this.pinsEl.innerHTML = '';
    for (const lm of [...LANDMARKS,...localPins]) {
      const el = document.createElement('button');
      el.className = 'scene-pin';
      el.dataset.id = lm.id;
      el.innerHTML = `<span class="pin-num">${lm.order}</span><span class="pin-label">${lm.shortName}</span>`;
      if(lm.local){
        el.textContent=lm.shortName;
        el.style.padding='5px 10px';
        el.setAttribute('aria-label','查看'+lm.shortName);
      }
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (lm.local) {
          if (this.navMode !== 'orbit') this.setNavMode('orbit');
          this.flyToWorldPoint(lm.anchor[0],lm.anchor[2]);
          return;
        }
        this.focusLandmark(lm.id);
      });
      this.pinsEl.appendChild(el);
      const lifted = new THREE.Vector3(lm.anchor[0], lm.anchor[1] + 2.2, lm.anchor[2]);
      this.pinElements.set(lm.id, { el, vec: lifted, lm, pw: 96, ph: 28, lastVis: '', lastTx: '', lastZ: '', lastAct: false });
    }
  }

  async _loadAssets() {
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath('./draco/');
    dracoLoader.preload();
    const gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(dracoLoader);

    this.onProgress(8, '正在连接校园三维资源队列...');

    try {
      // Prefetch flora coordinates alongside GLB downloads so vegetation builds with zero wait.
      this._floraFetchPromise = fetch('./data/campus_flora.json?r=40').then(
        (resp) => (resp.ok ? resp.json() : null),
        () => null
      );

      // Queue base campus model FIRST, then bounded-concurrency largest-first patch downloads,
      // reporting monotonic aggregate progress across all 38 models (eliminates the 8% stall).
      const patchEntries = [
        { key: 'details', url: './models/campus_r27.glb', weight: 2.1 },
        { key: 'boundary', url: './models/entry_r49.glb', weight: 2.1 },
        { key: 'fix63', url: './models/repair_r63.glb', weight: 2.0 },
        { key: 'repairs53', url: './models/repairs_r53.glb', weight: 1.8 },
        { key: 'plaza', url: './models/plaza_r41.glb', weight: 1.4 },
        { key: 'fix58', url: './models/repair_r58.glb', weight: 1.4 },
        { key: 'route', url: './models/route_r43.glb', weight: 1.4 },
        { key: 'transit', url: './models/transit_r50.glb', weight: 1.2 },
        { key: 'portals', url: './models/portals_r22.glb', weight: 1.2 },
        { key: 'detail', url: './models/architecture_r17.glb', weight: 1.1 },
        { key: 'residence', url: './models/residence_r29.glb', weight: 1.1 },
        { key: 'fix59', url: './models/repair_r59.glb', weight: 1.0 },
        { key: 'fix60', url: './models/repair_r60.glb', weight: 1.0 },
        { key: 'fix56', url: './models/repair_r56.glb', weight: 1.0 },
        { key: 'fix55', url: './models/repair_r55.glb', weight: 0.9 },
        { key: 'fix62', url: './models/repair_r62.glb', weight: 0.8 },
        { key: 'fix61', url: './models/repair_r61.glb', weight: 0.8 },
        { key: 'fix57', url: './models/repair_r57.glb', weight: 0.7 },
        { key: 'south', url: './models/south_r19.glb', weight: 0.7 },
        { key: 'perimeter', url: './models/edge_r40.glb', weight: 0.6 },
        { key: 'roads', url: './models/roads_r40_draco.glb', weight: 0.6 },
        { key: 'fix64', url: './models/repair_r64.glb', weight: 0.5 },
        { key: 'shells', url: './models/shells_r25.glb', weight: 0.5 },
        { key: 'west', url: './models/west_r40_draco.glb', weight: 0.5 },
        { key: 'library', url: './models/library_r44.glb', weight: 0.4 },
        { key: 'fix65', url: './models/repair_r65.glb', weight: 0.3 },
        { key: 'gate', url: './models/gate_r18.glb', weight: 0.2 },
        { key: 'landmarks52', url: './models/landmarks_r52.glb', weight: 0.2 },
        { key: 'fix66', url: './models/repair_r66.glb', weight: 0.2 },
        { key: 'fix67', url: './models/repair_r67.glb', weight: 0.2 },
        { key: 'dining', url: './models/dining_r31_draco.glb', weight: 0.2 },
        { key: 'hallGround', url: './models/hall_r51.glb', weight: 0.15 },
        { key: 'fix68', url: './models/repair_r68.glb', weight: 0.15 },
        { key: 'court', url: './models/yifan_r30_draco.glb', weight: 0.15 },
        { key: 'hall', url: './models/science_r26_draco.glb', weight: 0.15 },
        { key: 'service', url: './models/service_r39.glb', weight: 0.1 },
        { key: 'setback54', url: './models/setback_r54.glb', weight: 0.1 },
      ];

      const { basePromise, patchPromises, allSettled } = loadCampusModels(gltfLoader, {
        baseUrl: './models/sylu_campus_1to1.glb',
        patchEntries,
        maxConcurrent: this.isMobile ? 4 : 6,
        onProgress: (pct, msg) => this.onProgress(pct, msg),
      });

      const baseRes = await basePromise;
      if (!baseRes.ok) throw baseRes.error;
      const gltf = baseRes.value;
      await allSettled;

      this.onProgress(86, '正在合并建筑 PBR 材质、阴影与琴湖水波着色器...');
      const root = gltf.scene;
      try {
        const res = await patchPromises.detail;
        if (!res.ok) throw res.error;
        root.userData.architecture = installArchitecture(root, res.value.scene, replacedMaterials);
      } catch (error) {
        console.warn('R17 unavailable, displaying original campus.', error);
      }
      this.welcomeParts = [];
      try {
        const res = await patchPromises.gate;
        if (!res.ok) throw res.error;
        const gate = res.value;
        gate.scene.traverse((obj) => {
          if (!obj.isMesh || !obj.material.name.startsWith('R18_Festival')) return;
          obj.visible = false;
          this.welcomeParts.push(obj);
        });
        root.add(gate.scene);
      } catch (error) {
        console.warn('North gate extension unavailable.', error);
      }
      try {
        const res = await patchPromises.south;
        if (!res.ok) throw res.error;
        installSouthAxis(root, res.value.scene);
      } catch (error) {
        console.warn('South entrance extension unavailable.', error);
      }
      try {
        root.userData.terrainEdits = repairTerrain(root, terrainEdits);
      } catch (error) {
        console.warn('Terrain correction unavailable.', error);
      }
      try {
        const res = await patchPromises.portals;
        if (!res.ok) throw res.error;
        installPhotoDetails(root, res.value.scene);
      } catch (error) {
        console.warn('Photo detail unavailable.', error);
      }
      try {
        const res = await patchPromises.shells;
        if (!res.ok) throw res.error;
        installBuildingShells(root, res.value.scene);
      } catch (error) {
        console.warn('Building shells unavailable.', error);
      }
      try {
        const res = await patchPromises.hall;
        if (!res.ok) throw res.error;
        installScienceHall(root, res.value.scene);
      } catch (error) {
        console.warn('Science hall unavailable.', error);
      }
      try {
        const res = await patchPromises.details;
        if (!res.ok) throw res.error;
        // Keep legacy lettering if the replacement geometry fails to load.
        for (const name of new Set(Object.values(replacedSigns))) {
          root.getObjectByName(name)?.removeFromParent();
        }
        root.add(res.value.scene);
      } catch (error) {
        console.warn('Campus facade details unavailable.', error);
      }
      // R28: clean up legacy ground slabs and coplanar roof/plaza Z-fighting
      root.userData.r28Cleanup = applyR28Cleanup(root);
      let campusRepairs;
      try {
        const [roadsRes, detailRes, westRes, perimeterRes] = await Promise.all([
          patchPromises.roads,
          patchPromises.residence,
          patchPromises.west,
          patchPromises.perimeter,
        ]);
        if (!roadsRes.ok) throw roadsRes.error;
        if (!detailRes.ok) throw detailRes.error;
        if (!westRes.ok) throw westRes.error;
        if (!perimeterRes.ok) throw perimeterRes.error;
        const roads = roadsRes.value;
        const detail = detailRes.value;
        const west = westRes.value;
        const perimeter = perimeterRes.value;
        roads.scene.add(west.scene);
        installR29Ground(root, roads.scene, detail.scene);
        installPerimeter(root, perimeter.scene);
        // R35 removes vehicles on the entrance paving and aligns pedestrians with the crossing.
        for (const id of ['08', '09', '15']) root.getObjectByName('R5_Roundabout_Car_' + id)?.removeFromParent();
        for (const id of ['03', '04']) {
          const student = root.getObjectByName('R8_StudentLife_' + id);
          if (student) student.position.z += 3;
        }
        // The four bin parts share geometry with bins outside the museum.
        for (const name of ['Z2_DualStainlessTrashBins', 'Batch_Z2_FitnessRubberDark_0',
          'Z2_TrashBinBlue', 'Z2_TrashBinGreen']) {
          const geometry = root.getObjectByName(name)?.geometry;
          if (!geometry) continue;
          const p = geometry.attributes.position;
          for (let i = 0; i < p.count; i++) {
            if (p.getX(i) > 65 && p.getX(i) < 67 && p.getZ(i) > -11 && p.getZ(i) < -9) {
              p.setXYZ(i, p.getX(i), p.getY(i) + .06, p.getZ(i) - 5.8);
            }
          }
          p.needsUpdate = true;
          geometry.computeBoundingBox();
          geometry.computeBoundingSphere();
        }
        campusRepairs = roads.scene;
      } catch (error) {
        console.warn('R29 unavailable, falling back to R21 roads.', error);
        try {
          const roads = await gltfLoader.loadAsync('./models/roads_r21.glb');
          installRoads(root, roads.scene);
        } catch (error) {
          console.warn('Road correction unavailable.', error);
        }
      }

      try {
        const res = await patchPromises.court;
        if (!res.ok) throw res.error;
        installYifanCourt(root, res.value.scene);
      } catch (error) {
        console.warn('Yifan court unavailable, retaining previous paving.', error);
      }

      try {
        const res = await patchPromises.dining;
        if (!res.ok) throw res.error;
        installDiningHall(root, res.value.scene);
      } catch (error) {
        console.warn('Dining hall patch unavailable.', error);
      }

      if (campusRepairs) {
        try {
          installCampusRepairs(root, campusRepairs);
          installPaving(root, campusRepairs);
        } catch (error) {
          console.warn('R32 roof and equipment repairs unavailable.', error);
        }
      }

      try {
        const res = await patchPromises.plaza;
        if (!res.ok) throw res.error;
        installPlaza(root, res.value.scene);
      } catch (error) {
        console.warn('Weapon plaza update unavailable.', error);
      }

      try {
        const res = await patchPromises.route;
        if (!res.ok) throw res.error;
        installRoute(root, res.value.scene);
      } catch (error) {
        console.warn('Dorm route update unavailable.', error);
      }

      try {
        const res = await patchPromises.service;
        if (!res.ok) throw res.error;
        root.add(res.value.scene);
      } catch (error) {
        console.warn('Student service center unavailable.', error);
      }

      // Replace only the north stair and display. Other portals share frame materials.
      const library = await patchPromises.library;
      if (library.ok && library.value.scene.getObjectByName('R44_Lettering')) {
        for (const name of ['V20_LibNorth_GrandStairs', 'V20_LibNorth_RedLEDMarquee', 'R11W2_LibNorth_LEDText_Mesh']) {
          root.getObjectByName(name)?.removeFromParent();
        }
        root.add(library.value.scene);
        root.userData.libraryBeds = true;
      } else {
        console.warn('Library entrance unavailable, retaining original.', library.error);
      }

      installNorthGround(root);
      try {
        const hallGround = await patchPromises.hallGround;
        if (hallGround.ok) installHallGround(root, hallGround.value.scene);
        const boundary = await patchPromises.boundary;
        if (!boundary.ok) throw boundary.error;
        installBoundary(root, boundary.value.scene);
        const transit = await patchPromises.transit;
        if (transit.ok) installTransit(root, transit.value.scene);
        else console.warn("Transit unavailable", transit.error);
      } catch (error) {
        console.warn('Boundary unavailable, retaining original.', error);
      }
      fixField(root);
      const update52 = await patchPromises.landmarks52;
      if (update52.ok) installLandmarks(root, update52.value.scene);
      else console.warn('Landmark upgrade unavailable', update52.error);
      const update53 = await patchPromises.repairs53;
      if (update53.ok) installRepairs(root, update53.value.scene);
      else console.warn('R53 patch unavailable', update53.error);
      const update54 = await patchPromises.setback54;
      if (update54.ok) installSetback(root, update54.value.scene);
      else console.warn('Hall setback unavailable', update54.error);
      const update55 = await patchPromises.fix55;
      if (update55.ok) installR55(root,update55.value.scene);
      else console.warn('R55 unavailable',update55.error);
      const update56 = await patchPromises.fix56;
      if (update56.ok) installR56(root, update56.value.scene);
      else console.warn('R56 unavailable', update56.error);
      const update57 = await patchPromises.fix57;
      if (update57.ok) installR57(root, update57.value.scene);
      else console.warn('R57 unavailable', update57.error);
      const update58 = await patchPromises.fix58;
      if (update58.ok) installR58(root, update58.value.scene);
      else console.warn('R58 unavailable', update58.error);
      const update59 = await patchPromises.fix59;
      if (update59.ok) installR59(root, update59.value.scene);
      else console.warn('R59 unavailable', update59.error);
      const update60 = await patchPromises.fix60;
      if (update60.ok) installR60(root, update60.value.scene);
      else console.warn('R60 unavailable', update60.error);
      const update61 = await patchPromises.fix61;
      const update62 = await patchPromises.fix62;
      const update63 = await patchPromises.fix63;
      const update64 = await patchPromises.fix64;
      const update65 = await patchPromises.fix65;
      const update66 = await patchPromises.fix66;
      const update67 = await patchPromises.fix67;
      const update68 = await patchPromises.fix68;
      if (update61.ok) installR61(root, update61.value.scene);
      else console.warn('R61 unavailable', update61.error);
      if (update62.ok) installR62(root, update62.value.scene);
      else console.warn('R62 unavailable', update62.error);
      if (update63.ok) installR63(root, update63.value.scene);
      else console.warn('R63 unavailable', update63.error);
      if (update64.ok) installR64(root, update64.value.scene);
      else console.warn('R64 unavailable', update64.error);
      if (update65.ok) installR65(root, update65.value.scene);
      else console.warn('R65 unavailable', update65.error);
      if (update66.ok) installR66(root, update66.value.scene);
      else console.warn('R66 unavailable', update66.error);
      if (update67.ok) installR67(root, update67.value.scene);
      else console.warn('R67 unavailable', update67.error);
      if (update68.ok) installR68(root, update68.value.scene);
      else console.warn('R68 unavailable', update68.error);
      this.scene.add(horizon());
      let meshCount = 0;
      const asphalt = roadSurface();

      root.updateMatrixWorld(true);
      root.traverse((child) => {
        if (!child.isMesh) return;
        meshCount++;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        let isWater = false;
        let isGlass = false;
        let isMasterGrassBase = false;

        for (const m of mats) {
          if (!m) continue;
          const ml = (m.name || '').toLowerCase();
          if (ml === 'z7r1_monumentredgranite') m.color.setRGB(.26, .111, .077);
          if (ml === 'zxt_columngranite' || ml === 'zxt_dryhunggranite') {
            lightColonnade(m, this.colonnadeLight);
          }
          if (ml === 'r22_light') {
            this.windowMaterials.set(m, { base: m.emissive.clone(), glow: new THREE.Color(10, 5.8, 1.6) });
          }
          if (ml === 'r19_gilt') m.color.setRGB(.95, .53, .06);
          lawnFinish(m);
          b15Finish(m);
          r57SurfaceFinish(m);
          r58SurfaceFinish(m);
          r59SurfaceFinish(m);
          r60SurfaceFinish(m);
          r61SurfaceFinish(m);
          r62SurfaceFinish(m);
          r63SurfaceFinish(m);
          r64SurfaceFinish(m);
          r65SurfaceFinish(m);
          r66SurfaceFinish(m);
          r67SurfaceFinish(m);
          r68SurfaceFinish(m);
          // Only lower true campus-wide base ground sheets — never local raised grass islands!
          if (ml === 'sylu_master_grass_v3' && /^(Batch_SYLU_Master_Grass_V3|Master_Ground|R66_Z26_MasterGroundC_GapFill)/i.test(child.name || '')) {
            isMasterGrassBase = true;
          }
          if (
            ml.startsWith('sylu_water_') ||
            ml.includes('qinhurippledwater') ||
            ml.includes('baitabaowater') ||
            (ml.includes('fountain') && ml.includes('water'))
          ) {
            isWater = true;
          }
          if (ml.includes('glass') || ml.includes('curtain') || ml.includes('winglass')) {
            isGlass = true;
          }
          // Record the original emission once, including for shared glass.
          if (m.emissive && /r17_(window|roofglass|skyglass)|windowglass|winglass|glasswindow|curtainglass|shopglass|diningglass|lobbyglass|aptglass|doorGlass|libroof_domeglass|z1r2_archtintedglass/i.test(ml)
              && !this.windowMaterials.has(m)) {
            const glow = ml.includes('curtain') || ml.includes('dome') || ml.startsWith('r17_') ? 0x79b9ff : 0xffc777;
            this.windowMaterials.set(m, { base: m.emissive.clone(), glow: new THREE.Color(glow) });
          }
          if (ml.includes('asphalt') || ml.includes('campuslane')) {
            if (ml === 'z7r1_matteasphalt' || ml === 'sylu_asphalt_world' || ml === 'v25_darkasphalt' || ml === 'mat_v20_asphaltclean' || ml === 'r13_hosp_darkasphalt' || ml === 'r60_petro_spurasphalt' || ml === 'r60_courtyardasphalt' || ml === 'r61_cityasphalt' || ml === 'r67_westgap_asphalt') {
              m.map = asphalt;
              m.normalMap = m.roughnessMap = m.metalnessMap = null;
              m.color.setHex(0xfff7f1);
            } else if (m.color) m.color.setHex(0xd4d7dc);
            if ('roughness' in m) m.roughness = 0.90;
            if ('metalness' in m) m.metalness = 0.0;
            if ('envMapIntensity' in m) m.envMapIntensity = 0.25;
            m.needsUpdate = true;
          }
          if (ml.startsWith('sylu_mark_') || ml.includes('roadpaint') || ml.includes('whiteline') || ml.includes('yellowline') || ml.includes('tracklane')) {
            m.polygonOffset = true;
            m.polygonOffsetFactor = -2;
            m.polygonOffsetUnits = -4;
            m.needsUpdate = true;
          }
          // Ensure single-sheet terrain/curb meshes never cull if slightly twisted
          if (ml.includes('b23_lushgrass')) {
            m.side = THREE.DoubleSide;
          }
          if (m.map) {
            m.map.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
            if (!m.userData.lockEnvMap) {
              m.map.wrapS = THREE.RepeatWrapping;
              m.map.wrapT = THREE.RepeatWrapping;
            }
          }
          // Eliminate DoubleSide shadow-map self-intersection (diagonal acne stripes on curved Library roof!)
          if (!m.transparent && !(m.alphaTest > 0) && m.shadowSide === null) {
            m.shadowSide = THREE.FrontSide;
          }
          // Slightly lift environmental reflection for crisp architectural PBR (respecting R66 locked low-env warm stones!)
          if ('envMapIntensity' in m && !ml.includes('asphalt') && !ml.includes('campuslane') && !m.userData.lockEnvMap) {
            m.envMapIntensity = isGlass ? 1.55 : 0.78;
          }
          const finish = finishes[m.name];
          if (finish && !m.userData.campusFinish) {
            const [rgb, roughness, metalness] = finish;
            // Retain baked texture detail on masonry and reflection maps.
            m.color.lerp(new THREE.Color(...rgb), m.map ? .36 : 1);
            m.roughness = roughness;
            m.metalness = metalness;
            m.userData.campusFinish = true;
          }
        }

        // Lower master grass base sheet (-0.31m) so campus asphalt roads (Y=0.00..0.11m) are never buried
        if (isMasterGrassBase) {
          child.position.y -= 0.31;
        }

        if (isWater) {
          if (!this.waterNormalMap) {
            this.waterNormalMap = createWaterNormalMap();
          }
          const isFountainWater = /fountain/i.test(child.name) || mats.some((m) => m && /fountain/i.test(m.name || ''));
          const isQinhuWater = /qinhu/i.test(child.name) || mats.some((m) => m && /qinhurippledwater/i.test(m.name || ''));
          const waterMat = new THREE.MeshStandardMaterial({
            name: isFountainWater ? 'R57_FountainBasinTealWater' : (isQinhuWater ? 'PH9_QinhuRippledWater' : 'Z7R1_BaitabaoWater'),
            color: new THREE.Color(isFountainWater ? '#0d3b3e' : (isQinhuWater ? '#264422' : '#1e585a')),
            roughness: isFountainWater ? 0.14 : (isQinhuWater ? 0.08 : 0.09),
            metalness: isFountainWater ? 0.10 : (isQinhuWater ? 0.18 : 0.24),
            normalMap: this.waterNormalMap,
            normalScale: new THREE.Vector2(0.42, 0.42),
            envMapIntensity: isFountainWater ? 0.45 : (isQinhuWater ? 1.35 : 1.75),
            side: THREE.DoubleSide,
            transparent: !isFountainWater,
            opacity: isFountainWater ? 1.0 : 0.92,
          });
          if (!isFountainWater) {
            const deepCol = isQinhuWater ? 'vec3(0.05, 0.11, 0.04)' : 'vec3(0.08, 0.22, 0.19)';
            waterMat.onBeforeCompile = (shader) => {
              shader.vertexShader = 'varying vec2 r60WatXZ;\n' + shader.vertexShader.replace(
                '#include <project_vertex>',
                'r60WatXZ = (modelMatrix * vec4(transformed, 1.0)).xz;\n#include <project_vertex>',
              );
              shader.fragmentShader = 'varying vec2 r60WatXZ;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  float waveTint = 0.5 + 0.5 * sin(r60WatXZ.x * 0.045) * cos(r60WatXZ.y * 0.065);
  diffuseColor.rgb = mix(${deepCol}, diffuseColor.rgb, 0.55 + 0.45 * waveTint);
`);
            };
            waterMat.customProgramCacheKey = () => (isQinhuWater ? 'r64QinhuOliveDepth' : 'r60RiverWaterDepth');
          }
          child.material = waterMat;
          child.receiveShadow = true;
          this.waterMeshes.push(child);
        } else {
          // Cast & receive shadows on core campus meshes (skip giant ground, tiny props & far skyline for higher FPS)
          const box = new THREE.Box3().setFromObject(child);
          const sz = box.getSize(new THREE.Vector3());
          const ctr = box.getCenter(new THREE.Vector3());
          const isHugeGround = sz.x > 1600 || sz.z > 1600;
          const isTinyProp = sz.x < 1.2 && sz.y < 1.2 && sz.z < 1.2;
          const isFarSkyline = Math.hypot(ctr.x - 100, ctr.z) > 760;
          const isYifanFascia = child.name === 'R22Web_R22_Zinc' || child.name === 'Portal_FrontStoneBeam';
          child.receiveShadow = !isYifanFascia;
          child.castShadow = !isHugeGround && !isTinyProp && !isFarSkyline && !isGlass && !isYifanFascia;
        }
      });

      const saved = batchStaticCampus(root);
      const { savedDraws: mergedDraws } = mergeStaticCampus(root, {
        excludeMeshes: new Set([...(this.welcomeParts || []), ...this.waterMeshes]),
        dynamicMaterials: new Set(this.windowMaterials.keys()),
      });
      this.scene.add(root);
      this.campusRoot = root;

      this.onProgress(
        90,
        this.isMobile
          ? '移动端轻量档：正在 GPU 实例化校园核心乔灌木林...'
          : '正在按 1:1 真实坐标 GPU 实例化 4,533 株校园乔灌木林...'
      );
      try {
        await this._loadAndBuildFlora(root.userData.yifanCourt);
      } catch (error) {
        console.warn('Vegetation unavailable, continuing with the campus model.', error);
      }
      this.renderer.shadowMap.needsUpdate = true;
      this.onProgress(96, '正在预编译着色器与绘制校园全景…');
      await new Promise(requestAnimationFrame);
      this.renderer.compile(this.scene, this.camera);
      this.renderer.render(this.scene, this.camera);
      this._animate();
      this.onProgress(100, '校园已就绪');
      this.onReady({ meshCount: Math.max(1, meshCount - saved - mergedDraws), floraCount: this.floraCount || 0, perfTier: this.perfTier });
    } catch (err) {
      console.error('Failed to load campus GLB:', err);
      this.onError('校园模型加载失败，请检查网络连接后重试。');
    } finally {
      dracoLoader.dispose();
    }
  }

  async _loadAndBuildFlora(yifanCourt) {
    let floraData = this._floraFetchPromise ? await this._floraFetchPromise : null;
    if (!floraData) {
      const resp = await fetch('./data/campus_flora.json?r=40');
      if (!resp.ok) throw new Error('Flora HTTP ' + resp.status);
      floraData = await resp.json();
    }
    clearLakeTree(floraData);
    if (this.campusRoot.userData.repairs53) clearAxis(floraData);
    if (this.campusRoot.userData.r55) clearRoadTrees(floraData);
    if (this.campusRoot.userData.r56) clearR56Trees(floraData);
    if (this.campusRoot.userData.r57) clearR57Trees(floraData);
    if (this.campusRoot.userData.r58) clearR58Trees(floraData);
    if (this.campusRoot.userData.r59) clearR59Trees(floraData);
    if (this.campusRoot.userData.r60) clearR60Trees(floraData);
    if (this.campusRoot.userData.r61) clearR61Trees(floraData);
    if (this.campusRoot.userData.r62) clearR62Trees(floraData);
    if (this.campusRoot.userData.r63) clearR63Trees(floraData);
    if (this.campusRoot.userData.r64) clearR64Trees(floraData);
    if (this.campusRoot.userData.r65) clearR65Trees(floraData);
    if (this.campusRoot.userData.r66) clearR66Trees(floraData);
    if (this.campusRoot.userData.r67) clearR67Trees(floraData);
    if (this.campusRoot.userData.r68) clearR68Trees(floraData);
    if (this.campusRoot.userData.setback54) clearLanding(floraData);
    if (this.campusRoot.userData.hall51) clearHallProxies(floraData);
    if (this.campusRoot.userData.boundary46) clearDormWalk(floraData);
    if (yifanCourt && !this.campusRoot.userData.r59) moveYifanShrubs(floraData);
    if (this.campusRoot.userData.libraryBeds && floraData.hedge) {
      // The eight entrance planters replace these same hedge instances.
      floraData.hedge = floraData.hedge.filter(([x, , z]) =>
        !(Math.abs(x) > 13 && Math.abs(x) < 26 && z < -63 && z > -68));
    }

    const speciesStyle = {
      elm:         { type: 'deciduous', tex: 'broadleaf', color: 0xd9efcf, colorVar: 0xf4ffe8, trunkH: 0.38 },
      ginkgo:      { type: 'deciduous', tex: 'broadleaf', color: 0xdff5b8, colorVar: 0xf9f0a6, trunkH: 0.42 },
      poplar:      { type: 'poplar',    tex: 'broadleaf', color: 0xe3f4d4, colorVar: 0xf8ffeb, trunkH: 0.40 },
      maple:       { type: 'deciduous', tex: 'broadleaf', color: 0xeaf4cc, colorVar: 0xfff3c8, trunkH: 0.36 },
      willow:      { type: 'deciduous', tex: 'willow',    color: 0xe4f5cf, colorVar: 0xf7ffdf, trunkH: 0.30 },
      purple_plum: { type: 'deciduous', tex: 'plum',      color: 0x7a4b52, colorVar: 0x8d5a62, trunkH: 0.36 },
      pine:        { type: 'conifer',   tex: 'conifer',   color: 0xcbe3ce, colorVar: 0xe3f5e4, trunkH: 0.24 },
      fir:         { type: 'conifer',   tex: 'conifer',   color: 0xc3ddc8, colorVar: 0xdaf0dc, trunkH: 0.20 },
      ball_shrub:  { type: 'shrub',     tex: 'broadleaf', color: 0xd4eac8, colorVar: 0xe8f9dc, trunkH: 0.0  },
      hedge:       { type: 'hedge',     tex: 'broadleaf', color: 0xcfe4c3, colorVar: 0xe1f3d5, trunkH: 0.0  },
    };

    const leafTexMap = {
      broadleaf: createLeafClusterTexture('broadleaf'),
      willow:    createLeafClusterTexture('willow'),
      plum:      createLeafClusterTexture('plum'),
      conifer:   createLeafClusterTexture('conifer'),
    };

    const trunkGeo = new THREE.CylinderGeometry(0.10, 0.18, 1.0, 6);
    trunkGeo.translate(0, 0.5, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4a3b, roughness: 0.92, metalness: 0.0 });
    // Z10-017: Sync natural lower-trunk lime whitewash (y <= 1.15m) matching Cycles & Shenyang campus trees!
    trunkMat.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying float r64TrunkY;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        'r64TrunkY = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;\n#include <project_vertex>',
      );
      shader.fragmentShader = 'varying float r64TrunkY;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
  float ww = (1.0 - smoothstep(1.02, 1.20, r64TrunkY)) * 0.72;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.75, 0.72), ww);
`);
    };
    trunkMat.customProgramCacheKey = () => 'r64WhitewashTrunk';

    const decGeo = createLeafyCrownGeo(0.95, this.isMobile ? 7 : 10);
    // #160 Z25-008: Lower poplar vertical stretch (1.32 -> 1.04) to stop vertical streaking
    const colGeo = createLeafyCrownGeo(1.04, this.isMobile ? 7 : 10);
    const conGeo = createConiferCrownGeo();
    const shrubGeo = createLeafyCrownGeo(0.75, this.isMobile ? 5 : 7);
    const hedgeGeo = new THREE.BoxGeometry(1.45, 1.0, 1.45);
    hedgeGeo.translate(0, 0.5, 0);

    // Partition instanced flora into 600m spatial quadrants & group identical geo+tex species
    // (elm+maple, pine+fir) to keep flora draw calls low (~35) while culling 65–80% in close-ups!
    const floraCellSize = 600;
    const trunkCells = new Map();
    const dummy = new THREE.Object3D();
    const cBase = new THREE.Color();
    const cAlt = new THREE.Color();
    const cOut = new THREE.Color();
    let totalCount = 0;

    // Group species sharing the exact same geometry, material & shadow flags
    const floraGroups = new Map();
    const floraMatCache = new Map();

    for (const [species, rawList] of Object.entries(floraData)) {
      if (!rawList || rawList.length === 0) continue;
      const list = this.isMobile ? rawList.filter((_, idx) => idx % 2 === 0) : rawList;
      if (list.length === 0) continue;
      const st = speciesStyle[species] || speciesStyle.elm;
      totalCount += list.length;

      let geo = decGeo;
      if (st.type === 'poplar') geo = colGeo;
      else if (st.type === 'conifer') geo = conGeo;
      else if (st.type === 'shrub') geo = shrubGeo;
      else if (st.type === 'hedge') geo = hedgeGeo;

      const isHedge = st.type === 'hedge';
      const matKey = isHedge ? 'hedge' : st.tex;
      let mat = floraMatCache.get(matKey);
      if (!mat) {
        mat = isHedge
          ? new THREE.MeshStandardMaterial({
              color: 0x3b6e30,
              roughness: 0.88,
              metalness: 0.0,
              envMapIntensity: 0.45,
            })
          : new THREE.MeshStandardMaterial({
              map: leafTexMap[st.tex],
              alphaTest: 0.36,
              side: THREE.DoubleSide,
              roughness: 0.82,
              metalness: 0.0,
              envMapIntensity: 0.52,
            });
        floraMatCache.set(matKey, mat);
      }

      const castShadow = !this.isMobile && !isHedge && st.type !== 'shrub';
      const canopyBoost = (!isHedge && st.type !== 'conifer') ? 1.07 : 1.0;

      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        const cx = Math.floor(item[0] / floraCellSize);
        const cz = Math.floor(item[2] / floraCellSize);
        const gKey = `${st.type}|${matKey}|${castShadow ? 1 : 0}|${cx},${cz}`;
        let group = floraGroups.get(gKey);
        if (!group) {
          group = { geo, mat, castShadow, items: [] };
          floraGroups.set(gKey, group);
        }
        group.items.push({ item, st, canopyBoost });
      }
    }

    for (const { geo, mat, castShadow, items } of floraGroups.values()) {
      const inst = new THREE.InstancedMesh(geo, mat, items.length);
      inst.castShadow = castShadow;
      inst.receiveShadow = true;
      // #139 Z19-009: Alpha-tested depth material so tree shadows follow leaf silhouettes (no solid blocky crosses!)
      if (castShadow && mat.map && mat.alphaTest > 0) {
        inst.customDepthMaterial = new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
          map: mat.map,
          alphaTest: mat.alphaTest,
        });
      }

      for (let i = 0; i < items.length; i++) {
        const { item, st, canopyBoost } = items[i];
        const [x, y, z, r, h, rz] = item;
        // Realistic refined scale so canopies feel lush & natural without over-bloating sightlines
        const safeR = Math.max(0.45, Math.min(6.4, r * 0.82));
        const safeH = Math.max(0.5, Math.min(21.0, h * 0.90));

        if (st.type === 'shrub') {
          // #160 Z25-008: Clamp ball_shrub horizontal radius >= 0.85 * height (eliminates spiky needle shrubs!)
          const shrubR = Math.max(safeR * 1.1, safeH * 0.88);
          dummy.position.set(x, y + safeH * 0.42, z);
          dummy.rotation.set(0, rz, 0);
          dummy.scale.set(shrubR * canopyBoost, safeH * 0.85 * canopyBoost, shrubR * canopyBoost);
        } else if (st.type === 'hedge') {
          dummy.position.set(x, y, z);
          dummy.rotation.set(0, rz, 0);
          dummy.scale.set(safeR * 0.95, safeH, safeR * 0.95);
        } else if (st.type === 'conifer') {
          const trunkHeight = safeH * st.trunkH;
          dummy.position.set(x, y + trunkHeight, z);
          dummy.rotation.set(0, rz, 0);
          dummy.scale.set(safeR * 0.95, safeH * (1 - st.trunkH), safeR * 0.95);
          const tKey = `${Math.floor(x / floraCellSize)},${Math.floor(z / floraCellSize)}`;
          if (!trunkCells.has(tKey)) trunkCells.set(tKey, []);
          trunkCells.get(tKey).push([x, y, z, Math.max(0.16, safeR * 0.13), trunkHeight + safeH * 0.25, rz]);
        } else {
          const trunkHeight = safeH * st.trunkH;
          const canopyH = safeH * (1 - st.trunkH * 0.72);
          dummy.position.set(x, y + trunkHeight + canopyH * 0.45, z);
          dummy.rotation.set(0, rz, 0);
          dummy.scale.set(safeR * 1.05 * canopyBoost, canopyH * 0.72 * canopyBoost, safeR * 1.05 * canopyBoost);
          const tKey = `${Math.floor(x / floraCellSize)},${Math.floor(z / floraCellSize)}`;
          if (!trunkCells.has(tKey)) trunkCells.set(tKey, []);
          trunkCells.get(tKey).push([x, y, z, Math.max(0.18, safeR * 0.14), trunkHeight + canopyH * 0.35, rz]);
        }

        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);

        // Natural per-tree foliage color variation
        cBase.setHex(st.color);
        cAlt.setHex(st.colorVar);
        const mixT = (Math.sin(x * 0.17 + z * 0.23) * 0.5 + 0.5);
        cOut.copy(cBase).lerp(cAlt, mixT);
        const shade = 0.84 + 0.24 * (Math.cos(x * 0.31 - z * 0.19) * 0.5 + 0.5);
        cOut.multiplyScalar(shade);
        inst.setColorAt(i, cOut);
      }

      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.matrixAutoUpdate = false;
      inst.matrixWorldAutoUpdate = false;
      this.floraGroup.add(inst);
    }

    // Build spatially partitioned trunk InstancedMeshes for tight close-up frustum culling
    for (const cellTrunks of trunkCells.values()) {
      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, cellTrunks.length);
      trunkInst.castShadow = !this.isMobile;
      trunkInst.receiveShadow = true;
      for (let i = 0; i < cellTrunks.length; i++) {
        const [x, y, z, rad, th, rz] = cellTrunks[i];
        dummy.position.set(x, y, z);
        dummy.rotation.set(0, rz, 0);
        dummy.scale.set(rad * 2.2, th, rad * 2.2);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(i, dummy.matrix);
      }
      trunkInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      trunkInst.matrixAutoUpdate = false;
      trunkInst.matrixWorldAutoUpdate = false;
      this.floraGroup.add(trunkInst);
    }

    this.floraCount = totalCount;
  }

  // -------------------------------------------------------------------------
  // Public Scene Controls (called by UI & AI Agent)
  // -------------------------------------------------------------------------

  setTimeOfDay(mode) {
    if (!['day', 'sunset', 'night'].includes(mode)) return;
    this.timeOfDay = mode;
    this.scene.background = this.skyTextures[mode];
    this.envMaps[mode] ??= this.pmrem.fromEquirectangular(this.skyTextures[mode]).texture;
    this.scene.environment = this.envMaps[mode];
    this.renderer.shadowMap.needsUpdate = true;
    this.nightLights.forEach((light) => { light.visible = mode !== 'day'; });
    const strength = mode === 'night' ? 0.36 : mode === 'sunset' ? 0.055 : 0;
    this.colonnadeLight.value = strength * 2.2;
    for (const [mat, { base, glow }] of this.windowMaterials) {
      mat.emissive.copy(glow).multiplyScalar(strength).add(base);
    }
    const waterHex = mode === 'day' ? 0x2a696d : mode === 'sunset' ? 0x3a6472 : 0x0c243a;
    for (const wm of this.waterMeshes) {
      if (wm.material) wm.material.color.setHex(waterHex);
    }

    if (mode === 'day') {
      this.scene.fog.color.setHex(0xcfe3f5);
      this.scene.fog.density = 0.00014;
      this.sunLight.color.setHex(0xfff6e3);
      this.sunLight.intensity = 2.65;
      this.sunLight.position.set(-280, 420, 260);
      this.hemiLight.color.setHex(0xdceeff);
      this.hemiLight.groundColor.setHex(0x7d8876);
      this.hemiLight.intensity = 1.05;
      this.fillLight.intensity = 0.52;
      this.renderer.toneMappingExposure = 1.15;
      this.nightLights.forEach((l) => (l.intensity = 0));
    } else if (mode === 'sunset') {
      this.scene.fog.color.setHex(0xd99b72);
      this.scene.fog.density = 0.00048;
      this.sunLight.color.setHex(0xffa458);
      this.sunLight.intensity = 2.6;
      this.sunLight.position.set(-460, 125, 190);
      this.hemiLight.color.setHex(0xffbe88);
      this.hemiLight.groundColor.setHex(0x4a3b42);
      this.hemiLight.intensity = 0.72;
      this.fillLight.intensity = 0.3;
      this.renderer.toneMappingExposure = 1.05;
      this.nightLights.forEach((l) => (l.intensity = l.userData.maxIntensity * 0.42));
    } else {
      this.scene.fog.color.setHex(0x0c192f);
      this.scene.fog.density = 0.00056;
      this.sunLight.color.setHex(0x8eb1ec);
      this.sunLight.intensity = 0.84;
      this.sunLight.position.set(220, 320, -240);
      this.hemiLight.color.setHex(0x5376aa);
      this.hemiLight.groundColor.setHex(0x28364a);
      this.hemiLight.intensity = 0.77;
      this.fillLight.intensity = 0.26;
      this.renderer.toneMappingExposure = 1.30;
      this.nightLights.forEach((l) => (l.intensity = l.userData.maxIntensity));
    }
  }

  setNavMode(mode) {
    this.inspectingBuilding = false;
    if (this.navMode === 'vr' && mode !== 'vr') {
      if (this.renderer.xr.isPresenting) {
        this.renderer.xr.getSession()?.end();
      }
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    this.uiDirty = true;
    this.keys.clear();
    this.fpvDragging = false;
    this.tourPaused = false;
    this.navMode = mode;
    this.flight = null;

    if (mode === 'orbit') {
      this.controls.enabled = true;
    } else if (mode === 'fpv') {
      this.controls.enabled = false;
      // Drop user smoothly to eye height (1.75m) near current landmark or north gate
      const lm = LANDMARKS.find((l) => l.id === this.activeLandmarkId) || LANDMARKS[0];
      this.activeLandmarkId = lm.id;
      this.camera.position.set(...lm.fpvPos);
      const lookDir = new THREE.Vector3(...lm.fpvLook).sub(this.camera.position).normalize();
      this.fpvYaw = Math.atan2(-lookDir.x, -lookDir.z);
      this.fpvPitch = Math.asin(Math.max(-0.5, Math.min(0.5, lookDir.y)));
    } else if (mode === 'tour') {
      this.controls.enabled = false;
      this.tourIndex = 0;
      this.tourTimer = 0;
      this._stepTour(0);
    } else if (mode === 'vr') {
      this.controls.enabled = true;
      // Try native WebXR first if headset available; fallback smoothly to StereoEffect split-screen VR!
      if (navigator.xr) {
        navigator.xr.isSessionSupported('immersive-vr').then((ok) => {
          if (ok) {
            navigator.xr.requestSession('immersive-vr').then((session) => {
              this.renderer.xr.setSession(session);
            }).catch(() => {});
          }
        }).catch(() => {});
      }
      this.stereoEffect.setSize(window.innerWidth, window.innerHeight);
    }

    this.onNavModeChange(mode);
    this._frameViewport();
    if (mode === 'fpv') {
      const lm = LANDMARKS.find((l) => l.id === this.activeLandmarkId);
      this.onLandmarkFocus(lm);
      this.onArrive(lm);
    }
  }

  _stepTour(idx) {
    const lm = LANDMARKS[idx % LANDMARKS.length];
    this.activeLandmarkId = lm.id;
    this.onTourCaption(`${lm.order} / ${LANDMARKS.length}　${lm.shortName}`);
    this.onLandmarkFocus(lm, { fromTour: true });
    this._startFlight(lm.camPos, lm.camTarget, 2.4, lm);
  }

  skipTour(step) {
    if (this.navMode !== 'tour') return;
    this.tourPaused = false;
    this.tourIndex = (this.tourIndex + step + LANDMARKS.length) % LANDMARKS.length;
    this.tourTimer = 0;
    this._stepTour(this.tourIndex);
  }

  inspectBuilding(position, target) {
    if (this.navMode !== 'orbit') this.setNavMode('orbit');
    this.activeLandmarkId = null;
    this.showingAlternate = false;
    this.onLandmarkFocus(null);
    this._startFlight(position, target);
    this.inspectingBuilding = true;
    this.suppressBuildingPins = true;
  }

  flyToOverview() {
    if (this.navMode === 'tour' || this.navMode === 'fpv') {
      this.setNavMode('orbit');
    }
    this.activeLandmarkId = null;
    this.onLandmarkFocus(null);
    this._startFlight(OVERVIEW_CAM.pos, OVERVIEW_CAM.target, 1.8);
  }

  flyToWorldPoint(x, z) {
    this.activeLandmarkId = null;
    this.onLandmarkFocus(null);
    if (this.navMode === 'tour') this.setNavMode('orbit');
    if (this.navMode === 'fpv') {
      this.camera.position.set(x, 1.75, z);
    } else {
      this._startFlight([x - 45, 58, z + 55], [x, 6, z], 1.3);
    }
  }

  focusAlternate(lm, view) {
    if (this.navMode !== 'orbit' || !lm.alternate || lm.id !== this.activeLandmarkId) return;
    this.showingAlternate = view !== lm;
    this._frameViewport();

    this._startFlight(view.camPos, view.camTarget, 1.55, lm);
  }

  setWelcomeScene(enabled) {
    for (const part of this.welcomeParts) part.visible = enabled;
    this._frameViewport();
    this.renderer.shadowMap.needsUpdate = true;
  }

  focusLandmark(id, opts = {}) {
    const lm = LANDMARKS.find((l) => l.id === id);
    if (!lm) return;
    if (this.navMode === 'tour' && !opts.fromTour) {
      this.setNavMode('orbit');
    }
    this.activeLandmarkId = id;
    this.showingAlternate = false;
    if (this.navMode === 'fpv') {
      this.camera.position.set(...lm.fpvPos);
      const lookDir = new THREE.Vector3(...lm.fpvLook).sub(this.camera.position).normalize();
      this.fpvYaw = Math.atan2(-lookDir.x, -lookDir.z);
      this.fpvPitch = Math.asin(Math.max(-0.5, Math.min(0.5, lookDir.y)));
    } else {
      this._startFlight(lm.camPos, lm.camTarget, 1.65, lm);
    }
    this.onLandmarkFocus(lm, opts);
    this._frameViewport();
    if (this.navMode === 'fpv') this.onArrive(lm);
  }

  dropToFpvAtLandmark(id) {
    this.activeLandmarkId = id || this.activeLandmarkId || LANDMARKS[0].id;
    this.setNavMode('fpv');
  }

  _startFlight(toPos, toTarget, duration = 1.6, landmark = null) {
    this.inspectingBuilding = false;
    const distance = this.camera.position.distanceTo(new THREE.Vector3(...toPos));
    this.flight = {
      landmark,
      lift: Math.min(110, Math.max(0, distance - 65) * 0.28),
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...toPos),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...toTarget),
      t: 0,
      duration,
    };
  }

  setPinsVisible(v) {
    this.uiDirty = true;
    this.pinsVisible = v;
    if (v) this.suppressBuildingPins = false;
    if (!v) this.pinsEl.style.display = 'none';
  }

  setFloraVisible(v) {
    this.floraGroup.visible = v;
    this.renderer.shadowMap.needsUpdate = true;
  }

  setShadowsEnabled(v) {
    this.sunLight.castShadow = v;
    this.renderer.shadowMap.enabled = v;
    this.renderer.shadowMap.needsUpdate = true;
  }

  setQualityPreset(preset) {
    if (!['balanced', 'ultra', 'fast'].includes(preset)) return;
    this.qualityPreset = preset;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this._targetMaxDpr()));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.stereoEffect.setSize(window.innerWidth, window.innerHeight);
    const nextType = preset === 'ultra' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    if (this.renderer.shadowMap.type !== nextType) {
      this.renderer.shadowMap.type = nextType;
      this.scene.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) if (m) m.needsUpdate = true;
      });
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  setAutoRotate(v) {
    this.autoRotate = v;
    this.controls.autoRotate = v;
    this.controls.autoRotateSpeed = 0.55;
  }

  // -------------------------------------------------------------------------
  // Main Render Loop
  // -------------------------------------------------------------------------
  _animate() {
    this.renderer.setAnimationLoop(() => {
      const dt = Math.min(0.15, this.clock.getDelta());
      this.elapsed += dt;

      // 1. Flight tween interpolation
      if (this.flight && !this.tourPaused) {
        this.flight.t += dt / this.flight.duration;
        const u = Math.min(1, this.flight.t);
        // Smooth cubic ease in-out
        const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        this.camera.position.lerpVectors(this.flight.startPos, this.flight.endPos, ease);
        // Keep the flight clear of rooftops between distant landmarks.
        this.camera.position.y += this.flight.lift * 4 * ease * (1 - ease);
        this.controls.target.lerpVectors(this.flight.startTarget, this.flight.endTarget, ease);
        this.camera.lookAt(this.controls.target);
        if (u >= 1) {
          const { landmark } = this.flight;
          this.flight = null;
          if (landmark) this.onArrive(landmark);
        }
      }

      // 2. Navigation mode updates + dynamic camera near plane for extra depth stability
      if (this.navMode === 'orbit' || this.navMode === 'vr') {
        // Permit upward views from the two photographic viewpoints. Limit
        // the angle dynamically when zooming out so the eye stays above grade.
        const controls = this.controls;
        const lowView = this.inspectingBuilding || this.showingAlternate && ['zhixuetang','yifan_hall','admin_fountain'].includes(this.activeLandmarkId);
        controls.maxPolarAngle = lowView
          ? Math.acos(THREE.MathUtils.clamp((1.45 - controls.target.y) / controls.getDistance(), -.8, 0))
          : Math.PI * .492;
        controls.update(dt);
        if (lowView) this.camera.position.y = Math.max(1.45, this.camera.position.y);
        const dist = this.camera.position.distanceTo(this.controls.target);
        const targetNear = Math.max(0.25, Math.min(1.5, dist * 0.0055));
        if (Math.abs(this.camera.near - targetNear) / this.camera.near > 0.12) {
          this.camera.near = targetNear;
          this.camera.updateProjectionMatrix();
        }
      } else if (this.navMode === 'fpv') {
        if (Math.abs(this.camera.near - 0.35) > 0.05) {
          this.camera.near = 0.35;
          this.camera.updateProjectionMatrix();
        }
        this._updateFpv(Math.min(dt, 0.05));
      } else if (this.navMode === 'tour') {
        if (!this.flight && !this.tourPaused) {
          // Gentle orbital pan around current landmark while dwelling
          const lm = LANDMARKS[this.tourIndex % LANDMARKS.length];
          const tgt = this._tmpVec.set(lm.camTarget[0], lm.camTarget[1], lm.camTarget[2]);
          const off = this._tmpFwd.copy(this.camera.position).sub(tgt);
          off.applyAxisAngle(this._tmpUp, dt * 0.045);
          this.camera.position.copy(tgt).add(off);
          this.camera.lookAt(tgt);
          this.controls.target.copy(tgt);

          this.tourTimer += dt;
          if (this.tourTimer >= this.tourDwell) {
            this.tourTimer = 0;
            this.tourIndex = (this.tourIndex + 1) % LANDMARKS.length;
            this._stepTour(this.tourIndex);
          }
        }
      }

      // 3. Animate Qinhu Lake water ripples & shimmer
      if (this.waterNormalMap) {
        this.waterNormalMap.offset.x = (this.elapsed * 0.032) % 1;
        this.waterNormalMap.offset.y = (this.elapsed * 0.021) % 1;
      }
      const waterRoughness = 0.08 + 0.02 * Math.sin(this.elapsed * 1.9);
      for (const wm of this.waterMeshes) {
        if (wm.material) wm.material.roughness = waterRoughness;
      }

      // 4. Animate Admin Plaza multi-jet fountain particles only when within visible range
      if (this.fountainParticles) {
        const { pts, vel, phases, center, count } = this.fountainParticles;
        const nearFountain = this.camera.position.distanceToSquared(center) < 380 * 380;
        pts.visible = nearFountain;
        if (nearFountain) {
          const pos = pts.geometry.attributes.position.array;
          const gravity = 9.8;
          for (let i = 0; i < count; i++) {
            phases[i] = (phases[i] + dt * 0.52) % 1.0;
            const life = phases[i] * 1.85;
            const ring = i % 3;
            const angle = (i / count) * Math.PI * 2 * 13 + this.elapsed * 0.25;
            const r0 = ring === 0 ? 0.3 : ring === 1 ? 2.4 : 4.6;
            pos[i * 3] = center.x + Math.cos(angle) * r0 + vel[i * 3] * life;
            pos[i * 3 + 1] = Math.max(center.y, center.y + vel[i * 3 + 1] * life - 0.5 * gravity * life * life);
            pos[i * 3 + 2] = center.z + Math.sin(angle) * r0 + vel[i * 3 + 2] * life;
          }
          pts.geometry.attributes.position.needsUpdate = true;
        }
      }

      // 5. Render frame (Stereo VR vs standard/WebXR)
      if (this.navMode === 'vr' && !this.renderer.xr.isPresenting) {
        this.stereoEffect.render(this.scene, this.camera);
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      // 6. Update 3D HTML landmark pins & throttled 2D minimap without layout thrashing
      const viewChanged = !this.lastView.equals(this.camera.matrixWorld);
      if (this.uiDirty || viewChanged) {
        const layoutDirty = this.uiDirty;
        this.uiDirty = false;
        this.lastView.copy(this.camera.matrixWorld);
        if (layoutDirty) this._refreshUILayoutCache();
        this._updatePinsProjection();
        this._minimapPending = true;
      }
      if (this._minimapPending && this.minimapCanvas && this.navMode === 'orbit') {
        const now = performance.now();
        if (!viewChanged || now - this._lastMinimapDraw >= 50) {
          this._lastMinimapDraw = now;
          this._minimapPending = false;
          this._updateMinimap();
        }
      }
    });
  }

  _updateFpv(dt) {
    this._tmpEuler.set(this.fpvPitch, this.fpvYaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(this._tmpEuler);

    const speed = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) ? 34.0 : 12.5;
    const fwd = this._tmpFwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    fwd.y = 0;
    fwd.normalize();
    const right = this._tmpRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    right.y = 0;
    right.normalize();

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) this.camera.position.addScaledVector(fwd, speed * dt);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) this.camera.position.addScaledVector(fwd, -speed * dt);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) this.camera.position.addScaledVector(right, speed * dt);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) this.camera.position.addScaledVector(right, -speed * dt);

    // Subtle walking bob + stay within campus bounds
    const moving = this.keys.has('KeyW') || this.keys.has('KeyS') || this.keys.has('KeyA') || this.keys.has('KeyD');
    this.camera.position.y = 1.75 + (moving ? Math.sin(this.elapsed * 9.5) * 0.055 : 0);
    limitWalk(this.camera.position);

    this._tmpVec.set(0, 0, -1).applyQuaternion(this.camera.quaternion).multiplyScalar(20).add(this.camera.position);
    this.controls.target.copy(this._tmpVec);
  }

  // Batch all DOM layout measurements once on panel/viewport changes instead of every drag frame.
  _refreshUILayoutCache() {
    const blockerIds = ['left-panel', 'right-panel', 'minimap-box', 'landmark-card', 'btn-open-left', 'btn-open-right', 'tour-hud', 'fpv-hud'];
    const blockers = [];
    for (const bid of blockerIds) {
      const bEl = document.getElementById(bid);
      if (bEl && !bEl.classList.contains('hidden')) {
        const r = bEl.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          blockers.push({ left: r.left - 8, right: r.right + 8, top: r.top - 8, bottom: r.bottom + 8 });
        }
      }
    }
    this._cachedBlockers = blockers;
    const topBarEl = document.querySelector('.top-bar');
    this._cachedSafeTop = topBarEl ? topBarEl.getBoundingClientRect().bottom + 14 : 84;
    if (this.pinsEl.style.display !== 'none') {
      for (const pin of this.pinElements.values()) {
        if (pin.el.offsetWidth > 0) {
          pin.pw = Math.max(78, pin.el.offsetWidth);
          pin.ph = Math.max(26, pin.el.offsetHeight);
        }
      }
    }
  }

  _updatePinsProjection() {
    const closeup = this.inspectingBuilding && this.suppressBuildingPins && this.controls.getDistance() < 120;
    if (closeup || !this.pinsVisible || this.navMode === 'vr' || this.navMode === 'tour') {
      if (this.pinsEl.style.display !== 'none') this.pinsEl.style.display = 'none';
      return;
    }
    if (this.pinsEl.style.display !== 'block') this.pinsEl.style.display = 'block';
    const w = window.innerWidth;
    const h = window.innerHeight;
    const blockers = this._cachedBlockers;
    const safeTop = this._cachedSafeTop;

    const camDistToTarget = this.camera.position.distanceTo(this.controls.target);
    const pedestrian = this.navMode === 'fpv' || this.camera.position.y < 12;
    const isCloseZoom = pedestrian || camDistToTarget < 145;
    const elevRatio = this.camera.position.y / Math.max(camDistToTarget, 1);
    const shallow = elevRatio < 0.31;
    // #165 Z26-010: Stricter pin cap at mid-low angles (elevRatio < 0.45 -> max 5)
    const maxPins = pedestrian ? 2 : (isCloseZoom || shallow ? 4 : (elevRatio < 0.45 ? 5 : 9));
    const proj = this._tmpProj;

    const candidates = [];
    for (const [id, pin] of this.pinElements) {
      const { el, vec } = pin;
      const distToCam = this.camera.position.distanceTo(vec);
      const isAct = id === this.activeLandmarkId;
      const distantLocal = pin.lm.local && (camDistToTarget>710 || vec.distanceTo(this.controls.target)>230 || pedestrian);
      if (distantLocal || (isCloseZoom && !isAct && distToCam > (pedestrian ? 70 : 165))) {
        if (pin.lastVis !== 'hidden') {
          el.style.visibility = 'hidden';
          el.style.pointerEvents = 'none';
          pin.lastVis = 'hidden';
        }
        continue;
      }
      proj.copy(vec).project(this.camera);
      const inFront = proj.z < 1.0 && proj.z > -1.0;
      const sx = (proj.x * 0.5 + 0.5) * w;
      let sy = (-proj.y * 0.5 + 0.5) * h;
      // Preserve ① 北大门 when slightly touching top-bar safeTop instead of silently dropping it
      const isNorthGate = id === 'north_gate';
      if (isNorthGate && inFront && sx >= 24 && sx <= w - 24 && sy >= safeTop - 26 && sy < safeTop + 28) {
        sy = safeTop + 28;
      }
      if (!inFront || sx < 24 || sx > w - 24 || sy < safeTop || sy > h - 24) {
        if (pin.lastVis !== 'hidden') {
          el.style.visibility = 'hidden';
          el.style.pointerEvents = 'none';
          pin.lastVis = 'hidden';
        }
        continue;
      }
      candidates.push({ id, pin, el, isAct, isNorthGate, distToCam, sx, sy });
    }

    candidates.sort((a, b) => (b.isAct ? 1 : 0) - (a.isAct ? 1 : 0) || (b.isNorthGate ? 1 : 0) - (a.isNorthGate ? 1 : 0) || a.distToCam - b.distToCam);

    const placed = [];
    const rectsOverlap = (a, b) => !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom);

    for (const c of candidates) {
      const pw = c.pin.pw;
      const ph = c.pin.ph;
      let sy = c.sy - (pedestrian ? 18 : 10);
      let hiddenByOverlap = placed.length >= maxPins;

      for (let attempt = 0; attempt < 3 && !hiddenByOverlap; attempt++) {
        const box = { left: c.sx - pw * 0.5, right: c.sx + pw * 0.5, top: sy - ph, bottom: sy };
        const hitsBlocker = blockers.some((b) => rectsOverlap(box, b));
        const hitsPin = placed.some((p) => rectsOverlap(box, p));
        if (!hitsBlocker && !hitsPin && box.top >= safeTop && box.left >= 5 && box.right <= w - 5) {
          // #165 Z26-010: Generous 15px pad prevents ③ & ⑩ pin crowding
          placed.push({ left: box.left - 15, right: box.right + 15, top: box.top - 12, bottom: box.bottom + 12 });
          break;
        }
        sy -= ph + 10;
        if (attempt === 2) {
          hiddenByOverlap = true;
        }
      }

      if (hiddenByOverlap) {
        if (c.pin.lastVis !== 'hidden') {
          c.el.style.visibility = 'hidden';
          c.el.style.pointerEvents = 'none';
          c.pin.lastVis = 'hidden';
        }
      } else {
        if (c.pin.lastVis !== 'visible') {
          c.el.style.visibility = 'visible';
          c.el.style.pointerEvents = 'auto';
          c.pin.lastVis = 'visible';
        }
        const zStr = c.isAct ? '20' : String(Math.max(2, 18 - placed.length));
        if (c.pin.lastZ !== zStr) {
          c.el.style.zIndex = zStr;
          c.pin.lastZ = zStr;
        }
        const tx = `translate3d(${Math.round(c.sx * 2) * 0.5}px, ${Math.round(sy * 2) * 0.5}px, 0) translate(-50%, -100%)`;
        if (c.pin.lastTx !== tx) {
          c.el.style.transform = tx;
          c.pin.lastTx = tx;
        }
        if (c.pin.lastAct !== c.isAct) {
          c.el.classList.toggle('active', c.isAct);
          c.pin.lastAct = c.isAct;
        }
      }
    }
  }

  _updateMinimap() {
    const ctx = this.minimapCtx;
    if (!ctx) return;
    const W = this.minimapCanvas.width;
    const H = this.minimapCanvas.height;
    const cw = W / 2;
    const ch = H / 2;

    const { minX, maxX, minZ, maxZ } = MINIMAP_BOUNDS;
    const mapX = (wx) => ((wx - minX) / (maxX - minX)) * cw;
    const mapY = (wz) => ((wz - minZ) / (maxZ - minZ)) * ch;

    // Cache static minimap background + grid + 10 landmark dots on an offscreen canvas
    const staticKey = `${W}x${H}:${this.minimapBgLoaded ? 1 : 0}:${this.activeLandmarkId || ''}`;
    if (this._minimapStaticKey !== staticKey) {
      this._minimapStaticKey = staticKey;
      if (!this._minimapStaticCanvas) this._minimapStaticCanvas = document.createElement('canvas');
      this._minimapStaticCanvas.width = W;
      this._minimapStaticCanvas.height = H;
      const sctx = this._minimapStaticCanvas.getContext('2d');
      sctx.setTransform(2, 0, 0, 2, 0, 0);
      sctx.clearRect(0, 0, cw, ch);
      sctx.fillStyle = '#0c1623';
      sctx.fillRect(0, 0, cw, ch);

      if (this.minimapBgLoaded) {
        sctx.globalAlpha = 0.82;
        sctx.drawImage(this.minimapBgImg, 0, 0, cw, ch);
        sctx.globalAlpha = 1.0;
      }

      sctx.strokeStyle = 'rgba(130, 190, 255, 0.12)';
      sctx.lineWidth = 1;
      for (let gx = 40; gx < cw; gx += 40) {
        sctx.beginPath(); sctx.moveTo(gx, 0); sctx.lineTo(gx, ch); sctx.stroke();
      }
      for (let gy = 36; gy < ch; gy += 36) {
        sctx.beginPath(); sctx.moveTo(0, gy); sctx.lineTo(cw, gy); sctx.stroke();
      }

      for (const lm of LANDMARKS) {
        const lx = mapX(lm.anchor[0]);
        const ly = mapY(lm.anchor[2]);
        const isAct = lm.id === this.activeLandmarkId;
        sctx.beginPath();
        sctx.arc(lx, ly, isAct ? 5.2 : 3.2, 0, Math.PI * 2);
        sctx.fillStyle = isAct ? '#f5c256' : '#e04248';
        sctx.fill();
        sctx.strokeStyle = '#ffffff';
        sctx.lineWidth = isAct ? 1.8 : 1;
        sctx.stroke();
      }
    }

    // Fast 1-blit static layer + dynamic camera cone
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this._minimapStaticCanvas, 0, 0);
    ctx.setTransform(2, 0, 0, 2, 0, 0);

    const cx = Math.max(4, Math.min(cw - 4, mapX(this.camera.position.x)));
    const cy = Math.max(4, Math.min(ch - 4, mapY(this.camera.position.z)));
    const fwd = this._tmpFwd.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const angle = Math.atan2(fwd.z, fwd.x);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = 'rgba(72, 219, 251, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 22, -0.45, 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#48dbfb';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const coordEl = document.getElementById('coord-readout');
    if (coordEl) {
      const point=this.navMode==='orbit'?this.controls.target:this.camera.position;
      coordEl.textContent = `E:${Math.round(point.x)}m N:${Math.round(-point.z)}m`;
      coordEl.title = this.navMode==='orbit'?'画面中心坐标':'相机坐标';
    }
  }
}
