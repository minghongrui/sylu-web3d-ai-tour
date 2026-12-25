import {
  Box3,
  BufferGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Material,
  Matrix3,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Uint32BufferAttribute,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Identical opaque parts (cars, lamps, benches) share a draw call within
// each neighbourhood. Small cells retain frustum culling on a ground tour.
export function batchStaticCampus(root) {
  root.updateMatrixWorld(true);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.children.length || mesh.isSkinnedMesh || mesh.isInstancedMesh ||
        mesh.morphTargetInfluences || Array.isArray(mesh.material) || mesh.material.transparent ||
        mesh.matrixWorld.determinant() <= 0) return;
    const p = mesh.matrixWorld.elements;
    const key = [mesh.geometry.id, mesh.material.id, mesh.castShadow, mesh.receiveShadow,
      Math.floor(p[12] / 240), Math.floor(p[14] / 240)].join('/');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(mesh);
  });

  const local = new Matrix4();
  let saved = 0;
  for (const meshes of groups.values()) {
    if (meshes.length < 3) continue;
    const first = meshes[0];
    const batch = new InstancedMesh(first.geometry, first.material, meshes.length);
    batch.name = first.name;
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    meshes.forEach((mesh, i) => {
      batch.setMatrixAt(i, local.multiplyMatrices(inverse, mesh.matrixWorld));
      mesh.removeFromParent();
    });
    batch.instanceMatrix.needsUpdate = true;
    batch.computeBoundingSphere();
    root.add(batch);
    saved += meshes.length - 1;
  }
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    node.matrixAutoUpdate = false;
    node.matrixWorldAutoUpdate = false;
  });
  return saved;
}

const DEFAULT_ON_BEFORE_COMPILE = Material.prototype.onBeforeCompile;

// Skip merging huge pre-batched meshes (>24k tris): they are already 1 draw call
// and skipping them cuts startup vertex-baking time by >70%.
const MAX_MERGE_TRIS = 24000;

function isBranchVisible(node, root) {
  let cur = node;
  while (cur) {
    if (!cur.visible) return false;
    if (cur === root) return true;
    cur = cur.parent;
  }
  return true;
}

function quantize(value, steps) {
  return Math.round((value ?? 0) * steps) / steps;
}

// Perceptually uniform architectural PBR tiers so hundreds of slightly varying
// untextured Blender materials collapse cleanly into ~12 shared draw-call materials.
function tierRoughness(r) {
  if (r < 0.27) return 0.20; // glossy glass / polished metal
  if (r < 0.48) return 0.38; // satin paint / aluminum trim
  if (r < 0.72) return 0.60; // masonry / stone / wood
  return 0.86;               // matte asphalt / concrete / roof
}

function tierMetalness(m) {
  if (m < 0.14) return 0.0;
  if (m < 0.45) return 0.25;
  return 0.72;
}

function tierEnvIntensity(e) {
  if (e < 0.45) return 0.25;
  if (e < 1.15) return 0.78;
  return 1.55;
}

function makeTextureKey(tex, idMap, nextId) {
  if (!tex) return '0';
  const sourceKey = tex.source?.data || tex.source || tex;
  let id = idMap.get(sourceKey);
  if (id === undefined) {
    id = nextId();
    idMap.set(sourceKey, id);
  }
  return `${id}:${tex.wrapS},${tex.wrapT},${tex.repeat?.x ?? 1},${tex.repeat?.y ?? 1},${tex.offset?.x ?? 0},${tex.offset?.y ?? 0},${tex.rotation ?? 0},${tex.flipY ? 1 : 0},${tex.colorSpace || ''}`;
}

function hasAnyTexture(mat) {
  return !!(
    mat.map || mat.normalMap || mat.roughnessMap || mat.metalnessMap ||
    mat.bumpMap || mat.aoMap || mat.emissiveMap || mat.alphaMap ||
    mat.lightMap || mat.displacementMap
  );
}

function isZeroEmissive(mat) {
  if (!mat.emissive) return true;
  const intensity = mat.emissiveIntensity ?? 1;
  return mat.emissive.r * intensity < 1e-4 &&
    mat.emissive.g * intensity < 1e-4 &&
    mat.emissive.b * intensity < 1e-4;
}

function meshTriCount(mesh) {
  const geo = mesh.geometry;
  const pos = geo?.attributes?.position;
  if (!pos) return 0;
  const total = geo.index ? geo.index.count : pos.count;
  const start = Math.max(0, geo.drawRange?.start || 0);
  const end = Math.min(total, start + (geo.drawRange?.count ?? Infinity));
  return Math.max(0, Math.floor((end - start) / 3));
}

function extractPreparedGeometry(mesh, localMatrix, { includeUv, includeUv1, bakeColor, keepVertexColor }) {
  const src = mesh.geometry;
  const posAttr = src?.attributes?.position;
  if (!posAttr || posAttr.count === 0) return null;

  const srcIndex = src.index;
  const totalCount = srcIndex ? srcIndex.count : posAttr.count;
  const drawStart = Math.max(0, src.drawRange?.start || 0);
  const drawEnd = Math.min(totalCount, drawStart + (src.drawRange?.count ?? Infinity));
  const activeCount = Math.floor((drawEnd - drawStart) / 3) * 3;
  if (activeCount < 3) return null;

  let normAttr = src.attributes.normal;
  let tempNormalGeo = null;
  if (!normAttr) {
    tempNormalGeo = src.clone();
    tempNormalGeo.computeVertexNormals();
    normAttr = tempNormalGeo.attributes.normal;
  }

  const uvAttr = includeUv ? src.attributes.uv : null;
  const uv1Attr = includeUv1 ? (src.attributes.uv1 || src.attributes.uv2) : null;
  const colAttr = (bakeColor || keepVertexColor) ? src.attributes.color : null;
  const mirrored = localMatrix.determinant() < 0;

  let vertIndices = null;
  let outIndex;
  let vertCount;
  const isPartial = drawStart > 0 || (drawStart + activeCount) < totalCount;

  if (srcIndex) {
    outIndex = new Uint32Array(activeCount);
    if (isPartial) {
      const remap = new Map();
      const used = [];
      for (let i = 0; i < activeCount; i += 3) {
        const i0 = srcIndex.getX(drawStart + i);
        const i1 = srcIndex.getX(drawStart + i + 1);
        const i2 = srcIndex.getX(drawStart + i + 2);
        const a = i0;
        const b = mirrored ? i2 : i1;
        const c = mirrored ? i1 : i2;
        const tri0 = remap.get(a);
        if (tri0 === undefined) { remap.set(a, used.length); outIndex[i] = used.length; used.push(a); } else outIndex[i] = tri0;
        const tri1 = remap.get(b);
        if (tri1 === undefined) { remap.set(b, used.length); outIndex[i + 1] = used.length; used.push(b); } else outIndex[i + 1] = tri1;
        const tri2 = remap.get(c);
        if (tri2 === undefined) { remap.set(c, used.length); outIndex[i + 2] = used.length; used.push(c); } else outIndex[i + 2] = tri2;
      }
      vertIndices = used;
      vertCount = used.length;
    } else {
      const idxArr = srcIndex.array;
      if (mirrored) {
        for (let i = 0; i < activeCount; i += 3) {
          outIndex[i] = idxArr[i];
          outIndex[i + 1] = idxArr[i + 2];
          outIndex[i + 2] = idxArr[i + 1];
        }
      } else {
        for (let i = 0; i < activeCount; i++) outIndex[i] = idxArr[i];
      }
      vertCount = posAttr.count;
    }
  } else {
    vertCount = activeCount;
    outIndex = new Uint32Array(activeCount);
    if (mirrored) {
      for (let i = 0; i < activeCount; i += 3) {
        outIndex[i] = i;
        outIndex[i + 1] = i + 2;
        outIndex[i + 2] = i + 1;
      }
    } else {
      for (let i = 0; i < activeCount; i++) outIndex[i] = i;
    }
  }

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = includeUv ? new Float32Array(vertCount * 2) : null;
  const uv1s = includeUv1 ? new Float32Array(vertCount * 2) : null;
  const colors = (bakeColor || keepVertexColor) ? new Float32Array(vertCount * 3) : null;

  // Inline 4x4 & 3x3 matrix transforms (much faster than Vector3 method calls per vertex)
  const me = localMatrix.elements;
  const m00 = me[0], m01 = me[4], m02 = me[8], m03 = me[12];
  const m10 = me[1], m11 = me[5], m12 = me[9], m13 = me[13];
  const m20 = me[2], m21 = me[6], m22 = me[10], m23 = me[14];

  const ne = new Matrix3().getNormalMatrix(localMatrix).elements;
  const n00 = ne[0], n01 = ne[3], n02 = ne[6];
  const n10 = ne[1], n11 = ne[4], n12 = ne[7];
  const n20 = ne[2], n21 = ne[5], n22 = ne[8];

  const matColor = bakeColor ? mesh.material.color : null;
  const mr = matColor ? matColor.r : 1;
  const mg = matColor ? matColor.g : 1;
  const mb = matColor ? matColor.b : 1;
  const useSrcColor = !!(mesh.material.vertexColors && colAttr);

  // Fast direct typed-array reads when non-interleaved Float32Array
  const posArr = (!posAttr.isInterleavedBufferAttribute && posAttr.array instanceof Float32Array) ? posAttr.array : null;
  const normArr = (!normAttr.isInterleavedBufferAttribute && normAttr.array instanceof Float32Array) ? normAttr.array : null;
  const uvArr = (uvAttr && !uvAttr.isInterleavedBufferAttribute && uvAttr.array instanceof Float32Array) ? uvAttr.array : null;

  for (let i = 0; i < vertCount; i++) {
    const si = vertIndices ? vertIndices[i] : (srcIndex ? i : drawStart + i);
    const o3 = i * 3;
    let px, py, pz;
    if (posArr) {
      const s3 = si * 3;
      px = posArr[s3]; py = posArr[s3 + 1]; pz = posArr[s3 + 2];
    } else {
      px = posAttr.getX(si); py = posAttr.getY(si); pz = posAttr.getZ(si);
    }
    positions[o3] = m00 * px + m01 * py + m02 * pz + m03;
    positions[o3 + 1] = m10 * px + m11 * py + m12 * pz + m13;
    positions[o3 + 2] = m20 * px + m21 * py + m22 * pz + m23;

    let nx, ny, nz;
    if (normArr) {
      const s3 = si * 3;
      nx = normArr[s3]; ny = normArr[s3 + 1]; nz = normArr[s3 + 2];
    } else {
      nx = normAttr.getX(si); ny = normAttr.getY(si); nz = normAttr.getZ(si);
    }
    const rnx = n00 * nx + n01 * ny + n02 * nz;
    const rny = n10 * nx + n11 * ny + n12 * nz;
    const rnz = n20 * nx + n21 * ny + n22 * nz;
    const invLen = 1 / (Math.hypot(rnx, rny, rnz) || 1);
    normals[o3] = rnx * invLen;
    normals[o3 + 1] = rny * invLen;
    normals[o3 + 2] = rnz * invLen;

    if (uvs) {
      const o2 = i * 2;
      if (uvArr) {
        const s2 = si * 2;
        uvs[o2] = uvArr[s2];
        uvs[o2 + 1] = uvArr[s2 + 1];
      } else if (uvAttr) {
        uvs[o2] = uvAttr.getX(si);
        uvs[o2 + 1] = uvAttr.getY(si);
      }
    }
    if (uv1s && uv1Attr) {
      const o2 = i * 2;
      uv1s[o2] = uv1Attr.getX(si);
      uv1s[o2 + 1] = uv1Attr.getY(si);
    }
    if (colors) {
      if (bakeColor) {
        if (useSrcColor) {
          colors[o3] = colAttr.getX(si) * mr;
          colors[o3 + 1] = colAttr.getY(si) * mg;
          colors[o3 + 2] = colAttr.getZ(si) * mb;
        } else {
          colors[o3] = mr;
          colors[o3 + 1] = mg;
          colors[o3 + 2] = mb;
        }
      } else if (colAttr) {
        colors[o3] = colAttr.getX(si);
        colors[o3 + 1] = colAttr.getY(si);
        colors[o3 + 2] = colAttr.getZ(si);
      } else {
        colors[o3] = 1;
        colors[o3 + 1] = 1;
        colors[o3 + 2] = 1;
      }
    }
  }

  if (tempNormalGeo) tempNormalGeo.dispose();

  const out = new BufferGeometry();
  out.setIndex(new Uint32BufferAttribute(outIndex, 1));
  out.setAttribute('position', new Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  if (uvs) out.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  if (uv1s) out.setAttribute('uv1', new Float32BufferAttribute(uv1s, 2));
  if (colors) out.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return out;
}

// Re-coalesce small InstancedMeshes (e.g. cars across adjacent 240m cells) into wider
// 560m cells and also instance repeated transparent parts (e.g. car windshields).
function coalesceRepeatedInstances(root, inverseRoot, excludeMeshes, instCellSize = 560) {
  let saved = 0;
  const instGroups = new Map();
  const transGroups = new Map();
  const tmpMat = new Matrix4();
  const tmpPos = new Vector3();

  root.traverse((obj) => {
    if (excludeMeshes.has(obj) || !isBranchVisible(obj, root)) return;
    if (obj.isInstancedMesh && obj.parent === root && !Array.isArray(obj.material)) {
      obj.computeBoundingSphere();
      const c = obj.boundingSphere?.center || tmpPos.set(0, 0, 0);
      const key = `${obj.geometry.id}/${obj.material.id}/${obj.castShadow?1:0}/${obj.receiveShadow?1:0}/${Math.floor(c.x / instCellSize)},${Math.floor(c.z / instCellSize)}`;
      if (!instGroups.has(key)) instGroups.set(key, []);
      instGroups.get(key).push(obj);
    } else if (
      obj.isMesh && !obj.isInstancedMesh && !obj.isSkinnedMesh && !obj.children.length &&
      !obj.morphTargetInfluences && !Array.isArray(obj.material) &&
      obj.material?.transparent && obj.matrixWorld.determinant() > 0
    ) {
      const p = obj.matrixWorld.elements;
      const key = `${obj.geometry.id}/${obj.material.id}/${obj.castShadow?1:0}/${obj.receiveShadow?1:0}/${Math.floor(p[12] / instCellSize)},${Math.floor(p[14] / instCellSize)}`;
      if (!transGroups.has(key)) transGroups.set(key, []);
      transGroups.get(key).push(obj);
    }
  });

  for (const list of instGroups.values()) {
    if (list.length < 2) continue;
    const totalCount = list.reduce((acc, m) => acc + m.count, 0);
    const first = list[0];
    const combined = new InstancedMesh(first.geometry, first.material, totalCount);
    combined.name = first.name;
    combined.castShadow = first.castShadow;
    combined.receiveShadow = first.receiveShadow;
    let offset = 0;
    for (const src of list) {
      for (let i = 0; i < src.count; i++) {
        src.getMatrixAt(i, tmpMat);
        combined.setMatrixAt(offset++, tmpMat);
      }
      src.removeFromParent();
    }
    combined.instanceMatrix.needsUpdate = true;
    combined.computeBoundingSphere();
    root.add(combined);
    combined.updateMatrix();
    combined.updateMatrixWorld(true);
    combined.matrixAutoUpdate = false;
    combined.matrixWorldAutoUpdate = false;
    saved += list.length - 1;
  }

  for (const meshes of transGroups.values()) {
    if (meshes.length < 2) continue;
    const first = meshes[0];
    const batch = new InstancedMesh(first.geometry, first.material, meshes.length);
    batch.name = first.name;
    batch.castShadow = first.castShadow;
    batch.receiveShadow = first.receiveShadow;
    for (let i = 0; i < meshes.length; i++) {
      batch.setMatrixAt(i, tmpMat.multiplyMatrices(inverseRoot, meshes[i].matrixWorld));
      meshes[i].removeFromParent();
    }
    batch.instanceMatrix.needsUpdate = true;
    batch.computeBoundingSphere();
    root.add(batch);
    batch.updateMatrix();
    batch.updateMatrixWorld(true);
    batch.matrixAutoUpdate = false;
    batch.matrixWorldAutoUpdate = false;
    saved += meshes.length - 1;
  }

  return saved;
}

/**
 * Deduplicate static materials, coalesce repeated instances (including car glass),
 * and merge static campus meshes within spatial cells (preserving frustum culling,
 * shadows, dynamic night windows, water, welcome-gate parts, and custom shaders).
 */
export function mergeStaticCampus(root, {
  excludeMeshes = new Set(),
  dynamicMaterials = new Set(),
  cellSize = 520,
} = {}) {
  root.updateMatrixWorld(true);
  const inverseRoot = new Matrix4().copy(root.matrixWorld).invert();

  // Pass 1: Coalesce adjacent InstancedMeshes and instance repeated transparent parts (cars!)
  let savedDraws = coalesceRepeatedInstances(root, inverseRoot, excludeMeshes, 560);

  const texIds = new WeakMap();
  let texSeq = 1;
  const nextTexId = () => texSeq++;

  const flatMaterials = new Map();
  const dedupTexturedMaterials = new Map();
  const buckets = new Map();
  const box = new Box3();
  const size = new Vector3();
  const center = new Vector3();

  const candidates = [];
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh || mesh.children.length ||
        mesh.morphTargetInfluences || excludeMeshes.has(mesh)) return;
    if (!isBranchVisible(mesh, root)) return;
    const mat = mesh.material;
    if (!mat || Array.isArray(mat) || !mat.isMeshStandardMaterial) return;
    if (mat.transparent || mat.opacity < 0.999 || mat.alphaTest > 0 || mat.visible === false) return;
    if (mat.onBeforeCompile && mat.onBeforeCompile !== DEFAULT_ON_BEFORE_COMPILE) return;
    const tris = meshTriCount(mesh);
    if (tris === 0 || tris > MAX_MERGE_TRIS) return;
    candidates.push(mesh);
  });

  for (const mesh of candidates) {
    const mat = mesh.material;
    box.setFromObject(mesh);
    if (box.isEmpty()) continue;
    box.getSize(size);
    box.getCenter(center);

    // Keep campus-wide meshes out of local cells so local cells retain tight frustum culling.
    const cellKey = (size.x > cellSize * 1.15 || size.z > cellSize * 1.15)
      ? 'wide'
      : `${Math.floor(center.x / cellSize)},${Math.floor(center.z / cellSize)}`;

    const isDynamic = dynamicMaterials.has(mat);
    const isFlatOpaque = !isDynamic && !hasAnyTexture(mat) && isZeroEmissive(mat);
    const poKey = mat.polygonOffset ? `${mat.polygonOffsetFactor},${mat.polygonOffsetUnits}` : '0';
    const shadowKey = `${mesh.castShadow ? 1 : 0},${mesh.receiveShadow ? 1 : 0}`;

    let bucketKey;
    let bucketSpec;

    if (isFlatOpaque) {
      const r = tierRoughness(mat.roughness);
      const m = tierMetalness(mat.metalness);
      const e = tierEnvIntensity(mat.envMapIntensity ?? 1);
      const flatMatKey = `r=${r}|m=${m}|e=${e}|s=${mat.side}|po=${poKey}`;
      let sharedMat = flatMaterials.get(flatMatKey);
      if (!sharedMat) {
        sharedMat = new MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          roughness: r,
          metalness: m,
          envMapIntensity: e,
          side: mat.side,
          polygonOffset: !!mat.polygonOffset,
          polygonOffsetFactor: mat.polygonOffsetFactor || 0,
          polygonOffsetUnits: mat.polygonOffsetUnits || 0,
        });
        sharedMat.name = `MergedFlat_${flatMaterials.size}`;
        flatMaterials.set(flatMatKey, sharedMat);
      }
      bucketKey = `flat|${cellKey}|${flatMatKey}|${shadowKey}`;
      bucketSpec = {
        material: sharedMat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        includeUv: false,
        includeUv1: false,
        bakeColor: true,
        keepVertexColor: false,
      };
    } else if (!isDynamic && !mat.emissiveMap && isZeroEmissive(mat) && !mat.aoMap && !mat.lightMap) {
      // Textured opaque (non-emissive): group by exact texture set + PBR tier and bake color tint into vertex colors!
      const tk = [
        makeTextureKey(mat.map, texIds, nextTexId),
        makeTextureKey(mat.normalMap, texIds, nextTexId),
        makeTextureKey(mat.roughnessMap, texIds, nextTexId),
        makeTextureKey(mat.metalnessMap, texIds, nextTexId),
        makeTextureKey(mat.bumpMap, texIds, nextTexId),
      ].join(';');
      const r = tierRoughness(mat.roughness);
      const m = tierMetalness(mat.metalness);
      const e = tierEnvIntensity(mat.envMapIntensity ?? 1);
      const ns = mat.normalScale ? `${quantize(mat.normalScale.x, 20)},${quantize(mat.normalScale.y, 20)}` : '1,1';
      const bs = mat.bumpMap ? quantize(mat.bumpScale ?? 1, 1000) : 0;
      const texMatKey = `tx|${tk}|r=${r}|m=${m}|e=${e}|s=${mat.side}|po=${poKey}|ns=${ns}|bs=${bs}`;

      let sharedTexMat = dedupTexturedMaterials.get(texMatKey);
      if (!sharedTexMat) {
        sharedTexMat = new MeshStandardMaterial({
          color: 0xffffff,
          vertexColors: true,
          map: mat.map || null,
          normalMap: mat.normalMap || null,
          normalScale: mat.normalScale ? mat.normalScale.clone() : undefined,
          roughnessMap: mat.roughnessMap || null,
          metalnessMap: mat.metalnessMap || null,
          bumpMap: mat.bumpMap || null,
          bumpScale: mat.bumpScale ?? 1,
          roughness: r,
          metalness: m,
          envMapIntensity: e,
          side: mat.side,
          polygonOffset: !!mat.polygonOffset,
          polygonOffsetFactor: mat.polygonOffsetFactor || 0,
          polygonOffsetUnits: mat.polygonOffsetUnits || 0,
        });
        sharedTexMat.name = `MergedTex_${dedupTexturedMaterials.size}`;
        dedupTexturedMaterials.set(texMatKey, sharedTexMat);
      }

      bucketKey = `tex|${cellKey}|${texMatKey}|${shadowKey}`;
      bucketSpec = {
        material: sharedTexMat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        includeUv: true,
        includeUv1: false,
        bakeColor: true,
        keepVertexColor: false,
      };
    } else {
      // Dynamic night windows, emissive static parts, or ao/lightmapped materials
      let canonicalMat = mat;
      let matKey;
      if (isDynamic) {
        matKey = `dyn:${mat.id}`;
      } else {
        const tk = [
          makeTextureKey(mat.map, texIds, nextTexId),
          makeTextureKey(mat.emissiveMap, texIds, nextTexId),
          makeTextureKey(mat.aoMap, texIds, nextTexId),
          makeTextureKey(mat.lightMap, texIds, nextTexId),
        ].join(';');
        matKey = [
          'em',
          tk,
          mat.color ? mat.color.getHex() : 0,
          mat.emissive ? mat.emissive.getHex() : 0,
          quantize(mat.emissiveIntensity ?? 1, 10),
          tierRoughness(mat.roughness),
          tierMetalness(mat.metalness),
          mat.side,
          poKey,
          mat.vertexColors ? 1 : 0,
        ].join('|');
        const existing = dedupTexturedMaterials.get(matKey);
        if (existing) {
          canonicalMat = existing;
          mesh.material = existing;
        } else {
          dedupTexturedMaterials.set(matKey, mat);
        }
      }

      const includeUv = hasAnyTexture(canonicalMat);
      const includeUv1 = !!(canonicalMat.aoMap || canonicalMat.lightMap);
      const keepVertexColor = !!(canonicalMat.vertexColors && mesh.geometry.attributes.color);
      bucketKey = `mat|${cellKey}|${matKey}|uv=${includeUv?1:0}|uv1=${includeUv1?1:0}|vc=${keepVertexColor?1:0}|${shadowKey}`;
      bucketSpec = {
        material: canonicalMat,
        castShadow: mesh.castShadow,
        receiveShadow: mesh.receiveShadow,
        includeUv,
        includeUv1,
        bakeColor: false,
        keepVertexColor,
      };
    }

    let entry = buckets.get(bucketKey);
    if (!entry) {
      entry = { spec: bucketSpec, meshes: [] };
      buckets.set(bucketKey, entry);
    }
    entry.meshes.push(mesh);
  }

  const localMatrix = new Matrix4();
  let mergedGroups = 0;
  let removedMeshes = 0;

  for (const { spec, meshes } of buckets.values()) {
    if (meshes.length < 2) continue;

    const prepared = [];
    const mergedSources = [];
    for (const mesh of meshes) {
      localMatrix.multiplyMatrices(inverseRoot, mesh.matrixWorld);
      const geo = extractPreparedGeometry(mesh, localMatrix, spec);
      if (geo) {
        prepared.push(geo);
        mergedSources.push(mesh);
      }
    }

    if (prepared.length < 2) {
      for (const g of prepared) g.dispose();
      continue;
    }

    const mergedGeo = mergeGeometries(prepared, false);
    for (const g of prepared) g.dispose();
    if (!mergedGeo) continue;

    mergedGeo.computeBoundingBox();
    mergedGeo.computeBoundingSphere();

    const mergedMesh = new Mesh(mergedGeo, spec.material);
    mergedMesh.name = `StaticMerge_${mergedGroups}`;
    mergedMesh.castShadow = spec.castShadow;
    mergedMesh.receiveShadow = spec.receiveShadow;
    root.add(mergedMesh);
    mergedMesh.updateMatrix();
    mergedMesh.updateMatrixWorld(true);
    mergedMesh.matrixAutoUpdate = false;
    mergedMesh.matrixWorldAutoUpdate = false;

    for (const srcMesh of mergedSources) {
      srcMesh.removeFromParent();
    }

    mergedGroups++;
    removedMeshes += mergedSources.length;
    savedDraws += mergedSources.length - 1;
  }

  return { mergedGroups, removedMeshes, savedDraws };
}
