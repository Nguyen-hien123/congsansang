/* Thanh "‹ Về thẻ Trò chơi" ở đầu mọi trang trò chơi (không đè lên nút nổi của trò chơi): quay về thẻ 🎲 Trò chơi của Cổng sẵn sàng.
   Mở trong khung của app (điện thoại) thì đóng khung; mở ở thẻ (tab) mới thì đóng thẻ đó; không đóng được thì mở lại Cổng sẵn sàng ở thẻ Trò chơi.
   data-goc: đường dẫn tới thư mục gốc của app (mặc định ../../ cho tro-choi/<trò chơi>/). */
(function () {
  var me = document.currentScript, goc = (me && me.getAttribute("data-goc")) || "../../";
  function ve() {
    // mở trong khung của app (điện thoại): đóng khung, app vẫn giữ nguyên, không phải đăng nhập lại
    try { if (window.parent !== window && window.parent.cssDongTroChoi) { window.parent.cssDongTroChoi(); return; } } catch (e) {}
    try { if (window.opener && !window.opener.closed) window.close(); } catch (e) {}
    setTimeout(function () { location.href = goc + "#tro-choi"; }, 200);
  }
  function gan() {
    if (document.getElementById("cssVeCong")) return;
    var st = document.createElement("style");
    st.textContent = "#cssVeCong{display:flex;align-items:center;gap:6px;width:100%;min-height:40px;margin:0;padding:0 14px;border:0;background:rgba(6,40,44,.92);color:#fff;font:700 15px/1 system-ui,-apple-system,'Segoe UI',sans-serif;cursor:pointer;text-align:left;position:relative;z-index:5}#cssVeCong b{font-size:24px;line-height:1;margin-top:-3px}#cssVeCong:active{background:#0f766e}@media print{#cssVeCong{display:none}}:fullscreen #cssVeCong{display:none}";
    document.head.appendChild(st);
    var b = document.createElement("button");
    b.id = "cssVeCong"; b.type = "button"; b.setAttribute("aria-label", "Quay về Cổng sẵn sàng, thẻ Trò chơi");
    b.innerHTML = "<b>‹</b>Về thẻ Trò chơi · Cổng sẵn sàng"; b.onclick = ve;
    document.body.insertBefore(b, document.body.firstChild);
  }
  if (document.body) gan(); else document.addEventListener("DOMContentLoaded", gan);
})();
