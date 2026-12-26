import { editBatch } from './r46Boundary.js';
import { reshape } from './r52Landmarks.js';

export function clearAxis(flora) {
  for (const [type,x,z,dx] of [['elm',40.55,-128.21,6],['poplar',29.03,-119.67,-6]]) {
    const p=flora[type]?.find(([a,,b])=>Math.abs(a-x)<.02 && Math.abs(b-z)<.02);
    if (p) p[0]+=dx;
  }
}

export function installRepairs(root,patch) {
  if(root.userData.repairs53) return;
  if(!['Stone','Bed','Roof','Pave','DormRoof','Infill'].every(k=>patch.getObjectByName('R53_'+k)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const find=n=>root.getObjectByName(n);
  function cut(name,predicate) {
    const mesh=find(name);
    if(mesh?.isMesh) editBatch(mesh,predicate);
  }
  const discard=['V18_HorizonInd_BlueRoof','R11_B09_ScienceHall_BlackTitle_Mesh','Z1R2_Confucius_GardenSoil',
    'Z1R2_Confucius_MarigoldsGold','Z1R2_Confucius_MarigoldsOrg','R13_A06_FG_GreenBase',
    'R13_A06_FG_Marigolds','Z5_YifanLeftWing_LobbyGlass','R6_HunnanBlueRoofIndustrialHalls_Mesh',
    'R6_HunnanBlueRoofIndustrialHalls_Mesh_1'];
  for(const n of discard) find(n)?.removeFromParent();
  for(const k of ['','_1','_2','_3','_4']) find('Proto_Z4_NEApt_M003'+k)?.removeFromParent();
  cut('V24_NEApt_TerracottaBands',(x,y)=>x>407&&x<461&&y>234&&y<253);
  cut('Batch_Z5_YifanDarkMullion_0',(x,y,z)=>x>512.08&&x<512.37&&y>20&&y<25.6&&z<5.8);
  reshape(find('R26Web_R26_Ashlar'),(x,y,z)=>z>9.45&&[x,y,11.08]);
  for(const k of ['V15_FenceStone','Z7R1_WroughtIronBlack'])
    cut('Batch_'+k+'_0',(x,y)=>x>-510&&x< -473&&y>181&&y<278);
  // Preserve the pedestal within the same material as the obsolete planter rim.
  cut('Batch_CM_GraniteDark_0',(x,y,z)=>x>38&&x<67&&y>137&&y<164&&z<.215&&Math.hypot(x-52.355,y-150.335)>4);
  for(const k of ['SYLU_Asphalt_World','V25_DarkAsphalt','V18_CurbGranite'])
    cut('Batch_'+k+'_0',(x,y,z)=>x>50&&x<164.1&&y>134.8&&y<142.4&&z<.3);
  const a=Math.cos(.58), b=Math.sin(.58);
  for(const name of ['R13_A06_BookPlinth','R13_A06_OpenBook','Batch_R13_Book_CarvedInk_0']){
    reshape(find(name),(x,y,z)=>{
      const u=((x-44.8)*a-(y-152.6)*b)*1.71;
      const v=((x-44.8)*b+(y-152.6)*a)*1.12+5.05;
      return [52.355+a*u+b*v,150.335-b*u+a*v,.129+(z-.12)*1.18];
    });
  }
  reshape(find('R38_Service_Letters'),(x,y,z)=>[x+.093,y,z+.047]);
  const body='V27_XueziChuangye_Bodies';
  cut(body,(_,y)=>y>252&&y<301);
  cut('V27_XueziChuangye_Windows',(_,y)=>y>225&&y<345);
  reshape(find(body),(x,y,z)=>(Math.abs(y-234)<1||Math.abs(y-318)<1)&&[x,y<250?225.32:344.68,z]);
  reshape(find('PH9_Bench_03'),(x,y,z)=>[x+5.9,y-4.75,z+.07]);
  reshape(find('Batch_B30_WallWarmBeige_0'),(x,y,z)=>x>1138.5&&x<1140&&y>265&&[1163.786,y,z]);
  reshape(find('V24_NEApt_TerracottaBands'),(x,y,z)=>{
    if(z<3.2) return [x,y,Math.min(1.79,z)];
    if(z>19) return [x,y,z-1.24];
    const c=y>297?315.103:y>261?279.448:243.792;
    const side=Math.sign(y-c);
    const outer=Math.abs(y-c)>8.45-.32*side;
    return [x,c+side*(outer?7.87:7.57),z];
  });
  const road=find('Batch_SYLU_Asphalt_World_0');
  if(road?.material) patch.getObjectByName('R53_Infill').material=road.material;
  reshape(find('Batch_Mat_V20_MatteBlackPole_0'),(x,y,z)=>
    x>-5&&x< -1&&y> -301&&y< -300&&[x-7.6,y,z]);
  for(const serial of ['030','031']){
    const name='PH9_RealCar_'+serial+'_evsedan24';
    if(patch.getObjectByName(name)) find(name)?.removeFromParent();
  }
  root.add(patch);
  root.userData.repairs53=true;
}
