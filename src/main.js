import buildingViews from './scene/buildingViews.json';
import './style.css';
import {
  createIcons, createElement, Map as MapIcon, Footprints, Route, Glasses, Sun, Sunset, Moon,
  Award, MapPin, Settings, Flag, PanelLeftClose, List, ChevronLeft, ChevronRight, ChevronUp,
  ChevronDown, X, SkipBack, SkipForward, Pause, Play, Sparkles, VolumeX, Volume2, Send, Film,
} from 'lucide';

import { LANDMARKS, MINIMAP_BOUNDS } from './data/landmarks.js';
import { QUIZ_QUESTIONS } from './data/knowledgeBase.js';
import { CampusScene } from './scene/CampusScene.js';
import { askAgent, loadAIConfig, saveAIConfig } from './ai/agentEngine.js';

createIcons({ icons: {
  Map: MapIcon, Footprints, Route, Glasses, Sun, Sunset, Moon, Award, MapPin, Settings, Flag,
  PanelLeftClose, List, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, X, SkipBack,
  SkipForward, Pause, Sparkles, VolumeX, Send, Film,
} });

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
function readVisited() {
  try {
    const ids = JSON.parse(localStorage.getItem('sylu_visited_lms') || '[]');
    return new Set(LANDMARKS.filter((lm) => Array.isArray(ids) && ids.includes(lm.id)).map((lm) => lm.id));
  } catch {
    return new Set();
  }
}
const visitedSet = readVisited();
const narrow = matchMedia('(max-width: 960px), (max-height: 540px)');
const leftPanel = document.getElementById('left-panel');
const rightPanel = document.getElementById('right-panel');
const card = document.getElementById('landmark-card');
const btnOpenLeft = document.getElementById('btn-open-left');
const btnOpenRight = document.getElementById('btn-open-right');
let leftView = narrow.matches ? 'closed' : 'list';
let chatOpen = !narrow.matches;
let activeFilter = 'all';
let currentLandmark = null;
let autoSpeakAI = false;
let submittedScore = null;

function persistVisited() {
  try {
    localStorage.setItem('sylu_visited_lms', JSON.stringify([...visitedSet]));
  } catch (_) {}
  document.getElementById('checkin-badge').textContent = `${visitedSet.size}/${LANDMARKS.length}`;
  if (submittedScore !== null) drawCertificate(submittedScore, visitedSet.size);
  const mv = document.getElementById('modal-visited-count');
  if (mv) mv.textContent = String(visitedSet.size);
}

// ---------------------------------------------------------------------------
// Speech Synthesis (Chinese Voice Tour Guide)
// ---------------------------------------------------------------------------
function speakZh(text) {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const clean = text.replace(/[*#`•📌✨🎬🧭🌅🌌☀️🚶🏅]/g, '');
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = 'zh-CN';
  utter.rate = 1.04;
  window.speechSynthesis.speak(utter);
}

// ---------------------------------------------------------------------------
// Initialize 3D Campus Engine
// ---------------------------------------------------------------------------
const loadingOverlay = document.getElementById('loading-overlay');
const loadingBarFill = document.getElementById('loading-bar-fill');
const loadingStatus = document.getElementById('loading-status');
const loadingPercent = document.getElementById('loading-percent');
const loadingTier = document.getElementById('loading-tier');

function showLoadError(message) {
  loadingStatus.textContent = message;
  document.querySelector('.loading-ring').classList.add('hidden');
  document.getElementById('btn-retry').classList.remove('hidden');
}
document.getElementById('btn-retry').onclick = () => location.reload();

let campus;
try {
  campus = new CampusScene({
    onError: showLoadError,
    rootEl: document.getElementById('canvas-root'),
    pinsEl: document.getElementById('pins-layer'),
    minimapCanvas: document.getElementById('minimap-canvas'),
    onProgress: (pct, msg) => {
      const p = Math.max(0, Math.min(100, Math.round(pct)));
      loadingBarFill.style.width = `${p}%`;
      if (loadingPercent) loadingPercent.textContent = `${p}%`;
      loadingStatus.textContent = msg;
    },
    onReady: ({ meshCount, floraCount, perfTier }) => {
      loadingOverlay.classList.add('fade-out');
      setTimeout(() => loadingOverlay.classList.add('hidden'), 600);
      const tierTag = perfTier === 'mobile' ? '移动轻量档' : '桌面高精档';
      document.getElementById('scene-stats').textContent = '单击定位 · 拖动旋转 · 滚轮缩放 · 右键平移';
      document.getElementById('render-info').textContent =
        `${tierTag} · ${meshCount.toLocaleString()} 个网格 · ${floraCount.toLocaleString()} 株植被`;
    },
    onLandmarkFocus: (lm, opts = {}) => {
      currentLandmark = lm;
      renderLandmarkList();
      if (lm) showLandmarkCard(lm);
      if (!opts.fromTour) {
        if (lm && campus.navMode !== 'fpv') {
          leftView = 'detail';
          if (narrow.matches) chatOpen = false;
        } else if (leftView === 'detail') {
          leftView = narrow.matches ? 'closed' : 'list';
        }
      }
      syncPanels();
    },
    onArrive: (lm) => {
      visitedSet.add(lm.id);
      persistVisited();
      renderLandmarkList();
      if (campus.navMode === 'tour' && autoSpeakAI) speakZh(lm.voiceScript);
      if (!document.getElementById('quiz-modal').classList.contains('hidden')) renderStamps();
    },
    onNavModeChange: (mode) => {
      document.querySelectorAll('[data-nav]').forEach((b) => {
        b.classList.toggle('active', b.dataset.nav === mode);
      });
      document.body.dataset.mode = mode;
      document.getElementById('fpv-hud').classList.toggle('hidden', mode !== 'fpv');
      document.getElementById('tour-hud').classList.toggle('hidden', mode !== 'tour');
      document.getElementById('vr-exit-hud').classList.toggle('hidden', mode !== 'vr');
      document.querySelector('.top-bar').classList.toggle('hidden', mode === 'vr');
      document.getElementById('minimap-box').classList.toggle('hidden', mode !== 'orbit');
      updatePauseButton();
      syncPanels();
    },
    onTourCaption: (txt) => {
      document.getElementById('tour-caption').textContent = txt;
    },
  });
} catch (error) {
  showLoadError('无法启动三维场景，请使用支持 WebGL 2 的浏览器并开启硬件加速。');
  throw error;
}

// ---------------------------------------------------------------------------
// Landmark List & Detail Card
// ---------------------------------------------------------------------------
const buildingView = document.getElementById('building-view');
for (const name of Object.keys(buildingViews)) buildingView.add(new Option(name, name));
buildingView.addEventListener('change', () => {
  const view = buildingViews[buildingView.value];
  if (!view) return;
  buildingView.value = '';
  if (narrow.matches) leftView = 'closed';
  campus.inspectBuilding(...view);
});

function renderLandmarkList() {
  const listEl = document.getElementById('landmark-list');
  const filtered = LANDMARKS.filter((l) => activeFilter === 'all' || l.category === activeFilter);
  listEl.innerHTML = '';

  for (const lm of filtered) {
    const btn = document.createElement('button');
    btn.className = 'lm-item';
    if (visitedSet.has(lm.id)) btn.classList.add('visited');
    if (currentLandmark && currentLandmark.id === lm.id) btn.classList.add('active');
    btn.innerHTML = `
      <span class="lm-badge">${visitedSet.has(lm.id) ? '✓' : lm.order}</span>
      <div class="lm-info">
        <div class="lm-name">${lm.name}</div>
        <div class="lm-tag">${lm.tag}</div>
      </div>
    `;
    btn.title = lm.name;
    btn.addEventListener('click', () => campus.focusLandmark(lm.id));
    listEl.appendChild(btn);
  }
}

const angleButton = document.getElementById('lc-angle');
angleButton.onclick = () => {
  if (!currentLandmark?.alternate) return;
  const lm = currentLandmark;
  const views = [lm, lm.alternate, ...(lm.detailViews ?? [])];
  const next = (Number(angleButton.dataset.index) + 1) % views.length;
  campus.focusAlternate(lm, views[next]);
  angleButton.dataset.index = String(next);
  angleButton.setAttribute('aria-pressed', String(next !== 0));
  angleButton.textContent = views[next + 1]?.label ?? lm.alternate.back;
};

function showLandmarkCard(lm) {
  angleButton.dataset.index = '0';
  angleButton.hidden = !lm.alternate;
  angleButton.setAttribute('aria-pressed', 'false');
  angleButton.textContent = lm.alternate?.label ?? '';
  card.querySelector('.lc-body').scrollTop = 0;
  document.getElementById('lc-index').textContent = `${lm.order} / ${LANDMARKS.length}`;
  document.getElementById('lc-img').src = lm.id === 'north_gate' && campus.welcomeParts?.[0]?.visible
    ? './assets/renders/R18-welcome-gate.jpg' : lm.preview;
  document.getElementById('lc-welcome').hidden = lm.id !== 'north_gate' || !campus.welcomeParts?.length;
  document.getElementById('lc-tag').textContent = lm.tag;
  document.getElementById('lc-title').textContent = lm.name;
  document.getElementById('lc-en').textContent = lm.en;
  document.getElementById('lc-summary').textContent = lm.summary;
  document.getElementById('lc-ideology').textContent = lm.ideology;
}

function stepLandmark(step) {
  const route = LANDMARKS.filter(l => activeFilter === 'all' || l.category === activeFilter);
  const i = route.indexOf(currentLandmark);
  const next = i === -1 ? 0 : (i + route.length + step) % route.length;
  campus.focusLandmark(route[next].id);
}
document.getElementById('lc-welcome').onclick = (event) => {
  const btn = event.currentTarget;
  const enabled = btn.getAttribute('aria-pressed') !== 'true';
  campus.setWelcomeScene(enabled);
  document.getElementById('lc-img').src = enabled ? './assets/renders/R18-welcome-gate.jpg' : currentLandmark.preview;
  btn.setAttribute('aria-pressed', String(enabled));
  btn.textContent = enabled ? '恢复日常' : '2026 迎新';
};
document.getElementById('lc-prev').onclick = () => stepLandmark(-1);
document.getElementById('lc-next').onclick = () => stepLandmark(1);
document.getElementById('lc-back').onclick = () => showLeft('list');
document.getElementById('lc-close').onclick = () => showLeft('closed');

document.getElementById('lc-btn-tts').addEventListener('click', () => {
  if (currentLandmark) speakZh(`${currentLandmark.voiceScript} ${currentLandmark.ideology}`);
});

document.getElementById('lc-btn-ask').addEventListener('click', () => {
  if (!currentLandmark) return;
  openRightPanel();
  sendChatQuery(`请深入介绍「${currentLandmark.name}」的校史背景和兵工思政内涵`, { navigate: false });
});

document.getElementById('lc-btn-fpv').addEventListener('click', () => {
  if (currentLandmark) campus.dropToFpvAtLandmark(currentLandmark.id);
});

// Filter chips
document.querySelectorAll('.chip[data-filter]').forEach((chip) => {
  chip.addEventListener('click', () => {
    activeFilter = chip.dataset.filter;
    document.querySelectorAll('.chip[data-filter]').forEach((c) => c.classList.toggle('active', c === chip));
    renderLandmarkList();
  });
});

// ---------------------------------------------------------------------------
// Top Bar Controls
// ---------------------------------------------------------------------------
document.querySelectorAll('[data-nav]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.nav;
    if (mode === 'orbit') {
      campus.flyToOverview();
    } else {
      campus.setNavMode(mode);
    }
  });
});

document.querySelectorAll('[data-tod]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setTimeOfDayUI(btn.dataset.tod);
  });
});

function setTimeOfDayUI(mode) {
  campus.setTimeOfDay(mode);
  document.querySelectorAll('[data-tod]').forEach((b) => b.classList.toggle('active', b.dataset.tod === mode));
}

document.getElementById('btn-toggle-pins').addEventListener('click', (e) => {
  const next = !campus.pinsVisible;
  campus.setPinsVisible(next);
  e.currentTarget.classList.toggle('active', next);
});
document.getElementById('btn-toggle-pins').classList.add('active');

document.getElementById('btn-stop-tour').addEventListener('click', () => campus.setNavMode('orbit'));
document.getElementById('btn-exit-vr').addEventListener('click', () => campus.setNavMode('orbit'));

function syncPanels() {
  const immersive = campus.navMode !== 'orbit';
  const showDetail = !immersive && leftView === 'detail' && !!currentLandmark;
  const compactViewport = narrow.matches || window.innerHeight <= 680;
  leftPanel.classList.toggle('hidden', immersive || leftView !== 'list');
  card.classList.toggle('hidden', !showDetail);
  rightPanel.classList.toggle('hidden', immersive || !chatOpen);
  btnOpenLeft.classList.toggle('hidden', immersive || leftView !== 'closed' || (narrow.matches && chatOpen));
  btnOpenRight.classList.toggle('hidden', immersive || chatOpen || (narrow.matches && leftView === 'list'));
  // Never allow minimap to overlap landmark detail action buttons on compact/narrow screens!
  const minimapEl = document.getElementById('minimap-box');
  if (minimapEl) {
    minimapEl.classList.toggle('hidden', immersive || (showDetail && compactViewport));
  }
  campus.uiDirty = true;
}

function showLeft(view) {
  leftView = view;
  if (narrow.matches && view !== 'closed') chatOpen = false;
  syncPanels();
}
function openRightPanel() {
  chatOpen = true;
  if (narrow.matches) leftView = 'closed';
  syncPanels();
  const last = chatMessagesEl.lastElementChild;
  if (last) chatMessagesEl.scrollTop = last.offsetTop - chatMessagesEl.offsetTop;
}
narrow.addEventListener('change', () => {
  chatOpen = !narrow.matches;
  if (leftView === 'detail' && currentLandmark) showLeft('detail');
  else showLeft(narrow.matches ? 'closed' : 'list');
});
window.addEventListener('resize', () => syncPanels());
document.getElementById('btn-collapse-left').onclick = () => showLeft('closed');
btnOpenLeft.onclick = () => showLeft('list');
document.getElementById('btn-collapse-right').onclick = () => {
  chatOpen = false;
  syncPanels();
};
btnOpenRight.onclick = openRightPanel;

function updatePauseButton() {
  const btn = document.getElementById('tour-pause');
  btn.title = campus.tourPaused ? '继续巡礼' : '暂停巡礼';
  btn.replaceChildren(createElement(campus.tourPaused ? Play : Pause));
}
document.getElementById('tour-pause').onclick = () => {
  campus.tourPaused = !campus.tourPaused;
  updatePauseButton();
};
for (const [direction, step] of [['prev', -1], ['next', 1]]) {
  document.getElementById('tour-' + direction).onclick = () => {
    campus.skipTour(step);
    updatePauseButton();
  };
}
document.getElementById('btn-stop-walk').onclick = () => campus.setNavMode('orbit');
for (const button of document.querySelectorAll('[data-walk]')) {
  button.onpointerdown = (event) => {
    button.setPointerCapture(event.pointerId);
    campus.keys.add(button.dataset.walk);
  };
  button.onlostpointercapture = () => campus.keys.delete(button.dataset.walk);
}

// Minimap click-to-fly
document.getElementById('minimap-canvas').addEventListener('click', (e) => {
  const rect = e.currentTarget.getBoundingClientRect();
  const u = (e.clientX - rect.left) / rect.width;
  const v = (e.clientY - rect.top) / rect.height;
  const wx = MINIMAP_BOUNDS.minX + u * (MINIMAP_BOUNDS.maxX - MINIMAP_BOUNDS.minX);
  const wz = MINIMAP_BOUNDS.minZ + v * (MINIMAP_BOUNDS.maxZ - MINIMAP_BOUNDS.minZ);

  // Snap to nearby landmark if within 58m
  let nearest = null;
  let bestD = 58;
  for (const lm of LANDMARKS) {
    const d = Math.hypot(lm.anchor[0] - wx, lm.anchor[2] - wz);
    if (d < bestD) {
      bestD = d;
      nearest = lm;
    }
  }
  if (nearest) {
    campus.focusLandmark(nearest.id);
  } else {
    campus.flyToWorldPoint(wx, wz);
  }
});

// ---------------------------------------------------------------------------
// AI Agent Chat Panel
// ---------------------------------------------------------------------------
const chatMessagesEl = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');

function formatSimpleMarkdown(md) {
  return md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br/>');
}

function appendMessage(role, text, { actions = [], sources = [] } = {}) {
  const wrap = document.createElement('div');
  wrap.className = `msg ${role}`;

  if (role === 'assistant' && actions.length > 0) {
    const actRow = document.createElement('div');
    actRow.className = 'msg-actions-row';
    for (const a of actions) {
      const sp = document.createElement('span');
      sp.className = 'msg-action-badge';
      sp.textContent = a.label;
      actRow.appendChild(sp);
    }
    wrap.appendChild(actRow);
  }

  const body = document.createElement('div');
  body.innerHTML = formatSimpleMarkdown(text);
  wrap.appendChild(body);

  if (role === 'assistant') {
    const foot = document.createElement('div');
    foot.className = 'msg-sources';
    const srcSpan = document.createElement('span');
    srcSpan.textContent = sources.length ? `📚 依据：${sources[0]}` : '🤖 沈理小兵 · 空间导览';
    const spkBtn = document.createElement('button');
    spkBtn.className = 'msg-speak-btn';
    spkBtn.textContent = '🔊 播报';
    spkBtn.addEventListener('click', () => speakZh(text));
    foot.appendChild(srcSpan);
    foot.appendChild(spkBtn);
    wrap.appendChild(foot);
  }

  chatMessagesEl.appendChild(wrap);
  if (role === 'assistant') {
    chatMessagesEl.scrollTop = wrap.offsetTop - chatMessagesEl.offsetTop;
  } else {
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
  }
}

function executeSpatialActions(actions) {
  for (const act of actions) {
    if (act.type === 'setTimeOfDay') {
      setTimeOfDayUI(act.value);
    } else if (act.type === 'flyTo') {
      campus.focusLandmark(act.landmarkId);
    } else if (act.type === 'startTour') {
      campus.setNavMode('tour');
    } else if (act.type === 'setNavMode') {
      campus.setNavMode(act.value);
    } else if (act.type === 'overview') {
      campus.flyToOverview();
    } else if (act.type === 'openQuiz') {
      openQuizModal();
    }
  }
}

async function sendChatQuery(q, { navigate = true } = {}) {
  const trimmed = (q || '').trim();
  if (!trimmed) return;
  welcome.remove();
  appendMessage('user', trimmed);
  chatInput.value = '';

  const thinking = document.createElement('div');
  thinking.className = 'msg assistant';
  thinking.textContent = '正在检索兵工思政知识库并联动三维镜头...';
  chatMessagesEl.appendChild(thinking);
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;

  const res = await askAgent(trimmed, currentLandmark?.id || null, { navigate });
  thinking.remove();

  if (narrow.matches && res.actions.some(a => a.type !== 'openQuiz')) {
    chatInput.blur();
    chatOpen = false;
    syncPanels();
  }
  executeSpatialActions(res.actions);
  appendMessage('assistant', res.replyText, { actions: res.actions, sources: res.sources });
  if (autoSpeakAI) {
    speakZh(res.replyText);
  }
}

chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  sendChatQuery(chatInput.value);
});

document.querySelectorAll('.q-chip').forEach((btn) => {
  btn.addEventListener('click', () => sendChatQuery(btn.dataset.q));
});

document.getElementById('btn-ai-tts-toggle').addEventListener('click', (e) => {
  autoSpeakAI = !autoSpeakAI;
  e.currentTarget.replaceChildren(createElement(autoSpeakAI ? Volume2 : VolumeX));
  e.currentTarget.setAttribute('aria-pressed', String(autoSpeakAI));
  if (!autoSpeakAI && 'speechSynthesis' in window) window.speechSynthesis.cancel();
});

const welcome = document.createElement('div');
welcome.className = 'welcome';
welcome.textContent = '想去哪儿看看？选一条路线，或问我一个关于沈理的故事。';
chatMessagesEl.appendChild(welcome);

// ---------------------------------------------------------------------------
// Check-in & Quiz + Downloadable PNG Certificate Modal
// ---------------------------------------------------------------------------
function openQuizModal() {
  renderStamps();
  if (!document.getElementById('quiz-container').childElementCount) renderQuiz();
  document.getElementById('quiz-modal').classList.remove('hidden');
}

function renderStamps() {
  const grid = document.getElementById('stamp-grid');
  document.getElementById('modal-visited-count').textContent = String(visitedSet.size);
  grid.innerHTML = '';
  for (const lm of LANDMARKS) {
    const done = visitedSet.has(lm.id);
    const div = document.createElement('div');
    div.className = `stamp-cell ${done ? 'done' : ''}`;
    div.innerHTML = `<div class="stamp-icon">${done ? '🎖️' : '📍'}</div><div>${lm.shortName}</div>`;
    grid.appendChild(div);
  }
}

function renderQuiz() {
  const box = document.getElementById('quiz-container');
  box.innerHTML = '';
  QUIZ_QUESTIONS.forEach((item, qi) => {
    const qDiv = document.createElement('div');
    qDiv.className = 'quiz-q';
    qDiv.innerHTML = `<div class="quiz-q-title">${item.q}</div>`;
    item.options.forEach((opt, oi) => {
      const lbl = document.createElement('label');
      lbl.className = 'quiz-opt';
      lbl.innerHTML = `<input type="radio" name="q_${qi}" value="${oi}" /> ${opt}`;
      qDiv.appendChild(lbl);
    });
    const exp = document.createElement('div');
    exp.className = 'quiz-explain hidden';
    exp.id = `q_exp_${qi}`;
    exp.textContent = `解析：${item.explain}`;
    qDiv.appendChild(exp);
    box.appendChild(qDiv);
  });
}

document.getElementById('btn-quiz').addEventListener('click', openQuizModal);

document.getElementById('btn-mark-all-demo').addEventListener('click', () => {
  LANDMARKS.forEach((l) => visitedSet.add(l.id));
  persistVisited();
  renderLandmarkList();
  renderStamps();
});

document.getElementById('btn-submit-quiz').addEventListener('click', () => {
  const missing = QUIZ_QUESTIONS.findIndex((_, i) => !document.querySelector(`input[name="q_${i}"]:checked`));
  if (missing !== -1) {
    document.getElementById('quiz-score-pill').textContent = `请完成第 ${missing + 1} 题`;
    document.querySelector(`input[name="q_${missing}"]`).focus();
    return;
  }
  let correct = 0;
  QUIZ_QUESTIONS.forEach((item, qi) => {
    const checked = document.querySelector(`input[name="q_${qi}"]:checked`);
    const expEl = document.getElementById(`q_exp_${qi}`);
    expEl.classList.remove('hidden');
    if (checked && Number(checked.value) === item.answer) {
      correct++;
      expEl.style.color = '#7df0a5';
    } else {
      expEl.style.color = '#ff9c9c';
    }
  });
  const score = Math.round((correct / QUIZ_QUESTIONS.length) * 100);
  document.getElementById('quiz-score-pill').textContent = `得分：${score} 分 (${correct}/${QUIZ_QUESTIONS.length})`;
  submittedScore = score;
  drawCertificate(score, visitedSet.size);
  document.getElementById('cert-preview-wrap').classList.remove('hidden');
  document.getElementById('btn-download-cert').classList.remove('hidden');
});

document.getElementById('quiz-container').addEventListener('change', () => {
  submittedScore = null;
  document.getElementById('quiz-score-pill').textContent = '待提交';
  document.getElementById('cert-preview-wrap').classList.add('hidden');
  document.getElementById('btn-download-cert').classList.add('hidden');
  document.querySelectorAll('.quiz-explain').forEach(el => el.classList.add('hidden'));
});

function drawCertificate(score, stamps) {
  const canvas = document.getElementById('cert-canvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // Deep ceremonial navy + gold certificate frame
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0f1d34');
  bg.addColorStop(1, '#1b1018');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = '#e7b952';
  ctx.lineWidth = 6;
  ctx.strokeRect(20, 20, W - 40, H - 40);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(32, 32, W - 64, H - 64);

  // Top crimson ribbon
  ctx.fillStyle = '#c8222a';
  ctx.fillRect(280, 48, 340, 34);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('沈阳理工大学 · 2027 网络思政精品建设项目', W / 2, 70);

  ctx.fillStyle = '#f5d27a';
  ctx.font = 'bold 34px serif';
  ctx.fillText('数字孪生兵工思政云研学电子证书', W / 2, 145);

  ctx.fillStyle = '#e8f0fa';
  ctx.font = '19px sans-serif';
  ctx.fillText(`浑南校区数字孪生漫游记录（已点亮 ${stamps}/${LANDMARKS.length} 处地标）`, W / 2, 225);
  ctx.fillText(`「建军百年 · 氢弹60周年 · 兵工校史」研学答题成绩　${score} 分`, W / 2, 268);

  ctx.fillStyle = '#a7bedb';
  ctx.font = 'italic 17px serif';
  ctx.fillText('“爱国奉献 · 自强不息 · 求真务实 · 追求卓越” —— 弘志励学 德才并蓄', W / 2, 342);

  // Digital stamp seal
  ctx.save();
  ctx.translate(W - 155, H - 125);
  ctx.strokeStyle = 'rgba(220, 45, 55, 0.88)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(220, 45, 55, 0.9)';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('兵工思政', 0, -8);
  ctx.fillText('云研学印', 0, 14);
  ctx.font = '11px sans-serif';
  ctx.fillText('SYLU 2027', 0, 34);
  ctx.restore();

  ctx.fillStyle = '#90a6c4';
  ctx.font = '14px sans-serif';
  ctx.textAlign = 'left';
  const today = new Date().toLocaleDateString('sv-SE');
  ctx.fillText(`颁发日期：${today}`, 66, H - 72);
  ctx.fillText('数智创新体验平台：1:1 数字孪生兵工校园与 AI 导览系统', 66, H - 48);
}

document.getElementById('btn-download-cert').addEventListener('click', () => {
  const url = document.getElementById('cert-canvas').toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = '沈阳理工大学_2027兵工思政云研学证书.png';
  a.click();
});

// ---------------------------------------------------------------------------
// Settings Modal (Offline RAG vs Online LLM API + Graphics toggles)
// ---------------------------------------------------------------------------
const cfgModeEl = document.getElementById('cfg-ai-mode');
const apiFieldsEl = document.getElementById('api-config-fields');
const cfgUrlEl = document.getElementById('cfg-api-url');
const cfgKeyEl = document.getElementById('cfg-api-key');
const cfgModelEl = document.getElementById('cfg-api-model');
const cfgQualityEl = document.getElementById('cfg-quality');

function refreshSettingsUI() {
  const cfg = loadAIConfig();
  cfgModeEl.value = cfg.mode || 'offline';
  cfgUrlEl.value = cfg.apiUrl || '';
  cfgKeyEl.value = cfg.apiKey || '';
  cfgModelEl.value = cfg.model || 'deepseek-chat';
  apiFieldsEl.classList.toggle('hidden', cfgModeEl.value !== 'api');

  const stEl = document.getElementById('ai-engine-status');
  const dot = document.createElement('span');
  dot.className = 'status-dot';
  stEl.replaceChildren(dot, cfg.mode === 'api' && cfg.apiKey && cfg.apiUrl
    ? `已配置 ${cfg.model}` : '本地知识库已就绪');
  if (cfgQualityEl) cfgQualityEl.value = campus.qualityPreset || 'balanced';
  document.getElementById('cfg-show-flora').checked = campus.floraGroup.visible;
  document.getElementById('cfg-shadows').checked = campus.renderer.shadowMap.enabled;
  document.getElementById('cfg-auto-rotate').checked = campus.autoRotate;
}

cfgModeEl.addEventListener('change', () => {
  apiFieldsEl.classList.toggle('hidden', cfgModeEl.value !== 'api');
});

document.getElementById('btn-settings').addEventListener('click', () => {
  refreshSettingsUI();
  document.getElementById('settings-modal').classList.remove('hidden');
});

document.getElementById('btn-save-settings').addEventListener('click', () => {
  saveAIConfig({
    mode: cfgModeEl.value,
    apiUrl: cfgUrlEl.value.trim(),
    apiKey: cfgKeyEl.value.trim(),
    model: cfgModelEl.value.trim() || 'deepseek-chat',
  });
  if (cfgQualityEl) campus.setQualityPreset(cfgQualityEl.value);
  campus.setFloraVisible(document.getElementById('cfg-show-flora').checked);
  campus.setShadowsEnabled(document.getElementById('cfg-shadows').checked);
  campus.setAutoRotate(document.getElementById('cfg-auto-rotate').checked);
  refreshSettingsUI();
  document.getElementById('settings-modal').classList.add('hidden');
});

// Close modal buttons
document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.close).classList.add('hidden');
  });
});

// Init UI
if (loadingTier) {
  loadingTier.textContent = campus.perfTier === 'mobile' ? '移动轻量档' : '桌面高精档';
}
syncPanels();
persistVisited();
renderLandmarkList();
refreshSettingsUI();
