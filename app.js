/* 云动项目管理助手 · 前端逻辑（无框架，离线可用） */
'use strict';

const S = {
  db: null,
  tpl: [],
  view: 'dashboard',
  projectId: null,
  partId: null,
  filters: { dept: '', status: '', q: '' },
  q: '',
  showReal: true,
  vault: { projects: {}, parts: {}, customers: {}, suppliers: {}, people: {} },
  vaultStatus: {},
  custSel: [],
  quality: null,
  recent: [],
  info: {},
  newsRange: "day",
  projTab: "overview",
  dvStage: "all",
  dvView: "list",
  dvSel: null,
  gateSel: undefined,
  gateStatus: "all",
  gateCat: "",
  gateRisk: false,
  gateQ: "",
  gateDrawer: null,
  mask: true,
  pendingSor: null,
  reportProject: '',
  reportStart: '',
  reportEnd: '',
  saveTimer: null,
  prevView: 'dashboard',
};

const STATUS_CN = { done: '已完成', doing: '进行中', warn: '临期', overdue: '逾期', todo: '未开始' };
const MS_CN = { done: '已达成', doing: '进行中', warn: '临期', overdue: '逾期', todo: '未开始', gap: '有缺口', unknown: '待确认' };
const MS_TYPE_CN = { kickoff: '启动', sample: '样件', test: '试验', gate: '门禁', cert: '认证', sop: '量产', sw: '软件' };
const STATUS_COLOR = {
  done: ['#dcfce7', '#15803d', '✓'],
  doing: ['#dbeafe', '#1d4ed8', '进'],
  warn: ['#fef3c7', '#b45309', '临'],
  overdue: ['#fee2e2', '#b91c1c', '逾'],
  todo: ['#f1f5f9', '#64748b', '未'],
};

/* ------------------------------------------------ 工具 */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function fetchJSON(url, ms = 8000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

function todayISO() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}
function dnum(iso) {
  if (!iso) return null;
  const t = new Date(iso.slice(0, 10) + 'T00:00:00').getTime();
  return Number.isNaN(t) ? null : Math.floor(t / 86400000);
}
function fmt(iso) {
  if (!iso) return '—';
  return iso.slice(0, 10);
}
function maskCode(s) {
  if (!S.mask) return String(s ?? '');
  return String(s ?? '').replace(/\b([A-Z]{1,4})-(\d)(\d{2,})\b/g, (m, a, b, c) => `${a}-${b}${'•'.repeat(Math.min(c.length, 3))}`);
}
function codeOut(s) { return esc(maskCode(s)); }

/* 真名替换：只在渲染后的文本节点上做，不碰 id / 属性 */
function applyRealNames(root) {
  if (!S.showReal || !root) return;
  const map = Object.assign({}, S.vault.projects, S.vault.parts, S.vault.customers,
    S.vault.people, S.vault.suppliers);
  const keys = Object.keys(map).sort((a, b) => b.length - a.length);
  if (!keys.length) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    let t = node.nodeValue;
    for (const k of keys) {
            if (t.indexOf(k) !== -1) t = t.split(k).join(map[k]);
    }
    if (t !== node.nodeValue) node.nodeValue = t;
  }
}

function statusOf(d, today = todayISO()) {
  if (d.actualDate) return 'done';
  const due = d.commitDate || d.planDate;
  const dn = dnum(due), tn = dnum(today);
  if (dn == null) return 'todo';
  const diff = dn - tn;
  if (diff < 0) return 'overdue';
  if (diff <= 7) return 'warn';
  if (['草稿', '内部评审', '已提交'].includes(d.maturity)) return 'doing';
  return 'todo';
}
function pill(st) { return `<span class="pill ${st}">${STATUS_CN[st] || st}</span>`; }

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2200);
}

function syncState(mode) {
  const el = $('#syncState');
  el.className = 'sync' + (mode === 'saving' ? ' saving' : mode === 'error' ? ' error' : '');
  el.innerHTML = `<span class="dot"></span> ${mode === 'saving' ? '保存中…' : mode === 'error' ? '保存失败' : '已保存'}`;
}

function save() {
  syncState('saving');
  clearTimeout(S.saveTimer);
  S.saveTimer = setTimeout(async () => {
    try {
            const res = await fetch('/api/state', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(S.db, (k, v) => (k.startsWith('_') ? undefined : v)),
            });
            if (!res.ok) throw new Error('save failed');
            syncState('ok');
    } catch (e) {
            syncState('error');
            toast('保存失败，请检查本地服务是否在运行');
    }
  }, 350);
}

/* ------------------------------------------------ 数据访问 */
const P = (id) => S.db.projects.find((x) => x.id === id);
const PN = (id) => S.db.parts.find((x) => x.id === id);
const partsOf = (pid) => S.db.parts.filter((x) => x.projectId === pid);
const delsOf = (partId) => S.db.deliverables.filter((x) => x.partId === partId && !x.docCategory);
const tplOf = (id) => S.tpl.find((x) => x.id === id);

function stats(list, today = todayISO()) {
  const t = list.length;
  let done = 0, overdue = 0, warn = 0;
  for (const d of list) {
    const st = statusOf(d, today);
    if (st === 'done') done++;
    else if (st === 'overdue') overdue++;
    else if (st === 'warn') warn++;
  }
  return { total: t, done, overdue, warn, rate: t ? Math.round((done / t) * 1000) / 10 : 0 };
}

const milestonesOf = (projectId) => (S.db.milestones || []).filter((m) => m.projectId === projectId)
  .sort((a, b) => (a.order || 0) - (b.order || 0));

function msStatus(m, today = todayISO(), done = 0, total = 0) {
  if (m.actualDate) return 'done';
  if (total && done >= total) return 'done';
  if (!m.planDate) return 'todo';
  const diff = dnum(m.planDate) - dnum(today);
  if (diff < 0) return 'done';
  if (diff <= 14) return 'warn';
  return 'todo';
}

function msInfo(m, today = todayISO()) {
  const linked = S.db.deliverables.filter((d) => d.milestoneId === m.id);
  const sts = linked.map((d) => statusOf(d, today));
  const done = sts.filter((s) => s === 'done').length;
  const overdue = sts.filter((s) => s === 'overdue').length;
  const total = linked.length;
  const days = m.planDate ? dnum(m.planDate) - dnum(today) : null;
  const dev = (m.actualDate && m.planDate) ? dnum(m.actualDate) - dnum(m.planDate) : null;
  return {
    linked, total, done, overdue, days, dev,
    rate: total ? Math.round((done / total) * 1000) / 10 : null,
    status: msStatus(m, today, done, total),
  };
}

function fmtDays(info) {
  if (info.dev != null) {
    if (info.dev === 0) return '按期完成';
    return info.dev > 0 ? `延后 ${info.dev} 天完成` : `提前 ${-info.dev} 天完成`;
  }
  if (info.status === 'done') return '已完成';
  if (info.days == null) return '日期待定';
  if (info.days === 0) return '今天到期';
  return `还剩 ${info.days} 天`;
}

function currentPhaseOf(projectId, today = todayISO()) {
  const ms = milestonesOf(projectId)
    .filter((m) => m.planDate)
    .sort((a, b) => (a.order || 0) - (b.order || 0));
  return ms.find((m) => m.planDate >= today) || null;
}

function msProgress(projectId, today = todayISO()) {
  const ms = milestonesOf(projectId);
  const dated = ms.filter((m) => m.planDate);
  let done = 0;
  for (const m of dated) {
    if (msStatus(m, today, 0, 0) === 'done') done++;
  }
  return { total: dated.length, done, overdue: 0, unknown: 0,
                 rate: dated.length ? Math.round((done / dated.length) * 100) : 0 };
}

function progressOf(partId, today = todayISO()) {
  const list = delsOf(partId);
  const total = list.length;
  const done = list.filter((d) => statusOf(d, today) === 'done').length;
  const dueByPlan = list.filter((d) => d.planDate && d.planDate <= today).length;
  const plan = total ? Math.round((dueByPlan / total) * 100) : 0;
  const act = total ? Math.round((done / total) * 100) : 0;
  return { total, done, plan, act, delta: act - plan };
}

// phases 传 ["P3","P5","P8"] 时只看这三个节点
function nextMilestone(projectId, today = todayISO(), phases = null) {
  let ms = milestonesOf(projectId).filter((m) => m.planDate);
  if (phases) ms = ms.filter((m) => phases.includes(m.phaseCode));
  ms.sort((a, b) => (a.order || 0) - (b.order || 0));
  return ms.find((m) => m.planDate >= today) || null;
}

/* ------------------------------------------------ 客户 / 风险 / 待办 */
function custOf(projectId) {
  return (S.db.customers || []).find((c) => (c.projectIds || []).includes(projectId));
}

function visibleProjects() {
  return S.db.projects.filter((p) => !S.custSel.length ||
    (custOf(p.id) && S.custSel.includes(custOf(p.id).id)));
}

const RISK_KW = [
  ['电池护照', '高'], ['缺料', '高'], ['延期', '高'], ['订单', '中'], ['催需求', '中'],
  ['变更', '中'], ['风险', '中'], ['未知', '中'], ['bug', '中'],
  ['提测', '低'], ['发版', '低'], ['打和', '低'],
];
const LV_ORDER = { 高: 0, 中: 1, 低: 2 };

function projectRisks(p, today = todayISO()) {
  const out = [];
  const ms = milestonesOf(p.id);
  const dates = {};
  for (const m of ms) {
    if (m.planDate && m.phaseCode) dates[m.phaseCode] = m.planDate;
    const info = msInfo(m, today);
    if (info.status === 'overdue') out.push({ level: '高', kind: 'ms', id: m.id, text: `${m.phaseCode ? m.phaseCode + ' ' : ''}${m.name} 逾期` });
    else if (info.status === 'warn') out.push({ level: '中', kind: 'ms', id: m.id, text: `${m.phaseCode ? m.phaseCode + ' ' : ''}${m.name} 临期` });
  }
  if (dates.P8 && dates.P5 && dates.P8 < dates.P5) out.push({ level: '高', kind: 'ms', text: `P8(${dates.P8}) 早于 P5(${dates.P5})，疑似笔误` });
  if (dates.P5 && dates.P3 && dates.P5 < dates.P3) out.push({ level: '高', kind: 'ms', text: `P5(${dates.P5}) 早于 P3(${dates.P3})，疑似笔误` });
  const stx = p.statusText || '';
  for (const [kw, lv] of RISK_KW) if (stx.includes(kw)) out.push({ level: lv, kind: 'txt', text: `项目动态提到「${kw}」` });
  return out;
}

function todoRow(t) {
  const pr = t.projectId ? P(t.projectId) : null;
  return `<div class="todo-item">
    <input type="checkbox" data-todo="${esc(t.id)}" ${t.done ? 'checked' : ''}>
    <span class="${t.done ? 'done' : ''}">${esc(t.title)}</span>
    <span class="todo-meta">${pr ? esc(pr.name) : ''}${t.due ? ' · ' + esc(t.due) : ''}</span>
    <button class="icon-btn" data-act="del-todo" data-id="${esc(t.id)}" title="删除" style="margin-left:auto;font-size:14px">×</button>
  </div>`;
}

/* ------------------------------------------------ 路由 */
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const seg = h.split('/').filter(Boolean);
  S.view = seg[0] || 'dashboard';
  if (S.view === 'milestones' || S.view === 'matrix') {
    S.view = 'projects';
    history.replaceState(null, '', '#/projects');
    return;
  }
  if (S.view === 'project') {
    S.projectId = seg[1] || S.projectId;
    S.partId = seg[2] || null;
  }
}

function nav(view, projectId, partId) {
  const map = {
    dashboard: '#/dashboard', projects: '#/projects', matrix: '#/matrix',
    templates: '#/templates', report: '#/report', settings: '#/settings', search: '#/search',
  };
  if (view === 'project') location.hash = `#/project/${projectId}${partId ? '/' + partId : ''}`;
  else if (view === 'milestones') location.hash = `#/milestones/${projectId || ''}${partId ? '/' + partId : ''}`;
  else if (view === 'matrix' && projectId) location.hash = `#/matrix/${projectId}`;
  else location.hash = map[view] || '#/dashboard';
}

/* ------------------------------------------------ 渲染入口 */
function render() {
  const v = $('#view');
  const scrollTop = v.scrollTop;
  if (S.view === 'dashboard') v.innerHTML = viewDashboard();
  else if (S.view === 'projects') v.innerHTML = viewProjects();
  else if (S.view === 'project') v.innerHTML = viewProject();
  else if (S.view === 'milestones') v.innerHTML = viewMilestones();
  else if (S.view === 'matrix') v.innerHTML = viewMatrix();
  else if (S.view === 'templates') v.innerHTML = viewTemplates();
  else if (S.view === 'report') v.innerHTML = viewReport();
  else if (S.view === 'sor') v.innerHTML = viewSor();
  else if (S.view === 'search') v.innerHTML = viewSearch();
  else if (S.view === 'news') v.innerHTML = viewNews();
  else if (S.view === 'quality') v.innerHTML = viewQuality();
  else if (S.view === 'settings') v.innerHTML = viewSettings();
  else v.innerHTML = viewDashboard();
  v.scrollTop = scrollTop;
  updateChrome();
  bindView();
  applyScrollBoxes();
  applyRealNames(v);
  applyRealNames($('#crumb'));
}

function updateChrome() {
  $$('#nav a').forEach((a) => a.classList.toggle('active', a.dataset.view === S.view ||
    (S.view === 'project' && a.dataset.view === 'projects')));
  const map = {
    dashboard: '工作台', projects: '项目', project: '项目详情', milestones: '里程碑与进度',
    matrix: '交付物矩阵', templates: '模板库', report: '报告', settings: '设置',
    sor: 'SOR 导入', search: '搜索', news: '资讯', quality: '数据质量',
  };
  let crumb = map[S.view] || '工作台';
  if (S.view === 'project' && S.projectId) {
    const p = P(S.projectId);
    crumb = `${p ? esc(p.name) : '项目'} <small>${S.partId ? esc(S.partId) : '全部零件号'}</small>`;
  }
  if (S.view === 'milestones' && S.projectId) {
    const p = P(S.projectId);
    crumb = `里程碑与进度 <small>${p ? esc(p.name) : ''}</small>`;
  }
  const sel = $('#custSelect');
  if (sel && S.db) {
    const cs = S.db.customers || [];
    const cur = S.custSel.length === 1 ? S.custSel[0] : '';
    sel.innerHTML = '<option value="">全部客户</option>' + cs.map((c) =>
            `<option value="${esc(c.id)}">${esc(c.name)}（${(c.projectIds || []).length}）</option>`).join('');
    sel.value = cur;
  }
  $('#crumb').innerHTML = crumb;
}

/* ================================================ 总览 */
function viewDashboard() {
  const today = todayISO();
  const projs = visibleProjects();
  const pids = new Set(projs.map((p) => p.id));
  const allParts = S.db.parts.filter((x) => pids.has(x.projectId));
  const msAll = (S.db.milestones || []).filter((m) => pids.has(m.projectId));
  const st = stats(S.db.deliverables.filter((x) => pids.has(x.projectId)), today);

  // 今日关注：临期 / 逾期节点（只看 P3/P5/P8）
  const dueList = [];
  for (const m of msAll) {
    if (!['P3', 'P5', 'P8'].includes(m.phaseCode)) continue;
    const info = msInfo(m, today);
    if (info.status === 'warn' || info.status === 'overdue') dueList.push({ m, info });
  }
  dueList.sort((a, b) => (a.m.planDate || '9999').localeCompare(b.m.planDate || '9999'));

  const openTodos = (S.db.todos || []).filter((t) => !t.done);
  const doneTodos = (S.db.todos || []).filter((t) => t.done);
  const doneNodes = msAll.filter((m) => ['P3', 'P5', 'P8'].includes(m.phaseCode)
    && msInfo(m, today).status === 'done').length;

  const risks = [];
  for (const p of projs) {
    for (const r of projectRisks(p, today)) risks.push({ p, ...r });
  }
  risks.sort((a, b) => (LV_ORDER[a.level] ?? 3) - (LV_ORDER[b.level] ?? 3));

  const upcoming = [];
  for (const pr of projs) {
    for (const m of milestonesOf(pr.id)) {
            if (!['P3', 'P5', 'P8'].includes(m.phaseCode)) continue;
            const info = msInfo(m, today);
            if (info.status === 'done' || !m.planDate) continue;
            if (m.planDate > addDays(today, 120)) continue;
            upcoming.push({ ...m, _st: info.status, _p: pr });
    }
  }
  upcoming.sort((a, b) => a.planDate.localeCompare(b.planDate));

  return `
  <div class="page-head">
    <div>
            <h1>工作台</h1>
            <p>${projs.length} 个项目 · ${allParts.length} 个件号 · ${S.custSel.length ? S.custSel.map((id) => (S.db.customers || []).find((c) => c.id === id) || { name: id }).map((c) => esc(c.name)).join('、') : '全部客户'}</p>
    </div>
    <div class="page-actions">
            <button class="btn ghost" data-act="new-project">＋ 新建项目</button>
            <a class="btn ghost" href="#/report">生成周报</a>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi navy"><div class="lab">项目</div><div class="val">${projs.length}</div><div class="hint">件号 ${allParts.length} 个</div></div>
    <div class="kpi amber"><div class="lab">临期节点</div><div class="val">${dueList.filter((x) => x.info.status === 'warn').length}</div><div class="hint">未来 14 天</div></div>
    <div class="kpi green"><div class="lab">已完成节点</div><div class="val">${doneNodes}</div><div class="hint">P3 / P5 / P8</div></div>
    <div class="kpi"><div class="lab">项目风险</div><div class="val">${risks.length}</div><div class="hint">规则自动识别</div></div>
  </div>

  <div class="grid-2">
    <div class="card">
            <div class="card-head"><h3>今日关注</h3><span class="sub">P3 / P5 / P8 临期节点</span></div>
            <div class="card-body tight" style="padding:4px 14px 12px">
              ${dueList.length ? dueList.slice(0, 8).map(({ m, info }) => {
                const pr = P(m.projectId);
                return `<div class="due-item" data-act="ms-detail" data-id="${esc(m.id)}">
                        <span class="pill ${info.status}">${MS_CN[info.status]}</span>
                        <span>${esc((m.phaseCode ? m.phaseCode + ' ' : '') + m.name)}</span>
                        <span class="proj">${esc(pr ? pr.name : '')}</span>
                        <span class="date">${esc(m.planDate)} · ${fmtDays(info)}</span>
                </div>`;
              }).join('') : '<div style="padding:14px 0;color:var(--muted);font-size:12px">未来 14 天没有临期节点</div>'}
            </div>
    </div>

    <div class="card">
            <div class="card-head"><h3>今日待办</h3><span class="sub">节点驱动 + 手工</span></div>
            <div class="card-body tight" style="padding:12px 14px">
              <div class="todo-add">
                <input id="todoTitle" placeholder="添加待办…">
                <select id="todoProj"><option value="">无关联</option>${projs.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select>
                <button class="btn primary sm" data-act="add-todo">＋</button>
              </div>
              ${openTodos.map((t) => todoRow(t)).join('')}
              ${doneTodos.slice(0, 4).map((t) => todoRow(t)).join('')}
              ${!openTodos.length && !doneTodos.length ? '<div style="padding:10px 0;color:var(--muted);font-size:12px">暂无待办</div>' : ''}
            </div>
    </div>
  </div>

  <div class="grid-2" style="margin-top:14px">
    <div class="card">
            <div class="card-head"><h3>项目风险</h3><span class="sub">规则识别 · 点击进项目</span></div>
            <div class="card-body tight" style="padding:4px 14px 12px">
              ${risks.length ? risks.slice(0, 8).map((r) => `
                <div class="risk-item" data-act="open-project" data-id="${esc(r.p.id)}">
                        <span class="pill ${r.level === '高' ? 'high' : r.level === '中' ? 'mid' : 'low'}">${esc(r.level)}</span>
                        <span>${esc(r.p.name)} — ${esc(r.text)}</span>
                </div>`).join('') : '<div style="padding:14px 0;color:var(--muted);font-size:12px">没有识别到风险</div>'}
            </div>
    </div>

    <div class="card">
            <div class="card-head"><h3>今日资讯</h3><a class="sub" href="#/news" style="text-decoration:none">查看全部 →</a></div>
            <div class="card-body tight" style="padding:4px 14px 12px">
              <div id="newsPreview"><div class="hint-box" style="margin:10px 0 4px">加载今日资讯…</div></div>
            </div>
    </div>
  </div>
`;
}

function projectCard(p, today) {
  const parts = partsOf(p.id);
  const all = parts.flatMap((x) => delsOf(x.id));
  const st = stats(all, today);
  const mp = msProgress(p.id, today);
  const nm = nextMilestone(p.id, today, ['P3', 'P5', 'P8']);
  const warnN = milestonesOf(p.id).filter((m) => msStatus(m, today, 0, 0) === 'warn').length;
  const cls = warnN ? 'amber' : 'green';
  return `
  <div class="card proj-card" data-act="open-project" data-id="${esc(p.id)}">
    <div class="proj-top">
            <div>
              <div class="proj-title">${esc(p.name)}</div>
              <div class="proj-meta">
                <span>${esc(p.region || '—')}</span><span>${parts.length} 个件号</span><span>DRE ${esc((p.dre || '—').split('\n')[0])}</span>
              </div>
            </div>
            <span class="pill ${warnN ? 'mid' : 'tag'}">${warnN ? '需关注' : '正常'}</span>
    </div>
    <div class="proj-desc">${esc(nm ? `当前节点 ${nm.phaseCode || ''} ${nm.name}${nm.planDate ? ' · ' + nm.planDate : ''}` : '节点已全部完成')}</div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <span style="font-size:11.5px;color:var(--muted)">里程碑达成</span>
            <strong style="font-size:15px">${mp.done} / ${mp.total}</strong>
    </div>
    <div class="bar ${cls}" style="margin-bottom:10px"><i style="width:${mp.rate}%"></i></div>
    ${parts.slice(0, 6).map((pn) => `
            <div class="part-row" data-act="open-part" data-project="${esc(p.id)}" data-id="${esc(pn.id)}">
              <div class="part-line">
                <div class="part-name">${esc(maskCode(pn.pn))} <span class="market">${esc(pn.market)}${pn.platform ? ' · ' + esc(pn.platform) : ''}</span></div>
                <div class="part-pct">${esc(pn.powertrain || pn.arch || '')}</div>
              </div>
            </div>`).join('')}
    ${parts.length > 6 ? `<div class="part-next">还有 ${parts.length - 6} 个件号…</div>` : ''}
  </div>`;
}

/* ================================================ 项目列表 */
function viewProjects() {
  const today = todayISO();
  return `
  <div class="page-head">
    <div><h1>项目与零件号</h1><p>项目级共享 P0–P9，件号按出口国拆分</p></div>
    <div class="page-actions"><button class="btn ghost" data-act="import-projects">导入项目</button><button class="btn primary" data-act="new-project">＋ 新建项目</button></div>
  </div>
  <div class="card">
    <div class="card-body tight list-scroll">
            <table class="tbl">
              <thead><tr><th>项目</th><th>地区</th><th>DRE</th><th>件号</th><th>里程碑达成</th><th>下一节点</th><th>SOP(P8)</th></tr></thead>
              <tbody>
              ${visibleProjects().map((p) => {
                const parts = partsOf(p.id);
                const mp = msProgress(p.id, today);
                const nm = nextMilestone(p.id, today, ['P3', 'P5', 'P8']);
                return `<tr data-act="open-project" data-id="${esc(p.id)}" style="cursor:pointer">
                        <td><div class="dname">${esc(p.name)}</div><div class="dcode">${esc(codeOut(p.id))}</div></td>
                        <td>${esc(p.region || '—')}</td>
                        <td>${esc((p.dre || '—').replace(/\n/g, ' / ').slice(0, 24))}</td>
                        <td class="num">${parts.length}</td>
                        <td class="num">${mp.done}/${mp.total}</td>
                        <td>${nm ? esc((nm.phaseCode || '') + ' ' + nm.name + (nm.planDate ? ' · ' + nm.planDate : '')) : '—'}</td>
                        <td>${esc(p.sop || '—')}</td>
                </tr>`;
              }).join('')}
              </tbody>
            </table>
    </div>
  </div>`;
}

/* ================================================ 消息中心 */
function viewNews() {
  const rng = S.newsRange || 'day';
  const tabs = [['day', '今日'], ['week', '本周'], ['month', '本月'], ['year', '今年']];
  return `
  <div class="page-head">
    <div><h1>资讯</h1><p>全行业资讯 · TBOX → 座舱 → 智驾 → 域控 → 整车 → 零部件 → 具身智能</p></div>
    <div class="page-actions">
            <button class="btn primary" data-act="fetch-news">立即抓取</button>
            <button class="btn ghost" data-act="add-news">手动添加</button>
            <button class="btn ghost" data-act="install-schedule" title="每天 08:30 自动抓取">每天 08:30 自动</button>
            <button class="btn ghost" data-act="remove-schedule" title="取消自动抓取">取消定时</button>
            <button class="btn ghost" data-act="reload-news">刷新</button>
    </div>
  </div>
  <div class="news-tabs">
    ${tabs.map(([k, l]) => `<button class="news-tab ${rng === k ? 'active' : ''}" data-act="news-range" data-range="${k}">${l}</button>`).join('')}
  </div>
  <div class="report-layout" style="grid-template-columns:210px 1fr">
    <div class="card">
            <div class="card-head"><h3>日期</h3></div>
            <div class="card-body tight" id="newsDays"><div class="empty" style="padding:20px">加载中…</div></div>
    </div>
    <div class="card">
            <div class="card-head"><h3 id="newsTitle">今日资讯</h3><span class="sub" id="newsMeta"></span></div>
            <div id="fetchOut" style="padding:0 16px"></div>
            <div class="card-body tight" id="newsItems"><div class="empty" style="padding:30px">加载中…</div></div>
    </div>
  </div>`;
}

async function loadNews() {
  const dEl = $('#newsDays'), iEl = $('#newsItems');
  if (!dEl) return;
  const rng = S.newsRange || 'day';
  try {
    if (rng !== 'day') {
            let r;
            try {
              r = await fetchJSON('/api/news?range=' + rng);
              if (!r || !Array.isArray(r.items)) throw new Error('no range api');
            } catch (e2) {
              r = await clientRange(rng);
            }
            const label = { week: '本周', month: '本月', year: '今年' }[rng] || '';
            dEl.innerHTML = `<div class="news-day active"><span>${esc(r.start)} ~ ${esc(r.end)}</span><em>${r.count}</em></div>`;
            renderNewsList(r.items || [], label + '资讯', r.count);
            return;
    }
    const r = await fetchJSON('/api/news');
    if (!r.days || !r.days.length) {
            dEl.innerHTML = '<div class="empty" style="padding:20px">暂无</div>';
            iEl.innerHTML = `<div class="empty" style="padding:40px">
              <div class="big">◔</div>
              还没有抓取记录<br>
              <span style="font-size:12px;color:var(--muted-2)">点右上角「立即抓取」，或「每天 08:30 自动」</span>
            </div>`;
            return;
    }
    dEl.innerHTML = r.days.map((d) => `<div class="news-day" data-act="news-day" data-date="${esc(d.date)}"><span>${esc(d.date)}</span><em>${d.count}</em></div>`).join('');
    renderNewsDay(r.latest);
    const first = dEl.querySelector('.news-day');
    if (first) first.classList.add('active');
  } catch (e) {
    dEl.innerHTML = '<div class="empty" style="padding:20px">—</div>';
    iEl.innerHTML = `<div class="empty" style="padding:30px">
            加载失败：${esc(e.message)}<br>
            <span style="font-size:12px;color:var(--muted-2)">请确认本地服务在运行，然后点重试</span><br>
            <button class="btn ghost sm" data-act="reload-news" style="margin-top:10px">重试</button>
    </div>`;
  }
}

async function clientRange(rng) {
  const all = await fetchJSON('/api/news');
  const days = (all.days || []).map((d) => d.date).sort().reverse();
  const today = new Date();
  const start = new Date(today);
  if (rng === 'week') start.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  else if (rng === 'month') start.setDate(1);
  else if (rng === 'year') { start.setMonth(0); start.setDate(1); }
  const startStr = start.toISOString().slice(0, 10);
  const endStr = today.toISOString().slice(0, 10);
  const picked = days.filter((d) => d >= startStr && d <= endStr);
  const seen = new Set();
  const items = [];
  for (const d of picked) {
    let day;
    try {
            day = await fetchJSON('/api/news?date=' + d);
    } catch (e) {
            continue;
    }
    for (const it of day.items || []) {
            const k = (it.title || '').replace(/\W+/g, '').slice(0, 60);
            if (seen.has(k)) continue;
            seen.add(k);
            items.push(it);
    }
  }
  items.sort((a, b) => ((a.topicIdx || 9) - (b.topicIdx || 9))
    || ((a.kindIdx || 9) - (b.kindIdx || 9))
    || (b.date || '').localeCompare(a.date || ''));
  return { range: rng, start: startStr, end: endStr, count: items.length, items };
}

let fetchTimer = null;

async function runFetch() {
  const el = $('#newsItems');
  if (el) el.innerHTML = '<div class="empty" style="padding:30px">正在启动抓取…</div>';
  try {
    await fetch('/api/news/fetch', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    });
  } catch (e) {
    toast('启动失败，请检查本地服务');
    return;
  }
  pollFetch();
}

async function pollFetch() {
  if (fetchTimer) clearInterval(fetchTimer);
  const tick = async () => {
    const el = $('#newsItems'), out = $('#fetchOut');
    let s;
    try {
            s = await fetchJSON('/api/news/status');
    } catch (e) {
            return;
    }
    if (s.running) {
            if (el) el.innerHTML = `<div class="empty" style="padding:30px">正在抓取…（${esc(s.started || '')} 开始）<br><span style="font-size:12px;color:var(--muted-2)">可以切到别的页面，不会中断</span></div>`;
            return;
    }
    if (fetchTimer) { clearInterval(fetchTimer); fetchTimer = null; }
    await loadNews();
    if (out && s.output) {
            out.innerHTML = `<details><summary style="cursor:pointer;font-size:11.5px;color:var(--muted);padding:8px 0">抓取日志（${s.code === 0 ? '成功' : '有失败'}）</summary><pre class="sor-preview" style="max-height:200px">${esc(s.output)}</pre></details>`;
    }
    if (s.finished) toast(s.code === 0 ? '抓取完成' : '抓取完成但有失败，展开日志查看');
  };
  await tick();
  if (!fetchTimer) fetchTimer = setInterval(tick, 2000);
}

async function checkFetchStatus() {
  try {
    const s = await fetchJSON('/api/news/status');
    if (s.running) pollFetch();
  } catch (e) { /* ignore */ }
}

async function scheduleNews(action) {
  try {
    const r = await fetch('/api/news/schedule', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action }),
    }).then((x) => x.json());
    if (!r.ok) { toast('设置失败：需要管理员权限或安全策略允许'); return; }
    if (action === 'remove') { toast('已取消自动抓取'); return; }
    toast(r.mode === 'system' ? '已设为免登录后台运行（每天 08:30）' : '已设置每天 08:30（登录后运行；免登录需管理员权限）');
  } catch (e) {
    toast('设置失败');
  }
}

function renderNewsDay(data) {
  if (!data) return;
  renderNewsList(data.items || [], (data.date || '') + ' 资讯', data.count || 0);
}

function renderNewsList(items, title, count) {
  const t = $('#newsTitle'), m = $('#newsMeta'), el = $('#newsItems');
  if (!t || !el) return;
  t.textContent = title || '';
  m.textContent = (count || 0) + ' 条';
  el.innerHTML = items.length ? items.map((i) => `
    <div class="news-item">
            <div class="news-head">
              <span class="pill ${i.level === '高' ? 'high' : i.level === '中' ? 'mid' : 'low'}">${esc(i.level)}</span>
              <span class="news-cat">${esc(i.topic || i.category || '')}</span>
              <span class="news-kind">${esc(i.kind || '')}</span>
              <span class="news-src">${esc(i.source || '')}${i.date ? ' · ' + esc(i.date) : ''}</span>
            </div>
            <a class="news-title" href="${esc(i.link)}" target="_blank" rel="noopener">${esc(i.title)}</a>
            ${i.desc ? `<div class="news-desc">${esc(i.desc)}</div>` : ''}
    </div>`).join('') : '<div class="empty" style="padding:40px">这个时间段没有符合条件的内容</div>';
}

async function loadNewsPreview() {
  const el = $('#newsPreview');
  if (!el) return;
  try {
    const r = await fetchJSON('/api/news');
    const items = ((r.latest && r.latest.items) || []).filter((i) => i.level !== '低').slice(0, 3);
    el.innerHTML = items.length
            ? `<div class="news-top">${items.map((i) => `<a class="news-line" href="${esc(i.link)}" target="_blank" rel="noopener"><span class="pill ${i.level === '高' ? 'high' : 'mid'}">${esc(i.level)}</span><span>${esc(i.title)}</span></a>`).join('')}</div><a class="more-link" href="#/news">查看全部 →</a>`
            : '<div class="hint-box" style="margin:10px 0 4px">今日暂无资讯。双击「安装每日抓取.bat」配置每天 08:30 自动抓取。</div>';
  } catch (e) {
    el.innerHTML = '<div class="hint-box" style="margin:10px 0 4px">资讯加载失败，请确认本地服务在运行。</div>';
  }
}

/* ================================================ 数据质量 */
function viewQuality() {
  return `
  <div class="page-head">
    <div><h1>数据质量</h1><p>日期倒挂可自动修正；重复件号和项目命名只提示，不替你改业务</p></div>
    <div class="page-actions"><button class="btn ghost" data-act="reload-quality">重新扫描</button></div>
  </div>
  <div id="qualityBox"><div class="empty" style="padding:40px">扫描中…</div></div>`;
}

async function loadQuality() {
  const box = $('#qualityBox');
  if (!box) return;
  try {
    const q = await fetchJSON('/api/quality');
    S.quality = q;
    const dates = q.dates || [], dups = q.dups || [], names = q.names || [];
    box.innerHTML = `
    <div class="card" style="margin-bottom:14px">
            <div class="card-head"><h3>节点日期倒挂</h3><span class="sub">${dates.length} 处 · 修正规则：往后推 1 年</span></div>
            <div class="card-body tight">
              ${dates.length ? `<table class="tbl">
                <thead><tr><th>项目</th><th>节点</th><th>当前日期</th><th>应晚于</th><th style="width:110px"></th></tr></thead>
                <tbody>${dates.map((d) => `<tr>
                        <td>${esc(d.projectName)}</td><td>${esc(d.phase)}</td><td>${esc(d.date)}</td>
                        <td>${esc(d.afterPhase)} ${esc(d.afterDate)}</td>
                        <td><button class="btn ghost sm" data-act="fix-date" data-id="${esc(d.milestoneId)}">修正</button></td>
                </tr>`).join('')}</tbody></table>
                <div style="padding:10px 16px"><button class="btn primary sm" data-act="fix-dates-all">全部修正（${dates.length} 处）</button></div>`
                : '<div class="empty" style="padding:24px">没有发现日期倒挂</div>'}
            </div>
    </div>

    <div class="card" style="margin-bottom:14px">
            <div class="card-head"><h3>重复件号</h3><span class="sub">${dups.length} 组 · 需人工确认归属，系统不自动删</span></div>
            <div class="card-body tight">
              ${dups.length ? dups.map((g) => `<div style="padding:10px 16px;border-bottom:1px solid var(--line-2)">
                <b>${esc(g.pn)}</b>
                ${g.items.map((x) => `<span class="pill tag" style="margin-left:8px">${esc(x.projectName)} · ${esc(x.market)}</span>`).join('')}
              </div>`).join('') : '<div class="empty" style="padding:24px">没有重复件号</div>'}
            </div>
    </div>

    <div class="card">
            <div class="card-head"><h3>项目命名疑似重复</h3><span class="sub">${names.length} 组 · 需确认是否同一项目</span></div>
            <div class="card-body">
              ${names.length ? names.map((g) => `<div style="margin-bottom:12px">
                <div style="font-size:11px;color:var(--muted);margin-bottom:5px">${esc(g.key)}</div>
                <div>${g.projects.map((n) => `<span class="chip" style="margin:0 6px 6px 0">${esc(n)}</span>`).join('')}</div>
              </div>`).join('') : '<div class="empty">没有发现疑似重复的项目名</div>'}
              <div class="hint-box" style="margin-top:10px">合并会改变项目归属。先确认这些是不是同一平台的不同阶段/市场，再决定要不要并。</div>
            </div>
    </div>`;
  } catch (e) {
    box.innerHTML = `<div class="empty" style="padding:30px">扫描失败：${esc(e.message)}<br><span style="font-size:12px">请确认本地服务在运行</span></div>`;
  }
}

async function fixDates(ids) {
  if (!ids.length) return;
  try {
    const r = await fetch('/api/quality/fix', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }),
    }).then((x) => x.json());
    S.db = await fetchJSON('/api/state');
    toast(`已修正 ${r.fixed} 处`);
    loadQuality();
  } catch (e) {
    toast('修正失败');
  }
}

/* ================================================ 搜索 */
function hl(text, q) {
  const s = String(text ?? '');
  if (!q) return esc(s);
  const i = s.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return esc(s);
  return esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length));
}

function viewSearch() {
  const q = (S.q || '').trim();
  const ql = q.toLowerCase();
  if (!q) {
    const exP = S.db.projects[0] ? S.db.projects[0].name : '';
    const exPart = S.db.parts[0] ? S.db.parts[0].pn : '';
    const exDre = (S.db.projects.find((p) => p.dre) || {}).dre || '';
    return `<div class="empty" style="padding:70px 20px">
            <div class="big">⌕</div>
            输入项目名称、件号或人员姓名<br>
            <span style="font-size:12px;color:var(--muted-2)">例如：${esc(exP)}、${esc(exPart)}、${esc(exDre.slice(0, 6))}</span>
    </div>`;
  }

  const results = [];
  for (const p of S.db.projects) {
    const parts = partsOf(p.id);
    const hitParts = parts.filter((x) => [x.pn, x.platform, x.arch, x.powertrain, (x.countries || []).join(' ')]
            .join(' ').toLowerCase().includes(ql));
    const hitName = (p.name || '').toLowerCase().includes(ql);
    const hitDre = (p.dre || '').toLowerCase().includes(ql);
    const hitRegion = (p.region || '').toLowerCase().includes(ql);
    if (hitName || hitDre || hitRegion || hitParts.length) {
            results.push({ p, parts, hitParts, hitName, hitDre, hitRegion });
    }
  }
  results.sort((a, b) => (b.hitName - a.hitName) || (b.hitDre - a.hitDre) || (b.hitParts.length - a.hitParts.length));

  return `
  <div class="page-head">
    <div><h1>搜索 “${esc(q)}”</h1><p>匹配项目名称 / 件号 / 人员 / 地区 · 找到 ${results.length} 个项目</p></div>
  </div>
  ${results.length ? `<div class="card"><div class="card-body tight">
    ${results.map((r) => `
            <div class="sr-item" data-act="open-project" data-id="${esc(r.p.id)}">
              <div style="flex:1;min-width:0">
                <div class="sr-title">${hl(r.p.name, q)}<span class="sr-id">${esc(r.p.id)}</span></div>
                <div class="sr-meta">${esc(r.p.region || '—')} · DRE ${hl(r.p.dre || '—', q)} · ${r.parts.length} 个件号</div>
                ${r.hitParts.length ? `<div class="sr-chips">${r.hitParts.slice(0, 10).map((x) => `<span class="chip" data-act="open-part" data-project="${esc(r.p.id)}" data-id="${esc(x.id)}">${hl(x.pn, q)} · ${esc(x.market)}</span>`).join('')}</div>` : ''}
              </div>
              <div class="sr-side">${r.hitParts.length ? r.hitParts.length + ' 个件号命中' : ''}</div>
            </div>`).join('')}
  </div></div>` : `<div class="empty"><div class="big">○</div>没有匹配的项目<br><span style="font-size:12px;color:var(--muted-2)">换个关键词试试，件号可以只输后 6 位</span></div>`}`;
}

/* ================================================ 项目详情 */
function viewProject() {
  const p = P(S.projectId) || S.db.projects[0];
  if (!p) return `<div class="empty">还没有项目，点击右上角新建。</div>`;
  S.projectId = p.id;
  const parts = partsOf(p.id);
  if (!S.partId || !parts.some((x) => x.id === S.partId)) S.partId = parts[0] ? parts[0].id : null;
  const part = S.partId ? PN(S.partId) : null;
  return gatePage(p, part, todayISO());
}

function projOverview(p, part, st, keyNodes, risks, today) {
  return `
  <div class="kpis" style="grid-template-columns:repeat(4,1fr);margin-bottom:14px">${kpiStrip(st)}</div>
  <div class="card" style="margin-bottom:14px">
    <div class="card-head"><h3>关键节点</h3><span class="sub">P3 / P5 / P8</span></div>
    <div class="card-body">
            <div class="key-nodes">
              ${keyNodes.length ? keyNodes.map(({ m, info }) => `
                <div class="key-node">
                        <div class="kn-code">${esc(m.phaseCode)}</div>
                        <div class="kn-name">${esc(m.name)}</div>
                        <div class="kn-date">${esc(m.planDate || '未定')}</div>
                        <div class="kn-days">${fmtDays(info)}</div>
                        <div style="margin-top:6px">${pill(info.status)}</div>
                </div>`).join('') : '<div class="empty" style="padding:16px">没有 P3/P5/P8 节点</div>'}
            </div>
    </div>
  </div>
  <div class="card">
    <div class="card-head"><h3>风险</h3><span class="sub">${risks.length} 项</span></div>
    <div class="card-body tight" style="padding:4px 14px 12px">
            ${risks.length ? risks.slice(0, 6).map((r) => `<div class="risk-item">
              <span class="pill ${r.level === '高' ? 'high' : r.level === '中' ? 'mid' : 'low'}">${esc(r.level)}</span>
              <span>${esc(r.text)}</span>
            </div>`).join('') : '<div style="padding:12px 0;color:var(--muted);font-size:12px">没有识别到风险</div>'}
    </div>
  </div>`;
}

function projMilestones(rows, today) {
  return `
  <div class="card">
    <div class="card-head"><h3>P0–P9 节点</h3><span class="sub">${rows.length} 个</span></div>
    <div class="card-body tight" style="max-height:calc(100vh - 300px);overflow:auto">
            <table class="tbl">
              <thead><tr>
                <th style="width:70px">阶段</th><th>名称</th><th style="width:110px">计划</th>
                <th style="width:110px">实际</th><th style="width:120px">进度</th><th style="width:70px">关联</th><th style="width:90px">状态</th>
              </tr></thead>
              <tbody>${rows.map(({ m, info, linked }) => `
                <tr data-act="ms-detail" data-id="${esc(m.id)}" style="cursor:pointer">
                        <td class="num">${esc(m.phaseCode || '')}</td>
                        <td class="dname">${esc(m.name)}</td>
                        <td class="num">${esc(m.planDate || '—')}</td>
                        <td class="num">${esc(m.actualDate || '—')}</td>
                        <td>${fmtDays(info)}</td>
                        <td class="num">${linked}</td>
                        <td>${pill(info.status)}</td>
                </tr>`).join('')}</tbody>
            </table>
    </div>
  </div>`;
}

function projDeliverables(p, part, groups, filtered, today, st) {
  if (!part) return '<div class="empty" style="padding:30px">该项目还没有零件号，先新建一个。</div>';
  const docs = filtered.filter((d) => d.docCategory);
  const stages = ['PESO', 'FESO', '报价', '提测'];
  const prog = stages.map((s2) => {
    const arr = docs.filter((d) => d.docCategory === s2);
    const done = arr.filter((d) => d.docStatus && d.docStatus !== '缺失').length;
    return { s: s2, total: arr.length, done };
  }).filter((x) => x.total);
  return `
  <div class="card">
    <div class="card-head">
      <h3>${esc(maskCode(part.pn))} 交付物台账 <span class="sub" style="font-weight:400">${esc(part.market)} · ${esc(part.templateId)}</span></h3>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <button class="btn ghost sm" data-act="doc-generate" data-project="${esc(p.id)}" data-part="${esc(part.id)}">一键生成供应商资料</button>
        <button class="btn ghost sm" data-act="doc-import-path">导入提测包</button>
        <label class="btn ghost sm" style="cursor:pointer;margin:0">导入文件<input type="file" id="docImport" multiple style="display:none"></label>
        <select class="cell-input" style="width:auto" data-act="filter-dept">
          <option value="">全部部门</option>
          ${S.db.dictionaries.departments.map((x) => `<option ${S.filters.dept === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
        </select>
        <select class="cell-input" style="width:auto" data-act="filter-status">
          <option value="">全部状态</option>
          ${Object.entries(STATUS_CN).map(([k, v]) => `<option value="${k}" ${S.filters.status === k ? 'selected' : ''}>${v}</option>`).join('')}
        </select>
        <button class="btn ghost sm" data-act="export-xlsx" data-project="${esc(p.id)}">导出 Excel</button>
      </div>
    </div>
    ${prog.length ? `<div class="card-body" style="padding:8px 14px 0">${prog.map((x) => {
      const pct = Math.round((x.done / x.total) * 100);
      return `<div style="display:flex;gap:8px;align-items:center;font-size:11.5px;margin-bottom:4px">
        <span style="width:44px;color:var(--muted)">${x.s}</span>
        <div class="bar" style="flex:1;height:6px"><i style="width:${pct}%;background:var(--accent)"></i></div>
        <span style="width:52px;text-align:right;color:var(--muted)">${x.done}/${x.total}</span>
      </div>`;
    }).join('')}</div>` : ''}
    <div class="card-body tight" style="max-height:calc(100vh - 330px);overflow:auto">
      <table class="tbl">
        <thead><tr>
          <th style="width:62px">类别</th><th style="width:96px">编号</th><th style="min-width:220px">交付物</th><th style="width:90px">里程碑</th>
          <th style="width:82px">部门</th><th style="width:66px">责任人</th>
          <th style="width:116px">计划</th><th style="width:116px">承诺</th><th style="width:116px">实际完成</th>
          <th style="width:86px">成熟度</th><th style="width:92px">状态</th><th style="width:70px">证据</th><th style="width:30px"></th>
        </tr></thead>
        <tbody>
          ${groups.length ? groups.map((g) => `
            <tr class="group-row"><td colspan="13">${esc(g)}</td></tr>
            ${filtered.filter((d) => d.group === g).map((d) => deliverableRow(d, today)).join('')}
          `).join('') : `<tr><td colspan="13"><div class="empty"><div class="big">○</div>没有符合条件的交付物</div></td></tr>`}
        </tbody>
      </table>
    </div>
  </div>`;
}

function projIssues(risks, issues) {
  return `
  <div class="card" style="margin-bottom:14px">
    <div class="card-head"><h3>规则识别风险</h3><span class="sub">${risks.length} 项</span></div>
    <div class="card-body tight" style="padding:4px 14px 12px">
            ${risks.length ? risks.map((r) => `<div class="risk-item">
              <span class="pill ${r.level === '高' ? 'high' : r.level === '中' ? 'mid' : 'low'}">${esc(r.level)}</span>
              <span>${esc(r.text)}</span>
            </div>`).join('') : '<div style="padding:12px 0;color:var(--muted);font-size:12px">没有识别到风险</div>'}
    </div>
  </div>
  <div class="card">
    <div class="card-head"><h3>登记问题</h3><span class="sub">${issues.length} 项</span></div>
    <div class="card-body tight" style="padding:4px 14px 12px">
            ${issues.length ? issues.map((i) => `<div class="due-item">
              <span class="pill ${i.level === '高' ? 'high' : i.level === '中' ? 'mid' : 'low'}">${esc(i.level || '')}</span>
              <span>${esc(i.title)}</span>
              <span class="proj">${esc(i.dept || '')}</span>
              <span class="date">${esc(i.due || '')}</span>
            </div>`).join('') : '<div style="padding:12px 0;color:var(--muted);font-size:12px">还没有登记问题</div>'}
    </div>
  </div>`;
}

function projDocs(p, part) {
  return `
  <div class="card" style="margin-bottom:14px">
    <div class="card-head">
      <h3>PESO 文件</h3>
      <div style="display:flex;gap:8px;align-items:center">
        <span class="sub" id="docPesoMeta">加载中…</span>
        <button class="btn ghost sm" data-act="doc-generate" data-project="${esc(p.id)}" data-part="${esc(part ? part.id : '')}">一键生成供应商资料</button>
        <label class="btn ghost sm" style="cursor:pointer;margin:0">导入文件<input type="file" id="docImport" multiple style="display:none"></label>
      </div>
    </div>
    <div class="card-body tight" id="docPeso"><div class="empty" style="padding:20px">加载中…</div></div>
  </div>
  <div class="card">
    <div class="card-head"><h3>FESO / 报价 / 提测</h3>
      <div style="display:flex;gap:8px;align-items:center">
        <span class="sub" id="docFesoMeta"></span>
        <button class="btn ghost sm" data-act="doc-import-path">导入提测包（本地文件夹）</button>
      </div>
    </div>
    <div class="card-body tight" id="docFeso"><div class="empty" style="padding:20px">加载中…</div></div>
  </div>`;
}

async function loadDocs(pid, partId) {
  const el = $('#docPeso');
  if (!el) return;
  if (!partId) { el.innerHTML = '<div class="empty" style="padding:20px">请先选择零件号</div>'; return; }
  try {
    const r = await fetchJSON('/api/docs?projectId=' + encodeURIComponent(pid) + '&partId=' + encodeURIComponent(partId));
    S.docs = r;
    const peso = (r.items || []).filter((x) => x.stage === 'PESO');
    const rest = (r.items || []).filter((x) => x.stage !== 'PESO');
    renderDocStage(peso, el, $('#docPesoMeta'));
    renderDocStage(rest, $('#docFeso'), $('#docFesoMeta'));
  } catch (e) {
    el.innerHTML = '<div class="empty" style="padding:20px">文件接口不可用：请双击桌面「云动助手」重启服务，然后刷新本页</div>';
  }
}

function renderDocStage(items, el, metaEl) {
  if (!el) return;
  if (!items.length) { el.innerHTML = '<div class="empty" style="padding:20px">无</div>'; return; }
  const done = items.filter((x) => x.status !== '缺失').length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  if (metaEl) metaEl.textContent = `${done}/${items.length}（${pct}%）`;
  const missing = items.filter((x) => x.status === '缺失');
  const tip = missing.length ? '缺少：' + missing.map((x) => `${x.name}（${x.owner}）`).join('、') : '全部已生成 / 已导入';
  const groups = {};
  items.forEach((x) => { (groups[x.group] = groups[x.group] || []).push(x); });
  el.innerHTML = `
    <div title="${esc(tip)}" style="margin-bottom:10px;cursor:help">
      <div class="bar" style="height:8px"><i style="width:${pct}%;background:var(--accent)"></i></div>
    </div>
    ${Object.entries(groups).map(([g, arr]) => `
      <div style="font-size:11px;color:var(--muted);margin:8px 0 4px">${esc(g)} · ${arr.length} 项</div>
      ${arr.map((x) => `<div class="doc-row">
        <span class="doc-seq">${x.seq}</span>
        <span class="doc-name">${esc(x.name)}</span>
        <span class="doc-owner">${esc(x.owner)}</span>
        <span class="pill ${x.status === '已盖章' ? 'done' : x.status === '缺失' ? 'todo' : 'doing'}">${esc(x.status)}</span>
        ${(x.attachments || []).length ? `<span class="sub" title="${esc((x.attachments || []).map((a) => a.name).join('\n'))}">附件 ${(x.attachments || []).length}</span>` : ''}
        ${x.file ? `<a class="doc-link" href="/api/docs/file?id=${encodeURIComponent(x.id)}" target="_blank">打开</a>` : ''}
        <button class="btn ghost sm" data-act="doc-status" data-id="${esc(x.id)}">更新</button>
      </div>`).join('')}
    `).join('')}`;
}

async function genDocs(pid, partId) {
  try {
    const r = await fetch('/api/docs/generate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: pid, partId }),
    }).then((x) => x.json());
    if (!r.ok) throw new Error(r.error || '失败');
    toast(`已生成 ${r.generated} 份供应商资料`);
    S.db = await fetchJSON('/api/state');
    render();
  } catch (e) {
    toast('生成失败：' + e.message);
  }
}

function openDocStatus(id) {
  const it = ((S.docs || {}).items || []).find((x) => x.id === id);
  if (!it) return;
  const opts = ['整理中', '审核中', '盖章中', '已盖章', '缺失']
    .map((s) => `<option ${s === it.status ? 'selected' : ''}>${s}</option>`).join('');
  openModal('文件状态 · ' + it.name, `
    <div class="form-row"><label>状态</label><select id="dsStatus">${opts}</select></div>
    <div class="form-row"><label>备注</label><input id="dsNote" value="${esc(it.note || '')}"></div>
    <div class="hint-box">负责人：${esc(it.owner)}</div>`,
    `<button class="btn ghost" onclick="closeModal()">取消</button><button class="btn primary" id="dsSave">保存</button>`);
  $('#dsSave').onclick = async () => {
    const r = await fetch('/api/docs/status', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: S.projectId, id, status: $('#dsStatus').value, note: $('#dsNote').value }),
    }).then((x) => x.json());
    if (r.ok) { closeModal(); loadDocs(S.projectId, S.partId); toast('状态已更新'); }
    else toast('保存失败');
  };
}

async function importDocs(files) {
  for (const f of files) {
    const b64 = await new Promise((res) => {
      const rd = new FileReader();
      rd.onload = () => res(String(rd.result).split(',')[1] || '');
      rd.readAsDataURL(f);
    });
    await fetch('/api/docs/import', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId: S.projectId, partId: S.partId, name: f.name, data: b64 }),
    }).catch(() => {});
  }
  S.db = await fetchJSON('/api/state');
  render();
  toast('导入完成，已按文件名匹配');
}

function kpiStrip(st) {
  return `
    <div class="kpi navy"><div class="lab">应交付</div><div class="val">${st.total}</div><div class="hint">当前零件号</div></div>
    <div class="kpi green"><div class="lab">已完成</div><div class="val">${st.done}</div><div class="hint">齐套率 ${st.rate}%</div></div>
    <div class="kpi red"><div class="lab">逾期</div><div class="val">${st.overdue}</div><div class="hint">需立即处理</div></div>
    <div class="kpi amber"><div class="lab">临期 7 天</div><div class="val">${st.warn}</div><div class="hint">本周到期</div></div>`;
}

function deliverableRow(d, today) {
  const isDoc = !!d.docCategory;
  const st = isDoc ? (d.docStatus || '缺失') : statusOf(d, today);
  const depts = S.db.dictionaries.departments;
  const owners = S.db.dictionaries.owners;
  const mats = S.db.dictionaries.maturity;
  const docOpts = ['缺失', '整理中', '审核中', '盖章中', '已盖章'];
  return `
  <tr data-row="${esc(d.id)}" data-status="${esc(st)}">
    <td><div class="dcode">${esc(d.docCategory || '任务')}</div></td>
    <td><div class="dcode">${esc(d.code)}</div></td>
    <td>
      <div class="dname">${esc(d.name)}${d.required ? '' : ' <span class="pill tag" style="font-size:9px">选做</span>'}${isDoc && (d.attachments || []).length ? ` <span class="sub" style="font-size:10px">附件 ${d.attachments.length}</span>` : ''}</div>
      <div class="dcode" title="${esc(d.nameEn || '')}">${esc(d.nameEn || '')}</div>
    </td>
    <td>${isDoc ? '—' : `<select class="cell-input" data-field="milestoneId" data-id="${esc(d.id)}">
      <option value="">未关联</option>
      ${milestonesOf(d.projectId).map((m) => `<option value="${esc(m.id)}" ${d.milestoneId === m.id ? 'selected' : ''}>${esc((m.phaseCode ? m.phaseCode + ' ' : '') + m.name)}</option>`).join('')}
    </select>`}</td>
    <td>${isDoc ? esc(d.dept || '') : `<select class="cell-input" data-field="dept" data-id="${esc(d.id)}">
      ${depts.map((x) => `<option ${d.dept === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
      <option value="__new">＋ 新增…</option>
    </select>`}</td>
    <td>${isDoc ? '—' : `<select class="cell-input" data-field="owner" data-id="${esc(d.id)}">
      ${owners.map((x) => `<option ${d.owner === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
      <option value="__new">＋</option>
    </select>`}</td>
    <td>${isDoc ? '—' : `<input type="date" class="cell-input" data-field="planDate" data-id="${esc(d.id)}" value="${esc(d.planDate || '')}">`}</td>
    <td>${isDoc ? '—' : `<input type="date" class="cell-input" data-field="commitDate" data-id="${esc(d.id)}" value="${esc(d.commitDate || '')}">`}</td>
    <td>${isDoc ? '—' : `<input type="date" class="cell-input ${d.actualDate ? 'done' : ''}" data-field="actualDate" data-id="${esc(d.id)}" value="${esc(d.actualDate || '')}">`}</td>
    <td>${isDoc ? '—' : `<select class="cell-input" data-field="maturity" data-id="${esc(d.id)}">
      ${mats.map((x) => `<option ${d.maturity === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}
      <option value="__new">＋</option>
    </select>`}</td>
    <td class="status-cell">${isDoc ? `<select class="cell-input" data-field="docStatus" data-id="${esc(d.id)}">
      ${docOpts.map((x) => `<option ${d.docStatus === x ? 'selected' : ''}>${x}</option>`).join('')}
    </select>` : pill(st)}</td>
    <td>${isDoc ? (d.file ? `<a class="doc-link" href="/api/docs/file?id=${encodeURIComponent(d.id)}" target="_blank">打开</a>` : '—') : `<input class="cell-input" data-field="evidence" data-id="${esc(d.id)}" value="${esc(d.evidence || '')}" placeholder="—">`}</td>
    <td><button class="icon-btn" title="删除" data-act="del-deliverable" data-id="${esc(d.id)}" style="font-size:16px">×</button></td>
  </tr>`;
}

/* ================================================ 里程碑 */
function viewMilestones() {
  const p = P(S.projectId) || S.db.projects[0];
  if (!p) return `<div class="empty">还没有项目。</div>`;
  S.projectId = p.id;
  const today = todayISO();
  const ms = milestonesOf(p.id);
  const prog = msProgress(p.id, today);
  const next = nextMilestone(p.id, today, ['P3', 'P5', 'P8']);
  const parts = partsOf(p.id);

  return `
  <div class="page-head">
    <div><h1>里程碑与项目进度</h1><p>P0–P9 项目级共享，E1–E4 软件节点插在 P4 与 P5 之间</p></div>
    <div class="page-actions">
            <select class="cell-input" style="height:34px;width:auto" data-act="switch-ms-project">
              ${S.db.projects.map((x) => `<option value="${esc(x.id)}" ${x.id === p.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}
            </select>
            <button class="btn primary" data-act="new-milestone" data-project="${esc(p.id)}">＋ 里程碑</button>
    </div>
  </div>

  <div class="card" style="margin-bottom:14px">
    <div class="card-body" style="display:flex;gap:26px;flex-wrap:wrap;font-size:12px;color:var(--muted)">
            <div><span>项目</span> <b style="color:var(--ink);font-size:13px">${esc(p.name)}</b></div>
            <div><span>地区</span> ${esc(p.region || '—')}</div>
            <div><span>DRE</span> ${esc((p.dre || '—').replace(/\n/g, ' / '))}</div>
            <div><span>件号</span> ${parts.length}</div>
            <div><span>下一节点</span> ${next ? esc((next.phaseCode || '') + ' ' + next.name + ' · ' + (next.planDate || '待定')) : '—'}</div>
    </div>
  </div>

  <div class="kpis" style="grid-template-columns:repeat(4,1fr)">
    <div class="kpi navy"><div class="lab">节点总数</div><div class="val">${prog.total}</div><div class="hint">含已导入日期 ${ms.filter((m) => m.planDate).length} 个</div></div>
    <div class="kpi green"><div class="lab">已达成</div><div class="val">${prog.done}</div><div class="hint">填了实际日期</div></div>
    <div class="kpi red"><div class="lab">逾期</div><div class="val">${prog.overdue}</div><div class="hint">有关联交付物且未完成</div></div>
    <div class="kpi amber"><div class="lab">待确认</div><div class="val">${prog.unknown}</div><div class="hint">有日期但未确认达成</div></div>
  </div>

  <div class="card" style="margin-bottom:14px">
    <div class="card-head"><h3>里程碑时间轴</h3><span class="sub">点卡片看关联交付物</span></div>
    <div class="card-body">
            <div class="timeline">
              ${ms.map((m) => {
                const i = msInfo(m, today);
                return `<div class="ms-card ${i.status}" data-act="ms-detail" data-id="${esc(m.id)}">
                        <div class="ms-date">${esc(m.planDate || '待定')}${m.actualDate ? ' → ' + esc(m.actualDate) : ''}</div>
                        <div class="ms-name">${m.phaseCode ? `<span class="ms-phase">${esc(m.phaseCode)}</span>` : ''}${esc(m.name)}</div>
                        <div class="ms-bar"><i style="width:${i.rate || 0}%"></i></div>
                        <div class="ms-meta"><span>${i.total ? i.done + '/' + i.total + ' 项' : '无关联'}</span><span>${i.rate == null ? '—' : i.rate + '%'}</span></div>
                </div>`;
              }).join('')}
            </div>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><h3>里程碑台账</h3><span class="sub">计划 / 实际可直接改；「关联」查看挂接的交付物</span></div>
    <div class="card-body tight">
            <table class="tbl ms-table">
              <thead><tr>
                <th style="width:170px">里程碑</th><th style="width:66px">类型</th>
                <th style="width:138px">计划</th><th style="width:138px">实际</th>
                <th style="width:60px">关联</th><th style="width:60px">完成</th><th style="width:60px">逾期</th>
                <th style="width:160px">就绪度</th><th style="width:78px">状态</th><th style="width:110px"></th>
              </tr></thead>
              <tbody>
                ${ms.map((m) => {
                        const i = msInfo(m, today);
                        return `<tr>
                          <td><div class="dname">${m.phaseCode ? `<span class="ms-phase">${esc(m.phaseCode)}</span>` : ''}${esc(m.name)}</div><div class="dcode">${esc(m.id)}</div></td>
                          <td><span class="ms-type">${esc(MS_TYPE_CN[m.type] || m.type || '—')}</span></td>
                          <td><input type="date" class="cell-input" data-ms-field="planDate" data-id="${esc(m.id)}" value="${esc(m.planDate || '')}"></td>
                          <td><input type="date" class="cell-input ${m.actualDate ? 'done' : ''}" data-ms-field="actualDate" data-id="${esc(m.id)}" value="${esc(m.actualDate || '')}"></td>
                          <td class="num">${i.total}</td>
                          <td class="num">${i.done}</td>
                          <td class="num" style="color:${i.overdue ? 'var(--red)' : 'inherit'}">${i.overdue}</td>
                          <td>
                            <div style="display:flex;align-items:center;gap:8px">
                                    <div class="bar ${i.status === 'overdue' ? 'red' : i.status === 'done' ? 'green' : 'amber'}" style="flex:1"><i style="width:${i.rate || 0}%"></i></div>
                                    <span style="font-size:11px;color:var(--muted);width:40px;text-align:right">${i.rate == null ? '—' : i.rate + '%'}</span>
                            </div>
                          </td>
                          <td>${pill(i.status)}</td>
                          <td>
                            <button class="btn ghost sm" data-act="ms-detail" data-id="${esc(m.id)}">关联</button>
                            <button class="icon-btn" data-act="del-ms" data-id="${esc(m.id)}" title="删除里程碑" style="font-size:16px">×</button>
                          </td>
                        </tr>`;
                }).join('')}
              </tbody>
            </table>
    </div>
  </div>

  ${p.statusText ? `<div class="card" style="margin-top:14px">
    <div class="card-head"><h3>项目动态</h3><span class="sub">来自项目情况表</span></div>
    <div class="card-body" style="white-space:pre-wrap;line-height:1.9;font-size:12.5px">${esc(p.statusText)}</div>
  </div>` : ''}`;
}

/* ================================================ 交付物矩阵 */
function viewMatrix() {
  const projectId = S.matrixProject || (S.db.projects[0] && S.db.projects[0].id);
  S.matrixProject = projectId;
  const parts = partsOf(projectId);
  if (!parts.length) return `<div class="empty">该项目还没有零件号。</div>`;

  const byName = new Map();
  for (const pn of parts) {
    for (const d of delsOf(pn.id)) {
            const key = d.name;
            if (!byName.has(key)) byName.set(key, { name: d.name, code: d.code, group: d.group, cells: {} });
            byName.get(key).cells[pn.id] = d;
    }
  }
  const rows = [...byName.values()].sort((a, b) => (a.group === b.group ? 0 : a.group < b.group ? -1 : 1) || a.name.localeCompare(b.name, 'zh'));
  const groups = [...new Set(rows.map((r) => r.group))];
  const today = todayISO();

  return `
  <div class="page-head">
    <div><h1>交付物矩阵</h1><p>行是交付物，列是零件号 —— 一眼看出哪个市场卡在哪一项</p></div>
    <div class="page-actions">
            <select class="cell-input" style="height:34px;width:auto" data-act="switch-matrix-project">
              ${S.db.projects.map((p) => `<option value="${esc(p.id)}" ${p.id === projectId ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
            </select>
    </div>
  </div>

  <div class="card">
    <div class="card-body tight matrix-wrap" style="max-height:calc(100vh - 210px)">
            <table class="matrix">
              <thead><tr>
                <th>交付物</th>
                ${parts.map((pn) => `<th>${esc(maskCode(pn.pn))}<br><span style="font-weight:400;font-size:10px">${esc(pn.market)} · ${esc(pn.templateId)}</span></th>`).join('')}
              </tr></thead>
              <tbody>
                ${groups.map((g) => `
                        <tr><th colspan="${parts.length + 1}" style="background:#f1f5f9;color:var(--accent-2);font-size:11px">${esc(g)}</th></tr>
                        ${rows.filter((r) => r.group === g).map((r) => `
                          <tr>
                            <th>${esc(r.name)}<small>${esc(r.code)}</small></th>
                            ${parts.map((pn) => {
                                    const d = r.cells[pn.id];
                                    if (!d) return `<td class="mcell empty"></td>`;
                                    const st = statusOf(d, today);
                                    const [bg, fg, ch] = STATUS_COLOR[st];
                                    return `<td class="mcell" data-act="jump" data-part="${esc(pn.id)}" data-id="${esc(d.id)}" title="${esc(d.name)} · ${STATUS_CN[st]} · 承诺 ${esc(d.commitDate || d.planDate || '')}">
                                      <span class="mc" style="background:${bg};color:${fg}">${ch}</span></td>`;
                            }).join('')}
                          </tr>`).join('')}
                `).join('')}
              </tbody>
            </table>
    </div>
  </div>

  <div style="margin-top:12px;display:flex;gap:16px;font-size:11px;color:var(--muted);align-items:center">
    ${Object.entries(STATUS_CN).map(([k, v]) => `<span style="display:flex;gap:5px;align-items:center"><span class="dot-s ${k}"></span>${v}</span>`).join('')}
    <span style="margin-left:auto">点击格子跳转到该交付物</span>
  </div>`;
}

/* ================================================ 模板库 */
function viewTemplates() {
  const today = todayISO();
  return `
  <div class="page-head">
    <div><h1>模板库</h1><p>从实际提交包里沉淀的交付物清单，套用到零件号即可自动生成台账</p></div>
  </div>
  <div class="tpl-grid">
    ${S.tpl.map((t) => {
            const items = t.groups.flatMap((g) => g.items);
            return `
            <div class="card tpl-card">
              <div class="tpl-head">
                <div class="tpl-name"><span style="width:8px;height:8px;border-radius:50%;background:${t.color}"></span>${esc(t.name)}</div>
                <div class="tpl-desc">${esc(t.desc)}</div>
                <div class="tpl-stat">
                        <span><b>${t.groups.length}</b> 分组</span>
                        <span><b>${items.length}</b> 项</span>
                        <span><b>${new Set(items.map((i) => i.dept)).size}</b> 部门</span>
                </div>
              </div>
              <div class="tpl-groups">
                ${t.groups.map((g) => `
                        <details class="tpl-group" ${t.groups.indexOf(g) === 0 ? 'open' : ''}>
                          <summary>${esc(g.name)}<span style="font-weight:400;color:var(--muted-2)">${g.items.length} 项</span></summary>
                          <div class="tpl-items">
                            ${g.items.map((it) => `<div class="tpl-item"><span>${esc(it.name)}</span><span class="meta">${esc(it.dept)}</span></div>`).join('')}
                          </div>
                        </details>`).join('')}
              </div>
              <div class="tpl-foot">
                <select data-role="apply-part-${esc(t.id)}">
                        ${S.db.parts.map((pn) => {
                          const p = P(pn.projectId);
                          return `<option value="${esc(pn.id)}">${esc(p ? p.name : '')} / ${esc(maskCode(pn.pn))} (${esc(pn.market)})</option>`;
                        }).join('')}
                </select>
                <button class="btn primary sm" data-act="apply-template-to" data-tpl="${esc(t.id)}">套用</button>
              </div>
            </div>`;
    }).join('')}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head"><h3>模板与提交包对照</h3><span class="sub">PESO / FESO 来自《工程签署文件清单》，E4 来自软件提测报告包</span></div>
    <div class="card-body" style="font-size:12px;color:var(--muted);line-height:1.9">
            <b style="color:var(--ink)">PESO</b>：供应商资料 8 项 + 主机厂资料 15 项 + EMC 专项 5 项 + 有害物质专项 6 项，共 34 项。<br>
            <b style="color:var(--ink)">FESO</b>：在 PESO 基础上追加 MB2、装配性、整车路试、外观批准、封样 5 项，共 39 项。<br>
            <b style="color:var(--ink)">E4</b>：功能自测 3 项 + 网络自测 4 项 + 诊断自测 4 项 + 提交核查 2 项，共 13 项。<br>
            <span style="color:var(--muted-2)">注：MB1、系统 DVP&R、系统试验报告在清单中标注为“否”，模板中标记为“选做”。</span>
    </div>
  </div>`;
}

/* ================================================ 报告中心 */
function buildReportLocal(projectId, start, end) {
  const today = todayISO();
  const ws = start || addDays(today, -6);
  const we = end || today;
  let parts = S.db.parts;
  let dels = S.db.deliverables;
  if (projectId) {
    parts = parts.filter((p) => p.projectId === projectId);
    dels = dels.filter((d) => d.projectId === projectId);
  }
  const pids = new Set(parts.map((p) => p.id));
  dels = dels.filter((d) => pids.has(d.partId));
  const withSt = dels.map((d) => ({ ...d, _st: statusOf(d, today) }));
  const kpi = stats(dels, today);

  const partRows = parts.map((pn) => {
    const sub = withSt.filter((d) => d.partId === pn.id);
    const s = stats(sub, today);
    return { ...pn, ...s };
  });
  const deptMap = {};
  withSt.forEach((d) => (deptMap[d.dept] = deptMap[d.dept] || []).push(d));
  const deptRows = Object.entries(deptMap).map(([dept, list]) => ({ dept, ...stats(list, today) }))
    .sort((a, b) => b.total - a.total);

  const inWeek = (iso) => iso && iso >= ws && iso <= we;
  const doneThisWeek = withSt.filter((d) => inWeek(d.actualDate));
  const nextWeek = withSt.filter((d) => d._st !== 'done' && (() => {
    const due = d.commitDate || d.planDate;
    return due && due >= today && due <= addDays(today, 7);
  })());
  const issues = S.db.issues.filter((i) => !projectId || i.projectId === projectId);
  const projects = projectId ? S.db.projects.filter((p) => p.id === projectId) : S.db.projects;

  const msRows = (S.db.milestones || [])
    .filter((m) => projects.some((p) => p.id === m.projectId))
    .map((m) => {
            const linked = withSt.filter((d) => d.milestoneId === m.id);
            const dn = linked.filter((d) => d._st === 'done').length;
            const od = linked.filter((d) => d._st === 'overdue').length;
            const pj = S.db.projects.find((p) => p.id === m.projectId);
            return {
              ...m, total: linked.length, done: dn, overdue: od,
              projectName: pj ? pj.name : '',
              rate: linked.length ? Math.round((dn / linked.length) * 1000) / 10 : null,
              status: msStatus(m, today, dn, linked.length),
            };
    })
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  return { ws, we, projects, parts, kpi, partRows, deptRows, doneThisWeek, nextWeek, issues, msRows, withSt };
}

function viewReport() {
  const today = todayISO();
  if (!S.reportEnd) S.reportEnd = today;
  if (!S.reportStart) S.reportStart = addDays(today, -6);
  const r = buildReportLocal(S.reportProject, S.reportStart, S.reportEnd);
  const health = r.kpi.overdue >= 5 ? 'red' : r.kpi.overdue >= 1 ? 'amber' : 'green';
  const healthCN = { red: '红', amber: '黄', green: '绿' }[health];

  return `
  <div class="page-head">
    <div><h1>报告</h1><p>周报 / 汇报 PPT 由台账自动生成，导出后可继续编辑</p></div>
  </div>
  <div class="report-layout">
    <div class="card no-print">
            <div class="card-head"><h3>生成设置</h3></div>
            <div class="card-body">
              <div class="form-row">
                <label>项目范围</label>
                <select id="repProject">
                        <option value="">全部项目</option>
                        ${S.db.projects.map((p) => `<option value="${esc(p.id)}" ${S.reportProject === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
                </select>
              </div>
              <div class="form-grid2">
                <div class="form-row"><label>开始</label><input type="date" id="repStart" value="${esc(S.reportStart)}"></div>
                <div class="form-row"><label>结束</label><input type="date" id="repEnd" value="${esc(S.reportEnd)}"></div>
              </div>
              <div style="display:grid;gap:8px;margin-top:6px">
                <button class="btn primary" data-act="export" data-kind="docx">导出 Word 周报</button>
                <button class="btn primary" data-act="export" data-kind="pptx" style="background:var(--accent-2)">导出 PPT 汇报</button>
                <button class="btn ghost" data-act="export" data-kind="xlsx">导出 Excel 台账</button>
                <button class="btn ghost" data-act="print">打印 / 存 PDF</button>
              </div>
              <div style="margin-top:16px;border-top:1px solid var(--line-2);padding-top:12px">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                        <b style="font-size:12px">每日快照</b>
                        <button class="btn ghost sm" data-act="make-snapshot">生成本日</button>
                </div>
                <div id="snapList" style="font-size:11px;color:var(--muted)">加载中…</div>
              </div>
              <div class="hint-box" style="margin:14px 0 0">
                导出内容与右侧预览一致。<br>
                快照每日首次打开时自动生成，用于月底对比和月度总结。
              </div>
            </div>
    </div>

    <div class="report-preview" id="reportPreview">
            <h1>${esc(r.projects.length === 1 ? r.projects[0].name : '项目群')} · 项目周报</h1>
            <div class="rsub">周期：${esc(r.ws)} ~ ${esc(r.we)}　|　生成：${esc(today)}　|　数据口径：交付物台账（已脱敏）</div>

            <h2>一、本周结论</h2>
            <p>整体健康度：<span class="rag ${health}">${healthCN}</span>　
            交付物 ${r.kpi.total} 项，已完成 ${r.kpi.done} 项，齐套率 <b>${r.kpi.rate}%</b>，
            逾期 <b style="color:var(--red)">${r.kpi.overdue}</b> 项，临期 ${r.kpi.warn} 项，
            本周新增完成 ${r.doneThisWeek.length} 项。</p>

            <h2>二、各零件号进展</h2>
            <table><thead><tr><th>零件号</th><th>市场</th><th>阶段</th><th>已完成 / 总数</th><th>逾期</th><th>齐套率</th></tr></thead>
            <tbody>${r.partRows.map((x) => `<tr><td>${esc(maskCode(x.pn))}</td><td>${esc(x.market)}</td><td>${esc(x.templateId)}</td>
              <td>${x.done} / ${x.total}</td><td>${x.overdue}</td><td>${x.rate}%</td></tr>`).join('')}</tbody></table>

            <h2>三、各部门对齐</h2>
            <table><thead><tr><th>部门</th><th>承担</th><th>完成</th><th>逾期</th><th>齐套率</th></tr></thead>
            <tbody>${r.deptRows.map((x) => `<tr><td>${esc(x.dept)}</td><td>${x.total}</td><td>${x.done}</td>
              <td style="color:${x.overdue ? 'var(--red)' : 'inherit'}">${x.overdue}</td><td>${x.rate}%</td></tr>`).join('')}</tbody></table>

            <h2>四、里程碑达成</h2>
            ${r.msRows.length ? `<table><thead><tr><th>里程碑</th><th>项目</th><th>计划</th><th>实际</th><th>关联</th><th>就绪度</th><th>状态</th></tr></thead>
            <tbody>${r.msRows.slice(0, 14).map((m) => `<tr><td>${esc((m.phaseCode ? m.phaseCode + ' ' : '') + m.name)}</td><td>${esc(m.projectName || '')}</td>
              <td>${esc(m.planDate)}</td><td>${esc(m.actualDate || '—')}</td><td>${m.total}</td>
              <td>${m.rate == null ? '—' : m.rate + '%'}</td><td>${MS_CN[m.status] || m.status}</td></tr>`).join('')}</tbody></table>` : '<p>暂无里程碑。</p>'}

            <h2>五、风险与问题</h2>
            ${r.issues.length ? `<table><thead><tr><th>等级</th><th>问题</th><th>部门</th><th>责任人</th><th>到期</th></tr></thead>
            <tbody>${r.issues.map((i) => `<tr><td>${esc(i.level)}</td><td>${esc(i.title)}</td><td>${esc(i.dept)}</td><td>${esc(i.owner)}</td><td>${esc(i.due)}</td></tr>`).join('')}</tbody></table>` : '<p>本周无新增高风险问题。</p>'}

            <h2>六、下周重点</h2>
            ${r.nextWeek.length ? `<ul>${r.nextWeek.slice(0, 10).map((d) => `<li>${esc(d.name)}（${esc(d.dept)} · ${esc(maskCode(d.partId))}）— 承诺 ${esc(d.commitDate || d.planDate)}</li>`).join('')}</ul>` : '<p>无临期交付物。</p>'}

            <h2>七、需要支持与决策</h2>
            ${r.issues.filter((i) => i.level === '高').length
              ? `<ul>${r.issues.filter((i) => i.level === '高').map((i) => `<li>${esc(i.title)} —— 请 ${esc(i.dept)} 在 ${esc(i.due)} 前给出结论。</li>`).join('')}</ul>`
              : '<p>暂无。</p>'}
            <p style="margin-top:26px;color:var(--muted-2);font-size:11px">本报告由「云动项目管理助手」自动生成。</p>
    </div>
  </div>`;
}

/* ================================================ SOR 导入 */
function viewSor() {
  return `
  <div class="page-head">
    <div><h1>SOR 导入与脱敏</h1><p>在本机内存里解析、替换、落盘，原始文件不写入磁盘</p></div>
  </div>
  <div class="hint-box">
    流程：上传 → 本机解析 → 真名替换为代号 → 只把 <b>.sanitized.md</b> 写到 <code>sor/</code> 目录。
    原始文件只存在于内存，处理完即释放；AI 只读脱敏产物。
  </div>
  <div class="card">
    <div class="card-body">
            <div class="drop-zone" id="dropZone">
              <div class="dz-icon">⇪</div>
              <div class="dz-title">把 SOR 拖到这里</div>
              <div class="dz-sub">或 <label class="dz-pick">点此选择文件<input type="file" id="sorFile" accept=".docx,.xlsx,.pdf,.txt,.md" hidden></label></div>
              <div class="dz-tip">docx / xlsx / pdf（文字版）/ txt　·　上限 60MB</div>
            </div>
            <div id="sorResult"></div>
    </div>
  </div>`;
}

async function uploadSOR(file, write = false) {
  const box = $('#sorResult');
  box.innerHTML = `<div class="empty">${write ? '正在写入脱敏文件…' : '正在本机解析与脱敏…'}</div>`;
  try {
    const res = await fetch('/api/sor/import' + (write ? '?write=1' : ''), {
            method: 'POST',
            headers: { 'X-Filename': encodeURIComponent(file.name) },
            body: file,
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.error || '处理失败');
    const v = await fetch('/api/vault').then((r) => r.json()).catch(() => null);
    if (v) { S.vault = v.mapping || S.vault; S.vaultStatus = v.status || S.vaultStatus; }
    if (data.written) {
            S.pendingSor = null;
            renderSorResult(data);
            toast('已写入：' + data.file);
    } else {
            renderSorPreview(data, file);
    }
  } catch (e) {
    box.innerHTML = `<div class="empty">处理失败：${esc(e.message)}</div>`;
  }
}

function sorStats(st, q) {
  q = q || {};
  const ratioPct = Math.round((q.ratio || 0) * 100);
  const bad = q.chars != null && (q.ratio < 0.15 || q.chars < 120);
  return `<div class="kpis" style="grid-template-columns:repeat(4,1fr);margin-bottom:8px">
    <div class="kpi teal"><div class="lab">映射表替换</div><div class="val">${st.terms || 0}</div><div class="hint">来自真名映射</div></div>
    <div class="kpi green"><div class="lab">自动识别</div><div class="val">${st.auto || 0}</div><div class="hint">零件号 / 项目代号</div></div>
    <div class="kpi amber"><div class="lab">电话</div><div class="val">${st.phone || 0}</div><div class="hint">已打码</div></div>
    <div class="kpi navy"><div class="lab">邮箱</div><div class="val">${st.email || 0}</div><div class="hint">已打码</div></div>
  </div>
  <div style="font-size:11px;color:var(--muted);margin:0 0 8px">
    提取 ${q.chars || 0} 字${q.pages ? ' · ' + q.pages + ' 页' : ''} · 中文占比 ${ratioPct}%
  </div>
  ${(q.pageChars && q.pageChars.length) ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 12px">
    ${q.pageChars.map((p) => `<span class="pill ${p.chars < 20 ? 'overdue' : 'todo'}" style="font-size:10px">第 ${p.page} 页 ${p.chars} 字</span>`).join('')}
  </div>` : ''}
  ${(q.emptyPages > 0) ? `<div class="hint-box" style="background:#fef2f2;border-color:#fecaca;color:#991b1b">
            <b>有 ${q.emptyPages} 页没有提取到文字。</b>这些页大概率是扫描图片，不是文本——正文如果都在这些页里，我看不到。
            请改用 <b>.docx</b> 原件，或先做 OCR 再导入。
    </div>` : ''}
  ${bad ? `<div class="hint-box" style="background:#fef2f2;border-color:#fecaca;color:#991b1b">
            <b>提取质量偏低。</b>这份文件可能是扫描件、加密，或字体缺少 Unicode 映射。
            建议用 Word / WPS 打开后另存为 <b>.docx</b> 再导入，识别会完整得多。
    </div>` : ''}`;
}

function renderSorPreview(d, file) {
  S.pendingSor = file;
  const risky = (d.suspects || []).filter((s) => s.indexOf('单位') >= 0 || s.indexOf('人名') >= 0);
  const others = (d.suspects || []).filter((s) => !(s.indexOf('单位') >= 0 || s.indexOf('人名') >= 0));
  $('#sorResult').innerHTML = `
    <div class="card" style="margin-top:14px">
            <div class="card-head"><h3>预览：确认后才写入</h3><span class="sub">原文件仍在内存，尚未落盘</span></div>
            <div class="card-body">
              ${sorStats(d.stats || {}, d.quality)}
              ${risky.length ? `<div class="hint-box" style="background:#fef2f2;border-color:#fecaca;color:#991b1b">
                <b>检测到可能未替换的单位 / 人名，建议先到「设置 → 真名映射」补上再重来：</b><br>${risky.map(esc).join('<br>')}
              </div>` : `<div class="hint-box">没发现明显的单位 / 人名残留。</div>`}
              ${others.length ? `<div class="hint-box" style="background:#fff7ed;border-color:#fed7aa;color:#9a3412">
                ${others.map(esc).join('<br>')}</div>` : ''}
              <div style="display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px">
                <b style="font-size:12px">脱敏预览</b>
                <div style="display:flex;gap:8px">
                        <button class="btn ghost" data-act="sor-cancel">取消</button>
                        <button class="btn primary" data-act="sor-confirm">确认写入</button>
                </div>
              </div>
              <pre class="sor-preview" id="sorPreview">${esc(d.preview)}</pre>
            </div>
    </div>`;
}

function renderSorResult(d) {
  const st = d.stats || {};
  $('#sorResult').innerHTML = `
    <div class="card" style="margin-top:14px">
            <div class="card-head"><h3>已生成脱敏文件</h3><span class="sub">${esc(d.chars)} 字</span></div>
            <div class="card-body">
              ${sorStats(st, d.quality)}
              <div class="form-row"><label>输出文件（已写入本机）</label>
                <input value="${esc(d.file)}" readonly onclick="this.select()">
              </div>
              ${(d.suspects && d.suspects.length) ? `<div class="hint-box" style="background:#fff7ed;border-color:#fed7aa;color:#9a3412">
                <b>以下内容没有被替换，建议先补进「设置 → 真名映射」再重新导入：</b><br>${d.suspects.map(esc).join('<br>')}
              </div>` : ''}
              <div style="display:flex;justify-content:space-between;align-items:center;margin:12px 0 8px">
                <b style="font-size:12px">脱敏预览（前 4000 字）</b>
                <button class="btn ghost sm" id="copySor">复制全文</button>
              </div>
              <pre class="sor-preview" id="sorPreview">${esc(d.preview)}</pre>
            </div>
    </div>`;
  const btn = $('#copySor');
  if (btn) btn.onclick = () => {
    navigator.clipboard.writeText($('#sorPreview').textContent)
            .then(() => toast('已复制')).catch(() => toast('复制失败'));
  };
}

/* ================================================ 设置 */
function viewSettings() {
  const d = S.db.dictionaries;
  const dicts = [
    ['departments', '责任部门'], ['owners', '责任人'], ['markets', '市场'],
    ['stages', '阶段'], ['maturity', '成熟度'], ['customers', '客户'],
    ['brands', '品牌'], ['platforms', '平台'],
  ];
  return `
  <div class="page-head">
    <div><h1>设置</h1><p>客户、字典、真名映射与工具入口</p></div>
    <div class="page-actions">
            <button class="btn ghost" data-act="export-json">导出数据 JSON</button>
            <button class="btn primary" data-act="save-dicts">保存字典</button>
    </div>
  </div>

  <div class="card" style="margin-bottom:14px">
    <div class="card-head"><h3>工具</h3><span class="sub">低频功能统一收在这里</span></div>
    <div class="card-body">
            <div class="tool-grid">
              <a class="tool-card" href="#/templates"><b>模板库</b><span>PESO / FESO / E4 模板，套用到零件号</span></a>
              <a class="tool-card" href="#/quality"><b>数据质量</b><span>日期倒挂、重复件号、命名重复</span></a>
              <a class="tool-card" href="#/sor"><b>SOR 导入</b><span>拖入 SOR，脱敏后入库</span></a>
            </div>
    </div>
  </div>

  <div class="card" style="margin-bottom:14px">
    <div class="card-head"><h3>局域网访问</h3><span class="sub">${S.info.readonly ? '只读模式' : '本机可编辑'}</span></div>
    <div class="card-body">
            <div style="font-size:12.5px;line-height:2">
              <div>局域网地址：<code id="lanUrl">${esc(S.info.lan || '未检测到，请确认已联网')}</code></div>
              <div>访问码：<b>${esc(S.info.code || '仅本机可见')}</b></div>
              <div style="color:var(--muted);font-size:11.5px">其他设备打开上面的地址，输入访问码即可查看，但不能修改数据。</div>
              <div style="margin-top:8px"><button class="btn ghost sm" data-act="open-firewall">开放防火墙端口</button></div>
            </div>
    </div>
  </div>

  <div class="hint-box">
    字典是“可生长”的：在交付物表格里选择「＋ 新增」录入一次，就会自动进入这里成为选项。
    建议定期合并同义项（如“软件部 / 软件科”），保持选项干净。
  </div>

  <div class="dict-grid">
    ${dicts.map(([key, label]) => `
            <div class="card dict-card">
              <h4>${esc(label)} <span>dict.${esc(key)} · ${(d[key] || []).length} 项</span></h4>
              <textarea data-dict="${esc(key)}">${esc((d[key] || []).join('\n'))}</textarea>
            </div>`).join('')}
  </div>

  <div class="card" style="margin-top:14px">
    <div class="card-head">
            <h3>真名映射 <span class="sub" style="font-weight:400">本地加密 · 不进入项目数据</span></h3>
            <span class="sub">${S.vaultStatus.encrypted ? 'DPAPI 已加密' : '未加密（非 Windows 环境）'}</span>
    </div>
    <div class="card-body">
            <div class="dict-grid">
              ${[['projects', '项目', 'P-001=T13T'],
                 ['parts', '零件号', 'PN-001=703005367AA'],
                 ['customers', '客户', '客户 A=奇瑞'],
                 ['people', '人员', '张工=张三'],
                 ['suppliers', '供应商', '供应商 A=某某']].map(([k, label, ph]) => `
                <div class="dict-card">
                        <h4>${label} <span>每行 代号=真名</span></h4>
                        <textarea data-vault="${k}" placeholder="${esc(ph)}">${esc(Object.entries(S.vault[k] || {}).map(([a, b]) => a + '=' + b).join('\n'))}</textarea>
                </div>`).join('')}
            </div>
            <div style="margin-top:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap">
              <button class="btn primary" data-act="save-vault">保存映射</button>
              <span style="font-size:11px;color:var(--muted)">保存到 data/vault.bin（DPAPI 加密），不写进 db.json</span>
            </div>
    </div>
  </div>

  <div class="grid-2" style="margin-top:14px">
    <div class="card">
            <div class="card-head"><h3>数据与隐私</h3></div>
            <div class="card-body" style="font-size:12px;line-height:1.9;color:var(--muted)">
              数据保存在本机 <code style="background:#f1f5f9;padding:1px 5px;border-radius:4px">data/db.json</code>，不上传任何服务器。<br>
              演示数据中的项目代号、零件号、客户名均已替换为代号。<br>
              “脱敏显示”开关会进一步把零件号打码，适合投屏或截图分享。<br>
              <div style="margin-top:10px;display:flex;gap:8px">
                <button class="btn ghost sm" data-act="export-json">下载备份</button>
                <label class="btn ghost sm" style="display:inline-flex;align-items:center;cursor:pointer">
                        导入备份<input type="file" id="importFile" accept="application/json" hidden>
                </label>
              </div>
            </div>
    </div>
    <div class="card">
            <div class="card-head"><h3>关于</h3></div>
            <div class="card-body" style="font-size:12px;line-height:1.9;color:var(--muted)">
              <b style="color:var(--ink)">云动项目管理助手 v0.1</b> · 本地 Web 应用<br>
              项目 → 零件号 → 交付物 三层结构，三日期（计划 / 承诺 / 实际）+ 证据驱动。<br>
              数据更新：${esc((S.db.meta && S.db.meta.updated) || '—')}<br>
              后续可加：多人账号、部门填报、周快照对比、PLM/ERP 对接。
            </div>
    </div>
  </div>`;
}

/* ================================================ 事件绑定 */

function applyScrollBoxes() {
  const boxes = document.querySelectorAll('.card-body, .gp-table-wrap, .gp-issues-wrap, .gp-risk-list, #newsDays, #newsItems');
  boxes.forEach((el) => {
    const rows = el.querySelectorAll('tbody tr').length || el.querySelectorAll(':scope > *').length;
    if (rows > 3) el.classList.add('scroll-5');
    else el.classList.remove('scroll-5');
  });
}

function initScrollObserver() {
  applyScrollBoxes();
  const view = document.getElementById('view');
  if (!view) return;
  const mo = new MutationObserver(() => applyScrollBoxes());
  mo.observe(view, { childList: true, subtree: true });
}

function bindView() {
  const rep = $('#repProject');
  if (rep) {
    rep.onchange = () => { S.reportProject = rep.value; render(); };
    $('#repStart').onchange = (e) => { S.reportStart = e.target.value; render(); };
    $('#repEnd').onchange = (e) => { S.reportEnd = e.target.value; render(); };
    if ($('#snapList')) loadSnapshots();
  }
  if ($('#newsDays')) { loadNews(); checkFetchStatus(); }
  if ($('#qualityBox')) loadQuality();
  const di = $('#docImport');
  if (di) di.onchange = () => { if (di.files.length) importDocs(Array.from(di.files)); };
  if ($('#newsPreview')) loadNewsPreview();
  const imp = $('#importFile');
  if (imp) imp.onchange = importJSON;

  const fi = $('#sorFile');
  if (fi) fi.onchange = () => { if (fi.files[0]) uploadSOR(fi.files[0]); };
  const dz = $('#dropZone');
  if (dz) {
    dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('over'));
    dz.addEventListener('drop', (e) => {
            e.preventDefault();
            dz.classList.remove('over');
            const f = e.dataTransfer.files && e.dataTransfer.files[0];
            if (f) uploadSOR(f);
    });
  }
}

document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  if (act === 'open-project') { nav('project', el.dataset.id); return; }
  if (act === 'open-part') { nav('project', el.dataset.project, el.dataset.id); e.stopPropagation(); return; }
  if (act === 'select-part') { S.partId = el.dataset.id; nav('project', S.projectId, S.partId); return; }
  if (act === 'select-ms-part') { S.partId = el.dataset.id; nav('milestones', S.projectId, S.partId); return; }
  if (act === 'ms-detail') { openMsDetail(el.dataset.id); return; }
  if (act === 'new-milestone') { openNewMilestone(el.dataset.project || S.projectId); return; }
  if (act === 'del-ms') {
    const m = (S.db.milestones || []).find((x) => x.id === el.dataset.id);
    if (!m) return;
    if (!confirm(`删除里程碑「${m.name}」？关联的交付物会变成“未关联”，不会被删除。`)) return;
    S.db.milestones = S.db.milestones.filter((x) => x.id !== m.id);
    S.db.deliverables.forEach((d) => { if (d.milestoneId === m.id) d.milestoneId = ''; });
    save(); render(); toast('已删除');
    return;
  }
  if (act === 'jump') { nav('project', S.matrixProject, el.dataset.part); return; }
  if (act === 'print') { window.print(); return; }
  if (act === 'new-project') { openNewProject(); return; }
  if (act === 'import-projects') { openImportProjects(); return; }
  if (act === 'new-part') { openNewPart(el.dataset.project); return; }
  if (act === 'new-deliverable') { openNewDeliverable(el.dataset.part); return; }
  if (act === 'apply-template') { openApplyTemplate(el.dataset.project); return; }
  if (act === 'apply-template-to') { applyTemplateTo(el.dataset.tpl, el); return; }
  if (act === 'del-deliverable') {
    const d = S.db.deliverables.find((x) => x.id === el.dataset.id);
    if (!d) return;
    if (!confirm(`删除交付物「${d.name}」？`)) return;
    S.db.deliverables = S.db.deliverables.filter((x) => x.id !== d.id);
    save(); render(); toast('已删除');
    return;
  }
  if (act === 'save-dicts') { saveDicts(); return; }
  if (act === 'save-vault') { await saveVault(); return; }
  if (act === 'add-todo') { addTodo(); return; }
  if (act === 'del-todo') {
    S.db.todos = (S.db.todos || []).filter((x) => x.id !== el.dataset.id);
    save(); render(); return;
  }
  if (act === 'make-snapshot') { await makeSnapshot(); return; }
  if (act === 'reload-news') { loadNews(); return; }
  if (act === 'news-range') { S.newsRange = el.dataset.range; render(); return; }
  if (act === 'proj-tab') { S.projTab = el.dataset.tab; render(); return; }
  if (act === 'doc-import-path') {
    const dir = prompt('输入提测包文件夹完整路径（含 E3/E4 字样）：');
    if (!dir) return;
    try {
      const r = await fetch('/api/docs/import-path', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: S.projectId, partId: S.partId, dir }),
      }).then((x) => x.json());
      if (!r.ok) throw new Error(r.error || '失败');
      toast(`已导入 ${r.files} 个文件（${r.version}），状态：盖章中`);
      S.db = await fetchJSON('/api/state');
      render();
    } catch (e) {
      toast('导入失败：' + e.message);
    }
    return;
  }
  if (act === 'doc-generate') { await genDocs(el.dataset.project, el.dataset.part); return; }
  if (act === 'doc-status') { openDocStatus(el.dataset.id); return; }
  if (act === 'reload-quality') { loadQuality(); return; }
  if (act === 'open-firewall') {
    try {
            const r = await fetch('/api/firewall', {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
            }).then((x) => x.json());
            toast(r.ok ? '已弹出授权窗口，请点“是”' : ('失败：' + (r.error || '')));
    } catch (e) {
            toast('操作失败');
    }
    return;
  }
  if (act === 'fix-date') { await fixDates([el.dataset.id]); return; }
  if (act === 'fix-dates-all') { await fixDates(((S.quality || {}).dates || []).map((d) => d.milestoneId)); return; }
  if (act === 'fetch-news') { await runFetch(); return; }
  if (act === 'add-news') { openAddNews(); return; }
  if (act === 'install-schedule') { await scheduleNews('install'); return; }
  if (act === 'remove-schedule') { await scheduleNews('remove'); return; }
  if (act === 'news-day') {
    document.querySelectorAll('.news-day').forEach((x) => x.classList.remove('active'));
    el.classList.add('active');
    try {
            const d = await fetch('/api/news?date=' + encodeURIComponent(el.dataset.date)).then((r) => r.json());
            renderNewsDay(d);
    } catch (e) {
            toast('资讯加载失败');
    }
    return;
  }
  if (act === 'sor-confirm') { if (S.pendingSor) await uploadSOR(S.pendingSor, true); return; }
  if (act === 'sor-cancel') { S.pendingSor = null; const r = $('#sorResult'); if (r) r.innerHTML = ''; return; }
  if (act === 'export') { await download(el.dataset.kind); return; }
  if (act === 'export-xlsx') { await download('xlsx', el.dataset.project || S.projectId); return; }
  if (act === 'export-json') { exportJSON(); return; }
});

document.addEventListener('change', (e) => {
  const tc = e.target.closest('[data-todo]');
  if (tc) {
    const t = (S.db.todos || []).find((x) => x.id === tc.dataset.todo);
    if (t) { t.done = tc.checked; save(); render(); }
    return;
  }
  const mf = e.target.closest('[data-ms-field]');
  if (mf) return onMsFieldChange(mf);
  const el = e.target.closest('[data-field]');
  if (el) return onCellChange(el);
  const f = e.target.closest('[data-act="filter-dept"]');
  if (f) { S.filters.dept = f.value; render(); return; }
  const s = e.target.closest('[data-act="filter-status"]');
  if (s) { S.filters.status = s.value; render(); return; }
  const mp = e.target.closest('[data-act="switch-matrix-project"]');
  if (mp) { S.matrixProject = mp.value; nav('matrix', mp.value); return; }
  const ms = e.target.closest('[data-act="switch-ms-project"]');
  if (ms) { nav('milestones', ms.value); return; }
});

function onMsFieldChange(el) {
  const m = (S.db.milestones || []).find((x) => x.id === el.dataset.id);
  if (!m) return;
  m[el.dataset.msField] = el.value;
  save(); render();
}

function onCellChange(el) {
  const id = el.dataset.id, field = el.dataset.field;
  const d = S.db.deliverables.find((x) => x.id === id);
  if (!d) return;
  let v = el.value;
  if (v === '__new') {
    const nv = prompt('新增选项（会进入字典，下次可直接选）');
    if (!nv || !nv.trim()) { render(); return; }
    const key = field === 'dept' ? 'departments' : field === 'owner' ? 'owners' : 'maturity';
    if (!S.db.dictionaries[key].includes(nv.trim())) S.db.dictionaries[key].push(nv.trim());
    v = nv.trim();
  }
  d[field] = v;
  save();
  const tr = document.querySelector(`tr[data-row="${CSS.escape(id)}"]`);
  if (tr) {
    const st = statusOf(d);
    tr.dataset.status = st;
    tr.querySelector('.status-cell').innerHTML = pill(st);
    const ai = tr.querySelector('input[data-field="actualDate"]');
    if (ai) ai.classList.toggle('done', !!d.actualDate);
  }
  const strip = $('#partStats');
  if (strip) strip.innerHTML = kpiStrip(stats(delsOf(S.partId)));
}

/* ------------------------------------------------ 弹窗 */
function openModal(title, body, foot) {
  $('#modalTitle').textContent = title;
  $('#modalBody').innerHTML = body;
  $('#modalFoot').innerHTML = foot;
  $('#modalBackdrop').classList.remove('hidden');
}
function closeModal() { $('#modalBackdrop').classList.add('hidden'); }
$('#modalClose').onclick = closeModal;
$('#modalBackdrop').onclick = (e) => { if (e.target.id === 'modalBackdrop') closeModal(); };


function openImportProjects() {
  const fields = [
    ["customer", "客户"], ["project", "项目"], ["dre", "DRE"], ["countries", "出口国"],
    ["powertrain", "动力类型"], ["functionPlan", "功能方案"], ["steering", "左右舵"],
    ["arch", "网络架构"], ["platform", "硬件平台"], ["roles", "人员"],
  ];
  openModal("导入项目", `
    <div class="form-row"><label>Excel / CSV 文件</label><input type="file" id="impFile" accept=".xlsx,.xlsm,.csv"></div>
    <div class="hint-box">表头建议包含：客户、项目、零件号、DRE、出口国、动力类型、功能方案、左右舵、网络架构、硬件平台、人员（缺列会自动忽略）</div>
    <div style="margin:12px 0 6px;font-size:12px;font-weight:600">跳过这些字段（不导入）</div>
    <div class="imp-skip">${fields.map(([k, v]) => `<label class="chk"><input type="checkbox" value="${k}"> ${v}</label>`).join("")}</div>
  `, `<button class="btn ghost" onclick="closeModal()">取消</button><button class="btn primary" id="impGo">开始导入</button>`);
  $("#impGo").onclick = async () => {
    const f = $("#impFile").files[0];
    if (!f) { toast("请选择文件"); return; }
    const b64 = await new Promise((res) => {
      const rd = new FileReader();
      rd.onload = () => res(String(rd.result).split(",")[1] || "");
      rd.readAsDataURL(f);
    });
    const skip = [...document.querySelectorAll(".imp-skip input:checked")].map((x) => x.value);
    try {
      const r = await fetch("/api/import/projects", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: f.name, data: b64, skip }),
      }).then((x) => x.json());
      if (!r.ok) throw new Error(r.error || "导入失败");
      closeModal();
      S.db = await fetchJSON("/api/state");
      if (S.db.projects.length) {
        S.projectId = S.db.projects[S.db.projects.length - 1].id;
        S.partId = null;
        S.view = "project";
      }
      render();
      toast(`导入完成：${r.projects} 个项目 / ${r.parts} 个零件号`);
    } catch (e) {
      toast("导入失败：" + e.message);
    }
  };
}

function openNewProject() {
  const d = S.db.dictionaries;
  openModal('新建项目', `
    <div class="form-row"><label>项目名称</label><input id="npName" placeholder="如：车型项目 P-003"></div>
    <div class="form-grid2">
            <div class="form-row"><label>客户</label><select id="npCust">${d.customers.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
            <div class="form-row"><label>品牌</label><select id="npBrand">${d.brands.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
            <div class="form-row"><label>平台</label><select id="npPlat">${d.platforms.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
            <div class="form-row"><label>SOP</label><input type="date" id="npSop" value="${addDays(todayISO(), 300)}"></div>
    </div>
    <div class="form-grid2">
            <div class="form-row"><label>首个零件号</label><input id="npPn" placeholder="如：PN-004"></div>
            <div class="form-row"><label>市场</label><select id="npMarket">${d.markets.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
    </div>
    <div class="form-row"><label>套用模板（自动生成交付物清单）</label>
            <select id="npTpl">${S.tpl.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}（${t.groups.reduce((a, g) => a + g.items.length, 0)} 项）</option>`).join('')}</select>
    </div>`,
    `<button class="btn ghost" onclick="closeModal()">取消</button>
     <button class="btn primary" id="npOk">创建并生成台账</button>`);
  $('#npOk').onclick = () => {
    const name = $('#npName').value.trim() || '未命名项目';
    const pid = 'P-' + String(S.db.projects.length + 1).padStart(3, '0');
    S.db.projects.push({
            id: pid, code: pid, name, customer: $('#npCust').value, brand: $('#npBrand').value,
            platform: $('#npPlat').value, sop: $('#npSop').value, pm: '我', stage: 'PESO', desc: '',
    });
    const pnId = 'PN-' + String(S.db.parts.length + 1).padStart(3, '0');
    const pn = $('#npPn').value.trim() || pnId;
    S.db.parts.push({
            id: pnId, projectId: pid, pn, market: $('#npMarket').value,
            config: '', sop: $('#npSop').value, templateId: $('#npTpl').value, status: '正常',
    });
    applyTemplate(pnId, $('#npTpl').value);
    closeModal(); save(); nav('project', pid, pnId); toast('项目已创建，台账已生成');
  };
}

function openNewPart(projectId) {
  const d = S.db.dictionaries;
  openModal('新增零件号', `
    <div class="form-grid2">
            <div class="form-row"><label>零件号</label><input id="nptPn" placeholder="如：PN-004"></div>
            <div class="form-row"><label>市场</label><select id="nptMarket">${d.markets.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
    </div>
    <div class="form-row"><label>配置说明</label><input id="nptCfg" placeholder="如：高温版 / 欧标版"></div>
    <div class="form-row"><label>套用模板</label>
            <select id="nptTpl">${S.tpl.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select>
    </div>`,
    `<button class="btn ghost" onclick="closeModal()">取消</button><button class="btn primary" id="nptOk">创建</button>`);
  $('#nptOk').onclick = () => {
    const pnId = 'PN-' + String(S.db.parts.length + 1).padStart(3, '0');
    const pn = $('#nptPn').value.trim() || pnId;
    S.db.parts.push({
            id: pnId, projectId, pn, market: $('#nptMarket').value, config: $('#nptCfg').value,
            sop: (P(projectId) || {}).sop || '', templateId: $('#nptTpl').value, status: '正常',
    });
    applyTemplate(pnId, $('#nptTpl').value);
    closeModal(); save(); nav('project', projectId, pnId); toast('零件号已创建');
  };
}

function openNewDeliverable(partId) {
  if (!partId) { toast('请先选择零件号'); return; }
  const d = S.db.dictionaries;
  openModal('新增交付物', `
    <div class="form-row"><label>名称</label><input id="ndName" placeholder="交付物名称"></div>
    <div class="form-grid2">
            <div class="form-row"><label>分组</label><input id="ndGroup" value="自定义"></div>
            <div class="form-row"><label>责任部门</label><select id="ndDept">${d.departments.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
            <div class="form-row"><label>计划日期</label><input type="date" id="ndPlan" value="${addDays(todayISO(), 14)}"></div>
            <div class="form-row"><label>责任人</label><select id="ndOwner">${d.owners.map((x) => `<option>${esc(x)}</option>`).join('')}</select></div>
    </div>`,
    `<button class="btn ghost" onclick="closeModal()">取消</button><button class="btn primary" id="ndOk">添加</button>`);
  $('#ndOk').onclick = () => {
    const name = $('#ndName').value.trim();
    if (!name) { toast('请填写名称'); return; }
    S.db.deliverables.push({
            id: `${partId}-CUSTOM-${Date.now()}`, projectId: PN(partId).projectId, partId,
            templateId: PN(partId).templateId, group: $('#ndGroup').value || '自定义',
            code: 'CUSTOM-' + String(S.db.deliverables.length).padStart(3, '0'),
            name, nameEn: '', dept: $('#ndDept').value, sourceDept: '', owner: $('#ndOwner').value,
            required: true, planDate: $('#ndPlan').value, commitDate: $('#ndPlan').value,
            actualDate: '', maturity: '未开始', evidence: '', remark: '',
    });
    closeModal(); save(); render(); toast('已添加');
  };
}

function openMsDetail(id) {
  const m = (S.db.milestones || []).find((x) => x.id === id);
  if (!m) return;
  const i = msInfo(m);
  const pr = P(m.projectId);
  openModal(`里程碑 · ${(m.phaseCode ? m.phaseCode + ' ' : '') + m.name}`, `
    <div class="form-grid2" style="margin-bottom:14px">
            <div><div style="font-size:11px;color:var(--muted)">项目</div>
              <div style="font-weight:600">${esc(pr ? pr.name : '—')}</div></div>
            <div><div style="font-size:11px;color:var(--muted)">进度</div>
              <div style="font-weight:600">${fmtDays(i)}</div></div>
    </div>
    <div class="form-grid2" style="margin-bottom:14px">
            <div class="form-row"><label>计划日期</label><input type="date" id="mdPlan" value="${esc(m.planDate || '')}"></div>
            <div class="form-row"><label>实际完成</label><input type="date" id="mdActual" value="${esc(m.actualDate || '')}"></div>
    </div>
    <div style="font-size:11.5px;color:var(--muted);margin-bottom:8px">
            就绪度 ${i.rate == null ? '—' : i.rate + '%'} ${pill(i.status)} · 关联交付物 ${i.total} 项（完成 ${i.done}，逾期 ${i.overdue}）
    </div>
    <table class="tbl" style="font-size:11.5px">
            <thead><tr><th>交付物</th><th style="width:64px">部门</th><th style="width:96px">承诺</th><th style="width:74px">状态</th></tr></thead>
            <tbody>
              ${i.linked.length ? i.linked.map((d) => `<tr>
                <td>${esc(d.name)}</td><td>${esc(d.dept)}</td>
                <td>${esc(d.commitDate || d.planDate || '')}</td><td>${pill(statusOf(d))}</td></tr>`).join('')
              : '<tr><td colspan="4" style="text-align:center;color:var(--muted);padding:18px">还没有关联交付物，到项目台账的「里程碑」列里选</td></tr>'}
            </tbody>
    </table>`,
    `<button class="btn ghost" onclick="closeModal()">关闭</button>
     ${pr ? '<button class="btn ghost" id="msGo">去项目台账</button>' : ''}
     <button class="btn primary" id="mdSave">保存日期</button>`);
  const go = $('#msGo');
  if (go && pr) go.onclick = () => { closeModal(); nav('project', pr.id); };
  const saveBtn = $('#mdSave');
  if (saveBtn) saveBtn.onclick = () => {
    m.planDate = $('#mdPlan').value || '';
    m.actualDate = $('#mdActual').value || '';
    save();
    closeModal();
    render();
    toast('节点日期已更新，进度自动同步');
  };
}

function openNewMilestone(projectId) {
  if (!projectId) { toast('请先选择项目'); return; }
  const types = Object.entries(MS_TYPE_CN).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  openModal('新增里程碑', `
    <div class="form-row"><label>名称</label><input id="nmName" placeholder="如：认证完成"></div>
    <div class="form-grid2">
            <div class="form-row"><label>类型</label><select id="nmType">${types}</select></div>
            <div class="form-row"><label>计划日期</label><input type="date" id="nmPlan" value="${addDays(todayISO(), 30)}"></div>
    </div>
    <div class="form-row"><label>说明（可选）</label><input id="nmDesc" placeholder=""></div>`,
    `<button class="btn ghost" onclick="closeModal()">取消</button><button class="btn primary" id="nmOk">创建</button>`);
  $('#nmOk').onclick = () => {
    const name = $('#nmName').value.trim();
    if (!name) { toast('请填写名称'); return; }
    S.db.milestones = S.db.milestones || [];
    const orders = S.db.milestones.filter((x) => x.projectId === projectId).map((x) => x.order || 0);
    S.db.milestones.push({
            id: `${projectId}-m${Date.now()}`, projectId, key: 'custom', phaseCode: '', name,
            type: $('#nmType').value, planDate: $('#nmPlan').value,
            actualDate: '', desc: $('#nmDesc').value,
            order: (orders.length ? Math.max(...orders) : 0) + 1,
    });
    closeModal(); save(); render(); toast('已创建');
  };
}

function openAddNews() {
  openModal('手动添加资讯', `
    <div class="form-row"><label>标题</label><input id="anTitle" placeholder="粘贴标题"></div>
    <div class="form-row"><label>链接（可选）</label><input id="anLink" placeholder="https://..."></div>
    <div class="form-grid2">
            <div class="form-row"><label>日期</label><input type="date" id="anDate" value="${todayISO()}"></div>
            <div class="form-row"><label>来源</label><input id="anSrc" value="手动添加"></div>
    </div>
    <div class="hint-box">主题（TBOX/座舱/智驾…）和类型（法规/趋势…）会按关键词自动归类。</div>`,
    `<button class="btn ghost" onclick="closeModal()">取消</button><button class="btn primary" id="anOk">添加</button>`);
  $('#anOk').onclick = async () => {
    const title = $('#anTitle').value.trim();
    if (!title) { toast('请填写标题'); return; }
    try {
            const r = await fetch('/api/news/add', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                title, link: $('#anLink').value.trim(),
                date: $('#anDate').value, source: $('#anSrc').value.trim() || '手动添加',
              }),
            }).then((x) => x.json());
            if (!r.ok) throw new Error(r.error || '失败');
            closeModal(); toast('已添加'); loadNews();
    } catch (e) {
            toast('添加失败：' + e.message);
    }
  };
}

function openApplyTemplate(projectId) {
  const parts = partsOf(projectId);
  if (!parts.length) { toast('请先创建零件号'); return; }
  openModal('套用模板', `
    <div class="form-row"><label>零件号</label><select id="atPart">
            ${parts.map((p) => `<option value="${esc(p.id)}">${esc(maskCode(p.pn))} · ${esc(p.market)}</option>`).join('')}
    </select></div>
    <div class="form-row"><label>模板</label><select id="atTpl">
            ${S.tpl.map((t) => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}
    </select></div>
    <div class="hint-box">已存在的同编号交付物会自动跳过，不会重复生成。</div>`,
    `<button class="btn ghost" onclick="closeModal()">取消</button><button class="btn primary" id="atOk">生成</button>`);
  $('#atOk').onclick = () => {
    const n = applyTemplate($('#atPart').value, $('#atTpl').value);
    closeModal(); save(); render(); toast(`已生成 ${n} 项交付物`);
  };
}

function applyTemplateTo(tplId, btn) {
  const sel = document.querySelector(`[data-role="apply-part-${tplId}"]`);
  const partId = sel && sel.value;
  if (!partId) return;
  const n = applyTemplate(partId, tplId);
  save(); toast(`已套用 ${n} 项`);
  nav('project', PN(partId).projectId, partId);
}

function applyTemplate(partId, tplId) {
  const t = tplOf(tplId);
  if (!t) return 0;
  const part = PN(partId);
  const existing = new Set(delsOf(partId).map((x) => x.code));
  let n = 0, i = 0;
  for (const g of t.groups) {
    for (const it of g.items) {
            i++;
            if (existing.has(it.code)) continue;
            S.db.deliverables.push({
              id: `${partId}-${it.code}`, projectId: part.projectId, partId,
              templateId: tplId, group: g.name, code: it.code, name: it.name, nameEn: it.nameEn,
              dept: it.dept, sourceDept: it.sourceDept, owner: S.db.dictionaries.owners[i % S.db.dictionaries.owners.length],
              required: it.required, planDate: addDays(todayISO(), i * 3), commitDate: addDays(todayISO(), i * 3),
              actualDate: '', maturity: '未开始', evidence: '', remark: '',
            });
            n++;
    }
  }
  part.templateId = tplId;
  return n;
}

/* ------------------------------------------------ 导出 */
async function download(kind, projectId) {
  toast('正在生成…');
  const body = {
    projectId: projectId !== undefined ? projectId : (S.reportProject || null),
    weekStart: S.reportStart || addDays(todayISO(), -6),
    weekEnd: S.reportEnd || todayISO(),
    masked: !S.showReal,
  };
  try {
    const res = await fetch('/api/export/' + kind, {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || 'export failed');
    }
    const blob = await res.blob();
    const cd = res.headers.get('Content-Disposition') || '';
    const m = cd.match(/filename\*=UTF-8''(.+)/);
    const name = m ? decodeURIComponent(m[1]) : `export.${kind}`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('已导出：' + name);
  } catch (e) {
    toast('导出失败：' + e.message);
  }
}

function exportJSON() {
  const blob = new Blob([JSON.stringify(S.db, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `交付物数据备份_${todayISO()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

function importJSON(e) {
  const f = e.target.files[0];
  if (!f) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
            const data = JSON.parse(reader.result);
            if (!data.deliverables || !data.projects) throw new Error('格式不对');
            S.db = data;
            save(); render(); toast('导入成功');
    } catch (err) { toast('导入失败：' + err.message); }
  };
  reader.readAsText(f);
}

function saveDicts() {
  $$('[data-dict]').forEach((ta) => {
    S.db.dictionaries[ta.dataset.dict] = ta.value.split('\n').map((s) => s.trim()).filter(Boolean);
  });
  save(); toast('字典已保存');
}

function addTodo() {
  const input = $('#todoTitle');
  const title = input ? input.value.trim() : '';
  if (!title) { toast('请输入待办内容'); return; }
  S.db.todos = S.db.todos || [];
  const proj = $('#todoProj') ? $('#todoProj').value : '';
  S.db.todos.push({
    id: 'T-' + Date.now(), title, done: false, due: '',
    projectId: proj, createdAt: todayISO(),
  });
  save(); render(); toast('已添加');
}

async function makeSnapshot() {
  try {
    const res = await fetch('/api/snapshot', { method: 'POST' });
    const d = await res.json();
    if (!d.ok) throw new Error('snapshot failed');
    toast('快照已生成：' + d.snapshot.date);
    loadSnapshots();
  } catch (e) {
    toast('快照生成失败');
  }
}

async function loadSnapshots() {
  const el = $('#snapList');
  if (!el) return;
  try {
    const list = await fetch('/api/snapshots').then((r) => r.json());
    el.innerHTML = list.length
            ? list.map((s) => `<div style="padding:5px 0;border-bottom:1px dashed var(--line-2);display:flex;justify-content:space-between;gap:8px"><span>${esc(s.date)}</span><span style="color:var(--muted)">${s.projects} 项目 · ${(s.milestones.done || 0)} 达成 · 待办 ${s.todos_open}</span></div>`).join('')
            : '<div style="color:var(--muted-2)">还没有快照</div>';
  } catch (e) {
    el.innerHTML = '<div style="color:var(--red)">快照加载失败</div>';
  }
}

async function saveVault() {
  const m = { projects: {}, parts: {}, customers: {}, suppliers: {}, people: {} };
  $$('[data-vault]').forEach((ta) => {
    const obj = {};
    ta.value.split('\n').map((s) => s.trim()).filter(Boolean).forEach((line) => {
            const i = line.indexOf('=');
            if (i > 0) obj[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    });
    m[ta.dataset.vault] = obj;
  });
  try {
    const res = await fetch('/api/vault', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(m),
    });
    if (!res.ok) throw new Error('save failed');
    S.vault = m;
    S.showReal = true;
    S.mask = false;
    $('#maskToggle').checked = true;
    render();
    toast('真名映射已加密保存');
  } catch (e) {
    toast('保存失败，请检查本地服务');
  }
}

/* ------------------------------------------------ 启动 */
async function boot() {
  try {
    let info = {};
    try {
            const ir = await fetch('/api/info');
            if (ir.status === 401) { showLogin(); return; }
            info = await ir.json();
    } catch (e) { /* ignore */ }
    S.info = info;
    if (info.readonly) {
            document.body.classList.add('readonly-mode');
            const bar = document.querySelector('.topbar-actions');
            if (bar) {
              const b = document.createElement('span');
              b.className = 'ro-badge';
              b.textContent = '只读';
              bar.appendChild(b);
            }
    }
    const stateRes = await fetch('/api/state');
    if (stateRes.status === 401) { showLogin(); return; }
    if (!stateRes.ok) throw new Error('state ' + stateRes.status);
    const db = await stateRes.json();
    const [tpl, v] = await Promise.all([
            fetch('/api/templates').then((r) => r.json()),
            fetch('/api/vault').then((r) => r.json()).catch(() => ({ mapping: {}, status: {} })),
    ]);
    S.db = db; S.tpl = tpl;
    S.vault = v.mapping || S.vault;
    S.vaultStatus = v.status || {};
    S.custSel = [];
    S.showReal = true;
    S.mask = !S.showReal;
    $('#maskToggle').checked = S.showReal;
    $('#maskToggle').onchange = (e) => {
            S.showReal = e.target.checked;
            S.mask = !S.showReal;
            render();
    };
    const custSel = $('#custSelect');
    if (custSel) {
            custSel.onchange = () => {
              S.custSel = custSel.value ? [custSel.value] : [];
              render();
            };
    }
    const searchInput = $('#globalSearch');
    let searchTimer = null;
    loadRecentSearches();
    searchInput.oninput = (e) => {
            S.q = e.target.value;
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => {
              if (!S.q.trim() && S.view !== 'search') return;
              if (S.q.trim().length >= 2) saveRecentSearch(S.q);
              if (S.view !== 'search') nav('search');
              else render();
            }, 180);
    };
    searchInput.onfocus = () => showRecentSearches();
    searchInput.onkeydown = (e) => {
            if (e.key === 'Enter') { e.preventDefault(); saveRecentSearch(S.q || searchInput.value); nav('search'); hideRecentSearches(); }
            if (e.key === 'Escape') hideRecentSearches();
    };
    document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-wrap')) hideRecentSearches();
    });
    document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
              e.preventDefault();
              searchInput.focus();
              searchInput.select();
            }
    });
    window.addEventListener('hashchange', () => { parseHash(); render(); });
    parseHash();
    try {
      const qs = new URLSearchParams(location.search);
      if (qs.get('tab')) S.projTab = qs.get('tab');
    } catch (e) { /* ignore */ }
    render();
  } catch (e) {
    $('#view').innerHTML = `<div class="empty"><div class="big">!</div>无法连接服务。<br><br>请确认：<br>1) 服务电脑已开机并运行云动助手<br>2) 你和它在同一局域网<br>3) 防火墙已放行 8765 端口<br><br><button class="btn ghost" onclick="location.reload()">重试</button></div>`;
    console.error(e);
  }
}

function loadRecentSearches() {
  try {
    const v = JSON.parse(localStorage.getItem('yd_recent') || '[]');
    S.recent = Array.isArray(v) ? v.slice(0, 10) : [];
  } catch (e) {
    S.recent = [];
  }
}

function saveRecentSearch(q) {
  q = String(q || '').trim();
  if (!q) return;
  S.recent = [q, ...(S.recent || []).filter((x) => x !== q)].slice(0, 10);
  try { localStorage.setItem('yd_recent', JSON.stringify(S.recent)); } catch (e) { /* ignore */ }
  renderRecentSearches();
}

function renderRecentSearches() {
  const box = $('#searchRecent');
  if (!box) return;
  const list = S.recent || [];
  box.innerHTML = `<div class="search-recent-head"><span>最近搜索</span>${list.length ? '<a href="javascript:void(0)" id="clearRecent">清除</a>' : ''}</div>` +
    (list.length
      ? list.map((q) => `<div class="search-recent-item" data-q="${esc(q)}">${esc(q)}</div>`).join('')
      : '<div class="search-recent-item" style="color:var(--muted)">暂无记录</div>');
  box.querySelectorAll('.search-recent-item[data-q]').forEach((el) => {
    el.onclick = () => {
      const q = el.dataset.q;
      const inp = $('#globalSearch');
      if (inp) inp.value = q;
      S.q = q;
      hideRecentSearches();
      nav('search');
    };
  });
  const c = box.querySelector('#clearRecent');
  if (c) c.onclick = () => {
    S.recent = [];
    try { localStorage.removeItem('yd_recent'); } catch (e) { /* ignore */ }
    renderRecentSearches();
  };
}

function showRecentSearches() {
  const b = $('#searchRecent');
  if (b) { renderRecentSearches(); b.classList.remove('hidden'); }
}

function hideRecentSearches() {
  const b = $('#searchRecent');
  if (b) b.classList.add('hidden');
}

function showLogin() {
  const mask = $('#loginMask');
  if (!mask) return;
  mask.classList.remove('hidden');
  const err = $('#loginErr');
  const go = async () => {
    const code = $('#loginCode').value.trim();
    if (!code) return;
    try {
            const r = await fetch('/api/login', {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ code }),
            }).then((x) => x.json());
            if (r.ok) location.reload();
            else err.textContent = '访问码错误';
    } catch (e) {
            err.textContent = '连接失败';
    }
  };
  $('#loginBtn').onclick = go;
  $('#loginCode').onkeydown = (e) => { if (e.key === 'Enter') go(); };
  setTimeout(() => $('#loginCode').focus(), 60);
}

boot();
initScrollObserver();
