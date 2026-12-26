import palette from './r55Palette.json' with {type:'json'};
import { editBatch } from './r46Boundary.js';
import { reshape } from './r52Landmarks.js';

export function installR55(root,patch) {
  const get=n=>root.getObjectByName(n);
  const towers=['WarmBeige','Terracotta','CoolGrey','CreamWhite'].map(c=>'Batch_PH9_HunnanCity_'+c+'_0');
  const required=['R55_Frame','R55_Trim','R55_Blue','R55_Light','R55_Metal','R55_River','R55_Bank'];
  for(let i=0;i<4;i++) required.push('R5_UrbanSkyline_'+i,'PH9_SouthHunnan_Compounds_'+i);
  if(root.userData.r55 || !required.every(n=>patch.getObjectByName(n)?.isMesh) ||
    !towers.every(n=>get(n)?.isMesh)) return;
  root.updateMatrixWorld(true);
  const discard=[];
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(towers.includes(o.name)||/^(Batch_)?J5_WM_(?!Portico)/.test(o.name)) discard.push(o);
    const rgb=palette[o.material.name] || ({
      R29Web_R29_Stripe:palette.R42_Band,
      R29Web_R29_Plaza:palette.R42_Dining,
      B30_Dorms_wall_cream:palette.B30_WallCreamWhite,
      B30_Dorms_trim_rose:palette.B30_TrimRosePink,
      B30_Dorms_canopy_red:palette.B30_CanopyTerracotta
    })[o.name];
    if(rgb){
      const recolor=src=>{
        const m=src.clone();
        m.map=null;m.color.setRGB(...rgb);m.userData.campusFinish=true;
        return m;
      };
      o.material=Array.isArray(o.material)?o.material.map(recolor):recolor(o.material);
    }
  });
  for(const o of discard)o.removeFromParent();
  const road=get('Batch_V25_DarkAsphalt_0');
  if(road?.isMesh){
    editBatch(road,(x,y)=>[113,127,-207,-193].some(a=>Math.abs(x-a)<.05)&&
      [740,499,399.7].some(a=>Math.abs(y+a)<.15));
    reshape(road,(x,y,z)=>(Math.abs(x+300)<.05||Math.abs(x+238.542)<.05)&&
      [627,613,487,473].some(a=>Math.abs(y+a)<.05)&&[460,y,z]);
  }
  reshape(get('Portal_FrontStoneBeam'),(x,y,z)=>x<513.53&&[513.54,y,z]);
  get('R5_UrbanCourtyards')?.removeFromParent();
  const trim=(n,f)=>{const m=get(n);if(m?.isMesh)editBatch(m,f);};
  trim('V27_South1Gate_GranitePylons',(x,y)=>x>472&&x<474&&y> -181&&y< -179);
  trim('R27Web_V15_SignLetterDark',(x,y,z)=>x>844&&x<856&&y>78.9&&y<79.6&&z>9.1);
  reshape(get('Batch_Z7R1_RoadsideGrass_0'),(x,y,z)=>
    (Math.abs(x-1304.1)<.02||Math.abs(x-1319.5)<.02)&&[180,284,324,380].some(v=>Math.abs(y-v)<.02)&&
    [Math.min(x,1319.08),Math.abs(y-284)<.1?283.88:Math.abs(y-324)<.1?324.12:y,z]);
  reshape(get('Batch_Z7R1_PaverApron_0'),(x,y,z)=>
    (Math.abs(x-1319.1)<.03||Math.abs(x-1327.9)<.03)&&(Math.abs(y-180)<.03||Math.abs(y-400)<.03)&&z>.15&&[x,y,.143]);
  const cars=[[173.5,139,1],[177.2,139,3],[183.5,140.2,8],[191,141.5,11]];
  root.traverse(o=>{
    if(!o.isMesh||!o.name.startsWith('V18_Sedan_'))return;
    const p=o.geometry.attributes.position;
    const x=p.getX(0), y=p.getY(0), z=p.getZ(0), e=o.matrixWorld.elements;
    const wx=e[0]*x+e[4]*y+e[8]*z+e[12],wy=-(e[2]*x+e[6]*y+e[10]*z+e[14]);
    const car=cars.find(([cx,cy])=>Math.abs(wx-cx)<1.4&&Math.abs(wy-cy)<2.6);
    if(!car)return;
    const [cx,cy,j]=car;
    reshape(o,(a,b,c)=>[a+191.312+2.7902*(j+.5)-cx,b+147.445-.234*(j+.5)-cy,c+.04]);
  });
  for(const k of ['Steel','Opal','Nickel']){
    reshape(get('R27Web_R27_'+k),(x,y,z)=>{
      if(x<=855||x>=900||y<189||y>213||z<9.7||z>10.3)return;
      const [cx,cy]=x<875?[861,201.4]:[894,199];
      return [cx+.61*(x-cx),cy+1.56*(y-cy)-(x<875?5.6:0),z];
    });
  }
  for (const n of ['Z7R1_Baitabao_RiverWater','Batch_Z7R1_RoadsideGrass_0']){
    reshape(get(n),(x,y,z)=>y< -627.8&&y> -628.2&&x> -143&&x< -117&&[-106+(x+130)*.769,-599+(x+130)*.639,z]);
  }
  patch.getObjectByName('R55_River').material.name='Z7R1_BaitabaoWater';
  patch.traverse(o=>{
    if(!o.isMesh||!o.material.name.startsWith('PH9_HunnanCity_'))return;
    const c={WarmBeige:0xbaac99,CreamWhite:0xc6c3b9,Terracotta:0xad8671,CoolGrey:0x99a3ac};
    o.material.map=null;
    o.material.emissive.setHex(0);
    o.material.color.setHex(c[o.material.name.split('_').pop()]??0xb2b2ab);
    o.material.metalness=0;
    o.material.roughness=.91;
  });
  root.add(patch);
  root.userData.r55=true;
}

export function clearRoadTrees(flora) {
  for(const [type,x,z] of [['poplar',-25.01,651.58],['poplar',11.33,692.46],['poplar',871.04,-246.02],['pine',-505.96,498.23],['elm',-518.88,514.55],['elm',-510.7,515.76],['poplar',-512.67,570.23]]){
    if(flora[type])flora[type]=flora[type].filter(([a,,b])=>Math.abs(a-x)>.02||Math.abs(b-z)>.02);
  }
}

// Keep the ten stops of the guided tour unchanged. Local pins only show near their sites.
export const localPins = [
  ['info','信息楼',-210,21,1],
  ['research','创研中心',-325,25,4],
  ['statue','孔子像·书卷碑',52,6,-150],
  ['lab13','13 号实验室',231,10,-169],
  ['dining','学生第一食堂',853,17,-187],
  ['service','综合服务中心',821,14,-68],
  ['metro','理工大学站 C 口',1315,7,-304],
  ['east','东门',1274,6,-225],
  ['center','学生服务中心',756,6,-99],
  ['science','科学会堂',-413,14,-200],
].map(([id,shortName,...anchor])=>({id,shortName,anchor,local:true}));

// Continuous world coordinates prevent the grass image repeating on each face.
export function lawnFinish(m){
  if(!/^(SYLU_Master_Grass_V3|B23_LushGrass|Z7R1_RoadsideGrass|ZXT_LushGrass|B08_LushGrass|R29_Turf)$/.test(m.name)||m.userData.lawn55)return;
  m.userData.lawn55=true;
  m.map=null;
  m.color.setRGB(.096,.154,.031);
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 grassXZ;\n'+shader.vertexShader.replace('#include <project_vertex>',
      'grassXZ=(modelMatrix*vec4(transformed,1.)).xz;\n#include <project_vertex>');
    shader.fragmentShader=`varying vec2 grassXZ;
float turfHash(vec2 p){
 vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float turfNoise(vec2 p){
 vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(turfHash(a),turfHash(a+vec2(1.,0.)),f.x),
            mix(turfHash(a+vec2(0.,1.)),turfHash(a+1.),f.x),f.y);
}
`+shader.fragmentShader.replace('#include <map_fragment>',`
 float variation=(turfNoise(grassXZ*.11)-.5)*.37+(turfNoise(grassXZ*.69)-.5)*.19;
 float fine=1.-smoothstep(.04,.25,length(fwidth(grassXZ)));
 diffuseColor.rgb*=1.+variation+fine*(turfNoise(grassXZ*6.)-.5)*.25;`);
  };
  m.customProgramCacheKey=()=> 'lawn55';
}
