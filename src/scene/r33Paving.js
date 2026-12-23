import {
  DataTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter,
  MeshStandardMaterial, RepeatWrapping, SRGBColorSpace
} from 'three';

// Eight metres per UV unit in the Blender export. Tile pitch and offset
// mirror the materials used by the Cycles master.
const paving = {
  Stone: [0xbab3a9, .8, .6, 0],
  Walk: [0xa49a90, .48, .32, .5],
  Brick: [0xa67868, .24, .12, .5],
  Band: [0x857e77, .4, .3, 0],
  Dining: [0xc5b7ad, .25, .125, 0],
  Paint: [0xedece2],
};

function material(key) {
  const [color, width, height, offset] = paving[key];
  const m = new MeshStandardMaterial({ name: 'R33_' + key, color, roughness: .86 });
  if (!width) return m;
  const size = 256, pixels = new Uint8Array(size * size * 4);
  let state = 17;
  for (let y = 0; y < size; y++) {
    const row = y >> 5;
    for (let x = 0; x < size; x++) {
      const u = (x + (row % 2) * offset * 64) % size;
      const tile = (u >> 6) + row * 4;
      const seam = u % 64 < 1 || y % 32 < 1;
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const shade = (seam ? 180 : 229 + (tile * 29 % 19)) + (state >>> 29);
      const i = 4 * (y * size + x);
      pixels[i] = pixels[i + 1] = pixels[i + 2] = shade;
      pixels[i + 3] = 255;
    }
  }
  const map = new DataTexture(pixels, size, size);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(8 / (width * 4), 8 / (height * 8));
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.needsUpdate = true;
  m.map = map;
  return m;
}

export function installPaving(root, patch) {
  if (root.userData.paving33) return;
  const layer = name => {
    const mesh = patch.getObjectByName('R29Web_' + name);
    if (!mesh?.geometry?.getAttribute('uv')) throw new Error('Missing paving UVs ' + name);
    return mesh;
  };
  const paint = ['MatV3_RoadPaintWhite', 'Mat_V20_WhiteRoadPaint'].map(name => {
    const key = 'SYLU_MARK_' + name;
    const base = root.getObjectByName('Batch_' + key + '_0');
    if (!base?.isMesh) throw new Error('Missing existing markings ' + key);
    return [base, layer(key).geometry];
  });
  const surfaces = ['Stone', 'Walk', 'Brick', 'Band', 'Paint'].map(key => [layer('R33_' + key), key]);
  const plaza = root.getObjectByName('R29Web_R29_Plaza');
  if (!plaza?.isMesh) throw new Error('Missing dining plaza');
  const p = plaza.geometry.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[2*i] = p.getX(i) / 8;
    uv[2*i+1] = -p.getZ(i) / 8;
  }
  plaza.geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  plaza.material = material('Dining');
  for (const [mesh, geometry] of paint) mesh.geometry = geometry;
  for (const [mesh, key] of surfaces) {
    mesh.material = material(key);
    root.add(mesh);
  }
  root.getObjectByName('Batch_MatV7_ParkPath_0')?.removeFromParent();
  root.userData.paving33 = true;
}
