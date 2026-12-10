/* Cổng nối Sổ điểm — dán vào Apps Script của file Google Trang tính "Sổ điểm" của cô
   (Tiện ích mở rộng → Apps Script), rồi Triển khai → Ứng dụng web
   (Thực thi với tư cách: Tôi · Người có quyền truy cập: Bất kỳ ai).
   Trò chơi trong Cổng sẵn sàng dùng cổng này để đọc danh sách lớp và ghi điểm
   vào đúng file này, giống hệt khi chơi trên Claude. Chỉ ai có cả đường link
   lẫn khoá dưới đây mới đọc, ghi được. */
const KHOA = "__KHOA__";

function doGet() { return tra({ ok: true, ten: SpreadsheetApp.getActive().getName() }); }

function doPost(e) {
  let b = {};
  try { b = JSON.parse(e.postData.contents); } catch (x) { return tra({ ok: false, loi: "Yêu cầu không đọc được" }); }
  if (b.khoa !== KHOA) return tra({ ok: false, loi: "Sai khoá Sổ điểm" });
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return tra({ ok: true, payload: lam(b.tool, b.input || {}) }); }
  catch (x) { return tra({ ok: false, loi: String(x && x.message || x) }); }
  finally { lock.releaseLock(); }
}

function tra(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function lam(tool, i) {
  const ss = SpreadsheetApp.getActive();
  if (tool === "get_spreadsheet") return { sheets: ss.getSheets().map(s => ({ properties: { title: s.getName() } })) };
  if (tool === "update_spreadsheet") {
    (i.requests || []).forEach(q => {
      const t = q && q.addSheet && q.addSheet.properties && q.addSheet.properties.title;
      if (t && !ss.getSheetByName(t)) ss.insertSheet(t);
    });
    return { ok: true };
  }
  const v = vung(ss, i.range);
  if (tool === "get_values") return { values: doc(v) };
  if (tool === "update_values") { ghi(v, i.values || []); return { ok: true }; }
  throw new Error("Không hỗ trợ " + tool);
}

// "'Tên trang'!A1:G1", "'Tên trang'!A:A", "'Tên trang'!A2:F"
function vung(ss, a1) {
  const m = String(a1 || "").match(/^(?:'((?:[^']|'')+)'|([^!]+))!([A-Z]+)(\d*)(?::([A-Z]+)(\d*))?$/);
  if (!m) throw new Error("Vùng không hợp lệ: " + a1);
  const sh = ss.getSheetByName((m[1] || m[2]).replace(/''/g, "'"));
  if (!sh) throw new Error("Không có trang " + (m[1] || m[2]));
  const cot = s => s.split("").reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
  return { sh, c1: cot(m[3]), r1: +m[4] || 1, c2: m[5] ? cot(m[5]) : cot(m[3]), r2: m[6] ? +m[6] : 0 };
}

// Đọc như Google Sheets API: bỏ dòng, ô trống ở cuối; số giữ là số, còn lại là chữ hiển thị.
function doc(v) {
  const mr = v.sh.getLastRow(), mc = v.sh.getMaxColumns();
  const r2 = Math.min(v.r2 || mr, mr), c2 = Math.min(v.c2, mc);
  if (r2 < v.r1 || c2 < v.c1) return [];
  const g = v.sh.getRange(v.r1, v.c1, r2 - v.r1 + 1, c2 - v.c1 + 1), val = g.getValues(), hien = g.getDisplayValues();
  const out = val.map((dong, r) => {
    const x = dong.map((o, c) => typeof o === "number" || typeof o === "boolean" ? o : hien[r][c]);
    while (x.length && x[x.length - 1] === "") x.pop();
    return x;
  });
  while (out.length && !out[out.length - 1].length) out.pop();
  return out;
}

function ghi(v, rows) {
  if (!rows.length) return;
  const w = Math.max.apply(null, rows.map(r => r.length)), h = rows.length;
  if (v.sh.getMaxRows() < v.r1 + h - 1) v.sh.insertRowsAfter(v.sh.getMaxRows(), v.r1 + h - 1 - v.sh.getMaxRows());
  if (v.sh.getMaxColumns() < v.c1 + w - 1) v.sh.insertColumnsAfter(v.sh.getMaxColumns(), v.c1 + w - 1 - v.sh.getMaxColumns());
  v.sh.getRange(v.r1, v.c1, h, w).setValues(rows.map(r => { r = r.slice(); while (r.length < w) r.push(""); return r; }));
}
