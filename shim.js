(function () {
  "use strict";
  var DB_KEY = "yd_demo_db_v1";
  var db = window.__DEMO_DB__ || { projects: [], parts: [], deliverables: [], milestones: [], issues: [], customers: [], dictionaries: {} };
  try {
    var saved = localStorage.getItem(DB_KEY);
    if (saved) {
      var s = JSON.parse(saved);
      if (s && s.projects) db = s;
    }
  } catch (e) { /* ignore */ }

  function save() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { /* ignore */ }
  }

  function resp(obj, status) {
    status = status || 200;
    var body = JSON.stringify(obj);
    return {
      ok: status < 400,
      status: status,
      headers: { get: function () { return ""; } },
      json: function () { return Promise.resolve(obj); },
      text: function () { return Promise.resolve(body); },
      blob: function () { return Promise.resolve(new Blob([body], { type: "application/json" })); },
    };
  }

  var NEWS = [
    { level: "高", topic: "TBOX", kind: "行业", source: "示例资讯", date: "2026-12-16",
      link: "#", title: "新一代 5G 智能网联 TBOX 平台发布，集成 C-V2X 与高精定位",
      desc: "多家 Tier1 加速 5G + C-V2X 集成方案落地，2027 年进入量产周期。" },
    { level: "中", topic: "域控", kind: "技术", source: "示例资讯", date: "2026-12-16",
      link: "#", title: "CAN FD 与车载以太网在域控架构中的融合趋势",
      desc: "区域控制器架构推动主干网向以太网迁移，CAN FD 仍承担大量传感器接入。" },
    { level: "高", topic: "车联网", kind: "法规", source: "示例资讯", date: "2026-12-16",
      link: "#", title: "ECALL 系统出海认证要求梳理：欧盟、中东与南美",
      desc: "不同市场对紧急呼叫的定位精度、语音通道与断电备份要求差异明显。" },
    { level: "中", topic: "座舱", kind: "行业", source: "示例资讯", date: "2026-12-16",
      link: "#", title: "座舱域控芯片国产化进展：算力与生态并进",
      desc: "国产座舱 SoC 在 7nm 以下制程持续迭代，配套软件生态逐步完善。" },
    { level: "低", topic: "智驾", kind: "行业", source: "示例资讯", date: "2026-12-16",
      link: "#", title: "智能驾驶域控算力升级，舱驾一体方案加速验证",
      desc: "舱驾融合方案在多个项目进入样车验证阶段，成本与散热仍是关键。" },
    { level: "中", topic: "软件", kind: "法规", source: "示例资讯", date: "2026-12-16",
      link: "#", title: "OTA 与汽车网络安全法规更新要点",
      desc: "整车 OTA 备案、软件物料清单（SBOM）与漏洞响应时限要求进一步细化。" },
  ];

  var origFetch = window.fetch ? window.fetch.bind(window) : null;

  window.fetch = function (url, opts) {
    var u = typeof url === "string" ? url : (url && url.url) || "";
    if (u.indexOf("/api/") !== 0 && u.indexOf("api/") !== 0) {
      return origFetch ? origFetch(url, opts) : Promise.resolve(resp({}));
    }
    var path = u.replace(/^\/?api/, "").split("?")[0];
    var method = (opts && opts.method) || "GET";

    if (path === "/state") {
      if (method === "POST") {
        try { db = JSON.parse(opts.body); save(); } catch (e) { /* ignore */ }
        return Promise.resolve(resp({ ok: true }));
      }
      return Promise.resolve(resp(db));
    }
    if (path === "/info") return Promise.resolve(resp({ local: true, readonly: false, lan: "", code: null }));
    if (path === "/templates") return Promise.resolve(resp([]));
    if (path === "/vault") return Promise.resolve(resp({ mapping: {}, status: {} }));
    if (path === "/news") {
      var range = u.indexOf("range=") >= 0 ? u.split("range=")[1].split("&")[0] : "day";
      if (range === "day" || !range) {
        return Promise.resolve(resp({ days: [{ date: "2026-12-16", count: NEWS.length }], latest: NEWS }));
      }
      return Promise.resolve(resp({ start: "2026-12-10", end: "2026-12-16", count: NEWS.length, items: NEWS }));
    }
    if (path === "/news/status") return Promise.resolve(resp({ running: false, last: "2026-12-16 08:30", count: NEWS.length }));
    if (path === "/news/fetch") return Promise.resolve(resp({ ok: true, count: NEWS.length }));
    if (path === "/news/schedule") return Promise.resolve(resp({ ok: true }));
    if (path === "/quality") return Promise.resolve(resp({ dates: [], dups: [], names: [] }));
    if (path === "/quality/fix") return Promise.resolve(resp({ ok: true }));
    if (path === "/snapshots" || path === "/snapshot") return Promise.resolve(resp({ snapshots: [], ok: true }));
    if (path === "/firewall" || path === "/login") return Promise.resolve(resp({ ok: true }));
    if (path === "/docs") return Promise.resolve(resp({ items: [], progress: { done: 0, total: 0, percent: 0 }, missing: [] }));
    if (path === "/docs/file") return Promise.resolve(resp({ error: "演示版无附件" }, 404));
    if (path.indexOf("/export/") === 0) {
      return Promise.resolve(resp({ error: "演示版不提供导出，本地完整版可导出 Word / PPT / Excel" }, 400));
    }
    if (path === "/issues/export") {
      return Promise.resolve(resp({ error: "演示版不提供导出，本地完整版可导出 DFMA/PFMA 台账" }, 400));
    }
    if (path === "/import/projects" || path === "/sor/import") {
      return Promise.resolve(resp({ error: "演示版不支持上传/导入，本地完整版支持" }, 400));
    }
    if (path === "/gate/upload") return Promise.resolve(resp({ ok: true, count: 1 }));
    return Promise.resolve(resp({ ok: true }));
  };
})();
