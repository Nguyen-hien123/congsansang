/* Leo đỉnh tri thức trong Cổng sẵn sàng: cách chơi "Cả lớp, qua app".
   Gắn vào trang trò chơi bởi tro-choi/dong-bo.py (sau so-diem-web.js, diem-danh.js), không sửa mã trò chơi.

   Cách làm (không cần sửa Apps Script, dùng đúng đường "Giao trò chơi" của thẻ Giao việc):
   1. Cô chọn lớp, bấm "Mở cho học sinh": trang ghi một lượt giao (giao_tro_choi) cho lớp đó với bộ câu hỏi
      đang có trong trò chơi, hạn 2 giờ. Điểm: mỗi câu đúng 10 điểm, tối đa 10 × số câu.
   2. Học sinh đăng nhập app bằng mã HS → Trang chủ → 🎮 Trò chơi cô giao → ▶ Chơi, tự leo trên máy mình.
      Chơi xong, tro-choi/hoc-sinh.js nộp điểm; Sổ điểm tra họ tên theo cột Mã HS, cộng vào điểm tích luỹ
      MỘT lần (khoá GTC|mã giao|lớp|mã HS ở cột G của Nhật ký điểm). Trang này KHÔNG ghi thêm điểm nào.
   3. Màn hình cô đọc Nhật ký điểm (các dòng có khoá của lượt này) để hiện bảng xếp hạng trực tiếp.
      Kết thúc: bảng xếp hạng (tên, điểm), nút Xuất Excel và Sao chép theo đúng thứ tự danh sách lớp trong Sổ điểm,
      em vắng P / cúp (thẻ 🏫 Lớp) được ghi chú. Lượt giao được xoá để học sinh không thấy nữa. */
(function (root) {
  "use strict";
  if (!root.SoDiemWeb) return;
  var GAME = "leo-dinh-tri-thuc", LS = "css-leo-ca-lop-app", LOG = "Nhật ký điểm";
  var DIEM_CAU = 10, CHO = 6000, HAN = 2 * 36e5, TOI_DA_CAU = 15, L = "ABCD";

  // Mã trò chơi nằm trong một khối riêng; nó đưa trạng thái ra qua claude.hot.snapshot(() => S).
  var layS = null;
  if (root.claude) {
    var hot = root.claude.hot || (root.claude.hot = {}), cu = hot.snapshot;
    hot.snapshot = function (f) { layS = f; if (typeof cu === "function") cu.call(hot, f); };
  }
  function S_() { try { return layS ? layS() : null; } catch (e) { return null; } }

  var fold = function (s) { return String(s == null ? "" : s).replace(/^'/, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim(); };
  var foldLop = function (s) { return fold(s).replace(/^lop\s*/, "").replace(/\s/g, ""); };
  var esc = function (t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var q = function (t) { return "'" + String(t).replace(/'/g, "''") + "'"; };
  var vals = function (p) { return p && Array.isArray(p.values) ? p.values : Array.isArray(p) ? p : []; };
  var fmt = function (n) { return Number(n || 0).toLocaleString("vi-VN"); };

  // Đọc câu hỏi giống trò chơi (Câu N. / A. B. C. D. / Đáp án: X)
  function parseQ(text) {
    var out = [], c = null, push = function () { if (c && c.q.trim()) out.push(c); c = null; };
    String(text || "").split(/\r?\n/).forEach(function (raw) {
      var l = raw.trim(), m; if (!l) return;
      if ((m = l.match(/^câu\s*\d+\s*[:.)\-]?\s*(.*)$/i))) { push(); c = { q: m[1], opts: [], ans: "" }; return; }
      if (c && (m = l.match(/^(đáp\s*án|answer)\s*[:\-]?\s*(.*)$/i))) { c.ans = m[2].trim() || " "; return; }
      if (c && !c.ans && (m = l.match(/^([A-Da-d])\s*[.)\]:]\s*(.+)$/))) { c.opts.push(m[2]); return; }
      if (!c || c.ans) { push(); c = { q: l, opts: [], ans: "" }; return; }
      if (!c.opts.length) c.q += (c.q ? " " : "") + l; else c.opts[c.opts.length - 1] += " " + l;
    });
    push();
    return out.map(function (x) {
      var k = -1, a = x.ans.trim();
      if (x.opts.length) { var m = a.match(/^([A-Da-d])(\b|[.)\s]|$)/); k = m ? "abcd".indexOf(m[1].toLowerCase()) : x.opts.findIndex(function (o) { return o.trim().toLowerCase() === a.toLowerCase(); }); }
      return { q: x.q, opts: x.opts, k: k };
    }).filter(function (x) { return x.opts.length === 4 && x.k >= 0; });
  }
  function boCau(S) { var p = parseQ(S && S.qText), n = Math.min(TOI_DA_CAU, Math.max(1, Number(S && S.steps) || TOI_DA_CAU), p.length); return p.slice(0, n); }
  function vietCau(qs) {
    return qs.map(function (x, i) { return "Câu " + (i + 1) + ". " + x.q + "\n" + x.opts.map(function (o, k) { return L[k] + ". " + o; }).join("\n") + "\nĐáp án: " + L[x.k]; }).join("\n\n");
  }

  /* ---------- lưu trên máy ---------- */
  var st = { bat: false, ss: null };
  try { var x = JSON.parse(localStorage.getItem(LS) || "null"); if (x && typeof x === "object") st = { bat: !!x.bat, ss: x.ss || null }; } catch (e) {}
  function luu() { try { localStorage.setItem(LS, JSON.stringify(st)); } catch (e) {} }

  /* ---------- Sổ điểm ---------- */
  function goi(tool, input) { return root.SoDiemWeb.goi(tool, input); }
  function noi() { try { return !!root.SoDiemWeb.cauHinh(); } catch (e) { return false; } }
  async function soDongLog() {
    try { return vals(await goi("get_values", { range: q(LOG) + "!A:A" })).length; }
    catch (e) { if (/Không có trang/.test(e && e.message || "")) return 1; throw e; }
  }
  async function danhSach(lop, S) {
    var ds = null;
    try { if (root.CSSDiemDanh && root.CSSDiemDanh.docLop) ds = await root.CSSDiemDanh.docLop(lop); } catch (e) {}
    if (!ds || !ds.length) {
      ds = ((S && S.roster && S.roster[lop]) || []).slice();
      var dd = root.CSSDiemDanh && root.CSSDiemDanh.lay && root.CSSDiemDanh.lay(lop);
      Object.keys((dd && dd.tt) || {}).forEach(function (t) { if (ds.indexOf(t) < 0) ds.push(t); });
    }
    return ds;
  }
  function diemDanh(lop) {
    var d = root.CSSDiemDanh && root.CSSDiemDanh.lay && root.CSSDiemDanh.lay(lop), out = {};
    Object.keys((d && d.tt) || {}).forEach(function (t) { if (d.tt[t] === "P" || d.tt[t] === "C") out[fold(t)] = d.tt[t]; });
    return out;
  }
  // Các dòng Nhật ký điểm của lượt giao này: khoá cột G = GTC|<mã giao>|<lớp>|<mã HS>
  async function docBai(ss) {
    var rows;
    try { rows = vals(await goi("get_values", { range: q(LOG) + "!A" + Math.max(2, ss.tu || 2) + ":G" })); }
    catch (e) { if (/Không có trang/.test(e && e.message || "")) rows = []; else throw e; }
    var pre = "GTC|" + ss.id + "|", bai = {};
    rows.forEach(function (r) {
      if (!r || String(r[6] || "").indexOf(pre) !== 0) return;
      var ten = String(r[2] || "").trim(), k = fold(ten); if (!ten) return;
      bai[k] = { ten: ten, diem: Number(r[4]) || 0, ma: String(r[6]).split("|")[3] || "" };
    });
    return bai;
  }

  /* ---------- bảng xếp hạng ---------- */
  function bang(ss) {
    var vang = ss.vang || {}, coTen = {}, out = [];
    (ss.ds || []).forEach(function (t, i) {
      var k = fold(t), b = (ss.bai || {})[k]; coTen[k] = 1;
      out.push({ stt: i + 1, ten: t, nop: !!b, diem: b ? b.diem : 0, vang: b ? "" : vang[k] || "" });   // em bị đánh dấu vắng mà vẫn chơi thì tính như có mặt
    });
    Object.keys(ss.bai || {}).forEach(function (k) { if (!coTen[k]) out.push({ stt: out.length + 1, ten: ss.bai[k].ten, nop: true, diem: ss.bai[k].diem, vang: "", ngoai: 1 }); });
    var xh = out.filter(function (r) { return r.nop; }).sort(function (a, b) { return b.diem - a.diem || a.ten.localeCompare(b.ten, "vi"); });
    xh.forEach(function (r, i) { r.hang = i && r.diem === xh[i - 1].diem ? xh[i - 1].hang : i + 1; });
    return { theoDs: out, xh: xh };
  }
  function ghiChu(r) { return r.vang === "P" ? "Vắng có phép" : r.vang === "C" ? "Cúp tiết" : !r.nop ? "Chưa nộp" : r.ngoai ? "Không có trong danh sách lớp" : ""; }

  /* ---------- giao diện ---------- */
  var hop = null, nutSeg = null, hen = null, dangDoc = false, tin = "";
  function dungCSS() {
    if (document.getElementById("qaCss")) return;
    var c = document.createElement("style"); c.id = "qaCss";
    c.textContent = "#quaApp .qcard{justify-content:flex-start;gap:12px;text-align:center;align-items:center}" +
      "#quaApp .qcard p{margin:0;color:#6b604b}#quaApp .qtext{font:800 clamp(24px,3vw,38px)/1.15 'Baloo 2',sans-serif;color:var(--cink)}" +
      "#quaApp .buoc{display:grid;gap:6px;text-align:left;background:#f1e8d4;border-radius:14px;padding:12px 16px;width:min(640px,100%);font-size:clamp(16px,1.6vw,20px);color:var(--cink)}" +
      "#quaApp .buoc b{color:#0f766e}#quaApp .dem{font:800 clamp(40px,6vw,72px)/1 'Baloo 2',sans-serif;color:var(--cink)}" +
      "#quaApp .rk li{grid-template-columns:52px minmax(0,1fr) auto}#quaApp .loi{color:#c8371e!important;font-weight:600}" +
      "#quaApp .chua{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-height:120px;overflow:auto}#quaApp .chua span{background:#efe5cf;border-radius:999px;padding:3px 10px;font-size:14px;color:#6b604b}" +
      "#quaApp .acts{justify-content:center}#quaApp .rk{max-height:46vh}";
    document.head.appendChild(c);
  }
  function seg() {
    var m = (S_() || {}).mode;
    return '<div class="seg" role="group" aria-label="Cách chơi (qua app)">' +
      [["one", "Một bạn leo thang"], ["class", "Cả lớp, cô chấm"], ["form", "Cả lớp, điện thoại"]].map(function (b) { return '<button data-qm="' + b[0] + '" aria-pressed="false">' + b[1] + "</button>"; }).join("") +
      '<button aria-pressed="true">Cả lớp, qua app</button></div>';
  }
  function hien(v) {
    var stage = document.getElementById("stage"); if (!stage) return;
    if (!hop) {
      dungCSS();
      hop = document.createElement("section"); hop.className = "stage"; hop.id = "quaApp";
      stage.parentNode.insertBefore(hop, stage.nextSibling);
    }
    stage.style.display = v ? "none" : ""; hop.style.display = v ? "" : "none";
  }
  function ve() {
    if (!st.bat) { hien(false); return; }
    hien(true);
    var S = S_() || {}, ss = st.ss, h;
    if (!ss) {
      var lops = Object.keys(S.roster || {}), lop = ss && ss.lop || S.lop || lops[0] || "", qs = boCau(S);
      h = '<div class="qcard intro">' + seg() + '<p class="qtext">Cả lớp leo đỉnh trên app của mình!</p>' +
        "<p>Mỗi em đăng nhập Cổng sẵn sàng bằng mã HS và tự chơi trên máy mình. Chơi xong, điểm của em tự cộng vào Sổ điểm tích lũy; màn hình này hiện bảng xếp hạng.</p>" +
        (lops.length ? '<div class="irow"><select id="qaLop" aria-label="Chọn lớp">' + lops.map(function (c) { return "<option " + (c === lop ? "selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select></div>"
          : '<p class="loi">Chưa có danh sách lớp. Cô vào Cài đặt, thẻ Lớp học, để lấy danh sách từ Sổ điểm.</p>') +
        "<p>" + qs.length + " câu hỏi · mỗi câu đúng " + DIEM_CAU + " điểm · tối đa " + qs.length * DIEM_CAU + " điểm · trả lời sai là dừng, giữ điểm các câu đã đúng</p>" +
        (noi() ? "" : '<p class="loi">Máy này chưa nối Sổ điểm Google. Cô đăng nhập giáo viên trong Cổng sẵn sàng, hoặc làm theo 🎲 Trò chơi → Hướng dẫn nối Sổ điểm.</p>') +
        '<button class="go" id="qaMo" style="font-size:20px;padding:0 28px" ' + (lops.length && qs.length && noi() ? "" : "disabled") + ">Mở cho học sinh</button>" +
        (qs.length ? "" : '<p class="loi">Chưa có câu trắc nghiệm hợp lệ. Cô nạp câu hỏi ở thẻ 🎲 Trò chơi hoặc Cài đặt.</p>') +
        '<p class="small" id="qaTin">' + esc(tin) + "</p></div>";
    } else {
      var b = bang(ss), coMat = b.theoDs.filter(function (r) { return !r.vang && !r.ngoai; }), nop = b.xh.length;
      var chua = coMat.filter(function (r) { return !r.nop; });
      var xhHtml = '<ol class="rk">' + (b.xh.length ? b.xh.map(function (r) {
        return '<li class="' + (r.hang <= 3 && r.diem ? "r" + r.hang : "") + '"><b>' + r.hang + "</b><span>" + esc(r.ten) + '</span><span class="p">' + fmt(r.diem) + "</span></li>";
      }).join("") : '<li><b></b><span>Chưa có em nào chơi xong</span><span></span></li>') + "</ol>";
      if (!ss.xong) {
        h = '<div class="qcard">' + '<p class="qno" style="margin:0">Lớp ' + esc(ss.lop) + " · " + ss.n + " câu · tối đa " + ss.toiDa + " điểm</p>" +
          '<div class="buoc"><span>① Mở app <b>Cổng sẵn sàng</b>, đăng nhập bằng <b>mã học sinh</b>.</span><span>② Ở <b>Trang chủ</b>, mục <b>🎮 Trò chơi cô giao</b>, chọn <b>' + esc(ss.ten) + "</b> → bấm <b>▶ Chơi</b>.</span><span>③ Trả lời từng câu. Sai hoặc dừng là kết thúc, điểm tự cộng vào sổ điểm của em.</span></div>" +
          '<p>Đã chơi xong</p><p class="dem" id="qaDem">' + nop + " / " + coMat.length + "</p>" +
          (chua.length && chua.length <= 45 ? '<div class="chua" title="Chưa chơi xong">' + chua.map(function (r) { return "<span>" + esc(r.ten) + "</span>"; }).join("") + "</div>" : "") +
          xhHtml + '<p class="small ' + (ss.loi ? "loi" : "") + '" id="qaTin">' + esc(ss.loi || tin) + "</p></div>" +
          '<div class="bar"><p class="msg"></p><button class="ghost" id="qaDoc">Cập nhật</button><button class="end" id="qaHet">Kết thúc và xếp hạng</button></div>';
      } else {
        var vang = b.theoDs.filter(function (r) { return r.vang; }).length;
        h = '<div class="qcard intro"><p class="qtext">Bảng xếp hạng lớp ' + esc(ss.lop) + "</p>" +
          "<p>" + ss.n + " câu · " + nop + " em chơi xong" + (chua.length ? " · " + chua.length + " em chưa nộp" : "") + (vang ? " · " + vang + " em vắng" : "") + "</p>" + xhHtml +
          "<p class=\"small\">Điểm của các em đã được cộng vào Sổ điểm tích lũy khi mỗi em chơi xong, cô không cần bấm thêm.</p>" +
          '<div class="acts"><button class="sun" id="qaXls">Xuất Excel (theo danh sách lớp)</button><button id="qaChep">Sao chép cột điểm</button><button id="qaChep2">Sao chép cả bảng</button><button class="go" id="qaMoi">Lượt chơi mới</button></div>' +
          '<p class="small ' + (ss.loi ? "loi" : "") + '" id="qaTin">' + esc(ss.loi || tin) + "</p></div>";
      }
    }
    hop.innerHTML = h;
    gan();
  }
  function gan() {
    hop.querySelectorAll("[data-qm]").forEach(function (b) {
      b.onclick = function () { tat(); var g = document.querySelector('#stage [data-m="' + b.dataset.qm + '"]'); if (g) g.click(); };
    });
    var on = function (id, f) { var e = hop.querySelector("#" + id); if (e) e.onclick = f; };
    on("qaMo", moLuot); on("qaDoc", function () { doc(true); }); on("qaHet", hoiHet);
    on("qaXls", xuatExcel);
    on("qaChep", function () { chep(false); }); on("qaChep2", function () { chep(true); });
    on("qaMoi", function () { st.ss = null; tin = ""; luu(); ve(); });
  }
  function bao(t) { tin = t; var e = hop && hop.querySelector("#qaTin"); if (e) { e.textContent = t; e.classList.remove("loi"); } }
  function bat() { st.bat = true; luu(); ve(); hen(); }
  function tat() { st.bat = false; luu(); hien(false); }

  /* ---------- mở lượt cho học sinh ---------- */
  var dangMo = false;
  async function moLuot() {
    if (dangMo) return;
    var S = S_() || {}, sel = hop.querySelector("#qaLop"), lop = sel ? sel.value : S.lop, qs = boCau(S);
    if (!lop || !qs.length) return;
    if (!navigator.onLine) return bao("Máy cần có mạng để mở cho học sinh.");
    dangMo = true; var nut = hop.querySelector("#qaMo"); if (nut) { nut.disabled = true; nut.textContent = "Đang mở…"; }
    var ten = (S.name || "Leo đỉnh tri thức") + " · cả lớp";
    var ss = { id: "lca" + Date.now().toString(36), lop: lop, ten: ten, n: qs.length, toiDa: qs.length * DIEM_CAU, t0: Date.now(), bai: {}, vang: diemDanh(lop) };
    try {
      ss.tu = await soDongLog() + 1;
      ss.ds = await danhSach(lop, S);
      await goi("giao_tro_choi", { id: ss.id, lop: [lop], game: GAME, ten: ten, toiDa: ss.toiDa, han: Date.now() + HAN, so: qs.length, nguon: "Chơi cả lớp qua app", text: vietCau(qs) });
    } catch (e) {
      dangMo = false; if (nut) { nut.disabled = false; nut.textContent = "Mở cho học sinh"; }
      var m = (e && e.message) || "lỗi kết nối";
      return bao("Chưa mở được: " + m + (/Không hỗ trợ giao_tro_choi/.test(m) ? ". Cô cập nhật Apps Script trong file Sổ điểm (trang Hướng dẫn nối Sổ điểm, Sao chép mã, dán đè, Triển khai phiên bản mới)." : ""));
    }
    dangMo = false; tin = "Đã mở cho lớp " + lop + ". Các em vào app, mở Trang chủ (hoặc tải lại) để thấy trò chơi."; st.ss = ss; luu(); ve(); hen();
  }

  /* ---------- đọc bài nộp ---------- */
  async function doc(tay) {
    var ss = st.ss; if (!ss || dangDoc) return;
    dangDoc = true; if (tay) bao("Đang đọc Sổ điểm…");
    try { ss.bai = await docBai(ss); ss.loi = ""; ss.luc = Date.now(); if (tay) tin = "Cập nhật lúc " + new Date().toLocaleTimeString("vi-VN"); }
    catch (e) { ss.loi = "Chưa đọc được Sổ điểm: " + ((e && e.message) || "lỗi kết nối"); }
    dangDoc = false; luu();
    if (st.bat && st.ss === ss) ve();
  }
  hen = function () {
    clearTimeout(hen.t);
    if (!st.bat || !st.ss || st.ss.xong) return;
    hen.t = setTimeout(function () { if (document.visibilityState !== "hidden") doc(false).then(hen); else hen(); }, CHO);
  };
  function hoiHet() {
    var ss = st.ss, b = bang(ss), chua = b.theoDs.filter(function (r) { return !r.vang && !r.ngoai && !r.nop; }).length;
    if (chua && !confirm(chua + " em chưa chơi xong. Kết thúc bây giờ thì các em đó không nộp được điểm nữa. Kết thúc?")) return;
    ketThuc();
  }
  var dangChot = false;
  async function ketThuc() {
    var ss = st.ss; if (!ss || ss.xong || dangChot) return;
    dangChot = true; bao("Đang chốt kết quả… (chờ Sổ điểm tối đa 20 giây)");
    var cham = false;
    await Promise.race([doc(false), new Promise(function (ok) { setTimeout(function () { cham = true; ok(); }, 20000); })]);
    dangChot = false;
    if (st.ss !== ss || ss.xong) return;
    var thieu = cham || !!ss.loi; ss.loi = "";
    ss.xong = Date.now();
    tin = thieu ? "Chưa đọc được Sổ điểm lần cuối (mạng chậm) nên bảng xếp hạng chốt theo lần đọc gần nhất" + (ss.luc ? " (" + new Date(ss.luc).toLocaleTimeString("vi-VN") + ")" : "") + ". Điểm của từng em vẫn được cộng đủ trong Sổ điểm." : "";
    luu(); ve();
    try { await goi("xoa_giao", { id: ss.id }); } catch (e) {}   // học sinh không thấy lượt này nữa; điểm đã cộng vẫn giữ
  }

  /* ---------- xuất theo thứ tự danh sách lớp ---------- */
  function hangXuat(ss) {
    return bang(ss).theoDs.map(function (r) {
      return [r.stt, r.ten, r.vang ? "" : r.diem, r.vang ? "" : Math.round(r.diem / DIEM_CAU), r.nop ? r.hang : "", ghiChu(r)];
    });
  }
  async function chep(caBang) {
    var ss = st.ss, rows = hangXuat(ss);
    var t = caBang ? ["STT\tHọ và tên\tĐiểm\tSố câu đúng\tHạng\tGhi chú"].concat(rows.map(function (r) { return r.join("\t"); })).join("\n")
      : rows.map(function (r) { return r[2]; }).join("\n");
    try { await navigator.clipboard.writeText(t); bao(caBang ? "Đã sao chép cả bảng theo thứ tự danh sách lớp. Cô dán vào Excel được ngay." : "Đã sao chép cột điểm theo thứ tự danh sách lớp. Cô đặt con trỏ vào ô điểm của em đầu tiên rồi dán."); }
    catch (e) { bao("Không sao chép được trên máy này, cô dùng nút Xuất Excel nhé."); }
  }
  var xlsxP = null;
  function taiXlsx() {
    return xlsxP = xlsxP || new Promise(function (res, rej) {
      if (root.XLSX) return res(root.XLSX);
      var sc = document.createElement("script"); sc.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
      sc.onload = function () { res(root.XLSX); }; sc.onerror = function () { xlsxP = null; rej(new Error("lib")); };
      document.head.appendChild(sc);
    });
  }
  async function xuatExcel() {
    var ss = st.ss, X; if (!ss) return;
    try { X = await taiXlsx(); } catch (e) { return bao("Không tải được công cụ Excel, cô kiểm tra mạng rồi thử lại (hoặc dùng nút Sao chép)."); }
    var d = new Date(ss.t0), ngay = d.getDate() + "/" + (d.getMonth() + 1) + "/" + d.getFullYear();
    var aoa = [["Lớp " + ss.lop + " · " + ss.ten + " · " + ngay + " · " + ss.n + " câu, tối đa " + ss.toiDa + " điểm"], ["STT", "Họ và tên", "Điểm", "Số câu đúng", "Hạng", "Ghi chú"]].concat(hangXuat(ss));
    var ws = X.utils.aoa_to_sheet(aoa), wb = X.utils.book_new();
    ws["!cols"] = [{ wch: 5 }, { wch: 28 }, { wch: 8 }, { wch: 12 }, { wch: 7 }, { wch: 22 }]; ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }];
    X.utils.book_append_sheet(wb, ws, String(ss.lop).replace(/[\[\]:*?\/\\]/g, "-").slice(0, 31) || "Lop");
    var data = X.write(wb, { bookType: "xlsx", type: "array" });
    var ten = "Diem-Leo-dinh-tri-thuc-ca-lop-" + fold(ss.lop).replace(/[^a-z0-9]+/g, "") + "-" + d.getDate() + "-" + (d.getMonth() + 1) + "-" + d.getFullYear() + ".xlsx";
    try { var dl = await root.claude.use("downloads"); await dl.save({ filename: ten, data: data }); bao("Đã lưu file " + ten + " (đúng thứ tự danh sách lớp)."); }
    catch (e) { bao("Không lưu được file, cô dùng nút Sao chép cả bảng nhé."); }
  }

  /* ---------- nút "Cả lớp, qua app" cạnh các cách chơi của trò chơi ---------- */
  function themNut() {
    var g = document.querySelector('#stage .seg[aria-label="Cách chơi"]');
    if (!g || g.querySelector("[data-qa]")) return;
    nutSeg = document.createElement("button"); nutSeg.dataset.qa = "1"; nutSeg.setAttribute("aria-pressed", "false"); nutSeg.textContent = "Cả lớp, qua app";
    nutSeg.onclick = bat; g.appendChild(nutSeg);
  }
  function khoiDong() {
    if (root.CssHocSinh) return;   // máy học sinh đang chơi bài cô giao (hoc-sinh.js nạp sau tệp này)
    var stage = document.getElementById("stage"); if (!stage) return;
    new MutationObserver(themNut).observe(stage, { childList: true });
    themNut();
    if (st.bat) { var S = S_(); if (S && S.phase !== "intro" && !st.ss) { st.bat = false; luu(); } else { ve(); hen(); } }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(khoiDong, 0); });
  else setTimeout(khoiDong, 0);
  root.LeoCaLopApp = { trangThai: function () { return st; }, bat: bat, tat: tat };
})(window);
