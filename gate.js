"use strict";

/* Gate 单页看板：项目头 + 统计 + 10 节点 + 交付物清单 + 风险 */

const GATE_TPL = [{"g": "P0", "cat": "商务", "name": "客户需求书 (RFQ)", "role": "销售"}, {"g": "P0", "cat": "商务", "name": "技术方案建议书", "role": "系统"}, {"g": "P0", "cat": "商务", "name": "初步报价单", "role": "销售"}, {"g": "P0", "cat": "商务", "name": "目标成本分析表", "role": "财务"}, {"g": "P0", "cat": "技术", "name": "项目可行性评估报告", "role": "项目经理"}, {"g": "P0", "cat": "技术", "name": "竞品对标分析", "role": "产品"}, {"g": "P1", "cat": "商务", "name": "定点通知 / 开发合同", "role": "销售"}, {"g": "P1", "cat": "商务", "name": "项目立项申请单", "role": "项目经理"}, {"g": "P1", "cat": "商务", "name": "开发投资预算表", "role": "财务"}, {"g": "P1", "cat": "计划", "name": "APQP 项目主计划", "role": "项目经理"}, {"g": "P1", "cat": "计划", "name": "项目团队任命书", "role": "项目经理"}, {"g": "P1", "cat": "设计", "name": "造型冻结确认单", "role": "结构"}, {"g": "P2", "cat": "设计", "name": "工程方案书", "role": "系统"}, {"g": "P2", "cat": "设计", "name": "系统需求规范 SRS", "role": "系统"}, {"g": "P2", "cat": "设计", "name": "硬件详细设计 (原理图/PCB)", "role": "硬件"}, {"g": "P2", "cat": "设计", "name": "结构 3D / 2D 数据", "role": "结构"}, {"g": "P2", "cat": "设计", "name": "软件需求规范", "role": "软件"}, {"g": "P2", "cat": "质量", "name": "DFMEA", "role": "质量"}, {"g": "P2", "cat": "质量", "name": "特殊特性清单", "role": "质量"}, {"g": "P2", "cat": "设计", "name": "设计评审记录 DR1", "role": "项目经理"}, {"g": "P2", "cat": "供应链", "name": "供应商定点清单", "role": "采购"}, {"g": "P2", "cat": "供应链", "name": "长周期件清单", "role": "采购"}, {"g": "P3", "cat": "工艺", "name": "开模数据冻结确认单", "role": "结构"}, {"g": "P3", "cat": "工艺", "name": "模具开发计划", "role": "工艺"}, {"g": "P3", "cat": "工艺", "name": "过程流程图", "role": "工艺"}, {"g": "P3", "cat": "质量", "name": "PFMEA", "role": "质量"}, {"g": "P3", "cat": "质量", "name": "控制计划 (试制版)", "role": "质量"}, {"g": "P3", "cat": "工艺", "name": "工装夹具方案", "role": "工艺"}, {"g": "P3", "cat": "工艺", "name": "检具方案", "role": "质量"}, {"g": "P4", "cat": "测试", "name": "DV 测试计划", "role": "测试"}, {"g": "P4", "cat": "测试", "name": "OT 样件试制报告", "role": "工艺"}, {"g": "P4", "cat": "软件", "name": "E1 软件提测报告", "role": "软件"}, {"g": "P4", "cat": "软件", "name": "E2 软件提测报告", "role": "软件"}, {"g": "P4", "cat": "测试", "name": "电气性能测试报告", "role": "硬件"}, {"g": "P4", "cat": "测试", "name": "EMC 测试报告", "role": "硬件"}, {"g": "P4", "cat": "测试", "name": "环境可靠性测试报告", "role": "测试"}, {"g": "P4", "cat": "测试", "name": "DV 试验报告汇总", "role": "测试"}, {"g": "P4", "cat": "认可", "name": "设计验证签收单 (DV Sign-off)", "role": "项目经理"}, {"g": "P5", "cat": "认可", "name": "PESO 工程预签收", "role": "项目经理"}, {"g": "P5", "cat": "测试", "name": "OTS 样件提交报告", "role": "质量"}, {"g": "P5", "cat": "测试", "name": "OTS 全项测试报告", "role": "测试"}, {"g": "P5", "cat": "软件", "name": "E3 软件提测报告", "role": "软件"}, {"g": "P5", "cat": "测试", "name": "整车性能验收报告", "role": "测试"}, {"g": "P5", "cat": "工艺", "name": "工装设备开发完成确认", "role": "工艺"}, {"g": "P5", "cat": "设计", "name": "工程变更 ECR / ECN 清单", "role": "设计"}, {"g": "P5", "cat": "质量", "name": "DFMEA 更新版", "role": "质量"}, {"g": "P6", "cat": "试制", "name": "PVS 生产计划", "role": "生产"}, {"g": "P6", "cat": "试制", "name": "产线调试完成报告", "role": "工艺"}, {"g": "P6", "cat": "试制", "name": "小批量试生产报告", "role": "生产"}, {"g": "P6", "cat": "质量", "name": "过程能力研究 Cpk", "role": "质量"}, {"g": "P6", "cat": "质量", "name": "MSA 测量系统分析", "role": "质量"}, {"g": "P6", "cat": "工艺", "name": "节拍与产能验证报告", "role": "工艺"}, {"g": "P6", "cat": "质量", "name": "控制计划 (量产版)", "role": "质量"}, {"g": "P6", "cat": "软件", "name": "E4 软件提测报告", "role": "软件"}, {"g": "P6", "cat": "认可", "name": "零部件工程终签收", "role": "质量"}, {"g": "P7", "cat": "认可", "name": "FESO 工程终签收", "role": "项目经理"}, {"g": "P7", "cat": "认可", "name": "材料认可报告", "role": "材料"}, {"g": "P7", "cat": "认可", "name": "零部件认可报告", "role": "质量"}, {"g": "P7", "cat": "认可", "name": "工程验收报告", "role": "项目经理"}, {"g": "P7", "cat": "测试", "name": "整车性能一致性确认", "role": "测试"}, {"g": "P7", "cat": "供应链", "name": "供应商 PPAP 文件包", "role": "采购"}, {"g": "P7", "cat": "供应链", "name": "二次配套件认可", "role": "采购"}, {"g": "P8", "cat": "量产", "name": "PPAP 提交 (等级 3)", "role": "质量"}, {"g": "P8", "cat": "量产", "name": "PSW 零件提交保证书", "role": "质量"}, {"g": "P8", "cat": "量产", "name": "量产控制计划", "role": "质量"}, {"g": "P8", "cat": "量产", "name": "作业指导书 SOP / WI", "role": "工艺"}, {"g": "P8", "cat": "量产", "name": "检验规范", "role": "质量"}, {"g": "P8", "cat": "量产", "name": "包装规范", "role": "工艺"}, {"g": "P8", "cat": "量产", "name": "产能爬坡计划", "role": "生产"}, {"g": "P8", "cat": "量产", "name": "首件检验报告", "role": "质量"}, {"g": "P9", "cat": "市场", "name": "市场导入计划", "role": "产品"}, {"g": "P9", "cat": "市场", "name": "售后备件清单", "role": "售后"}, {"g": "P9", "cat": "市场", "name": "维修手册", "role": "售后"}, {"g": "P9", "cat": "市场", "name": "技术支持与培训资料", "role": "售后"}, {"g": "P9", "cat": "市场", "name": "质量跟踪报告", "role": "质量"}, {"g": "P9", "cat": "市场", "name": "项目复盘报告", "role": "项目经理"}];
const GATE_STATUS = [
  ["not_started", "未开始"], ["drafting", "编制中"],
  ["reviewing", "审核中"], ["approved", "已通过"], ["rejected", "被退回"],
  ["na", "不适用"],
];
const GATE_STATUS_CN = Object.fromEntries(GATE_STATUS);
const GATE_ORDER = ["P0", "P1", "P2", "P3", "P4", "P5", "P6", "P7", "P8", "P9"];

function gateRows(part) {
  return S.db.deliverables.filter((d) => d.partId === part.id && d.gate);
}

function gateEnsure(part, project) {
  if (gateRows(part).length) return;
  GATE_TPL.forEach((t, i) => {
    S.db.deliverables.push({
      id: `${part.id}-g${i + 1}`, partId: part.id, projectId: project.id,
      code: `G${String(i + 1).padStart(2, "0")}`, name: t.name, group: t.cat,
      dept: t.role, owner: "", gate: t.g, category: t.cat,
      status7: "not_started", dueDate: "", submittedDate: "", approvedDate: "",
      version: "", reviewer: "", note: "", file: "", attachments: [],
      required: true, planDate: "", commitDate: "", actualDate: "",
      maturity: "", evidence: "",
    });
  });
  save();
}

function gateDue(d, ms) {
  return d.dueDate || (ms ? ms.planDate : "") || "";
}

function gateRisk(d, ms, today) {
  if (["approved", "na"].includes(d.status7)) return "";
  if (d.status7 === "rejected") return "red";
  const due = gateDue(d, ms);
  if (!due) return "";
  const diff = Math.round((dnum(due) - dnum(today)) / 86400000);
  if (diff < 0) return "red";
  if (diff <= 7) return "amber";
  return "";
}

function gateStats(rows, msMap, today) {
  let total = 0, ok = 0, pend = 0, miss = 0, rej = 0, overdue = 0, soon = 0;
  rows.forEach((d) => {
    if (d.status7 === "na") return;
    total++;
    if (d.status7 === "approved") ok++;
    else if (d.status7 === "reviewing") pend++;
    else if (d.status7 === "rejected") rej++;
    else miss++;
    const r = gateRisk(d, msMap[d.gate], today);
    if (r === "red") overdue++;
    if (r === "amber") soon++;
  });
  return { total, ok, pend, miss, rej, overdue, soon, pct: total ? Math.round(ok * 100 / total) : 0 };
}

function gatePage(p, part, today) {
  if (!part) {
    return `<div class="empty" style="padding:40px">该项目还没有零件号，点击右上角「＋ 零件号」新建。</div>`;
  }
  gateEnsure(part, p);
  const parts = partsOf(p.id);
  const rows = gateRows(part);
  const ms = milestonesOf(p.id);
  const msMap = {};
  ms.forEach((m) => { msMap[m.phaseCode] = m; });
  const stats = gateStats(rows, msMap, today);

  const gateStatsOf = (g) => {
    const arr = rows.filter((d) => d.gate === g);
    const valid = arr.filter((d) => d.status7 !== "na");
    return { total: valid.length, ok: valid.filter((d) => d.status7 === "approved").length, all: arr.length };
  };
  const active = GATE_ORDER.find((g) => {
    const s = gateStatsOf(g);
    return s.total && s.ok < s.total;
  }) || "P9";
  if (S.gateSel === undefined) S.gateSel = active;
  const sel = S.gateSel;
  const selMs = msMap[sel] || {};
  const selStats = gateStatsOf(sel);

  const dayDiff = selMs.planDate ? Math.round((dnum(selMs.planDate) - dnum(today)) / 86400000) : null;
  const dayText = dayDiff === null ? "未定" : dayDiff < 0 ? `逾期 ${-dayDiff} 天` : dayDiff === 0 ? "今天到期" : `剩 ${dayDiff} 天`;

  const selRows = sel ? rows.filter((d) => d.gate === sel) : rows;
  const q = (S.gateQ || "").toLowerCase();
  const filtered = selRows.filter((d) => {
    if (S.gateStatus && S.gateStatus !== "all" && d.status7 !== S.gateStatus) return false;
    if (S.gateCat && d.category !== S.gateCat) return false;
    if (S.gateRisk && !gateRisk(d, msMap[d.gate], today)) return false;
    if (q && !`${d.name} ${d.owner} ${d.category}`.toLowerCase().includes(q)) return false;
    return true;
  });
  const cats = [...new Set(selRows.map((d) => d.category))];
  const issues = (S.db.issues || []).filter((i) => i.partId === part.id);
  const infoRows = [
    ["客户", p.customer || "—"],
    ["项目", p.name || "—"],
    ["DRE", (p.dre || "").split("\n")[0] || "—"],
    ["出口国", (part.countries || []).join(" / ") || part.market || "—"],
    ["动力类型", part.powertrain || "—"],
    ["功能方案", part.functionPlan || "—"],
    ["左右舵", part.steering || "—"],
    ["网络架构", part.arch || "—"],
    ["硬件平台", part.platform || "—"],
    ["人员", `${Object.values(part.roles || {}).filter(Boolean).length} 人`],
  ];
  const drawer = S.gateDrawer ? gateDrawer(rows.find((d) => d.id === S.gateDrawer), msMap, today) : "";

  return `
  <div class="gp">
    <div class="gp-head">
      <div class="gp-title">
        <h1><span class="inline-edit inline-title" contenteditable="true" data-ie="project" data-field="name">${esc(p.name)}</span></h1>
        <div class="gp-tags">
          <span class="gp-tag">${esc(p.customer || "—")}</span>
          ${p.platform ? `<span class="gp-tag">${esc(p.platform)}</span>` : ""}
          <span class="gp-tag">TBOX</span>
          ${p.sop ? `<span class="gp-tag">SOP ${esc(p.sop)}</span>` : ""}
          ${p.dre ? `<span class="gp-tag">${esc((p.dre || "").split("\n")[0])}</span>` : ""}
        </div>
        ${parts.length > 1 ? `<div class="gp-parts">${parts.map((x) => `<button class="gp-part ${x.id === part.id ? "on" : ""}" data-act="select-part" data-id="${esc(x.id)}">${esc(maskCode(x.pn))}</button>`).join("")}</div>` : ""}
      </div>
      <div class="gp-score">
        <b>${stats.pct}%</b><span>交付物通过</span>
        <em>${stats.ok}/${stats.total} 已通过 · 当前节点 ${active} · ${dayText}</em>
      </div>
      <div class="gp-actions">
        <button class="btn ghost sm" data-act="new-part" data-project="${esc(p.id)}">＋ 零件号</button>
        <button class="btn ghost sm" data-act="apply-template" data-project="${esc(p.id)}">套用模板</button>
        <button class="btn ghost sm" data-gate="roles">人员</button>
        <button class="btn ghost sm" data-gate="sync">同步</button>
        <button class="btn primary sm" data-act="new-deliverable" data-part="${esc(part.id)}">＋ 交付物</button>
      </div>
    </div>

    <div class="gp-info">
      ${infoItems(part, p).map(([k, kind, field, typ, val]) => `<div class="gp-info-item"><span>${esc(k)}</span>${typ === 'select'
        ? `<select class="inline-select" data-ie="part" data-field="${field}">${(field === 'functionPlan' ? ["车联网", "ECALL", "车联网+ECALL", "车联网+NGECALL"] : ["左舵", "右舵"]).map((o) => `<option ${val === o ? 'selected' : ''}>${o}</option>`).join("")}</select>`
        : typ === 'link'
          ? `<b class="inline-link" data-gate="roles">${esc(val)}</b>`
          : `<b class="inline-edit" contenteditable="true" data-ie="${kind}" data-field="${field}" data-ph="点击填写">${esc(val)}</b>`}</div>`).join("")}
    </div>

    <div class="gp-stats">
      <div class="gp-stat"><b>${stats.total}</b><span>交付物总数</span></div>
      <div class="gp-stat ok"><b>${stats.ok}</b><span>已通过</span></div>
      <div class="gp-stat pend"><b>${stats.pend}</b><span>审核中</span></div>
      <div class="gp-stat"><b>${stats.miss}</b><span>未完成</span></div>
      <div class="gp-stat red"><b>${stats.rej}</b><span>被退回</span></div>
    </div>

    <div class="gp-section">
      <div class="gp-section-head"><h3>里程碑节点</h3><span>点击卡片筛选该节点交付物</span>
        <button class="btn ghost sm" data-gate="setdate" data-key="${esc(sel)}">设定节点日期</button>
      </div>
      <div class="gp-mss">
        ${GATE_ORDER.map((g) => {
          const s = gateStatsOf(g);
          const m = msMap[g] || {};
          const d = m.planDate ? Math.round((dnum(m.planDate) - dnum(today)) / 86400000) : null;
          const finished = s.total > 0 && s.ok === s.total;
          const txt = finished ? "已完成" : d === null ? "未定" : d < 0 ? `逾期 ${-d} 天` : `剩 ${d} 天`;
          const pct = s.total ? Math.round(s.ok * 100 / s.total) : 0;
          return `<button class="gp-ms ${sel === g ? "on" : ""} ${finished ? "done" : ""}" data-gate="sel" data-key="${g}">
            <div class="gp-ms-top"><b>${g}</b>${finished ? '<i class="gp-ms-dot"></i>' : ""}</div>
            <div class="gp-ms-name">${esc(m.name || "")}</div>
            <div class="gp-ms-date"><span class="inline-edit" contenteditable="true" data-ie="ms" data-id="${esc(m.id || g)}" data-field="planDate" data-ph="设日期" onclick="event.stopPropagation()">${esc(m.planDate || "")}</span> · ${txt}</div>
            <div class="gp-ms-bar"><i style="width:${pct}%"></i></div>
            <div class="gp-ms-foot">${s.ok}/${s.total} <em>${s.total && s.ok === s.total ? "齐套" : "缺 " + (s.total - s.ok)}</em></div>
          </button>`;
        }).join("")}
      </div>
    </div>

    <div class="gp-section">
      <div class="gp-section-head"><h3>交付物清单 · ${sel ? sel : "全部"} ${selRows.length} 项</h3>
        <button class="btn ghost sm" data-gate="add" data-key="${sel}">＋ 加一项</button>
      </div>
      <div class="gp-toolbar">
        <div class="gp-chips">
          <button class="gp-chip ${(!S.gateStatus || S.gateStatus === 'all') ? 'on' : ''}" data-gate="status" data-key="all">全部</button>
          ${GATE_STATUS.map(([k, v]) => `<button class="gp-chip ${S.gateStatus === k ? 'on' : ''}" data-gate="status" data-key="${k}">${v}</button>`).join("")}
        </div>
        <div class="gp-tools">
          <select class="cell-input" data-gate="cat">
            <option value="">全部类别</option>
            ${cats.map((c) => `<option ${S.gateCat === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
          </select>
          <input class="cell-input gp-search" placeholder="搜索交付物 / 责任人" value="${esc(S.gateQ || "")}" data-gate="q">
          <label class="gp-risk"><input type="checkbox" ${S.gateRisk ? "checked" : ""} data-gate="risk"> 只看风险项</label>
        </div>
      </div>
      <div class="gp-table-wrap">
        <table class="gp-table">
          <thead><tr>
            <th>交付物</th><th style="width:70px">类别</th><th style="width:80px">责任人</th>
            <th style="width:110px">状态</th><th style="width:80px">日期</th><th style="width:70px">版本</th>
            <th style="width:80px">文件</th><th style="width:46px"></th>
          </tr></thead>
          <tbody>
            ${filtered.length ? filtered.map((d) => {
              const risk = gateRisk(d, msMap[d.gate], today);
              const dateText = d.approvedDate || d.submittedDate || "";
              const att = (d.attachments || []).length;
              return `<tr class="gp-row ${risk}" data-gate="open" data-id="${esc(d.id)}">
                <td class="gp-dname">${!sel ? `<span class="gp-gate-tag">${esc(d.gate)}</span> ` : ""}<span class="inline-edit" contenteditable="true" data-ie="deliv" data-id="${esc(d.id)}" data-field="name">${esc(d.name)}</span>${d.note ? `<span class="gp-note" title="${esc(d.note)}">备注</span>` : ""}</td>
                <td><span class="inline-edit" contenteditable="true" data-ie="deliv" data-id="${esc(d.id)}" data-field="category">${esc(d.category)}</span></td>
                <td><span class="inline-edit" contenteditable="true" data-ie="deliv" data-id="${esc(d.id)}" data-field="owner" data-ph="—">${esc(d.owner)}</span></td>
                <td><select class="gp-select" data-gf="status7" data-id="${esc(d.id)}" onclick="event.stopPropagation()">
                  ${GATE_STATUS.map(([k, v]) => `<option value="${k}" ${d.status7 === k ? "selected" : ""}>${v}</option>`).join("")}
                </select></td>
                <td><input type="date" class="gp-inline-date" data-ie="deliv" data-id="${esc(d.id)}" data-field="approvedDate" value="${esc(d.approvedDate || "")}" title="提交：${esc(d.submittedDate || "—")}"></td>
                <td><span class="inline-edit" contenteditable="true" data-ie="deliv" data-id="${esc(d.id)}" data-field="version" data-ph="—">${esc(d.version)}</span></td>
                <td>${att ? `<button class="gp-file" data-gate="open" data-id="${esc(d.id)}" onclick="event.stopPropagation()">${att} 个</button>` : `<button class="gp-upload" data-gate="upload" data-id="${esc(d.id)}" onclick="event.stopPropagation()">上传</button>`}</td>
                <td><button class="icon-btn" data-gate="open" data-id="${esc(d.id)}" onclick="event.stopPropagation()">⋯</button></td>
              </tr>`;
            }).join("") : `<tr><td colspan="8"><div class="gp-empty">该节点没有符合条件的交付物</div></td></tr>`}
          </tbody>
        </table>
      </div>
    </div>

    <div class="gp-section">
      <div class="gp-section-head"><h3>问题台账</h3><span>${issues.length} 项 · 已解决 ${issues.filter((i) => i.resolved).length}</span>
        <button class="btn ghost sm" data-gate="issue-add">＋ 记录问题</button>
        <button class="btn ghost sm" data-gate="issue-export">导出 DFMA/PFMA 库</button>
      </div>
      <div class="gp-issues-wrap">
        <table class="gp-table">
          <thead><tr><th style="width:88px">时间</th><th>问题</th><th>解决方案</th><th style="width:70px">重要程度</th><th style="width:86px">状态</th><th style="width:132px">操作</th></tr></thead>
          <tbody>${gateIssueRows(issues)}</tbody>
        </table>
      </div>
    </div>

    <div class="gp-section">
      <div class="gp-section-head"><h3>风险提醒</h3><span>逾期 ${stats.overdue} · 被退回 ${stats.rej} · 7 天内 ${stats.soon}</span></div>
      <div class="gp-risk-cards">
        <div class="gp-rc red"><b>${stats.overdue}</b><span>已逾期</span></div>
        <div class="gp-rc amber"><b>${stats.rej}</b><span>被退回</span></div>
        <div class="gp-rc blue"><b>${stats.soon}</b><span>7 天内到期</span></div>
      </div>
      <div class="gp-risk-list">${gateRisks(rows, msMap, today)}</div>
    </div>
  </div>
  ${drawer}`;
}

function gateRisks(rows, msMap, today) {
  const list = rows.filter((d) => gateRisk(d, msMap[d.gate], today));
  if (!list.length) return '<div class="gp-empty">没有风险项</div>';
  const red = list.filter((d) => gateRisk(d, msMap[d.gate], today) === "red");
  const amber = list.filter((d) => gateRisk(d, msMap[d.gate], today) === "amber");
  const top = [...red, ...amber].slice(0, 8);
  return top.map((d) => {
    const r = gateRisk(d, msMap[d.gate], today);
    const due = gateDue(d, msMap[d.gate]);
    const diff = due ? Math.round((dnum(due) - dnum(today)) / 86400000) : null;
    return `<div class="gp-risk-row ${r}" data-gate="open" data-id="${esc(d.id)}">
      <span class="gp-risk-gate">${esc(d.gate)}</span>
      <span class="gp-risk-name">${esc(d.name)}</span>
      <span class="gp-risk-due">${due ? esc(due) + (diff === null ? "" : diff < 0 ? ` · 逾期 ${-diff} 天` : ` · 剩 ${diff} 天`) : "未定"}</span>
      <span class="gp-risk-st">${esc(GATE_STATUS_CN[d.status7] || "")}</span>
    </div>`;
  }).join("") + (list.length > 8 ? `<div class="gp-more">还有 ${list.length - 8} 条风险，筛选后可查看</div>` : "");
}

function gateDrawer(d, msMap, today) {
  if (!d) return "";
  const ms = msMap[d.gate] || {};
  const due = gateDue(d, ms);
  const atts = d.attachments || [];
  return `<div class="gate-drawer-mask" data-gate="mask">
    <aside class="gate-drawer">
      <div class="gate-drawer-head"><h3>${esc(d.name)}</h3><button class="icon-btn" data-gate="close">×</button></div>
      <div class="gate-drawer-meta">${esc(d.gate)} · ${esc(d.category)} · ${esc(d.owner || d.dept || "")}</div>
      <div class="gate-form">
        <label>状态<select id="gdStatus">${GATE_STATUS.map(([k, v]) => `<option value="${k}" ${d.status7 === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <label>截止<input type="date" id="gdDue" value="${esc(d.dueDate)}" placeholder="继承 ${esc(ms.planDate || "节点日期")}"></label>
        <label>提交<input type="date" id="gdSub" value="${esc(d.submittedDate || "")}"></label>
        <label>通过<input type="date" id="gdApp" value="${esc(d.approvedDate || "")}"></label>
        <label>责任人<input id="gdOwner" value="${esc(d.owner || "")}"></label>
        <label>版本<input id="gdVersion" value="${esc(d.version || "")}"></label>
        <label>审核人<input id="gdReviewer" value="${esc(d.reviewer || "")}"></label>
        <label class="wide">备注<textarea id="gdNote" rows="3">${esc(d.note || "")}</textarea></label>
      </div>
      <div class="gate-drawer-att">
        <h4>附件 ${atts.length}</h4>
        ${atts.map((a) => `<div class="dv-att-row"><span>${esc(a.name)}</span><a href="/api/docs/file?id=${encodeURIComponent(d.id)}" target="_blank">打开</a></div>`).join("") || '<div class="dv-muted">暂无附件</div>'}
        <button class="btn ghost sm" data-gate="upload" data-id="${esc(d.id)}" style="margin-top:8px">上传附件</button>
      </div>
      <div class="gate-drawer-foot">
        <button class="btn primary" data-gate="save" data-id="${esc(d.id)}">保存</button>
        <button class="btn ghost" data-gate="close">取消</button>
      </div>
    </aside>
  </div>`;
}

function gatePickFile(id) {
  const inp = document.createElement("input");
  inp.type = "file";
  inp.onchange = async () => {
    const f = inp.files[0];
    if (!f) return;
    const b64 = await new Promise((res) => {
      const rd = new FileReader();
      rd.onload = () => res(String(rd.result).split(",")[1] || "");
      rd.readAsDataURL(f);
    });
    try {
      const r = await fetch("/api/gate/upload", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, name: f.name, data: b64 }),
      }).then((x) => x.json());
      if (!r.ok) throw new Error(r.error || "上传失败");
      S.db = await fetchJSON("/api/state");
      render();
      toast("已上传：" + f.name);
    } catch (e) {
      toast("上传失败：" + e.message);
    }
  };
  inp.click();
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-gate]");
  if (!el) return;
  const act = el.dataset.gate;
  if (act === "sel") { S.gateSel = (S.gateSel === el.dataset.key) ? null : el.dataset.key; S.gateDrawer = null; render(); return; }
  if (act === "status") { S.gateStatus = el.dataset.key; render(); return; }
  if (act === "open") {
    if (e.target.closest("input,select,textarea,.inline-edit,.inline-select")) return;
    if (S.ieJust && Date.now() - S.ieJust < 300) return;
    S.gateDrawer = el.dataset.id; render(); return;
  }
  if (act === "mask") {
    if (e.target === el) { S.gateDrawer = null; render(); }
    return;
  }
  if (act === "close") { S.gateDrawer = null; render(); return; }
  if (act === "upload") { gatePickFile(el.dataset.id); return; }
  if (act === "add") {
    const name = prompt("新交付物名称：");
    if (!name) return;
    const d = {
      id: `${S.partId}-gx${Date.now()}`, partId: S.partId, projectId: S.projectId,
      code: "GX", name: name.trim(), group: "自定义", dept: "", owner: "",
      gate: el.dataset.key, category: "自定义", status7: "not_started",
      dueDate: "", submittedDate: "", approvedDate: "", version: "", reviewer: "",
      note: "", file: "", attachments: [], required: true, planDate: "",
      commitDate: "", actualDate: "", maturity: "", evidence: "",
    };
    S.db.deliverables.push(d);
    save(); render(); toast("已添加");
    return;
  }
  if (act === "setdate") {
    const g = el.dataset.key;
    const m = milestonesOf(S.projectId).find((x) => x.phaseCode === g);
    if (!m) return;
    const v = prompt(`${g} 计划日期（YYYY-MM-DD）：`, m.planDate || "");
    if (!v) return;
    m.planDate = v; save(); render(); toast("节点日期已更新");
    return;
  }
  if (act === "save") {
    const d = (S.db.deliverables || []).find((x) => x.id === el.dataset.id);
    if (!d) return;
    d.status7 = $("#gdStatus").value;
    d.dueDate = $("#gdDue").value;
    d.submittedDate = $("#gdSub").value;
    d.approvedDate = $("#gdApp").value;
    d.owner = $("#gdOwner").value;
    d.version = $("#gdVersion").value;
    d.reviewer = $("#gdReviewer").value;
    d.note = $("#gdNote").value;
    S.gateDrawer = null;
    save(); render();
    return;
  }
});

document.addEventListener("change", (e) => {
  const cat = e.target.closest('[data-gate="cat"]');
  if (cat) { S.gateCat = cat.value; render(); return; }
  const risk = e.target.closest('[data-gate="risk"]');
  if (risk) { S.gateRisk = risk.checked; render(); return; }
  const gf = e.target.closest("[data-gf]");
  if (gf) {
    const d = (S.db.deliverables || []).find((x) => x.id === gf.dataset.id);
    if (!d) return;
    d[gf.dataset.gf] = gf.value;
    if (gf.dataset.gf === "status7") {
      if (gf.value === "approved" && !d.approvedDate) d.approvedDate = todayISO();
    }
    save(); render();
    return;
  }
});

document.addEventListener("input", (e) => {
  const q = e.target.closest('[data-gate="q"]');
  if (q) {
    S.gateQ = q.value;
    clearTimeout(S.gateQTimer);
    S.gateQTimer = setTimeout(() => render(), 200);
  }
});

/* ---------------- 人员角色 ---------------- */
const PART_ROLES = [
  "创建者", "项目经理", "硬件主管", "软件主管（APP）", "软件主管（VP）", "试验工程师",
  "采购工程师（结构件）", "NPI", "财务经理", "总经理", "董事长",
  "系统工程师", "结构工程师", "软件主管（AP）", "软件主管（平台应用）", "法规工程师",
  "采购工程师（电子件）", "物流工程师", "质量工程师",
];

function gateIssueRows(issues) {
  if (!issues.length) return `<tr><td colspan="6"><div class="gp-empty">还没有问题记录</div></td></tr>`;
  return issues.map((i) => `<tr class="gp-issue ${i.resolved ? "resolved" : ""}">
    <td>${esc(i.date || "")}</td>
    <td class="gp-issue-p">${esc(i.problem || "")}</td>
    <td>${esc(i.solution || "—")}</td>
    <td><span class="gp-sev ${i.severity === "高" ? "high" : i.severity === "中" ? "mid" : "low"}">${esc(i.severity || "中")}</span></td>
    <td>${i.resolved ? '<span class="gp-ok">✓ 已解决</span>' : '<span class="gp-open">未解决</span>'}</td>
    <td class="gp-issue-act">
      <button data-gate="issue-toggle" data-id="${esc(i.id)}">${i.resolved ? "撤销" : "解决"}</button>
      <button data-gate="issue-edit" data-id="${esc(i.id)}">编辑</button>
      <button data-gate="issue-del" data-id="${esc(i.id)}">删除</button>
    </td>
  </tr>`).join("");
}

function openRoles() {
  const part = PN(S.partId);
  if (!part) return;
  const roles = part.roles || {};
  const others = partsOf(S.projectId).filter((x) => x.id !== part.id);
  openModal("零件号人员 · " + maskCode(part.pn), `
    <div class="hint-box">这些人员属于该零件号，可单独修改，也可从其他零件号同步</div>
    <div class="role-grid">${PART_ROLES.map((r) => `<label>${esc(r)}<input data-role="${esc(r)}" value="${esc(roles[r] || "")}" placeholder="姓名"></label>`).join("")}</div>
    ${others.length ? `<div class="form-row" style="margin-top:8px"><label>从其他零件号同步</label><select id="roleSrc">${others.map((x) => `<option value="${esc(x.id)}">${esc(x.pn)}（${esc(x.market || "")}）</option>`).join("")}</select></div>` : ""}
  `, `<button class="btn ghost" onclick="closeModal()">取消</button>${others.length ? '<button class="btn ghost" id="roleCopy">同步人员</button>' : ""}<button class="btn primary" id="roleSave">保存</button>`);
  if ($("#roleCopy")) {
    $("#roleCopy").onclick = () => {
      const src = PN($("#roleSrc").value);
      if (!src) return;
      const r2 = src.roles || {};
      PART_ROLES.forEach((r) => {
        const inp = document.querySelector(`[data-role="${r}"]`);
        if (inp) inp.value = r2[r] || "";
      });
    };
  }
  $("#roleSave").onclick = () => {
    const r3 = {};
    PART_ROLES.forEach((r) => {
      const inp = document.querySelector(`[data-role="${r}"]`);
      if (inp) r3[r] = inp.value.trim();
    });
    part.roles = r3;
    save(); closeModal(); render(); toast("人员已保存");
  };
}

function openSync() {
  const part = PN(S.partId);
  if (!part) return;
  const others = partsOf(S.projectId).filter((x) => x.id !== part.id);
  if (!others.length) { toast("没有其他零件号可同步"); return; }
  openModal("一键同步 · " + maskCode(part.pn), `
    <div class="form-row"><label>来源零件号</label><select id="syncSrc">${others.map((x) => `<option value="${esc(x.id)}">${esc(x.pn)}（${esc(x.market || "")}）</option>`).join("")}</select></div>
    <div class="hint-box">会把来源零件号的数据复制到当前零件号，覆盖对应内容</div>
    <label class="chk"><input type="checkbox" id="syncDeliv" checked> 交付物进度（状态 / 日期 / 版本 / 备注）</label>
    <label class="chk"><input type="checkbox" id="syncIssues"> 问题台账</label>
    <label class="chk"><input type="checkbox" id="syncRoles"> 人员角色</label>
  `, `<button class="btn ghost" onclick="closeModal()">取消</button><button class="btn primary" id="syncGo">开始同步</button>`);
  $("#syncGo").onclick = () => {
    const src = PN($("#syncSrc").value);
    if (!src) return;
    const target = PN(S.partId);
    if (optsSync(target, src, {
      deliv: $("#syncDeliv").checked, issues: $("#syncIssues").checked, roles: $("#syncRoles").checked,
    })) {
      closeModal(); toast("已同步"); render();
    }
  };
}

function optsSync(target, src, opts) {
  if (opts.deliv) {
    const srcRows = gateRows(src);
    const map = {};
    srcRows.forEach((d) => { map[d.name] = d; });
    gateRows(target).forEach((d) => {
      const s = map[d.name];
      if (!s) return;
      d.status7 = s.status7; d.dueDate = s.dueDate;
      d.submittedDate = s.submittedDate; d.approvedDate = s.approvedDate;
      d.version = s.version; d.note = s.note; d.reviewer = s.reviewer;
    });
  }
  if (opts.issues) {
    S.db.issues = S.db.issues || [];
    const mine = S.db.issues.filter((i) => i.partId === src.id);
    mine.forEach((i) => S.db.issues.push(Object.assign({}, i, {
      id: "IS-" + Date.now() + Math.random().toString(36).slice(2, 6),
      partId: target.id, projectId: target.projectId,
    })));
  }
  if (opts.roles) target.roles = JSON.parse(JSON.stringify(src.roles || {}));
  save();
  return true;
}

function openIssue(id) {
  const part = PN(S.partId);
  if (!part) return;
  const it = id ? (S.db.issues || []).find((x) => x.id === id) : null;
  openModal(it ? "编辑问题" : "记录问题", `
    <div class="form-row"><label>时间</label><input type="date" id="isDate" value="${esc(it ? it.date : todayISO())}"></div>
    <div class="form-row"><label>问题</label><textarea id="isProblem" rows="2" placeholder="发生了什么">${esc(it ? it.problem : "")}</textarea></div>
    <div class="form-row"><label>解决方案</label><textarea id="isSolution" rows="2" placeholder="怎么解决的">${esc(it ? it.solution : "")}</textarea></div>
    <div class="form-row"><label>重要程度</label><select id="isSev">${["高", "中", "低"].map((x) => `<option ${it && it.severity === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
    <div class="form-row"><label>类型</label><select id="isType"><option ${!it || it.type === "DFMA" ? "selected" : ""}>DFMA</option><option ${it && it.type === "PFMA" ? "selected" : ""}>PFMA</option></select></div>
  `, `<button class="btn ghost" onclick="closeModal()">取消</button><button class="btn primary" id="isSave">保存</button>`);
  $("#isSave").onclick = () => {
    const problem = $("#isProblem").value.trim();
    if (!problem) { toast("请填写问题"); return; }
    const data = {
      date: $("#isDate").value, problem,
      solution: $("#isSolution").value.trim(),
      severity: $("#isSev").value, type: $("#isType").value,
    };
    S.db.issues = S.db.issues || [];
    if (it) Object.assign(it, data);
    else S.db.issues.push(Object.assign({
      id: "IS-" + Date.now(), projectId: S.projectId, partId: part.id,
      resolved: false, resolvedDate: "",
    }, data));
    save(); closeModal(); render(); toast("已保存");
  };
}

async function exportIssues() {
  try {
    const r = await fetch("/api/issues/export", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: S.projectId, partId: S.partId }),
    }).then((x) => x.json());
    if (!r.ok) throw new Error(r.error || "导出失败");
    const a = document.createElement("a");
    a.href = "data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64," + r.data;
    a.download = r.name;
    a.click();
    toast("已导出");
  } catch (e) {
    toast("导出失败：" + e.message);
  }
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-gate]");
  if (!el) return;
  const act = el.dataset.gate;
  if (act === "roles") { openRoles(); return; }
  if (act === "sync") { openSync(); return; }
  if (act === "issue-add") { openIssue(null); return; }
  if (act === "issue-edit") { openIssue(el.dataset.id); return; }
  if (act === "issue-export") { exportIssues(); return; }
  if (act === "issue-toggle") {
    const it = (S.db.issues || []).find((x) => x.id === el.dataset.id);
    if (!it) return;
    it.resolved = !it.resolved;
    it.resolvedDate = it.resolved ? todayISO() : "";
    save(); render();
    return;
  }
  if (act === "issue-del") {
    if (!confirm("删除这条问题？")) return;
    S.db.issues = (S.db.issues || []).filter((x) => x.id !== el.dataset.id);
    save(); render();
    return;
  }
});

function openInfo() {
  const p = P(S.projectId), part = PN(S.partId);
  if (!p || !part) return;
  openModal("基础信息 · " + maskCode(part.pn), `
    <div class="form-grid2">
      <div class="form-row"><label>客户</label><input id="giCustomer" value="${esc(p.customer || "")}"></div>
      <div class="form-row"><label>项目名称</label><input id="giProject" value="${esc(p.name || "")}"></div>
      <div class="form-row"><label>DRE</label><input id="giDre" value="${esc((p.dre || "").split("\n")[0])}"></div>
      <div class="form-row"><label>出口国（多个用 / 分隔）</label><input id="giCountries" value="${esc((part.countries || []).join(" / "))}"></div>
      <div class="form-row"><label>动力类型</label><input id="giPower" value="${esc(part.powertrain || "")}" placeholder="纯电 / 混动 / 燃油"></div>
      <div class="form-row"><label>功能方案</label><select id="giFunc">${["", "车联网", "ECALL", "车联网+ECALL", "车联网+NGECALL"].map((x) => `<option ${part.functionPlan === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      <div class="form-row"><label>左右舵</label><select id="giSteer">${["", "左舵", "右舵"].map((x) => `<option ${part.steering === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>
      <div class="form-row"><label>网络架构</label><input id="giArch" value="${esc(part.arch || "")}"></div>
      <div class="form-row"><label>硬件平台</label><input id="giPlatform" value="${esc(part.platform || "")}"></div>
    </div>
    <div class="hint-box" style="margin-top:8px">人员角色请点右上角「人员」单独维护</div>
  `, `<button class="btn ghost" onclick="closeModal()">取消</button><button class="btn primary" id="giSave">保存</button>`);
  $("#giSave").onclick = () => {
    p.customer = $("#giCustomer").value.trim();
    p.name = $("#giProject").value.trim() || p.name;
    p.dre = $("#giDre").value.trim();
    const cs = $("#giCountries").value.split("/").map((x) => x.trim()).filter(Boolean);
    part.countries = cs;
    part.market = cs[0] || "";
    part.powertrain = $("#giPower").value.trim();
    part.functionPlan = $("#giFunc").value;
    part.steering = $("#giSteer").value;
    part.arch = $("#giArch").value.trim();
    part.platform = $("#giPlatform").value.trim();
    save(); closeModal(); render(); toast("基础信息已保存");
  };
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-gate]");
  if (!el) return;
  if (el.dataset.gate === "info") { openInfo(); }
});

function infoItems(part, p) {
  return [
    ["客户", "project", "customer", "text", p.customer || ""],
    ["项目", "project", "name", "text", p.name || ""],
    ["DRE", "project", "dre", "text", (p.dre || "").split("\n")[0]],
    ["出口国", "countries", "countries", "text", (part.countries || []).join(" / ")],
    ["动力类型", "part", "powertrain", "text", part.powertrain || ""],
    ["功能方案", "part", "functionPlan", "select", part.functionPlan || ""],
    ["左右舵", "part", "steering", "select", part.steering || ""],
    ["网络架构", "part", "arch", "text", part.arch || ""],
    ["硬件平台", "part", "platform", "text", part.platform || ""],
    ["人员", "roles", "", "link", `${Object.values(part.roles || {}).filter(Boolean).length} 人`],
  ];
}

function inlineCommit(el) {
  const kind = el.dataset.ie;
  const field = el.dataset.field;
  const val = el.textContent.trim();
  if (el.dataset.old === val) return;
  if (kind === "project") {
    const p = P(S.projectId);
    if (p) p[field] = val;
  } else if (kind === "part") {
    const part = PN(S.partId);
    if (part) part[field] = val;
  } else if (kind === "countries") {
    const part = PN(S.partId);
    if (part) {
      const cs = val.split(/[\/、,，]/).map((x) => x.trim()).filter(Boolean);
      part.countries = cs;
      part.market = cs[0] || "";
    }
  } else if (kind === "ms") {
    const m = milestonesOf(S.projectId).find((x) => x.id === el.dataset.id);
    if (m) m[field] = val;
    save();
    S.ieJust = Date.now();
    toast("节点日期已保存");
    render();
    return;
  } else if (kind === "deliv") {
    const d = (S.db.deliverables || []).find((x) => x.id === el.dataset.id);
    if (d) d[field] = val;
  }
  save();
  S.ieJust = Date.now();
  toast("已保存");
}

document.addEventListener("focusin", (e) => {
  const el = e.target.closest(".inline-edit");
  if (el) el.dataset.old = el.textContent.trim();
});

document.addEventListener("focusout", (e) => {
  const el = e.target.closest(".inline-edit");
  if (el) inlineCommit(el);
});

document.addEventListener("keydown", (e) => {
  const el = e.target.closest(".inline-edit");
  if (!el) return;
  if (e.key === "Enter") { e.preventDefault(); el.blur(); }
  if (e.key === "Escape") { el.textContent = el.dataset.old || ""; el.blur(); }
});

document.addEventListener("change", (e) => {
  const sel = e.target.closest("select.inline-select");
  if (sel) {
    const part = PN(S.partId);
    if (part) { part[sel.dataset.field] = sel.value; save(); toast("已保存"); }
    return;
  }
  const dt = e.target.closest("input.gp-inline-date");
  if (dt) {
    const d = (S.db.deliverables || []).find((x) => x.id === dt.dataset.id);
    if (d) { d[dt.dataset.field] = dt.value; save(); }
  }
});
