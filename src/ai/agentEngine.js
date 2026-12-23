/**
 * 沈阳理工大学「沈理小兵」AI 兵工思政导览智能体引擎
 * 支持双模式：
 *  1. 离线内置语义 RAG + 空间意图联动（零配置断网可用，评审现场 100% 稳定）
 *  2. 在线 OpenAI 兼容大模型 API（自动注入检索到的校史思政 RAG 上下文 + 3D 空间动作指令解析）
 */

import { LANDMARKS } from '../data/landmarks.js';
import { KNOWLEDGE_DOCS } from '../data/knowledgeBase.js';

const LANDMARK_SYNONYMS = {
  north_gate: ['北大门', '大北门', '北门', '校门', '东北军工', '沈阳工业学院', '校史碑', '双碑'],
  shuanghui_stele: ['双徽', '曜志碑', '校徽碑', '兵工精神碑'],
  library_museum: ['图书馆', '兵器博物馆', '兵器馆', '校史馆', '歼-5', '歼5', 'j5', 'j-5', '穹顶'],
  weapon_plaza: ['兵器广场', '室外兵器', '歼-6', '歼6', 'j6', '坦克', '59式', 't34', 't-34', '舰炮', '130', '红旗-2', '红旗2', '导弹', '重器', '武器'],
  zhixuetang: ['志学堂', '综合楼', '教学楼', '螺旋楼梯'],
  admin_fountain: ['党政', '办公楼', '行政楼', '科学会堂', '喷泉', '红旗广场', '十二瓣'],
  qinhu_qinfan: ['琴湖', '琴帆', '风帆', '湖', '栈道'],
  yifan_hall: ['艺帆馆', '艺帆', '文体中心', '体育馆', '舞台剧'],
  longxiang_stadium: ['龙翔', '体育场', '操场', '足球场', '跑道', '军训'],
  south_gate_motto: ['南门', '南大门', '大南门', '校训石', '校训', '弘志励学', '德才并蓄'],
};

function tokenize(text) {
  return (text || '').toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9\-]/g, ' ');
}

export function retrieveKnowledge(query, topK = 3) {
  const q = tokenize(query);
  const scored = KNOWLEDGE_DOCS.map((doc) => {
    let score = 0;
    for (const kw of doc.keywords) {
      const kl = kw.toLowerCase();
      if (q.includes(kl)) {
        score += 4 + kl.length * 0.6;
      }
    }
    // Partial character bigram match for broader Chinese recall
    const cleanQ = q.replace(/\s+/g, '');
    for (let i = 0; i < cleanQ.length - 1; i++) {
      const bg = cleanQ.slice(i, i + 2);
      if (doc.title.includes(bg)) score += 1.5;
      else if (doc.content.includes(bg)) score += 0.35;
    }
    return { doc, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.filter((s) => s.score > 1.2).slice(0, topK).map((s) => s.doc);
}

/**
 * Parse spatial & scene control intents from natural language query
 */
export function detectSpatialActions(query) {
  const q = query.toLowerCase();
  const actions = [];

  // 1. Time-of-day switching
  if (/(黄昏|日落|傍晚|夕阳|金晖)/.test(q)) {
    actions.push({ type: 'setTimeOfDay', value: 'sunset', label: '🌅 已切换至金色黄昏天光' });
  } else if (/(夜景|晚上|夜晚|夜游|灯光|黑夜)/.test(q)) {
    actions.push({ type: 'setTimeOfDay', value: 'night', label: '🌌 已切换至璀璨校园夜景' });
  } else if (/(白天|晴天|晴空|正午|上午)/.test(q)) {
    actions.push({ type: 'setTimeOfDay', value: 'day', label: '☀️ 已切换至晴朗沈阳蓝天' });
  }

  // 2. Navigation / special mode triggers
  if (/(自动巡礼|思政巡礼|一键巡礼|自动导览|全校漫游|开始巡礼)/.test(q)) {
    actions.push({ type: 'startTour', label: '🎬 已启动全校兵工思政自动巡礼' });
    return actions;
  }
  if (/(第一人称|漫步|走进去|步行|走路)/.test(q)) {
    actions.push({ type: 'setNavMode', value: 'fpv', label: '🚶 已切换第一人称步行视角' });
  } else if (/(鸟瞰|全景|总览|俯瞰|全貌|飞高)/.test(q)) {
    actions.push({ type: 'overview', label: '🛸 已拉升至全校 1:1 鸟瞰总览' });
  } else if (/(vr|双目|虚拟现实|立体)/.test(q) && /(开启|进入|打开|切换|体验)/.test(q)) {
    actions.push({ type: 'setNavMode', value: 'vr', label: '🥽 已开启 VR 双目立体体验模式' });
  } else if (/(打卡|答题|闯关|证书|测验)/.test(q)) {
    actions.push({ type: 'openQuiz', label: '🏅 已打开兵工思政云研学打卡闯关' });
  }

  // 3. Landmark navigation detection (favor qinhu_qinfan when both Qinhu & Yifan are mentioned)
  let matchedLandmarkId = null;
  if (q.includes('琴湖') && q.includes('艺帆')) {
    matchedLandmarkId = 'qinhu_qinfan';
  } else {
    let bestHitScore = 0;
    for (const [lid, syns] of Object.entries(LANDMARK_SYNONYMS)) {
      let sc = 0;
      for (const s of syns) {
        if (q.includes(s.toLowerCase())) sc += s.length;
      }
      if (sc > bestHitScore) {
        bestHitScore = sc;
        matchedLandmarkId = lid;
      }
    }
  }
  if (matchedLandmarkId) {
    const lm = LANDMARKS.find((l) => l.id === matchedLandmarkId);
    if (lm) {
      actions.push({
        type: 'flyTo',
        landmarkId: matchedLandmarkId,
        label: `🧭 已联动镜头飞抵：${lm.name}`,
      });
    }
  }
  return actions;
}

export function loadAIConfig() {
  try {
    const raw = localStorage.getItem('sylu_web3d_ai_cfg');
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return {
    mode: 'offline',
    apiUrl: 'https://api.deepseek.com/v1/chat/completions',
    apiKey: '',
    model: 'deepseek-chat',
  };
}

export function saveAIConfig(cfg) {
  try {
    localStorage.setItem('sylu_web3d_ai_cfg', JSON.stringify(cfg));
  } catch (_) {}
}

/**
 * Main AI Agent query entrypoint
 * Returns { replyText, actions, sources, usedMode }
 */
export async function askAgent(query, activeLandmarkId = null, { navigate = true } = {}) {
  const cfg = loadAIConfig();
  const docs = retrieveKnowledge(query, 3);
  const actions = navigate ? detectSpatialActions(query) : [];
  const target = actions.find(action => action.type === 'flyTo');
  if (target && !docs.length) {
    const doc = KNOWLEDGE_DOCS.find(item => item.landmarkId === target.landmarkId);
    if (doc) docs.push(doc);
  }

  // If no explicit landmark in query, infer from top knowledge doc when user says "带我去/看看"
  if (navigate && !actions.some((a) => a.type === 'flyTo' || a.type === 'startTour' || a.type === 'overview')) {
    if (/(带我去|看看|去哪|在哪|导航|飞到|展示)/.test(query) && docs[0]?.landmarkId) {
      const lm = LANDMARKS.find((l) => l.id === docs[0].landmarkId);
      if (lm) {
        actions.push({
          type: 'flyTo',
          landmarkId: lm.id,
          label: `🧭 已联动镜头飞抵：${lm.name}`,
        });
      }
    }
  }

  // Online LLM API mode (if configured)
  if (cfg.mode === 'api' && cfg.apiUrl && cfg.apiKey) {
    try {
      const ragContext = docs.length
        ? docs.map((d, i) => `[资料${i + 1}: ${d.title}]\n${d.content}`).join('\n\n')
        : '（结合沈阳理工大学兵工特色、1948建校校史、爱国奉献/自强不息/求真务实/追求卓越兵工精神与2027建军百年、氢弹60周年作答）';
      const activeLm = LANDMARKS.find((l) => l.id === activeLandmarkId);

      const sysPrompt =
        `你是「沈理小兵」，沈阳理工大学 2027 年度网络思政精品建设项目（数智创新类）1:1 数字孪生兵工校园的 AI 思政导览员。\n` +
        `当前用户所在视角地标：${activeLm ? activeLm.name : '浑南校区全景鸟瞰'}。\n` +
        `请严格依据以下检索到的官方校史与思政知识库作答，政治导向正确、表达亲切有感染力、条理清晰，控制在 180-280 字以内：\n\n` +
        ragContext;

      const resp = await fetch(cfg.apiUrl, {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cfg.apiKey}`,
        },
        body: JSON.stringify({
          model: cfg.model || 'deepseek-chat',
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: query },
          ],
          temperature: 0.6,
          max_tokens: 550,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            replyText: text,
            actions,
            sources: docs.map((d) => d.title),
            usedMode: 'api',
          };
        }
      }
    } catch (err) {
      console.warn('Online LLM API failed, falling back to offline RAG:', err);
    }
  }

  // Offline Semantic RAG Response Composer (Rich, accurate, zero-latency)
  const flyAct = actions.find((a) => a.type === 'flyTo');
  const tourAct = actions.find((a) => a.type === 'startTour');
  const todAct = actions.find((a) => a.type === 'setTimeOfDay');

  if (tourAct) {
    return {
      replyText:
        '好的！已为您启动 **「沈阳理工大学兵工思政云巡礼」** 🎬\n\n' +
        '我将驾驶虚拟镜头，带您从 **北大门校史双碑（1948）** 出发，依次探访 **双徽曜志碑、圆形图书馆与歼-5战机、室外兵器广场、志学堂、党政楼红旗喷泉广场、琴湖琴帆、艺帆馆、龙翔体育场**，最后抵达 **大南门校训石**，全程为您讲述校园地标里的强国故事！随时点击下方「结束巡礼」即可自由漫游。',
      actions,
      sources: ['全校十大兵工思政地标导览路线'],
      usedMode: 'offline',
    };
  }

  if (docs.length > 0) {
    const primary = docs[0];
    let text = `**【${primary.title}】**\n\n${primary.content}`;
    if (docs.length > 1 && docs[1].id !== primary.id) {
      text += `\n\n📌 **延伸联结 · ${docs[1].title}**：\n${docs[1].content.split('\n')[0]}`;
    }
    if (flyAct) {
      const lm = LANDMARKS.find((l) => l.id === flyAct.landmarkId);
      if (lm) {
        text += `\n\n✨ 我已将三维视角平滑飞抵 **${lm.name}**，您可拖动画面 360° 观察，也可以在地标详情中收听讲解或进入漫步模式。`;
      }
    }
    return {
      replyText: text,
      actions,
      sources: docs.map((d) => d.title),
      usedMode: 'offline',
    };
  }

  if (todAct || actions.length > 0) {
    return {
      replyText:
        '指令已执行完毕！您可以继续对我说：\n' +
        '• 「带我去室外兵器广场看 59 式坦克和红旗-2」\n' +
        '• 「讲讲氢弹爆炸 60 周年与兵工精神的联系」\n' +
        '• 「带我去北大门看看东北军工专门学校石碑」\n' +
        '• 「打开第一人称漫步」或「打开思政打卡闯关」',
      actions,
      sources: [],
      usedMode: 'offline',
    };
  }

  // Friendly fallback
  return {
    replyText:
      '您好！我是沈阳理工大学数字孪生校园 AI 思政导览员 **「沈理小兵」** 🎖️\n\n' +
      '我可以为您讲解 **1948 建校校史、十六字兵工精神、十大校园红色地标、歼-5/歼-6/59式坦克/红旗-2装备档案**，以及 **2027 年建军 100 周年、我国第一颗氢弹爆炸成功 60 周年** 专题思政课，还能直接控制三维镜头带您飞遍浑南校区！\n\n' +
      '试试点击上方快捷问题，或直接告诉我您想去哪栋建筑看看吧～',
    actions,
    sources: [],
    usedMode: 'offline',
  };
}
