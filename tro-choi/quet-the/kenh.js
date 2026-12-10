/* Kênh nối điện thoại (quét thẻ) với máy chiếu (trò chơi), đi qua file Sổ điểm Google của cô.
   Dùng lại "Cổng nối Sổ điểm" (Apps Script, xem ../apps-script-so-diem.gs) mà cô đã nối ở thẻ 🎲 Trò chơi,
   nên không cần cài thêm gì. Trang tính tạm "Bài nộp quét thẻ (tạm)" trong file Sổ điểm:
     A1 = máy chiếu ghi: ván nào, lớp nào, câu mấy  (điện thoại đọc)
     A2 = điện thoại ghi: đáp án từng thẻ của câu đó (máy chiếu đọc)
   Tên trang bắt đầu bằng "Bài nộp" nên Sổ điểm tích luỹ và danh sách lớp bỏ qua trang này.
   Cần ../so-diem-web.js nạp trước. */
(function (root) {
  var TAB = "Bài nộp quét thẻ (tạm)", Q = "'" + TAB + "'", coTab = false;
  function W() { if (!root.SoDiemWeb) throw { message: "Thiếu so-diem-web.js" }; return root.SoDiemWeb; }
  async function taoTab() {
    var p = await W().goi("get_spreadsheet");
    if (!(p.sheets || []).some(function (s) { return s.properties.title === TAB; }))
      await W().goi("update_spreadsheet", { requests: [{ addSheet: { properties: { title: TAB } } }] });
    coTab = true;
  }
  async function lam(f) {
    try { return await f(); }
    catch (e) {
      if (coTab || !/Không có trang/.test(e && e.message || "")) throw e;
      await taoTab(); return await f();
    }
  }
  function jp(s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  root.QuetKenh = {
    TAB: TAB,
    daNoi: function () { return !!(root.SoDiemWeb && root.SoDiemWeb.cauHinh()); },
    /** o = 1 (máy chiếu) hoặc 2 (điện thoại) */
    ghi: function (o, obj) {
      var ghiChu = o === 1 ? "Máy chiếu: ván đang chơi (tự ghi, cô không cần sửa)" : "Điện thoại: đáp án quét được (tự ghi, cô không cần sửa)";
      return lam(function () { return W().goi("update_values", { range: Q + "!A" + o + ":B" + o, values: [[JSON.stringify(obj), ghiChu]], value_input_option: "RAW" }); });
    },
    doc: async function () {
      var r = await lam(function () { return W().goi("get_values", { range: Q + "!A1:A2" }); });
      var v = (r && r.values) || [];
      return { mayChieu: jp(v[0] && v[0][0]), dienThoai: jp(v[1] && v[1][0]) };
    }
  };
})(window);
