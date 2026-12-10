/* Leo đỉnh tri thức (chế độ "Cả lớp, cô chấm") trong Cổng sẵn sàng: nhận đáp án từ điện thoại quét thẻ.
   Gắn vào trang trò chơi bởi tro-choi/dong-bo.py (sau so-diem-web.js và kenh.js), không sửa mã trò chơi.
   - Khi đang hỏi: báo lên Sổ điểm (trang tạm) lớp nào, câu mấy để điện thoại biết; đếm số thẻ đã nhận.
   - Khi cô bấm "Công bố đáp án": tự chạm tên các em giơ đúng đáp án. Cô vẫn chạm để sửa như cũ.
   Thẻ số N = học sinh thứ N trong danh sách lớp. */
(function () {
  var LS = "css-quet-the-bat", CHU = "ABCD";
  var bat = false; try { bat = localStorage.getItem(LS) === "1"; } catch (e) {}
  var hop = null, daGhi = "", lucGhi = 0, dapAn = null, loi = "", dangDoc = false, lucDoc = 0, ketThucDaBao = "";
  // Mã trò chơi nằm trong một khối riêng; nó tự đưa trạng thái ván chơi ra qua claude.hot.snapshot(() => S).
  var layS = null;
  if (window.claude && !window.claude.hot) window.claude.hot = { snapshot: function (f) { layS = f; } };
  function S_() { try { return layS ? layS() : null; } catch (e) { return null; } }
  function song() { var s = S_(); return s && s.mode === "class" && s.cls && !s.cls.multi && (s.phase === "cask" || s.phase === "cmark") ? s : null; }
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function phien(c) { if (!c.qt) c.qt = Math.random().toString(36).slice(2, 8); return c.qt; }
  function dapCauNay(s) { var d = dapAn; return d && d.phien === s.cls.qt && d.cau === s.i ? d.ans || {} : {}; }

  function ve() {
    var s = song();
    if (!hop) {
      hop = document.createElement("div"); hop.id = "quetThe";
      hop.style.cssText = "position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:9999;width:max-content;max-width:min(400px,60vw);background:rgba(15,23,42,.92);color:#fff;border-radius:14px;padding:10px 12px;font:600 14px/1.4 'Be Vietnam Pro',system-ui,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.4)";
      document.body.appendChild(hop);
    }
    if (!s) { hop.style.display = "none"; return; }
    hop.style.display = "";
    if (!bat) { hop.innerHTML = '<button id="qtBat" style="all:unset;cursor:pointer">📷 Nhận đáp án từ thẻ quét</button>'; hop.querySelector("#qtBat").onclick = function () { dat(true); }; return; }
    var n = s.cls.names.length, ans = dapCauNay(s), so = Object.keys(ans).filter(function (k) { return +k >= 1 && +k <= n; });
    var h = '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between"><b>📷 Thẻ quét: ' + so.length + "/" + n + ' em</b><button id="qtTat" title="Tắt nhận thẻ" style="all:unset;cursor:pointer;opacity:.7;font-size:12px">Tắt</button></div>';
    if (!window.QuetKenh || !QuetKenh.daNoi()) h += '<div style="color:#fca5a5;font-size:13px">Máy này chưa nối Sổ điểm Google. Cô vào Cổng sẵn sàng → 🎲 Trò chơi → 📒 Nối Sổ điểm.</div>';
    else if (loi) h += '<div style="color:#fca5a5;font-size:13px">' + esc(loi) + "</div>";
    if (s.phase === "cmark") {
      var q = s.qs[s.i], dem = {}; so.forEach(function (k) { dem[ans[k]] = (dem[ans[k]] || 0) + 1; });
      h += '<div style="display:flex;gap:10px;margin-top:4px">' + q.opts.map(function (_, k) { var L = CHU[k]; return '<span style="' + (k === q.k ? "color:#86efac" : "opacity:.8") + '">' + L + ": " + (dem[L] || 0) + "</span>"; }).join("") + "</div>";
    } else {
      h += '<div style="height:6px;border-radius:3px;background:rgba(255,255,255,.15);margin-top:5px;overflow:hidden"><div style="height:100%;width:' + (n ? Math.round(so.length / n * 100) : 0) + '%;background:#22c55e"></div></div>';
      if (!so.length) h += '<div style="opacity:.75;font-size:12px;margin-top:4px">Cô mở trang 📱 Quét thẻ trên điện thoại rồi quét lớp.</div>';
    }
    hop.innerHTML = h;
    hop.querySelector("#qtTat").onclick = function () { dat(false); };
  }
  function dat(v) { bat = v; try { localStorage.setItem(LS, v ? "1" : "0"); } catch (e) {} lucDoc = 0; ve(); }

  // Tự chấm khi đã công bố đáp án: chạm giúp cô tên các em giơ đúng (bằng chính nút tên của trò chơi,
  // nên điểm và bộ nhớ của trò chơi chạy như cô tự chạm). Mỗi thẻ chỉ xử lý một lần, cô bỏ chạm vẫn giữ.
  var daCham = { k: "", so: [] };
  function tuCham(s) {
    if (s.phase !== "cmark") return;
    var c = s.cls, q = s.qs[s.i], dung = CHU[q.k], ans = dapCauNay(s), k = c.qt + "|" + s.i;
    if (daCham.k !== k) daCham = { k: k, so: [] };
    Object.keys(ans).forEach(function (so) {
      if (daCham.so.indexOf(so) >= 0) return;
      var j = +so - 1, nut = document.querySelector('.names .nm[data-j="' + j + '"]');
      if (!nut) return;                                   // màn chấm chưa hiện: thử lại nhịp sau
      daCham.so.push(so);
      if (ans[so] === dung && c.names[j] && c.mk.indexOf(c.names[j]) < 0) nut.click();
    });
  }

  async function nhip() {
    var s = song();
    if (!bat || !window.QuetKenh || !QuetKenh.daNoi()) { baoKetThuc(); ve(); return; }
    if (!s) { baoKetThuc(); ve(); return; }
    var c = s.cls, tt = { phien: phien(c), lop: c.lop, n: c.names.length, cau: s.i, tong: s.qs.length, so: s.qs[s.i].opts.length, pha: s.phase === "cmark" ? "cham" : "hoi" };
    var k = JSON.stringify(tt), now = Date.now();
    try {
      if (k !== daGhi || now - lucGhi > 30000) { tt.t = now; await QuetKenh.ghi(1, tt); daGhi = k; lucGhi = now; ketThucDaBao = ""; }
      if (!dangDoc && now - lucDoc > 1800) {
        dangDoc = true; lucDoc = now;
        try { var r = await QuetKenh.doc(); dapAn = r.dienThoai; loi = ""; } finally { dangDoc = false; }
      }
    } catch (e) { loi = "Chưa nhận được thẻ: " + (e && e.message || e); lucDoc = now + 3000; }
    var s2 = song(); if (s2) tuCham(s2);
    ve();
  }
  // Ván kết thúc: báo điện thoại dừng
  function baoKetThuc() {
    var s = S_(); if (!bat || !daGhi || !s || !s.cls || !s.cls.qt || ketThucDaBao === s.cls.qt) return;
    if (s.phase === "cask" || s.phase === "cmark") return;
    ketThucDaBao = s.cls.qt;
    QuetKenh.ghi(1, { phien: s.cls.qt, lop: s.cls.lop, pha: "xong", t: Date.now() }).catch(function () {});
    daGhi = "";
  }
  var chay = false;
  async function vong() { if (chay) return; chay = true; try { await nhip(); } catch (e) {} chay = false; }
  function batDau() { ve(); setInterval(vong, 1000); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", batDau); else batDau();
})();
