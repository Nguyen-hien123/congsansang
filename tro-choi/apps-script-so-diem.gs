/* Cổng nối Sổ điểm — dán vào Apps Script của file Google Trang tính "Sổ điểm" của cô
   (Tiện ích mở rộng → Apps Script), rồi Triển khai → Ứng dụng web
   (Thực thi với tư cách: Tôi · Người có quyền truy cập: Bất kỳ ai).
   Trò chơi trong Cổng sẵn sàng dùng cổng này để đọc danh sách lớp và ghi điểm
   vào đúng file này, giống hệt khi chơi trên Claude. Chỉ ai có cả đường link
   lẫn khoá dưới đây mới đọc, ghi được.
   Riêng học sinh (không có khoá) chỉ làm được 3 việc với trò chơi cô giao ở thẻ Giao việc:
   xem trò chơi được giao cho lớp mình, mở câu hỏi, và nộp điểm MỘT lần cho mỗi lượt giao.
   Học sinh chỉ gửi lớp + mã HS; họ tên tra trong cột "Mã HS" của trang lớp, không gửi ra ngoài. */
const KHOA = "__KHOA__";

function doGet() { return tra({ ok: true, ten: SpreadsheetApp.getActive().getName() }); }

function doPost(e) {
  let b = {};
  try { b = JSON.parse(e.postData.contents); } catch (x) { return tra({ ok: false, loi: "Yêu cầu không đọc được" }); }
  if (b.hs) {   // học sinh chơi trò chơi cô giao: không cần khoá, chỉ các việc trong hocSinh()
    const lk = LockService.getScriptLock();
    lk.waitLock(20000);
    try { return tra({ ok: true, payload: hocSinh(String(b.hs), b.input || {}) }); }
    catch (x) { return tra({ ok: false, loi: String(x && x.message || x) }); }
    finally { lk.releaseLock(); }
  }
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
  if (tool === "giao_tro_choi") return giaoTroChoi(ss, i);
  if (tool === "xoa_giao") return xoaGiao(ss, String(i.id || ""));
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

// ───── TRÒ CHƠI CÔ GIAO (thẻ Giao việc của Cổng sẵn sàng) ─────
const LOG = "Nhật ký điểm", GIAO = "Giao trò chơi", O_CHU = 45000;
const DAU_LOG = ["Thời gian", "Lớp", "Học sinh", "Trò chơi", "Điểm", "Ghi chú", "Mã"];
const DAU_GIAO = ["Mã giao", "Ngày giao", "Lớp", "Trò chơi", "Mã trò chơi", "Điểm tối đa", "Hạn", "Số câu", "Nguồn câu hỏi", "Câu hỏi"];
const GIA_HAN = 2 * 3600 * 1000;   // em bắt đầu trước hạn thì vẫn nộp được điểm trong 2 giờ sau hạn

const fold = s => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim();
const foldLop = s => fold(s).replace(/^lop\s*/, "").replace(/\s/g, "");
const maHS = s => String(s == null ? "" : s).toUpperCase().replace(/\s+/g, "");
const laTrangLop = t => !/^(nhật ký điểm|tổng điểm|hướng dẫn|giao trò chơi|nguồn\s*-|bài nộp)/i.test(String(t).normalize("NFC"));
const gio = ss => Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), "yyyy-MM-dd HH:mm");

function trang(ss, ten, dau) {
  let sh = ss.getSheetByName(ten);
  if (!sh) sh = ss.insertSheet(ten);
  if (!String(sh.getRange(1, 1).getValue()).trim()) sh.getRange(1, 1, 1, dau.length).setValues([dau]).setFontWeight("bold");
  return sh;
}

// Cô giao (cần khoá): i = { id, lop: [..], ten, game, toiDa, han, so, nguon, text }
function giaoTroChoi(ss, i) {
  if (!i.id || !i.game || !i.text || !(i.lop || []).length) throw new Error("Thiếu lớp, trò chơi hoặc câu hỏi");
  const sh = trang(ss, GIAO, DAU_GIAO), text = String(i.text), phan = [];
  for (let k = 0; k < text.length; k += O_CHU) phan.push(text.slice(k, k + O_CHU));
  const dong = [String(i.id), gio(ss), i.lop.join(", "), String(i.ten || i.game), String(i.game), Math.max(1, Number(i.toiDa) || 10),
    i.han ? new Date(Number(i.han)) : "", Number(i.so) || "", String(i.nguon || "")].concat(phan);
  sh.getRange(sh.getLastRow() + 1, 1, 1, dong.length).setValues([dong.map(x => typeof x === "string" && /^[=+\-@]/.test(x) ? "'" + x : x)]);
  return { ok: true };
}
function xoaGiao(ss, id) {
  const sh = ss.getSheetByName(GIAO); if (!sh || !id) return { ok: true };
  const ids = sh.getRange(1, 1, Math.max(1, sh.getLastRow()), 1).getValues();
  for (let r = ids.length - 1; r >= 1; r--) if (String(ids[r][0]) === id) sh.deleteRow(r + 1);
  return { ok: true };
}
function dsGiao(ss) {
  const sh = ss.getSheetByName(GIAO); if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues().filter(r => r[0]).map(r => ({
    id: String(r[0]), lop: String(r[2]).split(",").map(x => x.trim()).filter(String), ten: String(r[3]), game: String(r[4]),
    toiDa: Number(r[5]) || 10, han: r[6] instanceof Date ? r[6].getTime() : (Number(r[6]) || 0), so: Number(r[7]) || 0,
    nguon: String(r[8] || ""), text: r.slice(9).join("")
  }));
}

// Tìm em theo lớp + mã HS trong các trang lớp (cột "Mã HS" cô thêm cạnh cột họ tên)
function timHS(ss, lop, ma) {
  const fl = foldLop(lop), m = maHS(ma);
  if (!fl || !/^HS\d{1,4}$/.test(m)) throw new Error("Lớp hoặc mã học sinh chưa đúng");
  let coCotMa = false;
  for (const sh of ss.getSheets()) {
    if (!laTrangLop(sh.getName()) || sh.getLastRow() < 2) continue;
    const rows = sh.getRange(1, 1, Math.min(sh.getLastRow(), 1000), Math.min(sh.getLastColumn(), 30)).getDisplayValues();
    for (let h = 0; h < Math.min(rows.length, 10); h++) {
      const f = rows[h].map(fold);
      const iN = f.findIndex(v => /^(ho va ten|ho ten|ten hoc sinh|hoc sinh|ho va ten hoc sinh)$/.test(v)),
        iH = f.findIndex(v => /^(ho|ho va ten dem|ho dem|ho va dem)$/.test(v)), iT = f.indexOf("ten"),
        iL = f.findIndex(v => v === "lop"), iM = f.findIndex(v => /^(ma|ma hs|ma hoc sinh|ma so|ma so hs)$/.test(v)),
        iD = f.findIndex(v => /^(tong )?diem tich luy$/.test(v));
      if (iN < 0 && iT < 0) continue;
      if (iM < 0) break;
      coCotMa = true;
      for (let r = h + 1; r < rows.length; r++) {
        const x = rows[r], l = iL >= 0 && String(x[iL]).trim() ? String(x[iL]).trim() : sh.getName();
        if (maHS(x[iM]) !== m || foldLop(l) !== fl) continue;
        const ten = (iN >= 0 ? String(x[iN]) : (iH >= 0 ? x[iH] + " " : "") + x[iT]).replace(/\s+/g, " ").trim();
        if (!ten) continue;
        let rong = rows[h].length; while (rong && !String(rows[h][rong - 1]).trim()) rong--;
        return { lop: l, ten, sh, dong: r + 1, dau: h + 1, rong, iD };
      }
      break;
    }
  }
  throw new Error(coCotMa ? "Sổ điểm của cô chưa có mã " + m + " trong lớp " + lop + ". Em báo cô kiểm tra cột Mã HS nhé."
    : "Sổ điểm của cô chưa có cột Mã HS. Em báo cô nhé.");
}
const khoaDong = (id, lop, ma) => "GTC|" + id + "|" + foldLop(lop) + "|" + maHS(ma);
function diemDaGhi(ss) {
  const sh = ss.getSheetByName(LOG), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues().forEach(r => { if (/^GTC\|/.test(r[6])) out[r[6]] = Number(r[4]) || 0; });
  return out;
}
function choLop(g, lop) { return g.lop.some(l => foldLop(l) === foldLop(lop)); }

function hocSinh(viec, i) {
  const ss = SpreadsheetApp.getActive(), em = timHS(ss, i.lop, i.ma), bay = Date.now();
  if (viec === "ds") {   // trò chơi cô giao cho lớp em, còn hạn hoặc em đã chơi
    const da = diemDaGhi(ss);
    return { ds: dsGiao(ss).filter(g => choLop(g, em.lop)).map(g => {
      const k = khoaDong(g.id, em.lop, i.ma);
      return { id: g.id, ten: g.ten, game: g.game, toiDa: g.toiDa, han: g.han, so: g.so, nguon: g.nguon, daChoi: k in da, diem: da[k] };
    }).filter(g => g.daChoi || !g.han || g.han + GIA_HAN > bay).slice(-20) };
  }
  const g = dsGiao(ss).find(x => x.id === String(i.id || ""));
  if (!g || !choLop(g, em.lop)) throw new Error("Không tìm thấy trò chơi cô giao cho lớp em");
  const k = khoaDong(g.id, em.lop, i.ma), da = diemDaGhi(ss);
  if (viec === "mo") return { id: g.id, ten: g.ten, game: g.game, toiDa: g.toiDa, han: g.han, so: g.so, nguon: g.nguon, text: g.text, lop: em.lop, daChoi: k in da, diem: da[k] };
  if (viec === "ghi") {
    if (k in da) return { daCo: true, diem: da[k] };
    if (g.han && bay > g.han + GIA_HAN) throw new Error("Đã quá hạn nộp điểm trò chơi này");
    const d = Math.max(0, Math.min(g.toiDa, Math.round(Number(i.diem) || 0)));
    trang(ss, LOG, DAU_LOG).appendRow(["'" + gio(ss), em.lop, em.ten, g.ten, d, "Cô giao · " + maHS(i.ma), k]);
    capNhatTong(ss, em);
    return { daCo: false, diem: d };
  }
  throw new Error("Không hỗ trợ " + viec);
}

// Ghi lại cột "Điểm tích lũy" của em (tính lại từ Nhật ký điểm)
function capNhatTong(ss, em) {
  const sh = ss.getSheetByName(LOG); let tong = 0;
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 2, sh.getLastRow() - 1, 4).getValues().forEach(r => {
    if (foldLop(r[0]) === foldLop(em.lop) && fold(r[1]) === fold(em.ten)) tong += Number(r[3]) || 0;
  });
  let c = em.iD;
  if (c < 0) { c = em.rong; em.sh.getRange(em.dau, c + 1).setValue("Điểm tích lũy"); }
  em.sh.getRange(em.dong, c + 1).setValue(Math.round(tong * 100) / 100);
}
