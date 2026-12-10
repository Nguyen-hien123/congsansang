/* Sổ điểm Google cho trò chơi chạy trong Cổng sẵn sàng (ngoài Claude).
   Trên Claude, trò chơi ghi điểm qua kết nối "Google Sheets". Ở đây không có kết nối đó, nên
   file này giả lập đúng 4 công cụ (get_spreadsheet, get_values, update_values, update_spreadsheet)
   bằng cách gọi "Cổng nối Sổ điểm" (Apps Script cô dán vào file Sổ điểm, xem apps-script-so-diem.gs).
   Đường link + khoá cô dán một lần ở thẻ 🎲 Trò chơi, lưu trong máy ("css-sodiem-web").
   Thẻ <script> có data-gia-lap thì tạo window.claude.use("mcp") và use("downloads") cho mô-đun Sổ điểm của trò chơi. */
(function (root) {
  var LS = "css-sodiem-web";
  function cauHinh() { try { var c = JSON.parse(localStorage.getItem(LS) || "null"); return c && c.url && c.khoa ? c : null; } catch (e) { return null; } }
  function luu(c) { try { if (c) localStorage.setItem(LS, JSON.stringify({ url: c.url, khoa: c.khoa })); else localStorage.removeItem(LS); } catch (e) {} }
  async function goi(tool, input) {
    var c = cauHinh();
    if (!c) throw { message: "Chưa nối Sổ điểm Google. Cô vào Cổng sẵn sàng → 🎲 Trò chơi → 📒 Nối Sổ điểm (làm một lần trên máy này)" };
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
  var mcp = {
    describeTool: async function () {
      return { inputSchema: { properties: { spreadsheet_id: {}, range: {}, values: {}, value_input_option: {}, requests: {} } } };
    },
    callTool: async function (server, tool, input) { return { payload: await goi(tool, input) }; }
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
  root.SoDiemWeb = { cauHinh: cauHinh, luu: luu, goi: goi, LS: LS };
  var me = document.currentScript;
  if (me && me.hasAttribute("data-gia-lap") && !root.claude) {
    root.claude = { use: function (k) { return Promise.resolve(k === "mcp" ? mcp : k === "downloads" ? taiVe : null); } };
  }
})(window);
