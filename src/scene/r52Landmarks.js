import { DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { editBatch } from './r46Boundary.js';

export function limitWalk(p) {
  p.x = Math.max(-930, Math.min(1780, p.x));
  p.z = Math.max(-650, Math.min(690, p.z));
}

export function clearLakeTree(flora) {
  if (flora.elm) flora.elm = flora.elm.filter(([x,,z]) =>
    Math.abs(x-371.55)>.02 || Math.abs(z+91.89)>.02);
}

// Work before static batching. All callbacks take Blender world coordinates.
export function reshape(m, fn) {
  if (!m?.isMesh) return;
  const inv=m.matrixWorld.clone().invert(), p=new Vector3();
  const g=m.geometry.clone(), pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld);
    const result=fn(p.x,-p.z,p.y);
    if(!result) continue;
    p.set(result[0],result[2],-result[1]).applyMatrix4(inv);
    pos.setXYZ(i,p.x,p.y,p.z);
  }
  g.computeBoundingBox(); g.computeBoundingSphere();
  m.geometry=g;
}

export function fixField(root) {
  if(root.userData.field52) return;
  const find=n=>root.getObjectByName(n);
  const grass=['R46_GrassLight','R46_GrassDark'].map(find);
  const lines=find('Batch_B25_LineWhite_0');
  if(!grass.every(o=>o?.isMesh)||!lines?.isMesh) return;
  root.updateMatrixWorld(true);
  for(const m of grass) reshape(m,(x,y,h)=>h>.05 && [x,y,.122]);
  // Do not move the surrounding running lanes.
  reshape(lines,(x,y,h)=>x>340 && x<409 && y>-148 && y<-42 && h>.09 && [x,y,h+.046]);
  const oldPads=find('Z5_Stadium_TealEPDMZones');
  if (oldPads) {
    oldPads.position.y-=.055;
    oldPads.updateMatrix();
  }
  root.userData.field52=true;
}

export function installLandmarks(root, patch) {
  if(root.userData.landmarks52) return;
  const names=['Sail0','Sail1','Sail2','Hem','Sign0','Sign1','Sign2','Terracotta','Limestone'];
  if(!names.every(n=>patch.getObjectByName('R52_'+n)?.isMesh)) return;
  const find=n=>root.getObjectByName(n);
  root.updateMatrixWorld(true);
  for(const k of ['Canvas','Seam']) find('R17Web_R17_'+k)?.removeFromParent();
  for(let i=0;i<3;i++) patch.getObjectByName('R52_Sail'+i).material.side=DoubleSide;
  const title=find('R19Web_R19_Graphite');
  if(title) editBatch(title,(x,y,h)=>x>125.45 && x<125.76 && y>-44 && y<-41 && h>7 && h<18);
  for(const name of ['Batch_B23_GraniteRedBrown_0','Batch_B23_GraniteGray_0']){
    const stone=find(name);
    if(stone) editBatch(stone,(x,y,h)=>Math.hypot(x-344.964,y-143.958)<16.25 && h>-.005 && h<.18);
  }
  for(const k of ['Wall','Coping']) reshape(find('B23_Revetment'+k),(x,y,h)=>
    x>345 && x<363 && y>126 && y<162 && [x-.16*(x-344.964),y-.16*(y-143.958),h]);
  if (patch.getObjectByName('HQ2_MissileBody')) {
    // R51 grouped the museum piece by paint. Preserve the neighbouring exhibits.
    patch.traverse(o=>{
      if (!o.isMesh || !o.name.startsWith('HQ2_')) return;
      const key = ({HQ2_LaunchRail:'OliveMilitary',HQ2_BlastDefl:'OliveDark',
        HQ2_Nozzle:'J6_Nozzle'})[o.name] || 'HQ2_SkyBlue';
      const original=find('Batch_B04_'+key+'_0');
      if (original) o.material=original.material;
    });
    find('Batch_B04_HQ2_SkyBlue_0')?.removeFromParent();
    for(const [name,test] of [
      ['J6_Nozzle',(x,y,h)=>x>-205.6&&x<-204.7&&y>-163.3&&y<-162.3&&h<0],
      ['OliveDark',(x,y,h)=>x>-206.55&&x<-205.19&&y>-164.4&&y<-163.1&&h<.24],
      ['OliveMilitary',(x,y,h)=>x>-209.13&&x<-205.73&&y>-168.27&&y<-163.7&&(h<-.01||h>3.96)]
    ]){
      const m=find('Batch_B04_'+name+'_0');
      if(m) editBatch(m,test);
    }
  }
  root.add(patch);
  root.userData.landmarks52=true;
}

export function horizon() {
  const plane=new Mesh(new PlaneGeometry(32000,32000),new MeshBasicMaterial({color:0x818d79}));
  plane.name='R52_Horizon';
  plane.rotation.x=-Math.PI/2;
  // Stay below all water and landscaping, outside the static campus bounds.
  plane.position.y=-2.65;
  return plane;
}
