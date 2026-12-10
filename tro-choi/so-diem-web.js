/* Sổ điểm Google cho trò chơi chạy trong Cổng sẵn sàng (ngoài Claude).
   Trên Claude, trò chơi ghi điểm qua kết nối "Google Sheets". Ở đây không có kết nối đó, nên
   file này giả lập đúng 4 công cụ (get_spreadsheet, get_values, update_values, update_spreadsheet)
   bằng cách gọi "Cổng nối Sổ điểm" (Apps Script cô dán vào file Sổ điểm, xem apps-script-so-diem.gs).
   Tự nối: trên máy nào cô đã đăng nhập giáo viên Cổng sẵn sàng, khoá được tính từ mật khẩu giáo viên
   (SHA-256, không lưu trong repo) và đường link lấy ở URL_SO_DIEM dưới đây, nên điện thoại chỉ việc dùng.
   Cách nối lần đầu (làm một lần trên máy tính): tro-choi/noi-so-diem.html.
   Thẻ <script> có data-gia-lap thì tạo window.claude.use("mcp") và use("downloads") cho mô-đun Sổ điểm của trò chơi. */
(function (root) {
  var LS = "css-sodiem-web";
  // Đường link ứng dụng web "Cổng nối Sổ điểm" của cô (chỉ là địa chỉ, không có khoá).
  var URL_SO_DIEM = "";
  var LS_GV = "congsansang_tin10_gv";   // KHOA_GV trong index.html: _vao = mật khẩu GV đã đăng nhập, _thu = tài khoản dùng thử
  function lsDoc(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function matKhauGV() { return lsDoc(LS_GV + "_thu") ? "" : lsDoc(LS_GV + "_vao").trim().toUpperCase(); }
  async function khoaTu(mk) {
    var b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("css-sodiem|" + String(mk).trim().toUpperCase()));
    return "SD-" + Array.from(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, "0"); }).join("").slice(0, 32);
  }
  // Đường link tự nhận (không cần gắn vào app): máy tính cô đã nối gửi link qua mục Thông báo của Cổng sẵn sàng,
  // kèm chữ kí tính từ mật khẩu giáo viên. Máy cô (đã đăng nhập GV) chỉ nhận link có chữ kí đúng (gv: true) mới dùng khoá;
  // máy học sinh nhận link để xem, nộp điểm trò chơi cô giao (không có khoá).
  var LS_URL = "css-sodiem-url", MAU_URL = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;
  function urlNhan() { try { var c = JSON.parse(localStorage.getItem(LS_URL) || "null"); return c && MAU_URL.test(c.url) ? c : null; } catch (e) { return null; } }
  async function kyUrl(url, mk) {
    var b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("css-sodiem-url|" + url + "|" + String(mk).trim().toUpperCase()));
    return Array.from(new Uint8Array(b), function (x) { return x.toString(16).padStart(2, "0"); }).join("").slice(0, 24);
  }
  // nhận link từ thông báo; trả true nếu máy vừa có link mới dùng được
  async function nhanUrl(url, ky) {
    url = String(url || "").trim(); if (!MAU_URL.test(url)) return false;
    var cu = urlNhan(), mk = matKhauGV(), gv = !!(mk && ky && ky === await kyUrl(url, mk));
    if (mk && !gv) return false;   // máy cô: bỏ qua link không có chữ kí đúng
    if (cu && cu.url === url && (cu.gv || !gv)) return false;
    try { localStorage.setItem(LS_URL, JSON.stringify({ url: url, gv: gv, t: Date.now() })); } catch (e) { return false; }
    return true;
  }
  function urlGV() { if (URL_SO_DIEM) return URL_SO_DIEM; var c = urlNhan(); return c && c.gv ? c.url : ""; }
  function rieng() { try { var c = JSON.parse(localStorage.getItem(LS) || "null"); return c && c.url && c.khoa ? c : null; } catch (e) { return null; } }
  // Có nối chưa (không cần khoá): cấu hình riêng của máy, hoặc tự nối theo tài khoản giáo viên
  function cauHinh() { return rieng() || (urlGV() && matKhauGV() ? { url: urlGV(), tuDong: true } : null); }
  async function cauHinhDu() { var c = rieng(); if (c) return c; var mk = matKhauGV(), u = urlGV(); return u && mk ? { url: u, khoa: await khoaTu(mk) } : null; }
  function luu(c) { try { if (c) localStorage.setItem(LS, JSON.stringify({ url: c.url, khoa: c.khoa })); else localStorage.removeItem(LS); } catch (e) {} }
  async function goi(tool, input) {
    var c = await cauHinhDu();
    if (!c) throw { message: urlGV() ? "Chưa nối Sổ điểm Google. Cô đăng nhập giáo viên trong Cổng sẵn sàng trên máy này" : "Chưa nối Sổ điểm Google. Cô làm một lần trên máy tính: Cổng sẵn sàng → 🎲 Trò chơi → Hướng dẫn nối Sổ điểm" };
    var r;
    try {
      r = await fetch(c.url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ khoa: c.khoa, tool: tool, input: input || {} }) });
    } catch (e) { throw { code: "server_unavailable", message: "Không gọi được Sổ điểm (kiểm tra mạng)" }; }
    var d = null; try { d = await r.json(); } catch (e) {}
    if (!d) throw { code: "upstream_error", message: "Sổ điểm trả lời không đúng (kiểm tra đường link ứng dụng web)" };
    if (!d.ok) throw { code: "tool_error", message: d.loi || "lỗi" };
    return d.payload;
  }
  // Học sinh (không có khoá): chỉ xem / mở / nộp điểm trò chơi cô giao. Gửi lớp + mã HS, không gửi họ tên.
  function urlHS() { var c = rieng(), n = urlNhan(); return URL_SO_DIEM || (c && c.url) || (n && n.url) || ""; }
  async function goiHS(viec, input) {
    var u = urlHS(), r, d = null;
    if (!u) throw { message: "Cô chưa nối Sổ điểm Google cho app" };
    try {
      r = await fetch(u, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ hs: viec, input: input || {} }) });
    } catch (e) { throw { code: "server_unavailable", message: "Không gọi được Sổ điểm (kiểm tra mạng)" }; }
    try { d = await r.json(); } catch (e) {}
    if (!d) throw { code: "upstream_error", message: "Sổ điểm trả lời không đúng" };
    if (!d.ok) throw { code: "tool_error", message: d.loi || "lỗi" };
    return d.payload;
  }
  var mcp = {
    describeTool: async function () {
      return { inputSchema: { properties: { spreadsheet_id: {}, range: {}, values: {}, value_input_option: {}, requests: {} } } };
    },
    callTool: async function (server, tool, input) {
      // trò chơi cô giao, học sinh đang chơi (tro-choi/hoc-sinh.js): chỉ ghi điểm của chính em
      if (root.CssHocSinh) return { payload: await root.CssHocSinh.mcp(tool, input) };
      return { payload: await goi(tool, input) };
    }
  };
  // Tải file về máy (thay cho quyền "downloads" của Claude), vd nút Xuất Excel của trò chơi
  var taiVe = {
    save: async function (o) {
      var d = o.data, blob = d instanceof Blob ? d : new Blob([d], { type: /\.xlsx$/i.test(o.filename) ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "application/octet-stream" });
      var a = document.createElement("a"), u = URL.createObjectURL(blob);
      a.href = u; a.download = o.filename || "tai-ve"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
      return { ok: true };
    }
  };
  root.SoDiemWeb = { cauHinh: cauHinh, luu: luu, goi: goi, goiHS: goiHS, urlHS: urlHS, rieng: rieng, nhanUrl: nhanUrl, kyUrl: kyUrl, MAU_URL: MAU_URL, LS: LS, khoaTu: khoaTu, matKhauGV: matKhauGV, URL_SO_DIEM: URL_SO_DIEM };
  var me = document.currentScript;
  if (me && me.hasAttribute("data-gia-lap") && !root.claude) {
    root.claude = { use: function (k) { return Promise.resolve(k === "mcp" ? mcp : k === "downloads" ? taiVe : null); } };
  }
})(window);
