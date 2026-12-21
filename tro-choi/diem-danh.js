/* Điểm danh buổi học — dùng chung cho Cổng sẵn sàng (thẻ 🏫 Lớp) và mọi trang trò chơi trong tro-choi/.
   Cô điểm danh ở thẻ Lớp: mỗi em một trong ba ô "Vắng P" (có phép), "Cúp" (cúp tiết), "Trễ" (đi trễ); không tick = có mặt.
   Trong ngày hôm đó (giờ Việt Nam), em vắng P và cúp KHÔNG tham gia trò chơi, quay chọn học sinh, chia đội / chia nhóm,
   cộng điểm; em đi trễ vẫn là có mặt. Giao việc vẫn gửi cả lớp (thẻ Giao việc không đọc điểm danh).
   Lưu ở 2 nơi:
     • máy này: localStorage "css-diemdanh" (cùng địa chỉ GitHub Pages nên trò chơi đọc được ngay);
     • trang "Điểm danh" trong Sổ điểm Google (khi đã nối Sổ điểm): để máy khác (máy chiếu, điện thoại) cũng biết, và để cô xem lại.
   Trên trang trò chơi (thẻ <script src="../diem-danh.js" data-key="<khoá lưu của trò chơi>">):
     • đọc trạng thái trò chơi: bỏ em vắng khỏi danh sách lớp (S.classes / S.roster) — chỉ khi đọc, nên ngày khác đủ lớp trở lại;
     • khi trò chơi lưu: tự trả em vắng về đúng chỗ cũ trong danh sách, nên danh sách gốc không bao giờ mất ai;
     • SoDiem: loadRoster() / cachedRoster() / parseRosterRows() trả danh sách đã bỏ em vắng;
     • Chuyên gia – Mảnh ghép: em vắng được đánh dấu vắng sẵn (không vào tổ, nhóm). */
(function (root) {
  "use strict";
  if (root.CSSDiemDanh) return;
  var LS = "css-diemdanh", LS_DS = "css-diemdanh-ds", TAB = "Điểm danh";
  var SHEET_ID = "1PjYPzHlCmRyW6_TOL3EkedZ70Xdtv-TcHI5WvNRyrEo";
  var HEAD = ["Ngày", "Lớp", "STT", "Tên HS", "Điểm danh", "Lúc", "Mốc"];   // "Tên HS": cố ý không phải "Họ và tên" để Sổ điểm không coi trang này là một lớp
  var TT = { P: "Vắng có phép", C: "Cúp tiết", T: "Đi trễ" };
  var BO_TRANG = /^(nhật ký điểm|tổng điểm|hướng dẫn|nguồn\s*-|bài nộp|điểm danh|nội quy)/i;
  var GIU_NGAY = 120;

  var _get = Storage.prototype.getItem, _set = Storage.prototype.setItem;
  function lsDoc(k, d) { try { var v = _get.call(localStorage, k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lsGhi(k, v) { try { _set.call(localStorage, k, JSON.stringify(v)); } catch (e) {} }
  function norm(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function fold(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim(); }
  function foldLop(s) { return fold(s).replace(/^lop\s*/, "").replace(/\s/g, ""); }
  function q(t) { return "'" + String(t).replace(/'/g, "''") + "'"; }
  function ngayVN(ms) { return new Date((ms || Date.now()) + 7 * 36e5).toISOString().slice(0, 10); }   // giống homNay() của Cổng sẵn sàng
  function homNay() { return ngayVN(); }
  function gioVN(ms) { return new Date(ms + 7 * 36e5).toISOString().slice(11, 16); }

  /* ---------- kho điểm danh trên máy ----------
     { "<lớp gọn>|<ngày>": { lop, ngay, luc, n, tt: { "Họ tên": "P"|"C"|"T" } } } */
  function kho() { var k = lsDoc(LS, {}); return k && typeof k === "object" ? k : {}; }
  function ghiKho(k) {
    var cu = ngayVN(Date.now() - GIU_NGAY * 864e5);
    Object.keys(k).forEach(function (x) { if (x.split("|")[1] < cu) delete k[x]; });
    lsGhi(LS, k);
  }
  function lay(lop, ngay) { return kho()[foldLop(lop) + "|" + (ngay || homNay())] || null; }
  function vangSet(e) { var s = {}; if (e) Object.keys(e.tt || {}).forEach(function (n) { if (e.tt[n] === "P" || e.tt[n] === "C") s[fold(n)] = n; }); return s; }
  function vangHom(lop) { return vangSet(lay(lop)); }               // { "ten gon": "Họ tên" } các em vắng P / cúp hôm nay
  function coMat(lop, ten) { return !vangHom(lop)[fold(ten)]; }
  function homNayTatCa() { var h = homNay(), k = kho(), out = []; Object.keys(k).forEach(function (x) { if (x.split("|")[1] === h) out.push(k[x]); }); return out; }
  function luu(lop, tt, n, luc) {
    var k = kho(), e = { lop: norm(lop), ngay: homNay(), luc: luc || Date.now(), n: n || 0, tt: {} };
    Object.keys(tt || {}).forEach(function (t) { if (TT[tt[t]]) e.tt[norm(t)] = tt[t]; });
    k[foldLop(lop) + "|" + e.ngay] = e; ghiKho(k); return e;
  }
  function xoa(lop) { var k = kho(); delete k[foldLop(lop) + "|" + homNay()]; ghiKho(k); }
  function dem(e) { var d = { P: 0, C: 0, T: 0 }; Object.keys((e && e.tt) || {}).forEach(function (n) { d[e.tt[n]]++; }); return d; }
  function locDs(lop, arr, ten) {   // bỏ em vắng khỏi một danh sách (mảng tên hoặc mảng đối tượng)
    var v = vangHom(lop); ten = ten || function (x) { return x; };
    return (arr || []).filter(function (x) { return !v[fold(ten(x))]; });
  }

  /* ---------- danh sách lớp lấy từ Sổ điểm (cache trên máy) ---------- */
  function dsCache() { return lsDoc(LS_DS, {}) || {}; }
  function dsLop(lop) { var c = dsCache()[foldLop(lop)]; return c ? c.ten : null; }
  function coNoi() { try { return !!(root.SoDiemWeb && root.SoDiemWeb.cauHinh()); } catch (e) { return false; } }
  function goi(tool, input) {
    if (!root.SoDiemWeb) return Promise.reject({ message: "Chưa có mô-đun nối Sổ điểm" });
    input = input || {}; input.spreadsheet_id = SHEET_ID;
    return root.SoDiemWeb.goi(tool, input);
  }
  function giaTri(p) { return (p && Array.isArray(p.values)) ? p.values : Array.isArray(p) ? p : []; }
  function cacTrang() {
    return goi("get_spreadsheet", {}).then(function (p) {
      return ((p && p.sheets) || []).map(function (s) { return (s.properties && s.properties.title) || s.title || ""; })
        .filter(function (t) { return t && !BO_TRANG.test(String(t).normalize("NFC")); });
    });
  }
  // tìm dòng tiêu đề và cột họ tên như Sổ điểm (so-diem.js → layout)
  function boCuc(rows) {
    for (var r = 0; r < Math.min(rows.length, 10); r++) {
      var row = (rows[r] || []).map(function (x) { return norm(x).toLowerCase().normalize("NFC"); }), L = { h: r, iName: -1, iHo: -1, iTen: -1 };
      for (var c = 0; c < row.length; c++) {
        var v = row[c];
        if (/^(họ và tên|họ tên|ho va ten|ho ten|tên học sinh|học sinh|họ và tên học sinh)$/.test(v)) L.iName = c;
        else if (/^(họ|họ và tên đệm|họ đệm|họ và đệm)$/.test(v)) L.iHo = c;
        else if (/^(tên)$/.test(v)) L.iTen = c;
      }
      if (L.iName >= 0 || L.iTen >= 0) return L;
    }
    return null;
  }
  function docLop(trang) {
    return goi("get_values", { range: q(trang) + "!A1:Z1000" }).then(function (p) {
      var rows = giaTri(p), L = boCuc(rows), ten = [];
      if (!L) throw { message: "Trang “" + trang + "” không có cột “Họ và tên”" };
      for (var i = L.h + 1; i < rows.length; i++) {
        var x = rows[i] || [], t = L.iName >= 0 ? norm(x[L.iName]) : norm((L.iHo >= 0 ? norm(x[L.iHo]) + " " : "") + norm(x[L.iTen]));
        if (!t) continue;
        if (ten.indexOf(t) >= 0) { var so = 2; while (ten.indexOf(t + " (" + so + ")") >= 0) so++; t = t + " (" + so + ")"; }   // trùng họ tên: vẫn giữ đủ các em
        ten.push(t);
      }
      var c = dsCache(); c[foldLop(trang)] = { lop: trang, ten: ten, luc: Date.now() }; lsGhi(LS_DS, c);
      return ten;
    });
  }

  /* ---------- trang "Điểm danh" trong Sổ điểm ---------- */
  function docTrangDD() {
    return goi("get_values", { range: q(TAB) + "!A1:G5000" }).then(giaTri, function (e) {
      if (/không có trang/i.test(String((e && e.message) || e))) return null;   // chưa có trang
      throw e;
    });
  }
  // Ghi một buổi điểm danh lên Sổ điểm: thay các dòng cũ cùng ngày + lớp
  function guiSheet(e) {
    return docTrangDD().then(function (rows) {
      var tao = rows === null ? goi("update_spreadsheet", { requests: [{ addSheet: { properties: { title: TAB } } }] }) : Promise.resolve();
      return tao.then(function () {
        rows = rows || [];
        var cu = rows.length, than = rows.slice(1).filter(function (r) { return r && norm(r[0]) && !(norm(r[0]) === e.ngay && foldLop(r[1]) === foldLop(e.lop)); });
        var d = dem(e), coMatN = e.n ? e.n - d.P - d.C : "";
        var moi = [[e.ngay, e.lop, "", "(cả lớp)", e._xoa ? "Đã bỏ điểm danh" : "Có mặt " + (e.n ? coMatN + "/" + e.n : "") + " · vắng P " + d.P + " · cúp " + d.C + " · trễ " + d.T, gioVN(e.luc), e.luc]];
        var thuTu = dsLop(e.lop) || [];
        Object.keys(e.tt).sort(function (a, b) { return thuTu.indexOf(a) - thuTu.indexOf(b); }).forEach(function (t) {
          var stt = thuTu.indexOf(t); moi.push([e.ngay, e.lop, stt >= 0 ? stt + 1 : "", t, TT[e.tt[t]], gioVN(e.luc), e.luc]);
        });
        var tat = [HEAD].concat(than, moi);
        while (tat.length < cu) tat.push(["", "", "", "", "", "", ""]);   // xoá phần thừa của bản cũ
        return goi("update_values", { range: q(TAB) + "!A1:G" + tat.length, values: tat, value_input_option: "RAW" });
      });
    });
  }
  function xoaSheet(lop) { return guiSheet({ lop: lop, ngay: homNay(), luc: Date.now(), n: 0, tt: {}, _xoa: 1 }); }
  // Lấy điểm danh hôm nay từ Sổ điểm về máy (bản mới hơn thắng). Trả về số lớp vừa đổi.
  function taiSheet() {
    if (!coNoi()) return Promise.resolve(0);
    return docTrangDD().then(function (rows) {
      if (!rows) return 0;
      var h = homNay(), lops = {};
      rows.slice(1).forEach(function (r) {
        if (!r || norm(r[0]) !== h || !norm(r[1])) return;
        var k = foldLop(r[1]), o = lops[k] = lops[k] || { lop: norm(r[1]), luc: 0, n: 0, tt: {} }, luc = +r[6] || 0;
        o.luc = Math.max(o.luc, luc);
        if (norm(r[3]) === "(cả lớp)") { var m = String(r[4]).match(/\/(\d+)/); if (m) o.n = +m[1]; return; }
        var ma = Object.keys(TT).filter(function (x) { return TT[x] === norm(r[4]); })[0];
        if (ma && norm(r[3])) o.tt[norm(r[3])] = ma;
      });
      var k = kho(), doi = 0;
      Object.keys(lops).forEach(function (x) {
        var o = lops[x], cu = k[x + "|" + h];
        if (cu && cu.luc >= o.luc) return;
        if (JSON.stringify(cu && cu.tt || {}) !== JSON.stringify(o.tt)) doi++;
        k[x + "|" + h] = { lop: o.lop, ngay: h, luc: o.luc, n: o.n, tt: o.tt };
      });
      if (doi) ghiKho(k);
      return doi;
    });
  }

  var api = {
    TT: TT, TAB: TAB, fold: fold, foldLop: foldLop, homNay: homNay,
    lay: lay, vangHom: vangHom, coMat: coMat, homNayTatCa: homNayTatCa, luu: luu, xoa: xoa, dem: dem, locDs: locDs,
    coNoi: coNoi, cacTrang: cacTrang, docLop: docLop, dsLop: dsLop, guiSheet: guiSheet, xoaSheet: xoaSheet, taiSheet: taiSheet
  };
  root.CSSDiemDanh = api;

  /* =================== Phần chạy trên trang trò chơi =================== */
  var me = document.currentScript, KEY = me && me.getAttribute("data-key");
  if (!me || !me.hasAttribute("data-tro-choi")) return;

  // Mỗi danh sách lớp trong trạng thái trò chơi: S.classes / S.roster dạng {lớp:[tên]}, [{name,list:[tên]}] hoặc [{name,rows:[{n}]}]
  function moiLop(S, fn) {
    ["classes", "roster"].forEach(function (key) {
      var v = S && S[key];
      if (Array.isArray(v)) v.forEach(function (c) {
        if (!c || typeof c.name !== "string") return;
        if (Array.isArray(c.list)) fn(c.name, c.list, function (x) { return x; }, function (a) { c.list = a; }, function (n) { return n; });
        else if (Array.isArray(c.rows)) fn(c.name, c.rows, function (x) { return x && x.n; }, function (a) { c.rows = a; }, function (n) { return { n: n, t: "" }; });
      });
      else if (v && typeof v === "object") Object.keys(v).forEach(function (k) {
        if (Array.isArray(v[k]) && v[k].every(function (x) { return typeof x === "string"; }))
          fn(k, v[k], function (x) { return x; }, function (a) { v[k] = a; }, function (n) { return n; });
      });
    });
  }
  function dsSoDiem(lop) {   // danh sách đủ lớp mà Sổ điểm đã đọc lần trước trên máy này
    var r = lsDoc("soDiem.roster", {}) || {}, k = Object.keys(r).filter(function (c) { return foldLop(c) === foldLop(lop); })[0];
    return k && Array.isArray(r[k]) ? r[k] : [];
  }
  var goc = {};   // "<lớp gọn>": danh sách gốc lúc đọc (để trả em vắng về đúng chỗ)
  function locTrangThai(txt) {
    var S; try { S = JSON.parse(txt); } catch (e) { return txt; }
    var doi = false;
    moiLop(S, function (lop, arr, ten, dat) {
      var v = vangHom(lop); if (!Object.keys(v).length) return;
      var con = arr.filter(function (x) { return !v[fold(ten(x))]; });
      if (con.length === arr.length) return;
      goc[foldLop(lop)] = arr.slice(); dat(con); doi = true;
    });
    return doi ? JSON.stringify(S) : txt;
  }
  function traVe(txt) {
    var S; try { S = JSON.parse(txt); } catch (e) { return txt; }
    var doi = false;
    moiLop(S, function (lop, arr, ten, dat, tao) {
      var v = vangHom(lop), ks = Object.keys(v); if (!ks.length) return;
      var co = {}; arr.forEach(function (x) { co[fold(ten(x))] = 1; });
      var thieu = ks.filter(function (k) { return !co[k]; }); if (!thieu.length) return;
      var g = goc[foldLop(lop)], thuTu = g ? g.map(ten) : (dsLop(lop) || dsSoDiem(lop));
      // chỉ trả về khi biết danh sách gốc và đây đúng là danh sách cả lớp (có ít nhất nửa lớp)
      if (!thuTu.length || arr.length < (thuTu.length - thieu.length) / 2) return;
      thieu = thieu.filter(function (k) { return thuTu.map(fold).indexOf(k) >= 0; }); if (!thieu.length) return;
      var kq = arr.slice();
      thieu.forEach(function (k) {
        var i = thuTu.map(fold).indexOf(k), item = g && i >= 0 ? g[i] : tao(v[k]), at = 0;
        for (var j = i - 1; j >= 0; j--) { var p = kq.map(function (x) { return fold(ten(x)); }).indexOf(fold(thuTu[j])); if (p >= 0) { at = p + 1; break; } }
        if (i < 0) at = kq.length;
        kq.splice(at, 0, item);
      });
      dat(kq); doi = true;
    });
    return doi ? JSON.stringify(S) : txt;
  }
  // Chuyên gia – Mảnh ghép: đánh dấu vắng sẵn, khi lưu thì bỏ dấu mình đã thêm
  var themCG = {};
  function cgDoc(txt) {
    var st; try { st = JSON.parse(txt || "null") || {}; } catch (e) { return txt; }
    var ds = homNayTatCa(); if (!ds.length) return txt;
    st.cls = st.cls || {};
    ds.forEach(function (e) {
      var k = foldLop(e.lop), c = st.cls[k] = st.cls[k] || { absent: [], moves: {}, scores: {}, sent: "" }, v = vangSet(e);
      c.absent = c.absent || [];
      // tên đúng như Chuyên gia – Mảnh ghép đang có (danh sách đọc từ Sổ điểm)
      var ten = []; Object.keys(st.roster || {}).forEach(function (r) { if (foldLop(r) === k) (st.roster[r].list || []).forEach(function (x) { ten.push(x.ten); }); });
      Object.keys(v).forEach(function (f) {
        var n = ten.filter(function (t) { return fold(t) === f; })[0] || v[f];
        if (c.absent.indexOf(n) < 0) { c.absent.push(n); (themCG[k] = themCG[k] || []).push(n); }
      });
    });
    return JSON.stringify(st);
  }
  function cgGhi(txt) {
    if (!Object.keys(themCG).length) return txt;
    var st; try { st = JSON.parse(txt); } catch (e) { return txt; }
    Object.keys(themCG).forEach(function (k) {
      var c = st.cls && st.cls[k]; if (!c || !c.absent) return;
      var v = vangSet(lay(k));   // em vẫn còn vắng thì bỏ dấu (lần đọc sau tự thêm lại); cô bỏ vắng tay thì giữ nguyên
      c.absent = c.absent.filter(function (n) { return !(themCG[k].indexOf(n) >= 0 && v[fold(n)]); });
    });
    return JSON.stringify(st);
  }
  Storage.prototype.getItem = function (k) {
    var v = _get.call(this, k);
    if (this !== localStorage || !homNayTatCa().length) return v;
    try {
      if (k === KEY && v) return locTrangThai(v);
      if (k === "nhomcg.v1") return cgDoc(v);
    } catch (e) {}
    return v;
  };
  Storage.prototype.setItem = function (k, v) {
    if (this === localStorage && homNayTatCa().length) {
      try { if (k === KEY) v = traVe(String(v)); else if (k === "nhomcg.v1") v = cgGhi(String(v)); } catch (e) {}
    }
    return _set.call(this, k, v);
  };

  // SoDiem: danh sách lớp đọc từ Sổ điểm đã bỏ em vắng hôm nay
  function locRoster(r) {
    if (!r || typeof r !== "object") return r;
    var o = {}; Object.keys(r).forEach(function (l) { o[l] = Array.isArray(r[l]) ? locDs(l, r[l]) : r[l]; });
    return o;
  }
  function boc(S) {
    if (!S || S.__diemDanh || typeof S.create !== "function") return S;
    var tao = S.create, pr = S.parseRosterRows;
    S.create = function () {
      var so = tao.apply(this, arguments);
      if (so && so.loadRoster) {
        var lr = so.loadRoster, cr = so.cachedRoster;
        so.loadRoster = function () {
          var self = this, a = arguments;
          return taiSheet().catch(function () {}).then(function () { return lr.apply(self, a); }).then(locRoster);
        };
        if (cr) so.cachedRoster = function () { return locRoster(cr.apply(this, arguments)); };
      }
      return so;
    };
    if (pr) S.parseRosterRows = function (rows, tab, out) {   // nạp từ Excel
      out = pr.apply(this, arguments);
      try { Object.keys(out || {}).forEach(function (l) { var c = locDs(l, out[l]); out[l].length = 0; Array.prototype.push.apply(out[l], c); }); } catch (e) {}
      return out;
    };
    S.__diemDanh = 1;
    return S;
  }
  var soDiem = root.SoDiem ? boc(root.SoDiem) : undefined;
  try {
    Object.defineProperty(root, "SoDiem", { configurable: true, enumerable: true, get: function () { return soDiem; }, set: function (v) { soDiem = boc(v); } });
  } catch (e) {}

  // Dòng báo nhỏ dưới thanh "Về thẻ Trò chơi"
  function veDong(moi) {
    var ds = homNayTatCa().filter(function (e) { return Object.keys(e.tt || {}).length || e.n; });
    var el = document.getElementById("cssDiemDanh");
    if (!ds.length && !moi) { if (el) el.remove(); return; }
    if (!el) {
      var st = document.createElement("style");
      st.textContent = "#cssDiemDanh{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:5px 14px;background:rgba(91,33,182,.92);color:#fff;font:600 13px/1.35 system-ui,-apple-system,'Segoe UI',sans-serif;position:relative;z-index:5}#cssDiemDanh button{border:0;border-radius:8px;padding:4px 10px;font:700 13px system-ui;background:#fde68a;color:#3b0764;cursor:pointer}@media print{#cssDiemDanh{display:none}}:fullscreen #cssDiemDanh{display:none}";
      document.head.appendChild(st);
      el = document.createElement("div"); el.id = "cssDiemDanh";
      var bar = document.getElementById("cssVeCong");
      if (bar && bar.parentNode) bar.parentNode.insertBefore(el, bar.nextSibling); else document.body.insertBefore(el, document.body.firstChild);
    }
    el.innerHTML = "📋 Điểm danh hôm nay: " + ds.map(function (e) {
      var d = dem(e), ten = Object.keys(e.tt).filter(function (n) { return e.tt[n] !== "T"; });
      return "<b>" + e.lop.replace(/[<&]/g, "") + "</b> vắng " + (d.P + d.C) + (ten.length ? " (" + ten.map(function (n) { return n.replace(/[<&]/g, ""); }).join(", ") + ")" : "") + (d.T ? " · trễ " + d.T : "");
    }).join(" · ") + " — chỉ em có mặt tham gia. Chia đội cũ thì cô bấm chia lại." + (moi ? ' <button type="button" id="cssDDTai">Có điểm danh mới · Tải lại trang</button>' : "");
    var b = document.getElementById("cssDDTai"); if (b) b.onclick = function () { location.reload(); };
  }
  function batDau() {
    veDong(false);
    taiSheet().then(function (n) { if (n) veDong(true); }).catch(function () {});
  }
  if (document.body) setTimeout(batDau, 0); else document.addEventListener("DOMContentLoaded", function () { setTimeout(batDau, 0); });
})(window);
