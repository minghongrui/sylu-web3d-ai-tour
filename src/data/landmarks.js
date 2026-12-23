/**
 * 沈阳理工大学（浑南校区）十大兵工思政 1:1 实景地标坐标库
 * 坐标系严格对齐 SYLU_Photoreal_R20_Master.blend -> glTF Y-up:
 *   Three.js (x, y, z) = Blender (X, Z, -Y)
 */
export const LANDMARKS = [
  {
    id: 'north_gate',
    order: 1,
    name: '北大门 · 校史双碑',
    shortName: '北大门',
    en: 'NORTH GATE & HISTORY STELES',
    category: 'history',
    tag: '校史根脉 · 1948',
    anchor: [0.0, 12.5, -331.2],
    camPos: [0.0, 7.0, -388.0],
    camTarget: [0.0, 5.2, -310.0],
    fpvPos: [0.0, 1.75, -356.0],
    fpvLook: [0.0, 4.5, -280.0],
    preview: './assets/renders/R18-gate.jpg',
    summary:
      '浑南校区主校门，庄重厚实的双跨门楼两侧矗立着两块历史石碑——东侧镌刻「东北军工专门学校」，西侧镌刻「沈阳工业学院」，正面浮雕「沈阳理工大学」校名石墙。',
    ideology:
      '1948年，为适应解放战争和东北军工建设需要，我党在东北创立「东北军工专门学校」，由此开启沈阳理工大学与人民军工血脉相连的79载强国征程。门前双碑不仅是校名沿革的见证，更是「为党育人、为国育才、兵工报国」初心使命的立体教科书。',
    voiceScript:
      '欢迎来到沈阳理工大学北大门。门楼两侧矗立着东北军工专门学校与沈阳工业学院两座校史碑，铭刻着学校自1948年诞生于解放战争烽火之中、服务国家国防工业和装备制造的光荣历史。',
  },
  {
    id: 'shuanghui_stele',
    order: 2,
    name: '双徽曜志碑',
    shortName: '双徽曜志碑',
    en: 'SHUANGHUI EMBLEM MONUMENT',
    category: 'history',
    tag: '兵工精神 · 中轴地标',
    anchor: [0.0, 8.8, -276.0],
    camPos: [0.0, 5.2, -304.0],
    camTarget: [0.0, 3.4, -276.0],
    fpvPos: [0.0, 1.75, -294.0],
    fpvLook: [0.0, 3.8, -260.0],
    preview: './assets/renders/C01_NorthGate_LibraryAxis.jpg',
    summary:
      '位于北门中轴线核心节点，圆形石雕校徽与金色底座相映生辉，串联起北大门与圆形图书馆的礼仪景观大道。',
    ideology:
      '校徽中跃动的红色「S」与深绿「L」象征沈阳理工大学「红专并进、军工底色」，底部的「1948」时刻提醒一代代沈理学子赓续「爱国奉献、自强不息、求真务实、追求卓越」的兵工精神，立报国强国大志向。',
    voiceScript:
      '前方是位于校园北中轴的双徽曜志碑。校徽红绿交织、刚柔并济，凝聚着沈阳理工大学爱国奉献、自强不息、求真务实、追求卓越的兵工精神内核。',
  },
  {
    id: 'library_museum',
    order: 3,
    name: '圆形图书馆 · 兵器博物馆 & 歼-5',
    shortName: '图书馆·兵器馆',
    en: 'LIBRARY, WEAPON MUSEUM & J-5',
    category: 'ordnance',
    tag: '全国高校独有 · 歼-5战机',
    anchor: [28.0, 33.0, 0.5],
    camPos: [112.0, 71.0, -96.0],
    camTarget: [8.0, 13.0, 0.0],
    alternate: { label: '看兵器馆', back: '看图书馆', camPos: [79, 5.1, 7.2], camTarget: [58, 4.3, 0] },
    fpvPos: [98.0, 1.75, 16.0],
    fpvLook: [62.0, 6.0, 0.0],
    preview: './assets/renders/R18-library.jpg',
    summary:
      '全校视觉与学术中心。圆形玻璃穹顶象征知识浩瀚，东翼为全国高校规模领先的沈阳理工大学兵器博物馆，南翼为校史馆，东广场矗立2025年新近落成的功勋「歼-5」战斗机。',
    ideology:
      '歼-5是我国自主仿制成功的第一代喷气式歼击机，1956年在沈阳首飞成功，打破了西方封锁。它矗立在兵器博物馆前，生动诠释了「集中力量办大事」和「科技自立自强」的精神密码，与2027年氢弹爆炸60周年「两弹一星」精神一脉相承。',
    voiceScript:
      '这里是沈阳理工大学的学术与精神地标——圆形图书馆与兵器博物馆。东侧广场上昂首挺立的歼-5战斗机，见证了新中国航空与国防工业在沈阳从无到有、自主创新的奋斗奇迹。',
  },
  {
    id: 'weapon_plaza',
    order: 4,
    name: '室外兵器广场（重器矩阵）',
    shortName: '室外兵器广场',
    en: 'OUTDOOR WEAPON PLAZA',
    category: 'ordnance',
    tag: '强军重器 · 建军百年专题',
    anchor: [-187.0, 16.0, 190.0],
    camPos: [-148.0, 22.0, 246.0],
    camTarget: [-190.0, 5.5, 186.0],
    fpvPos: [-168.0, 1.75, 224.0],
    fpvLook: [-192.0, 4.5, 185.0],
    preview: './assets/renders/C06_ZhixuetangBC_WeaponPlaza.jpg',
    summary:
      '集中陈列歼-6超音速歼击机、59式主战坦克、T-34/85功勋坦克、双联装130毫米舰炮与红旗-2防空导弹等真品退役装备，打造全天候沉浸式国防教育实景课堂。',
    ideology:
      '2027年将迎来中国人民解放军建军100周年与我国第一颗氢弹爆炸成功60周年。红旗-2曾击落高空侦察机捍卫领空，59式坦克撑起人民装甲兵脊梁。走近每一件功勋装备，就是触摸人民军队百年由弱到强、科技强军的青春担当。',
    voiceScript:
      '您现在看到的是沈阳理工大学最具辨识度的室外兵器广场。这里实景陈列着歼-6战机、59式主战坦克、130毫米舰炮与红旗-2防空导弹，是开展建军百年国防教育与强军思政课的天然露天课堂。',
  },
  {
    id: 'zhixuetang',
    order: 5,
    name: '志学堂（综合楼 A/B/C）',
    shortName: '志学堂',
    en: 'ZHIXUETANG ACADEMIC COMPLEX',
    category: 'history',
    tag: '科教兴国 · 育人主阵地',
    anchor: [154.0, 42.0, 161.6],
    camPos: [39, 17, 48],
    camTarget: [94, 10, 92],
    alternate: { label: '看玻璃塔', back: '看弧形正面', camPos: [113, 4.88, 83], camTarget: [76, 12.3, 121] },
    detailViews: [
      { label: '塔楼侧面', camPos: [-38, 2.8, 90], camTarget: [60, 14, 137] },
    ],
    fpvPos: [14.0, 1.75, 108.0],
    fpvLook: [110.0, 14.0, 132.0],
    preview: './assets/renders/R19-hall.jpg',
    summary:
      '气势恢宏的弧形连体教学建筑群，融合标志性玻璃螺旋楼梯塔与暖黄砖石立面，承担全校核心公共课、思政理论课及兵工特色专业教学任务。',
    ideology:
      '围绕科教兴国、人才强国、创新驱动发展战略，志学堂见证了数万名青年学子在此夯实数理基础、研习习近平新时代中国特色社会主义思想，把个人科研志向融入东北全面振兴与国防现代化伟业。',
    voiceScript:
      '眼前宏伟的弧形建筑群便是综合教学楼志学堂。流畅的柱廊与玻璃螺旋塔承载着日常课堂与思政育人主阵地，激励学子博学笃志、挺膺担当。',
  },
  {
    id: 'admin_fountain',
    order: 6,
    name: '党政办公楼 · 红旗喷泉广场',
    shortName: '党政楼·喷泉广场',
    en: 'ADMIN BUILDING & FOUNTAIN PLAZA',
    category: 'culture',
    tag: '党建引领 · 十二瓣花坛',
    anchor: [-382.0, 29.0, -241.9],
    camPos: [-351.0, 16.5, -189.0],
    camTarget: [-382.0, 7.5, -236.0],
    alternate: { label: '看科学会堂', back: '回喷泉广场', camPos: [-391.6, 2.1, -218.4], camTarget: [-404.5, 5.8, -206.5] },
    detailViews: [{ label: '看匾额', camPos: [-397.1, 2.7, -213.9], camTarget: [-405.37, 5.28, -205.63] }],
    fpvPos: [-406.0, 1.75, -195.0],
    fpvLook: [-382.0, 10.0, -242.0],
    preview: './assets/renders/C07_AdminBuilding_FountainPlaza.jpg',
    summary:
      '西区标志性建筑组群，由党政办公楼、黑色空间钢桁架连廊、科学会堂及对称12瓣绿篱红旗喷泉广场共同构成。',
    ideology:
      '坚持党的全面领导是办好中国特色社会主义大学的根本保证。红旗广场上迎风招展的红旗阵与升腾的喷泉水柱，象征学校以新时代立德树人工程为牵引，凝聚全校师生团结奋进的磅礴力量。',
    voiceScript:
      '这里是西区党政办公楼与红旗喷泉广场。标志性的空间钢桁架连廊、同心十二瓣花坛与迎风飘扬的红旗矩阵，展现着学校党建引领高质量发展的昂扬风貌。',
  },
  {
    id: 'qinhu_qinfan',
    order: 7,
    name: '琴湖 · 白色张拉膜「琴帆」',
    shortName: '琴湖·琴帆',
    en: 'QINHU LAKE & QINFAN SAILS',
    category: 'culture',
    tag: '校园美育 · 千帆竞发',
    anchor: [345.0, 13.0, -144.0],
    camPos: [381.0, 4.6, -133.0],
    camTarget: [345.0, 5.5, -144.0],
    fpvPos: [327.0, 1.75, -190.0],
    fpvLook: [346.0, 6.0, -143.0],
    preview: './assets/renders/R18-lake.jpg',
    summary:
      '校园生态与人文景观明珠。湖畔的「琴帆」由中央高耸的白色主帆和两侧低翼相连，倒映在水中，亲水栈道、拱桥与垂柳相映成趣。',
    ideology:
      '「以美育人、以美化人、以美培元」。琴湖与「琴帆」寄托着新时代青年扬帆起航、破浪前行的豪迈志向，也承载着绿色低碳、人与自然和谐共生的生态文明校园理念。',
    voiceScript:
      '来到碧波荡漾的琴湖畔，可以看到白色的琴帆。顺着两侧的拉索往上看，主帆的尖顶就像一根高高的桅杆。这里不仅是最美的校园生态画卷，更寓意着沈理青年千帆竞发、勇立潮头的奋斗姿态。',
  },
  {
    id: 'yifan_hall',
    order: 8,
    name: '艺帆馆（文体中心）',
    shortName: '艺帆馆',
    en: 'YIFAN CULTURAL & SPORTS HALL',
    category: 'culture',
    tag: '文化品牌 · 体育美育',
    anchor: [620.0, 31.0, 12.8],
    camPos: [488.0, 7.1, -3.12],
    camTarget: [522.0, 5.9, -3.12],
    alternate: { label: '仰看钢桁架', back: '看入口全景', camPos: [501, 1.65, -3.12], camTarget: [518, 10.5, -3.12] },
    detailViews: [
      { label: '看主馆幕墙', camPos: [579, 2.1, -40], camTarget: [638, 10.6, -24] },
      { label: '俯瞰屋顶', camPos: [413, 125, 131], camTarget: [605, 9, -2] },
    ],
    fpvPos: [484.0, 1.75, -7.1],
    fpvLook: [565.0, 9.0, 2.0],
    preview: './assets/renders/R22-yifan.jpg',
    summary:
      '现代化地标文体综合场馆，以极具雕塑感的白色流线双曲屋面与宽阔柱廊著称，承接全校文艺汇演、红色舞台剧展演与大型体育赛事。',
    ideology:
      '呼应「一院一品」校园文化建设与校园舞台剧网络化传播要求，艺帆馆将红色经典剧目、青年美育实践与融媒体直播深度融合，让校园文化作品既有思想深度又有青春热度。',
    voiceScript:
      '您面前的现代流线型地标建筑是艺帆馆文体中心。这里常年举办红色主题舞台剧、迎新晚会和青年文体盛会，是展现沈理青春风采与校园文化品牌的重要舞台。',
  },
  {
    id: 'longxiang_stadium',
    order: 9,
    name: '龙翔体育场',
    shortName: '龙翔体育场',
    en: 'LONGXIANG STADIUM',
    category: 'culture',
    tag: '国防体育 · 强健体魄',
    anchor: [381.3, 18.0, 94.9],
    camPos: [272.0, 44.0, 178.0],
    camTarget: [381.3, 4.0, 94.9],
    fpvPos: [318.0, 1.75, 118.0],
    fpvLook: [381.3, 6.0, 94.9],
    preview: './assets/renders/C05_FullCampus_SW_HeroAerial.jpg',
    summary:
      '标准400米塑胶田径场与天然感草坪足球场，配备标志性白色张拉膜主席台看台与四座高杆照明灯塔，也是每年新生军训阅兵的盛大舞台。',
    ideology:
      '文明其精神，野蛮其体魄。每年金秋，数千名新生在此身着迷彩淬炼意志、接受国防教育第一课，把军训场上的纪律意识与强军情怀转化为矢志报国的持久行动力。',
    voiceScript:
      '这里是龙翔体育场。标准红色跑道、白色膜结构看台与四座照明灯塔，每年都见证着军训阅兵的飒爽英姿与青春奔跑的拼搏身影。',
  },
  {
    id: 'south_gate_motto',
    order: 10,
    name: '大南门 · 校训石',
    shortName: '南门·校训石',
    en: 'SOUTH GATE & MOTTO STONE',
    category: 'history',
    tag: '八字校训 · 弘志励学',
    anchor: [0.0, 9.5, 215.4],
    camPos: [0, 1.86, 221.2],
    camTarget: [0, 1.27, 212],
    alternate: { label: '看南门', back: '看校训石', camPos: [0, 4.8, 359], camTarget: [0, 3.76, 323] },
    fpvPos: [0.0, 1.75, 240.0],
    fpvLook: [0.0, 3.0, 210.0],
    preview: './assets/renders/R19-stone.jpg',
    summary:
      '南轴线礼仪空间，波浪形红花岗岩校训石上镌刻着烫金八字校训「弘志励学 德才并蓄」，向南直通双层弧形挑檐大南门。',
    ideology:
      '「弘志励学」意为弘扬报国大志、勤勉精进求学；「德才并蓄」意为立德修身与过硬才干并重。这八字校训正是立德树人根本任务在沈理校园最凝练的表达。',
    voiceScript:
      '沿着校园中轴一路向南，便来到镌刻着弘志励学、德才并蓄八字校训的红花岗岩校训石与大南门。弘志以报国，德才以兼修，指引每一位学子奔赴强国新征程。',
  },
];

// Full campus hero overview camera preset
export const OVERVIEW_CAM = {
  pos: [-395.0, 276.0, 492.0],
  target: [94.0, 10.0, 10.0],
};

// REG_TopDownPlan was rendered at (380, 55, 1580) with a 28 mm lens,
// 36 mm horizontal sensor and a 16:9 frame. Blender +Y is Three.js -Z.
const halfWidth = 1580 * 18 / 28;
const halfHeight = halfWidth * 9 / 16;
export const MINIMAP_BOUNDS = {
  minX: 380 - halfWidth,
  maxX: 380 + halfWidth,
  minZ: -55 - halfHeight,
  maxZ: -55 + halfHeight,
};
