/* Cổng sẵn sàng → Góc trò chơi: nạp câu hỏi cô chọn ở thẻ "Trò chơi" vào trò chơi.
   Thẻ Trò chơi ghi localStorage "css-trochoi-nap" = {game, text, nguon, so, ts}; trang trò chơi
   đọc ngay khi mở (trước mã của trò chơi), ghi vào bộ nhớ của trò chơi rồi xoá phiếu nạp.
   Thuộc tính của thẻ <script>:
     data-game  mã trò chơi (tên thư mục)
     data-key   khoá localStorage của trò chơi
     data-truong  trường chứa nội dung câu hỏi (qText hoặc pText)
     data-mau   trường "đang dùng mẫu" (sampleQ hoặc sampleP)
     data-xoa   các trường tiến độ ván chơi cần xoá để bắt đầu ván mới (ngăn bởi dấu phẩy) */
(function () {
  var me = document.currentScript; if (!me) return;
  var d = me.dataset, PHIEU = "css-trochoi-nap", p = null;
  try { p = JSON.parse(localStorage.getItem(PHIEU) || "null"); } catch (e) {}
  if (!p || p.game !== d.game || !p.text || Date.now() - (p.ts || 0) > 864e5) return;
  try {
    var st = null; try { st = JSON.parse(localStorage.getItem(d.key) || "null"); } catch (e) {}
    st = st && typeof st === "object" ? st : {};
    st[d.truong] = p.text; st[d.mau || "sampleQ"] = false;
    (d.xoa || "").split(",").forEach(function (k) { k = k.trim(); if (k) delete st[k]; });
    localStorage.setItem(d.key, JSON.stringify(st));
    localStorage.removeItem(PHIEU);
  } catch (e) { return; }
  var bao = function () {
    var t = document.createElement("div");
    t.textContent = "✅ Đã nạp " + (p.so || "") + " " + (p.don || "câu hỏi") + " từ Cổng sẵn sàng" + (p.nguon ? " · " + p.nguon : "");
    t.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:99999;background:#0f766e;color:#fff;font:700 16px/1.3 system-ui,sans-serif;padding:10px 18px;border-radius:12px;box-shadow:0 6px 24px rgba(0,0,0,.35);max-width:92vw;text-align:center;transition:opacity .6s";
    document.body.appendChild(t);
    setTimeout(function () { t.style.opacity = "0"; setTimeout(function () { t.remove(); }, 700); }, 4500);
  };
  if (document.body) bao(); else document.addEventListener("DOMContentLoaded", bao);
})();
