import { DoubleSide, DataTexture, Float32BufferAttribute, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three';

// R17 was exported in the base campus's Y-up world coordinates. Only replace
// complete batches for which the architectural export contains every survivor.
export function installArchitecture(campus, detail, replacedMaterials) {
  const pending = new Set(replacedMaterials);
  const retired = [];
  let city;
  campus.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.name === 'Batch_V18_DarkAluMullion_0') city = obj;
    if (replacedMaterials.includes(obj.material?.name)) {
      pending.delete(obj.material.name);
      retired.push(obj);
    }
  });
  if (pending.size || !city?.geometry.index || !detail.getObjectByName('R17Web_R17_Canvas') ||
      !detail.getObjectByName('R17Web_R17_RoofGlass')) {
    throw new Error('Campus and R17 export do not match: ' + [...pending].join(', '));
  }

  // This old batch also contains street furniture. Drop only PH9_Library_DomeRibs,
  // whose Blender bounds are +/-30.292 m, z 22.625..26.975. Allow for quantization.
  const geo = city.geometry;
  const pos = geo.getAttribute('position');
  const inDome = (i) => Math.abs(pos.getX(i)) < 30.5 && Math.abs(pos.getZ(i)) < 30.5 &&
    pos.getY(i) > 22.5 && pos.getY(i) < 27.1;
  const indices = geo.index.array;
  let write = 0;
  for (let i = 0; i < indices.length; i += 3) {
    if (inDome(indices[i]) && inDome(indices[i + 1]) && inDome(indices[i + 2])) continue;
    indices[write++] = indices[i];
    indices[write++] = indices[i + 1];
    indices[write++] = indices[i + 2];
  }
  geo.setDrawRange(0, write);
  for (const obj of retired) obj.removeFromParent();
  campus.add(detail);
  return { retired: retired.length, removedTriangles: (indices.length - write) / 3 };
}

// The original exporter split the two entrances' gold inscriptions into separate
// batches. Keep the east entrance intact even though it shares the same material.
export function installSouthAxis(root, patch) {
  const stone = root.getObjectByName('Z3_SouthAxis_MottoStone_RedGranite');
  const title = root.getObjectByName('Batch_Z7R1_CalligGold_1');
  if (!stone?.isMesh || !title?.isMesh || !patch.getObjectByName('R19Web_R19_Granite')
      || !patch.getObjectByName('R19Web_R19_Gilt') || !patch.getObjectByName('R19Web_R19_Chisel')) {
    throw new Error('South entrance model and base campus differ');
  }
  addMineralGrain(patch.getObjectByName('R19Web_R19_Granite'));
  stone.removeFromParent();
  title.removeFromParent();
  root.add(patch);
}

// Generated in model space, so rotating the camera never moves the aggregate.
function addMineralGrain({ geometry, material }) {
  const pos = geometry.getAttribute('position');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; ++i) {
    uv[i * 2] = (pos.getX(i) + .44 * pos.getZ(i)) * .37;
    uv[i * 2 + 1] = (pos.getY(i) + .31 * pos.getZ(i)) * .37;
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  let seed = 2026;
  for (let i = 0; i < pixels.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const g = 42 + (seed >>> 24) * .79;
    pixels[i] = pixels[i + 1] = pixels[i + 2] = g;
    pixels[i + 3] = 255;
  }
  const texture = new DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  material.map = material.bumpMap = texture;
  material.bumpScale = .007;
}

// The steel and porcelain groups also carry parts of the library, sails and
// Marxism school lettering. The R22 export includes those meshes unchanged.
export function installPhotoDetails(root, patch) {
  const old = ['Batch_YF_WhiteColumnStone_0','Portal_ColGrooves','Z5Final_YifanSolidLintelFascia',
    'R17Web_R17_Beam','R17Web_R17_Porcelain','R17Web_R17_Steel'];
  const required = ['R17_Beam','R17_Porcelain','R17_Steel','YF_WhiteColumnStone',
    'R22_Bronze','R22_Joint','R22_Letter','R22_Light','R22_Limestone','R22_Steel','R22_Trim','R22_Zinc'];
  const retired = old.map(name => root.getObjectByName(name));
  if (retired.some(obj => !obj?.isMesh) ||
      required.some(name => !patch.getObjectByName('R22Web_' + name)?.isMesh)) {
    throw new Error('R22 portal layers do not match the loaded campus');
  }
  excludeOldTruss(root.getObjectByName('Batch_Mat_V21_GalvanizedSteel_0').geometry);
  for (const obj of retired) obj.removeFromParent();
  root.add(patch);
}

// The concave wall and the two wings share materials. Restrict the night wash
// to the 21 bays of the B colonnade in Y-up campus coordinates.
export function lightColonnade(material, strength) {
  material.onBeforeCompile = shader => {
    shader.uniforms.colonnadeLight = strength;
    shader.vertexShader = 'varying vec3 hallPoint;\n' + shader.vertexShader.replace(
      '#include <worldpos_vertex>', '#include <worldpos_vertex>\nhallPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = 'varying vec3 hallPoint; uniform float colonnadeLight;\n' +
      shader.fragmentShader.replace('#include <emissivemap_fragment>', `
        #include <emissivemap_fragment>
        vec2 radial = hallPoint.xz - vec2(32.6, 35.4);
        float angle = atan(radial.y, radial.x);
        float radius = length(radial);
        if (angle > .12 && angle < 1.45 && radius > 94. && radius < 103. &&
            hallPoint.y > 3. && hallPoint.y < 21.) {
          float falloff = .6 + .4 * cos((angle - .18) * 102.);
          float beam = mix(.54, falloff, smoothstep(14., 18., hallPoint.y));
          totalEmissiveRadiance += vec3(1., .49, .105) * colonnadeLight * beam;
        }`);
  };
}

// V24 combined this redundant truss with campus lights and flagpoles.
// Coordinates are GLTF Y-up. Reject any triangle crossing the selection.
export function excludeOldTruss(geometry, expected = 3760) {
  const pos = geometry.attributes.position;
  const indices = geometry.index.array;
  const inside = i => pos.getX(i) > 510 && pos.getX(i) < 537 &&
    pos.getY(i) > 9 && pos.getY(i) < 11 && pos.getZ(i) > -17 && pos.getZ(i) < 3;
  const kept = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i+1], c = indices[i+2];
    if (inside(a) !== inside(b) || inside(b) !== inside(c)) throw new Error('Unexpected truss boundary');
    if (!inside(a)) kept.push(a,b,c);
  }
  const removed = (indices.length - kept.length) / 3;
  if (removed !== expected) throw new Error('Unexpected truss count: ' + removed);
  geometry.setIndex(kept);
}

// Verified against the original batch triangle counts in R24/export.py.
export function installBuildingShells(root, patch) {
  const batches = ['YF_BatteredGrayStone','YF_CurtainGlass','YF_DarkRoof','YF_DomeSilverMetal',
    'YF_MullionSilver','Z3_SpiralTowerClearGlass','YF_WhiteMetalEave','YF_InteriorDark','YF_StepGranite'];
  const old = batches.map(m => root.getObjectByName('Batch_' + m + '_0'));
  const required = ['Aluminium','Battens','BrightRoof','Crown','Door','Felt','Granite','LinkGlass',
    'Seam','Shade','Shadow','Skylight','StairStone','TowerGlass','TransomGlass','UnderRoof','YifanGlass'];
  const details = required.map(m => patch.getObjectByName('R24Web_R24_' + m));
  if ([...old, ...details].some(obj => !obj?.isMesh)) throw new Error('Incomplete roof or facade group');
  for (const obj of details) {
    const mat = obj.material;
    if (!mat.name.endsWith('Glass')) continue;
    // Blend thin glazing without a second full-screen refraction pass.
    mat.transparent = true;
    mat.opacity = mat.name.includes('Tower') ? .53 : mat.name.includes('Yifan') ? .77 : .82;
    mat.depthWrite = false;
    mat.forceSinglePass = true;
    mat.side = DoubleSide;
  }
  old.forEach(o => o.removeFromParent());
  root.add(patch);
}

// R8 put a second set of bars across the six roof lights. GLTFLoader
// splits the three material primitives into children on the same group.
export function installScienceHall(root, patch) {
  const equipment = root.getObjectByName('R8_CampusRooftopHVACAndSkylights');
  const bars = equipment?.children.find(m => m.material?.name === 'R8_YifanRoofRib');
  const walls = root.getObjectByName('Batch_R14_SciHall_BlueCurtain_0');
  const sign = root.getObjectByName('B09_PlaqueBoard');
  const required = ['Ashlar','Ochre','Script','Recess','Silver','Steel','TransomGlass'];
  if (!walls?.isMesh || !sign?.isMesh || bars?.geometry.index?.count !== 150 ||
      required.some(m => !patch.getObjectByName('R26Web_R26_' + m)?.isMesh)) {
    throw new Error('Science hall or legacy roof mismatch');
  }
  for (const obj of [bars, walls, sign]) obj.removeFromParent();
  root.add(patch);
}
