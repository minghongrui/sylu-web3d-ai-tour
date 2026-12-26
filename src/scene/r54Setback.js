import palette from './r54Palette.json' with {type:'json'};
import { editBatch } from './r46Boundary.js';
import { reshape } from './r52Landmarks.js';

// Blender XY. The central auditorium was extruded an additional 5.8 m.
export function hallArc(x,y,z) {
  const u=x+378.5,v=y-232.5,r=Math.hypot(u,v);
  if(r<=46) return;
  const d=Math.min(6.7,(r-46)*.60)+(r>60.8?5.46:0);
  return [x-u*d/r,y-v*d/r,z];
}

export function installSetback(root,patch) {
  if(root.userData.setback54) return;
  const get=name=>root.getObjectByName(name);
  const road=get('Batch_SYLU_Asphalt_World_0'),curbs=get('Batch_V18_CurbGranite_0');
  if(!road?.isMesh||!curbs?.isMesh||!get('Batch_B09_WarmGrayRearStone_0')?.isMesh||
    !['Road','Walk','Edge','Joint','Bed','Hedge'].every(k=>patch.getObjectByName('R54_'+k)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const hardware=new Set(['Batch_Mat_Granite_Dark001_0','Batch_Mat_IronBlack004_0',
    'Batch_Mat_PlasterWhite002_0','Batch_Mat_SteelSilver003_0']);
  root.traverse(m=>{
    if(m.isMesh && (/^(Batch_)?B09_/.test(m.name)||hardware.has(m.name))) reshape(m,hallArc);
  });
  for(const k of ['Granite','Joint','Border']) get('R51_'+k)?.removeFromParent();
  editBatch(curbs,(x,y)=>x> -437.2&&x< -432&&y>195.81&&y<225.02);
  patch.getObjectByName('R54_Road').material=road.material;
  for(const name of ['V27_Metro10_ExitD_Glass','PH9_Bench_09','PH9_Bench_10']) get(name)?.removeFromParent();
  for(const k of ['PlasterWhite014','IronBlack015','SteelSilver010']){
    reshape(get('Batch_Mat_'+k+'_0'),(x,y,z)=>x>815.6&&x<816.5&&y>75.74&&y<76.17&&z<2.3&&[x+1.14,y,z]);
  }
  reshape(get('Batch_B26_ConcretePad_0'),(x,y,z)=>
    (Math.abs(x-665.304)<.02||Math.abs(x-671.704)<.02)&&
    (Math.abs(y-153.085)<.02||Math.abs(y-305.085)<.02)&&[x<666?667.99:x,y,z>.04?.116:z]);
  for(const name of ['B26_BenchesWood','Batch_B26_SteelDark_0']){
    reshape(get(name),(x,y,z)=>((x>664.35&&x<664.86)||(x>672.15&&x<672.65))&&y>169&&y<287&&z<1&&[x<666?x+3.86:x-1.36,y,z+.114]);
  }
  reshape(curbs,(x,y,z)=>Math.abs(x)<3.1&&y> -219&&y< -217&&[x,y,z-.095]);
  reshape(get('V20_Axis_StoneTiledPromenade'),(x,y,z)=>Math.abs(x)<1.7&&Math.abs(y+190)<.01&&[x,-209.6,z]);
  reshape(get('B25_TensileMembraneCanopy'),(x,y,z)=>[x,y,z+2.4*Math.max(0,(z-9.04)/3.06)**2]);
  root.traverse(o=>{
    if (!o.isMesh || !Object.hasOwn(palette,o.material?.name)) return;
    const m=o.material.clone();
    m.map=null;
    m.color.setRGB(...palette[m.name]);
    o.material=m;
  });
  const sectors=get('Batch_R15_DarkBoxwoodHedge_0');
  if(sectors?.isMesh) editBatch(sectors,(x,y,z)=>x>360&&x<380&&y>23&&y<42&&z>.46&&z<.84);
  reshape(get('Batch_R15_GraniteCurb_0'),(x,y,z)=>x>358&&x<382&&y>21&&y<44&&Math.abs(z-.54)<.01&&[x,y,.489]);
  for(const k of ['AluSilver','WarmLamp']){
    reshape(get('Batch_B27_'+k+'_0'),(x,y,z)=>x>846.89&&x<847.15&&y>161.38&&y<162.99&&z<6.55&&[x-8,y,z]);
  }
  root.add(patch);
  root.userData.setback54=true;
}

export function clearLanding(flora) {
  const near=(a,b)=>Math.abs(a-b)<.025;
  if(flora.ball_shrub) flora.ball_shrub=flora.ball_shrub.filter(([x,h,z])=>
    !(near(Math.abs(x-370),4.95)&&near(Math.abs(z+32.5),4.95)&&near(h,.52)));
  if(!flora.poplar) return;
  flora.poplar=flora.poplar.filter(([x,,z])=>!(near(x,360.82)&&near(z,-20.07)));
  for(const p of flora.poplar){
    if(near(p[0],358.97)&&near(p[2],-28.24)) p[0]-=9.5;
    if(near(p[0],376.86)&&near(p[2],-28.21)) p[0]+=14;
  }
}
