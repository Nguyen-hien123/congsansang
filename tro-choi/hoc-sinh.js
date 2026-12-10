/* Học sinh chơi trò chơi cô giao (thẻ 📣 Giao việc của Cổng sẵn sàng).
   App của em ghi phiếu localStorage "css-trochoi-hs" = {id, game, ten, lop, ma, toiDa, daChoi, diem, ts} rồi mở trò chơi ở #lop-<lớp>.
   Trên trang trò chơi, tệp này:
   - cho danh sách lớp chỉ có một em, tên hiển thị là mã HS (họ tên không rời Sổ điểm của cô);
   - khi ván kết thúc (so.endGame), lấy điểm đội / người có em (không có thì điểm cao nhất ván) và chỉ ghi cho em;
   - gửi điểm lên "Cổng nối Sổ điểm" (Apps Script): máy chủ tra họ tên theo cột Mã HS, chặn quá điểm tối đa,
     mỗi em chỉ được cộng một lần cho mỗi lượt cô giao, rồi cập nhật cột Điểm tích lũy.
   Đặt SAU so-diem-web.js và nap-cau-hoi.js, TRƯỚC mã của trò chơi. */
(function (root) {
  var LS = "css-trochoi-hs", v = null;
  try { v = JSON.parse(localStorage.getItem(LS) || "null"); } catch (e) {}
  var game = (location.pathname.match(/tro-choi\/([^\/]+)\/?/) || [])[1];
  if (!v || !v.id || v.game !== game || !v.lop || !v.ma || Date.now() - (v.ts || 0) > 6 * 36e5) return;

  var LOG = "Nhật ký điểm", HEAD = ["Thời gian", "Lớp", "Học sinh", "Trò chơi", "Điểm", "Ghi chú", "Mã"];
  var fold = function (s) { return String(s == null ? "" : s).replace(/^'/, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim(); };
  var me = fold(v.ma), dsLop = {}; dsLop[v.lop] = [v.ma];
  function luuPhieu() { try { localStorage.setItem(LS, JSON.stringify(v)); } catch (e) {} }

  // Danh sách lớp (bản lưu của mô-đun Sổ điểm) chỉ có em
  try { localStorage.setItem("soDiem.roster", JSON.stringify(dsLop)); } catch (e) {}
  // Leo đỉnh tri thức giữ danh sách riêng: chọn sẵn lớp và người chơi là em
  var RIENG = {
    "leo-dinh-tri-thuc": function () {
      var k = "leo-dinh-tri-thuc-v1", st = null;
      try { st = JSON.parse(localStorage.getItem(k) || "null"); } catch (e) {}
      if (!st || typeof st !== "object") return;   // chưa có bộ câu hỏi: để trò chơi tự khởi tạo
      st.roster = Object.assign({}, st.roster || {}, dsLop); st.lop = v.lop; st.player = v.ma; st.mode = "one";
      try { localStorage.setItem(k, JSON.stringify(st)); } catch (e) {}
    }
  };
  try { RIENG[game] && RIENG[game](); } catch (e) {}

  // Ván kết thúc: chỉ ghi điểm cho em
  function chiEm(o) {
    o = o || {}; var mine = null, best = 0;
    (o.doi || []).forEach(function (d) {
      var p = Number(d && d.diem) || 0;
      if (p > best) best = p;
      var coEm = fold(d && d.ten) === me || ((d && d.thanhVien) || []).some(function (n) { return fold(n) === me; });
      if (coEm) mine = Math.max(mine == null ? 0 : mine, p);
    });
    var diem = mine != null ? mine : best;
    return { lop: v.lop, thang: diem > 0 ? v.ma : "", doi: [{ ten: v.ma, diem: diem, thanhVien: [v.ma] }] };
  }
  function boc(SD) {
    if (!SD || SD.__hs || typeof SD.create !== "function") return SD;
    var tao = SD.create;
    SD.create = function () {
      var so = tao.apply(this, arguments);
      if (so && typeof so.endGame === "function") {
        var goc = so.endGame;
        so.endGame = function (o) { return goc.call(this, chiEm(o)); };
      }
      return so;
    };
    SD.__hs = 1;
    return SD;
  }
  var giu = boc(root.SoDiem);
  try {
    Object.defineProperty(root, "SoDiem", { configurable: true, enumerable: true,
      get: function () { return giu; }, set: function (x) { giu = boc(x); } });
  } catch (e) {}

  // Thay "Google Sheets": đọc thì trả danh sách chỉ có em, ghi nhật ký thì nộp điểm của em
  var dangNop = null;
  async function nop(diem) {
    if (v.daChoi) { bao("Em đã được cộng " + (v.diem || 0) + " điểm cho trò chơi này rồi. Lần chơi này là để luyện tập.", 0); return; }
    if (!root.SoDiemWeb) throw { message: "Không tìm thấy Cổng nối Sổ điểm" };
    var r = await root.SoDiemWeb.goiHS("ghi", { id: v.id, lop: v.lop, ma: v.ma, diem: diem });
    v.daChoi = true; v.diem = r.diem; luuPhieu();
    bao(r.daCo ? "Em đã được cộng " + r.diem + " điểm cho trò chơi này từ trước." : "✅ Đã cộng " + r.diem + " điểm vào sổ điểm tích luỹ của em (" + v.ma + ").", 0);
  }
  function trangCua(range) { var m = String(range || "").match(/^(?:'((?:[^']|'')+)'|([^!]+))!/); return m ? (m[1] || m[2]).replace(/''/g, "'") : ""; }
  root.CssHocSinh = {
    phieu: v,
    mcp: async function (tool, input) {
      input = input || {};
      if (tool === "get_spreadsheet") return { sheets: [{ properties: { title: LOG } }, { properties: { title: v.lop } }] };
      if (tool === "get_values") {
        var t = trangCua(input.range);
        if (t === LOG) return { values: /!A1:G1$/.test(input.range) ? [HEAD] : [] };
        if (t === v.lop) return { values: [["Họ và tên"], [v.ma]] };
        return { values: [] };
      }
      if (tool === "update_values" && trangCua(input.range) === LOG) {
        var diem = 0;
        (input.values || []).forEach(function (r) { if (r && fold(r[2]) === me) diem += Number(r[4]) || 0; });
        if (diem > 0) {
          if (!dangNop) dangNop = nop(diem).finally(function () { dangNop = null; });
          await dangNop;
        }
        return { ok: true };
      }
      return { ok: true };   // cột Điểm tích lũy, thêm trang…: máy chủ tự làm khi nộp điểm
    }
  };

  // Dải nhỏ cho em biết đang chơi bài cô giao
  var dai = null;
  function bao(s, loi) { if (!dai) return; dai.querySelector("span").textContent = s; dai.style.background = loi ? "#b91c1c" : "#0f766e"; }
  function gan() {
    if (document.getElementById("cssHocSinh")) return;
    dai = document.createElement("div"); dai.id = "cssHocSinh"; dai.setAttribute("role", "status");
    dai.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:99998;max-width:min(560px,calc(100vw - 20px));display:flex;gap:8px;align-items:center;background:#0f766e;color:#fff;font:600 14px/1.35 system-ui,-apple-system,'Segoe UI',sans-serif;padding:8px 10px 8px 14px;border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.3)";
    dai.innerHTML = '<span></span><button type="button" aria-label="Thu gọn" style="border:0;background:rgba(255,255,255,.2);color:#fff;border-radius:8px;padding:2px 8px;font:700 14px system-ui;cursor:pointer">×</button>';
    dai.querySelector("button").onclick = function () { dai.style.display = "none"; };
    document.body.appendChild(dai);
    bao(v.daChoi ? "🎮 " + v.ma + " · Em đã được cộng " + (v.diem || 0) + " điểm cho trò chơi này. Chơi lại để luyện tập nhé."
      : "🎮 Bài cô giao · " + v.ma + " · tối đa " + v.toiDa + " điểm. Chơi xong bấm kết thúc ván để cộng điểm.", 0);
  }
  if (document.body) gan(); else document.addEventListener("DOMContentLoaded", gan);
})(window);
