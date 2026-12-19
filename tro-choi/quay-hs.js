/* QUAY-HS START */
/* Tệp dùng chung: 9 trò chơi (tro-choi/<mã>/index.html) và thẻ Lớp của Cổng sẵn sàng (index.html) cùng nạp tệp này.
   Sửa hộp quay ở đây là mọi nơi cập nhật theo. Đừng chép khối này vào từng trang nữa (dong-bo.py tự thay khối chép sẵn bằng thẻ nạp tệp).
   Tuỳ chọn thêm cho app giáo viên: noiQuy: { rules: () => [mục], tai: () => Promise, ghi: (tên[], d, lí do) => Promise<bool>, tieuDe }.
   Không có noiQuy thì đọc trang "Nội quy" của Sổ điểm Google qua window.SoDiem như trò chơi. */
/* QuayHS – quay chọn học sinh dùng chung cho các trò chơi lớp học.
   - Quay nhiều bạn một lần, mỗi bạn chỉ trúng một lần (nhớ theo lớp trong máy) cho đến khi bấm "Làm mới danh sách".
   - Hai hình thức: Vòng quay, hoặc Đường đua (ong / ngựa / cá): cả lớp (các bạn chưa được gọi) chạy chung một đường,
     con vật chồng lên nhau, không hiện tên; gần về đích bạn được chọn mới vọt ra và ló tên.
   Dùng:  QuayHS.open({ names:[...] | ()=>[...], key:"tên-app:lớp", onPick(list){}, onChoose(name){}, chooseHint:"", sound:()=>true })
   Ảnh con vật thật (PNG nền trong suốt, quay mặt sang PHẢI): QuayHS.ANH.ong = ["ong-vang.png", ...]; tương tự ngua, ca.
   Khi danh sách ảnh rỗng, dùng hình vẽ SVG có sẵn. */
(function () {
  if (window.QuayHS) return;
  var LS = "quayhs.v1";
  /* Ảnh nền Đường đua (tro-choi/anh/dua-*.jpg, cô gửi 19/12/2026). fx: chỗ vạch đích trong ảnh (px); y0..y1: dải chạy (phần của chiều cao). */
  var BASE = (document.currentScript && document.currentScript.src || "").replace(/[^\/]*$/, "");
  var NEN = {
    ngua: { f: "dua-ngua.jpg", w: 1672, h: 310, fx: 1615, y0: 0.5, y1: 0.93, c: "#c99a62" },
    ca: { f: "dua-ca.jpg", w: 1672, h: 303, fx: 1565, y0: 0.08, y1: 0.97, c: "#5bc8f5" },
    ong: { f: "dua-ong.jpg", w: 1672, h: 311, fx: 1580, y0: 0.05, y1: 0.97, c: "#9fdcff" }
  };
  var ANH = { ong: [], ngua: [], ca: [] };
  var ANIMALS = [
    { id: "ong", ten: "Ong", icon: "🐝" },
    { id: "ngua", ten: "Ngựa", icon: "🐎" },
    { id: "ca", ten: "Cá", icon: "🐟" }
  ];
  var LANE = ["#ff4f8b", "#4cc3e6", "#ffc83d", "#7bd88f", "#b48cf2", "#ff7a59", "#2ec4b6", "#f15bb5", "#9bdc28", "#5b8def", "#ff9f1c", "#e05780"];
  var WC = ["#ffc83d", "#ff7a59", "#4cc3e6", "#7bd88f", "#ff4f8b", "#b48cf2"];
  var COL = {
    ong: ["#ffd23f", "#ffb347", "#ff8fab", "#a3e635", "#7dd3fc", "#c4b5fd"],
    ngua: ["#8b5a2b", "#d9a066", "#f5f0e6", "#3b2f2f", "#a0522d", "#9ca3af"],
    ca: ["#ff8c42", "#38bdf8", "#f472b6", "#4ade80", "#a78bfa", "#facc15"]
  };

  function load() { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } }
  function store(d) { try { localStorage.setItem(LS, JSON.stringify(d)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function uniq(a) { var s = {}, o = []; a.forEach(function (x) { x = String(x || "").trim(); if (x && !s[x]) { s[x] = 1; o.push(x); } }); return o; }
  function called(key) { var d = load(); return (d.called && d.called[key]) || []; }
  function setCalled(key, list) { var d = load(); d.called = d.called || {}; d.called[key] = list; store(d); }
  function cfg() { var c = load().cfg || {}; return { n: Math.max(1, +c.n || 1), mode: c.mode === "dua" ? "dua" : "vong", ani: c.ani || "ngua", pts: isFinite(+c.pts) && +c.pts ? +c.pts : 10 }; }
  function ledger(key) { var d = load(); return (d.ledger && d.ledger[key]) || {}; }
  function setLedger(key, L) { var d = load(); d.ledger = d.ledger || {}; if (L && Object.keys(L).length) d.ledger[key] = L; else delete d.ledger[key]; store(d); }
  /* Bọc so.endGame: khi ván kết thúc có đội thắng, ghi thêm điểm "Thảo luận nhóm" (cộng trong hộp quay) cho từng em. */
  function hookSo(so, prefix) {
    if (!so || so.__qhs || typeof so.endGame !== "function") return;
    so.__qhs = 1; var orig = so.endGame;
    so.endGame = async function (o) {
      var r = await orig.apply(this, arguments);
      try {
        if (o && String(o.thang || "").trim()) {
          var k = prefix + ":" + (o.lop || ""), L = ledger(k), rows = [], miss = [];
          var hasRoster = so.cachedRoster && Object.keys(so.cachedRoster() || {}).length;
          Object.keys(L).forEach(function (n) {
            if (!L[n]) return;
            var hs = so.findStudent ? so.findStudent(o.lop, n) : null;
            if (!hs && !hasRoster) hs = { lop: o.lop, ten: n };
            if (!hs) { miss.push(n); return; }
            rows.push({ lop: hs.lop, ten: hs.ten, diem: L[n], ghiChu: "Thảo luận nhóm" });
          });
          if (rows.length) so.addPoints(rows);
          setLedger(k, null);
          if (r) { r.ghi = (r.ghi || 0) + rows.length; r.khongThay = (r.khongThay || []).concat(miss); }
        }
      } catch (e) {}
      return r;
    };
  }
  function setCfg(c) { var d = load(); d.cfg = c; store(d); }

  /* ---------- âm thanh ---------- */
  var ac = null;
  function beep(f, t, dur, vol, type) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      var o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + (t || 0);
      o.type = type || "triangle"; o.frequency.value = f; g.gain.setValueAtTime(vol || 0.12, s);
      g.gain.exponentialRampToValueAtTime(0.0001, s + (dur || 0.08)); o.connect(g); g.connect(ac.destination); o.start(s); o.stop(s + (dur || 0.08) + 0.02);
    } catch (e) {}
  }
  /* ---------- âm thanh kịch tính cho đường đua (tự tổng hợp, không cần tệp) ---------- */
  var nbuf = null;
  function A() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended" && ac.resume) ac.resume(); return ac; } catch (e) { return null; } }
  function noiseBuf(a) { if (nbuf) return nbuf; var n = a.sampleRate, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return (nbuf = b); }
  /* tiếng ồn qua bộ lọc: trống, chũm choẹ, tiếng vó, tiếng vỗ tay */
  function noise(t, dur, vol, ftype, freq, q, att) {
    var a = A(); if (!a) return;
    try {
      var s = a.currentTime + (t || 0), src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      src.buffer = noiseBuf(a); f.type = ftype || "bandpass"; f.frequency.value = freq || 1000; f.Q.value = q || 1;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol || 0.2, s + (att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      src.connect(f); f.connect(g); g.connect(a.destination); src.start(s, Math.random() * 0.5); src.stop(s + dur + 0.05);
    } catch (e) {}
  }
  /* một nốt trượt cao độ (tiếng lên dây hồi hộp, tiếng "uôi uôi" khi vấp) */
  function slide(f0, f1, t, dur, vol, type, lp) {
    var a = A(); if (!a) return;
    try {
      var s = a.currentTime + (t || 0), o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
      o.type = type || "sawtooth"; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f1, s + dur);
      f.type = "lowpass"; f.frequency.value = lp || 2200;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol || 0.08, s + Math.min(0.08, dur / 3)); g.gain.setValueAtTime(vol || 0.08, s + dur * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
      o.connect(f); f.connect(g); g.connect(a.destination); o.start(s); o.stop(s + dur + 0.05);
    } catch (e) {}
  }
  var SFX = {
    /* trống dồn: tiếng gõ nhanh dần, to dần, kèm tiếng lên dây cao dần */
    roll: function (t, dur) {
      var x = 0, n = 0;
      while (x < dur && n < 160) { var p = x / dur; noise(t + x, 0.06, 0.05 + 0.2 * p * p, "bandpass", 180 + 120 * p, 1.2); x += 0.09 - 0.055 * p; n++; }
      slide(110, 440, t, dur, 0.05, "sawtooth", 900); slide(165, 660, t, dur, 0.035, "square", 700);
    },
    /* lúc ló tên: chũm choẹ + kèn đồng (hợp âm trưởng) */
    boom: function (t, big) {
      noise(t, big ? 1.6 : 0.9, big ? 0.4 : 0.25, "highpass", 5000, 0.7);
      noise(t, 0.35, 0.5, "lowpass", 120, 1);
      [523, 659, 784, 1047].forEach(function (f, i) { slide(f, f, t + i * 0.07, big ? 0.9 : 0.5, 0.06, "sawtooth", 2600); });
      if (big) [523, 659, 784].forEach(function (f) { slide(f * 2, f * 2, t + 0.45, 0.9, 0.04, "square", 3000); });
    },
    /* cả lớp vỡ òa: tiếng hò reo + vỗ tay */
    cheer: function (t, dur) {
      noise(t, dur, 0.12, "bandpass", 700, 0.8, 0.25); noise(t + 0.1, dur * 0.8, 0.08, "bandpass", 1400, 1.2, 0.3);
      for (var i = 0; i < 70; i++) { var x = Math.random() * dur * Math.random(); noise(t + x, 0.03, 0.08 + Math.random() * 0.1, "bandpass", 1100 + Math.random() * 1400, 1.5); }
    },
    /* con dẫn đầu vấp: "uôi uôi" đi xuống */
    trip: function (t) { slide(330, 300, t, 0.3, 0.07, "sawtooth", 1200); slide(300, 260, t + 0.32, 0.3, 0.07, "sawtooth", 1200); slide(260, 160, t + 0.64, 0.6, 0.07, "sawtooth", 1000); },
    /* bước chạy của từng loài */
    step: function (a, sp) {
      if (a === "ngua") { noise(0, 0.05, 0.1 * sp, "lowpass", 380, 1); noise(0.07, 0.05, 0.08 * sp, "lowpass", 300, 1); }
      else if (a === "ong") slide(190 + 30 * Math.random(), 210, 0, 0.12, 0.025 * sp, "sawtooth", 800);
      else slide(300 + 200 * Math.random(), 900, 0, 0.06, 0.04 * sp, "sine", 4000);
    },
    /* đếm ngược 3 - 2 - 1 - chạy */
    count: function () { noise(0, 0.12, 0.25, "lowpass", 160, 1); noise(0.25, 0.12, 0.25, "lowpass", 160, 1); slide(440, 440, 0, 0.12, 0.08, "square"); slide(440, 440, 0.25, 0.12, 0.08, "square"); slide(880, 880, 0.5, 0.3, 0.1, "square"); noise(0.5, 0.5, 0.3, "highpass", 4000, 0.7); }
  };


  /* ---------- hình vẽ con vật (quay mặt sang phải) ---------- */
  function svgAnimal(a, c, lane) {
    if (a === "ong") return '<svg viewBox="0 0 110 80" class="qhs-svg"><g class="qhs-wing"><ellipse cx="46" cy="22" rx="14" ry="20" fill="#e0f4ff" fill-opacity=".85" stroke="#7aa7c7" stroke-width="2" transform="rotate(-20 46 22)"/><ellipse cx="62" cy="20" rx="12" ry="18" fill="#e0f4ff" fill-opacity=".85" stroke="#7aa7c7" stroke-width="2" transform="rotate(15 62 20)"/></g>' +
      '<path d="M14 46 L24 42 L24 50 Z" fill="#222"/><ellipse cx="52" cy="47" rx="30" ry="21" fill="' + c + '" stroke="#222" stroke-width="3"/>' +
      '<path d="M38 28 Q34 47 38 66" stroke="#222" stroke-width="7" fill="none"/><path d="M54 26 Q50 47 54 68" stroke="#222" stroke-width="7" fill="none"/>' +
      '<circle cx="86" cy="44" r="15" fill="#2b2b2b"/><circle cx="91" cy="40" r="5" fill="#fff"/><circle cx="92.5" cy="40" r="2.4" fill="#222"/><path d="M86 52 Q91 55 95 51" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '<path d="M84 30 Q82 16 76 12" stroke="#222" stroke-width="2.5" fill="none"/><circle cx="76" cy="12" r="3.5" fill="#222"/><path d="M92 31 Q96 17 102 14" stroke="#222" stroke-width="2.5" fill="none"/><circle cx="102" cy="14" r="3.5" fill="#222"/>' +
      '<circle cx="47" cy="47" r="9" fill="' + lane + '" stroke="#fff" stroke-width="2.5"/></svg>';
    if (a === "ca") return '<svg viewBox="0 0 110 80" class="qhs-svg"><g class="qhs-tail"><path d="M26 40 L4 20 Q12 40 4 60 Z" fill="' + c + '" stroke="#1d3557" stroke-width="2.5" stroke-linejoin="round"/></g>' +
      '<path d="M50 20 Q60 4 74 18 Z" fill="' + c + '" stroke="#1d3557" stroke-width="2.5"/><path d="M52 60 Q58 72 68 62 Z" fill="' + c + '" stroke="#1d3557" stroke-width="2.5"/>' +
      '<ellipse cx="58" cy="40" rx="38" ry="22" fill="' + c + '" stroke="#1d3557" stroke-width="3"/><path d="M42 22 Q36 40 42 58" stroke="#fff" stroke-opacity=".55" stroke-width="5" fill="none"/>' +
      '<circle cx="80" cy="34" r="7" fill="#fff"/><circle cx="82" cy="34" r="3.6" fill="#1d3557"/><path d="M90 46 Q93 48 96 45" stroke="#1d3557" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
      '<circle cx="58" cy="42" r="8.5" fill="' + lane + '" stroke="#fff" stroke-width="2.5"/></svg>';
    var d = "#2a1a10";
    return '<svg viewBox="0 0 110 80" class="qhs-svg"><g class="qhs-legs"><rect class="l1" x="26" y="44" width="7" height="30" rx="3" fill="' + c + '" stroke="' + d + '" stroke-width="2"/><rect class="l2" x="36" y="44" width="7" height="30" rx="3" fill="' + c + '" stroke="' + d + '" stroke-width="2"/><rect class="l2" x="62" y="44" width="7" height="30" rx="3" fill="' + c + '" stroke="' + d + '" stroke-width="2"/><rect class="l1" x="72" y="44" width="7" height="30" rx="3" fill="' + c + '" stroke="' + d + '" stroke-width="2"/></g>' +
      '<path d="M20 36 Q4 38 6 62 Q14 48 22 44 Z" fill="' + d + '"/><ellipse cx="52" cy="42" rx="32" ry="15" fill="' + c + '" stroke="' + d + '" stroke-width="3"/>' +
      '<path d="M72 36 L84 12 L96 16 L88 42 Z" fill="' + c + '" stroke="' + d + '" stroke-width="3" stroke-linejoin="round"/><path d="M82 10 Q90 2 108 18 Q106 28 98 28 L90 24 Z" fill="' + c + '" stroke="' + d + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M84 10 L74 34 L70 30 L80 8 Z" fill="' + d + '"/><path d="M86 8 L84 0 L92 6 Z" fill="' + c + '" stroke="' + d + '" stroke-width="2"/><circle cx="95" cy="15" r="2.6" fill="' + d + '"/>' +
      '<path d="M40 28 L64 28 L62 48 L42 48 Z" fill="' + lane + '" stroke="#fff" stroke-width="2.5"/></svg>';
  }
  function sprite(a, i, lane) {
    var L = (QuayHS.ANH[a] || []).filter(Boolean);
    if (L.length) return '<img class="qhs-img" alt="" src="' + esc(L[i % L.length]) + '">';
    var C = COL[a] || COL.ngua;
    return svgAnimal(a, C[i % C.length], lane);
  }

  /* ---------- CSS ---------- */
  var CSS = '.qhs-veil{color-scheme:light;position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483000;background:rgba(10,20,30,.72);display:grid;place-items:center;padding:12px;font-family:"Be Vietnam Pro",system-ui,sans-serif;color:#1d1a14}' +
    '.qhs-box{background:#fffaf0;border-radius:22px;width:min(1100px,100%);max-height:calc(100vh - 24px);overflow:auto;padding:16px 18px;box-shadow:0 20px 60px rgba(0,0,0,.45);display:flex;flex-direction:column;gap:10px}' +
    '.qhs-box h2{margin:0;font-family:"Baloo 2",system-ui,sans-serif;font-size:1.7rem;line-height:1.1}' +
    '.qhs-hd{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.qhs-left{font-size:.95rem;background:#e8dcc2;border-radius:999px;padding:4px 12px}.qhs-hd .qhs-x{margin-left:auto}' +
    '.qhs-ctl{display:flex;flex-wrap:wrap;gap:10px 18px;align-items:center;background:#f3ead6;border-radius:14px;padding:10px 12px}' +
    '.qhs-ctl .qhs-g{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.qhs-ctl b{font-weight:700}' +
    '.qhs-num{display:inline-flex;align-items:center;border:2px solid #1d1a14;border-radius:12px;overflow:hidden;background:#fff}.qhs-num button{border:0;border-radius:0;min-width:40px;min-height:40px;font-size:1.3rem;background:#ffc83d;padding:0}' +
    '.qhs-box .qhs-num input{width:58px;margin:0;padding:0;border-radius:0;box-shadow:none;border:0;text-align:center;font:700 1.25rem "Baloo 2",system-ui,sans-serif;min-height:40px;background:#fff;color:#1d1a14;-moz-appearance:textfield}.qhs-num input::-webkit-inner-spin-button{-webkit-appearance:none}' +
    '.qhs-ck{display:inline-flex;align-items:center;gap:6px;background:#fff;border:2px solid #d8caa8;border-radius:12px;padding:6px 10px;cursor:pointer;user-select:none;font-weight:600}' +
    '.qhs-box .qhs-ck input{-webkit-appearance:checkbox;appearance:auto;width:20px;height:20px;min-width:0;min-height:0;padding:0;border:0;border-radius:3px;background:none;box-shadow:none;accent-color:#ff4f8b;margin:0;cursor:pointer}.qhs-ck:has(input:checked){border-color:#ff4f8b;background:#ffe3ee}.qhs-ck:has(input:disabled){opacity:.6;cursor:default}' +
    '.qhs-box button{margin:0;box-shadow:none;text-transform:none;letter-spacing:normal;font:600 1rem "Be Vietnam Pro",system-ui,sans-serif;border:2px solid #1d1a14;border-radius:12px;background:#fff;color:#1d1a14;min-height:44px;padding:0 16px;cursor:pointer}' +
    '.qhs-box button:disabled{opacity:.5;cursor:default}.qhs-box button.qhs-go{background:#ff4f8b;color:#fff;border-color:#ff4f8b;font-size:1.15rem;min-width:130px}.qhs-box button:focus-visible{outline:3px solid #4cc3e6;outline-offset:2px}' +
    '.qhs-box>*{flex:none}.qhs-stage{position:relative;border-radius:16px;overflow:hidden;min-height:300px;display:grid;place-items:center}' +
    '.qhs-wheel{width:min(62vh,460px);aspect-ratio:1;position:relative}.qhs-wheel svg{width:100%;height:100%;display:block}.qhs-wheel .qhs-spin{transform-origin:200px 200px;transition:transform 4s cubic-bezier(.12,.75,.12,1)}' +
    '.qhs-res{min-height:54px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center}.qhs-res p{margin:0;width:100%;text-align:center;font-size:.9rem;color:#5c5240}' +
    '.qhs-chip{font:700 1.35rem "Baloo 2",system-ui,sans-serif;border-radius:999px;padding:4px 16px 4px 6px;background:#fff;border:3px solid #ffc83d;display:inline-flex;align-items:center;gap:8px;animation:qhsPop .4s ease-out both}' +
    '.qhs-chip i{font-style:normal;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#1d1a14;color:#fff;font-size:1rem}button.qhs-chip{min-height:auto}.qhs-chip.on{background:#ffe3ee;border-color:#ff4f8b}' +
    '.qhs-ft{display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;align-items:center}.qhs-ft .qhs-sp{flex:1}' +
    '.qhs-his{font-size:.9rem;color:#5c5240}.qhs-his summary{cursor:pointer}' +
    '.qhs-field{width:100%;position:relative;overflow:hidden;border-radius:14px;box-shadow:inset 0 0 0 3px rgba(0,0,0,.12)}' +
    '.qhs-field.ngua{background:linear-gradient(#5fae4e 0,#5fae4e 5%,#fff 5%,#fff 6%,#c99a62 6%,#b98a54 94%,#fff 94%,#fff 95%,#5fae4e 95%)}' +
    '.qhs-field.ong{background:linear-gradient(#9fdcff,#e6f7d9)}.qhs-field.ca{background:linear-gradient(#5bc8f5,#1f6fb2)}' +
    '.qhs-field.anh .qhs-ffin,.qhs-field.anh .qhs-fstart{display:none}' +
    '.qhs-fstart{position:absolute;top:0;bottom:0;width:4px;background:#fff;opacity:.8}' +
    '.qhs-ffin{position:absolute;top:0;bottom:0;right:10px;width:20px;z-index:3;background:repeating-conic-gradient(#1d1a14 0 25%,#fff 0 50%) 0 0/10px 10px;box-shadow:-2px 0 0 #fff,2px 0 0 #fff}' +
    '.qhs-rn{position:absolute;left:0;top:0;will-change:transform}.qhs-rn .qhs-ani{transition:transform .3s}' +
    '.qhs-ani{position:relative;flex:none;display:block}.qhs-ani .qhs-svg,.qhs-ani .qhs-img{width:100%;height:100%;display:block;object-fit:contain}' +
    '.qhs-bub{position:absolute;bottom:92%;right:0;white-space:nowrap;font:800 1.05rem "Baloo 2",system-ui,sans-serif;background:#fff;border:3px solid #ff4f8b;border-radius:999px;padding:0 12px;display:none;box-shadow:0 3px 8px rgba(0,0,0,.3)}' +
    '.qhs-rn.dang{z-index:6000!important}.qhs-glow{display:none;position:absolute;left:-20%;top:-25%;width:140%;height:150%;border-radius:50%;background:radial-gradient(closest-side,rgba(255,240,150,.95),rgba(255,200,61,.55) 55%,rgba(255,200,61,0))}.qhs-rn.vot .qhs-glow{display:block}.qhs-rn.vot .qhs-bub,.qhs-rn.trip .qhs-bub{display:block}' +
    '.qhs-rn.lo .qhs-bub{background:#fff7c2;border-color:#ffc83d;font-size:1.3rem;animation:qhsPop .45s both}.qhs-rn.trip .qhs-ani{transform:rotate(-24deg) translateY(6px)}.qhs-rn.trip .qhs-bub{border-color:#8a7d62;font-size:.95rem}' +
    '.qhs-rn.lose{opacity:.45}.qhs-rn.duoi .qhs-bub{bottom:auto;top:92%}' +
    '.qhs-rank{display:inline-grid;vertical-align:middle;margin:0 6px 0 -8px;width:1.5em;height:1.5em;border-radius:50%;background:#ffc83d;border:2px solid #1d1a14;place-items:center;font:800 .85em "Baloo 2",sans-serif;animation:qhsPop .4s both}' +
    '.qhs-boom{position:absolute;left:50%;top:8px;z-index:9000;transform:translateX(-50%);font:800 2rem/1.25 "Baloo 2",system-ui,sans-serif;background:rgba(255,255,255,.96);border:4px solid #ffc83d;border-radius:18px;padding:2px 22px;white-space:nowrap;max-width:94%;overflow:hidden;text-overflow:ellipsis;display:none;box-shadow:0 6px 18px rgba(0,0,0,.3)}' +
    '.qhs-lav{height:32px;width:32px;object-fit:contain;flex:none}.qhs-av{height:64px;width:auto;margin:-2px 0;animation:qhsPop .5s ease-out both}.qhs-avb{height:58px;width:auto;vertical-align:middle;margin:-4px 8px -4px -10px}' +
    '.qhs-boom.on{display:block;animation:qhsBoom .6s both}.qhs-boom small{display:block;font:600 .95rem "Be Vietnam Pro",system-ui,sans-serif;color:#5c5240}' +
    '.qhs-cap{position:absolute;left:8px;top:8px;z-index:9000;background:rgba(255,255,255,.9);border-radius:999px;padding:2px 12px;font-weight:700;font-size:.95rem}' +
    '@keyframes qhsBoom{0%{transform:translateX(-50%) scale(.3);opacity:0}60%{transform:translateX(-50%) scale(1.15);opacity:1}100%{transform:translateX(-50%) scale(1);opacity:1}}' +
    '.qhs-go .qhs-svg,.qhs-go .qhs-img{animation:qhsBob .32s ease-in-out infinite alternate}.qhs-go .qhs-wing{animation:qhsFlap .09s linear infinite alternate;transform-origin:55px 34px}' +
    '.qhs-go .qhs-tail{animation:qhsTail .22s ease-in-out infinite alternate;transform-origin:26px 40px}.qhs-go .l1{animation:qhsLeg .2s linear infinite alternate;transform-origin:center 44px;transform-box:fill-box}.qhs-go .l2{animation:qhsLeg .2s linear infinite alternate-reverse;transform-origin:center 44px;transform-box:fill-box}' +
    '.qhs-field.ca .qhs-go .qhs-svg,.qhs-field.ca .qhs-go .qhs-img{animation-name:qhsSwim}' +
    '.qhs-field.nhieu .qhs-rn:not(.vot) .qhs-wing,.qhs-field.nhieu .qhs-rn:not(.vot) .qhs-tail,.qhs-field.nhieu .qhs-rn:not(.vot) .l1,.qhs-field.nhieu .qhs-rn:not(.vot) .l2{animation:none}' +
    '.qhs-deco{position:absolute;pointer-events:none;opacity:.8;font-size:22px}' +
    '@keyframes qhsBob{from{transform:translateY(-3px) rotate(-3deg)}to{transform:translateY(3px) rotate(3deg)}}' +
    '@keyframes qhsSwim{from{transform:translateY(-2px) rotate(4deg)}to{transform:translateY(2px) rotate(-4deg)}}' +
    '@keyframes qhsFlap{from{transform:scaleY(1)}to{transform:scaleY(.35)}}@keyframes qhsTail{from{transform:skewY(-14deg)}to{transform:skewY(14deg)}}' +
    '@keyframes qhsLeg{from{transform:rotate(-22deg)}to{transform:rotate(22deg)}}@keyframes qhsPop{from{transform:scale(.4);opacity:0}to{transform:scale(1);opacity:1}}' +
    '.qhs-box [hidden]{display:none!important}.qhs-list{display:flex;flex-direction:column;gap:8px}.qhs-lh{margin:0;font-size:.95rem;color:#5c5240}.qhs-lt{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.qhs-lt .qhs-sp{flex:1}.qhs-msg2{margin:0;min-height:1.2em;font-weight:700;color:#0f7b55}' +
    '.qhs-ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px;max-height:min(52vh,520px);overflow:auto}' +
    '.qhs-li{display:flex;align-items:center;gap:8px;background:#fff;border:2px solid #e3d6b8;border-radius:12px;padding:6px 10px;cursor:pointer;min-height:44px}.qhs-li:has(input:checked){border-color:#ff4f8b;background:#ffe3ee}.qhs-li.hit{box-shadow:0 0 0 3px #ffc83d inset}' +
    '.qhs-box .qhs-li input{-webkit-appearance:checkbox;appearance:auto;width:20px;height:20px;min-width:0;min-height:0;margin:0;padding:0;accent-color:#ff4f8b;flex:none}.qhs-no{min-width:1.6em;color:#8a7d62;font-weight:700;text-align:right}.qhs-nm{flex:1;font-weight:600}.qhs-li small{color:#8a7d62}.qhs-pt{color:#0f7b55}' +
    '.qhs-msg{text-align:center;font:700 1.3rem "Baloo 2",sans-serif;padding:30px;color:#1d1a14}' +
    '.qhs-box.nq-on{width:min(1360px,100%)}.qhs-main{display:flex;gap:14px;align-items:flex-start}.qhs-col{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px}' +
    '.qhs-nq{flex:none;width:310px;background:#fff;border:3px solid #e3d6b8;border-radius:16px;padding:8px 8px 6px;display:flex;flex-direction:column;gap:6px;max-height:max(300px,calc(100vh - 220px));overflow:auto;position:sticky;top:0}.qhs-stage{grid-template-columns:minmax(0,1fr)}.qhs-wheel{max-width:100%;justify-self:center}' +
    '.qhs-nqh{display:flex;align-items:center;gap:6px}.qhs-nqh b{flex:1;font:800 1.25rem "Baloo 2",system-ui,sans-serif}.qhs-box .qhs-nqh button{min-height:34px;min-width:34px;padding:0 8px;font-size:.95rem}' +
    '.qhs-nqc{border-radius:12px;padding:4px 6px 6px}.qhs-nqc.cong{background:#e7f8ee}.qhs-nqc.tru{background:#fdecec}' +
    '.qhs-nqc h3{margin:0 0 3px;font:800 1.05rem "Baloo 2",system-ui,sans-serif}.qhs-nqc.cong h3{color:#0f7b55}.qhs-nqc.tru h3{color:#c0392b}' +
    '.qhs-nqc ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:3px}' +
    '.qhs-nqc li{display:flex;align-items:center;gap:6px;background:#fff;border-radius:10px;padding:3px 7px;font-weight:600;font-size:.97rem;line-height:1.2}' +
    '.qhs-nqc li .ic{font-size:1.3rem;width:1.6em;text-align:center;flex:none}.qhs-nqc li .nd{flex:1}' +
    '.qhs-nqc li b{flex:none;font:800 1.1rem "Baloo 2",system-ui,sans-serif;border-radius:999px;padding:0 9px;color:#fff}.qhs-nqc.cong li b{background:#2fbf71}.qhs-nqc.tru li b{background:#e74c3c}' +
    '.qhs-nqm{margin:0;font-size:.85rem;color:#8a7d62}.qhs-nqm.loi{color:#c0392b;font-weight:600}.qhs-box .qhs-nq .qhs-nqmau{background:#ffc83d;min-height:40px;font-size:.95rem}' +
    '.qhs-box .qhs-nqc button.qhs-nqg{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:6px;width:100%;cursor:pointer}.qhs-nqc li:has(.qhs-nqg):hover{box-shadow:0 0 0 2px #ffc83d inset}.qhs-nqg:focus-visible{outline:3px solid #4cc3e6}' +
    '.qhs-nqai{margin:0;font-size:.9rem;background:#fff7c2;border-radius:10px;padding:4px 8px}.qhs-nqok{margin:0;font-weight:700;color:#0f7b55;font-size:.92rem}.qhs-box .qhs-nqok button{min-height:30px;padding:0 8px;font-size:.85rem;margin-left:4px}' +
    '.qhs-box button.qhs-nqb[aria-pressed="true"]{background:#ffe3ee;border-color:#ff4f8b}' +
    '@media (min-width:901px){.qhs-veil{padding:10px}.qhs-box,.qhs-box.nq-on{width:min(1900px,100%);min-height:calc(100vh - 20px);max-height:calc(100vh - 20px)}.qhs-box h2{font-size:2rem}.qhs-left{font-size:1.05rem}' +
    '.qhs-box .qhs-ck{font-size:1.08rem;padding:7px 12px}.qhs-box button{font-size:1.08rem}.qhs-box button.qhs-go{font-size:1.3rem;min-width:160px;min-height:50px}.qhs-main{flex:1}.qhs-col{align-self:stretch}' +
    '.qhs-wheel{width:min(calc(100vh - 330px),760px)}.qhs-nq{width:360px;max-height:calc(100vh - 230px)}.qhs-chip{font-size:1.6rem}.qhs-bub{font-size:1.3rem}.qhs-rn.lo .qhs-bub{font-size:1.65rem}.qhs-boom{font-size:2.7rem}.qhs-cap{font-size:1.1rem}}' +
    '@media (max-width:900px){.qhs-main{flex-direction:column;align-items:stretch}.qhs-nq{width:auto;max-height:none}.qhs-nqc ul{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}}' +
    '@media (prefers-reduced-motion:reduce){.qhs-wheel .qhs-spin{transition:none}.qhs-go *{animation:none!important}}';
  function css() { if (document.getElementById("qhs-css")) return; var s = document.createElement("style"); s.id = "qhs-css"; s.textContent = CSS; document.head.appendChild(s); }
  var reduce = function () { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; };

  /* ---------- Nội quy cộng / trừ điểm: đọc trang "Nội quy" trong Sổ điểm Google ----------
     Cột: Loại (Cộng / Trừ) | Nội dung | Điểm | Icon (bỏ trống = app tự chọn theo nội dung) | Lớp (bỏ trống = mọi lớp).
     Hoặc hai cột "Cộng điểm" | "Trừ điểm", mỗi ô một mục (điểm ghi cuối mục, vd "Phát biểu (+2)").
     Nhớ bản đọc gần nhất trong máy để mở hộp quay là thấy ngay, không có mạng vẫn hiện. */
  var NQ_TAB = "Nội quy", NQ_LS = "quayhs.noiquy";
  var NQ_MAU = [["Loại", "Nội dung", "Điểm", "Icon (bỏ trống: app tự chọn)", "Lớp (bỏ trống: mọi lớp)"],
    ["Cộng", "Phát biểu xây dựng bài", 2, "", ""], ["Cộng", "Trả lời đúng khi được gọi", 5, "", ""],
    ["Cộng", "Hợp tác học tập, giúp bạn trong nhóm", 5, "", ""], ["Cộng", "Hoàn thành bài tập về nhà đúng hạn", 3, "", ""],
    ["Cộng", "Có cách giải sáng tạo", 5, "", ""],
    ["Trừ", "Nói chuyện riêng, làm việc riêng", -2, "", ""], ["Trừ", "Dùng điện thoại sai mục đích", -5, "", ""],
    ["Trừ", "Không hợp tác khi làm nhóm", -8, "", ""], ["Trừ", "Không làm bài tập về nhà", -3, "", ""],
    ["Trừ", "Đi học muộn", -2, "", ""]];
  // Từ khoá (viết không dấu) → icon. Dòng trên được ưu tiên. [từ khoá, icon cộng, icon trừ]
  var NQ_ICON = [
    [/dien thoai|choi game|mang xa hoi|tiktok|facebook/, "📱", "📵"],
    [/(di|den|vao|hoc|lop) muon|muon gio|tre gio|dung gio|vao lop|ra vao lop/, "⏰", "⏰"],
    [/vang|nghi hoc|bo tiet|tron tiet|tron hoc/, "📅", "🚫"],
    [/quay cop|gian lan|chep bai|nhin bai|copy/, "🙈", "🙈"],
    [/noi chuyen|on ao|mat trat tu|lam viec rieng|lam rieng|tran tu|gay on/, "🤫", "🤫"],
    [/ngu gat|ngu trong|ngu ngat/, "😴", "😴"],
    [/an qua|an vat|an uong|keo cao su/, "🍬", "🍬"],
    [/dong phuc|the hoc sinh|deo the|trang phuc/, "👕", "👕"],
    [/ve sinh|xa rac|rac|ban ghe|lau bang/, "🧹", "🗑️"],
    [/vo le|cai nhau|danh nhau|bat nat|xuc pham|noi tuc|chui/, "🕊️", "😠"],
    [/khong hop tac|thieu hop tac/, "🤝", "🙅"],
    [/hop tac|giup ban|giup do|ho tro|lam nhom|nhom|dong doi|doan ket/, "🤝", "🙅"],
    [/phat bieu|xung phong|gio tay|xay dung bai|dong gop y/, "🙋", "🙊"],
    [/tem|qua cong|cong san sang/, "🏅", "🚧"],
    [/thu thach|thach dau|thi dau|chien binh|dai su|vo dich|giai nhat/, "🏆", "🏳️"],
    [/sang tao|y tuong|cach giai hay|cach lam hay|doc dao/, "💡", "💡"],
    [/thuyet trinh|trinh bay|bao cao|dien thuyet/, "🎤", "🎤"],
    [/code|lap trinh|chuong trinh|python|go loi|sua loi|kiem thu/, "💻", "💻"],
    [/phan tu|nhat ky|tu danh gia/, "📓", "📓"],
    [/goi dac biet|qua dac biet|dac biet/, "🎁", "🎁"],
    [/tra loi|cau hoi|dap an/, "💬", "❌"],
    [/bai tap|bai ve nha|btvn|nop bai|lam bai|hoan thanh/, "📝", "📭"],
    [/sach|vo |do dung|tai lieu|quen/, "📚", "🎒"],
    [/tien bo|co gang|no luc|chuyen can|cham chi|tich cuc/, "📈", "📉"],
    [/le phep|chao hoi|lich su|ton trong|kinh trong/, "🙏", "🙏"],
    [/lang nghe|tap trung|nghiem tuc|chu y/, "👂", "🙉"],
    [/tu hoc|doc them|tim hieu|nghien cuu/, "🔎", "🔎"],
    [/diem cao|diem tot|dat diem|10 diem|diem 10|kiem tra/, "💯", "📉"]
  ];
  function nqFold(s) { return String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/\s+/g, " ").trim(); }
  function nqIcon(nd, cong) {
    var t = " " + nqFold(nd) + " ";
    for (var i = 0; i < NQ_ICON.length; i++) if (NQ_ICON[i][0].test(t)) return NQ_ICON[i][cong ? 1 : 2];
    return cong ? "⭐" : "⚠️";
  }
  function nqNum(v) { var m = String(v == null ? "" : v).replace(/−/g, "-").replace(/,/g, ".").match(/[+-]?\s*\d+(\.\d+)?/); return m ? +m[0].replace(/\s/g, "") : NaN; }
  // tách điểm ghi cuối nội dung: "Phát biểu (+2)", "Đi muộn: -2 điểm"
  function nqTach(nd) {
    var m = String(nd).match(/^(.*?)[\s:(\[–-]*([+\-−]\s*\d+(?:[.,]\d+)?)\s*(?:đ|điểm|⭐)?\s*[)\]]?\s*$/);
    return m && m[1].trim() ? { nd: m[1].trim(), diem: nqNum(m[2]) } : { nd: String(nd).trim(), diem: NaN };
  }
  function nqParse(rows) {
    rows = (rows || []).map(function (r) { return (r || []).map(function (x) { return String(x == null ? "" : x).trim(); }); });
    var h = -1, C = { loai: -1, nd: -1, diem: -1, icon: -1, lop: -1, cong: -1, tru: -1 };
    for (var r = 0; r < Math.min(rows.length, 6) && h < 0; r++) {
      var c2 = { loai: -1, nd: -1, diem: -1, icon: -1, lop: -1, cong: -1, tru: -1 };
      rows[r].forEach(function (x, c) {
        var v = nqFold(x);
        if (/^(loai|cong\/tru|cong tru|cong hay tru|phan loai|loai diem)$/.test(v)) c2.loai = c;
        else if (/^(noi dung|noi quy|hanh vi|viec lam|viec|quy dinh|muc|ly do|li do)/.test(v)) c2.nd = c;
        else if (/^(icon|bieu tuong|hinh|emoji)/.test(v)) c2.icon = c;
        else if (/^lop/.test(v)) c2.lop = c;
        else if (/^(cong|duoc cong|thuong)( diem)?$/.test(v)) c2.cong = c;
        else if (/^(tru|bi tru|phat)( diem)?$/.test(v)) c2.tru = c;
        else if (/^(diem|so diem|muc diem|⭐)/.test(v)) c2.diem = c;
      });
      if (c2.nd >= 0 || (c2.cong >= 0 && c2.tru >= 0)) { h = r; C = c2; }
    }
    if (h < 0) { h = -1; C = { loai: 0, nd: 1, diem: 2, icon: 3, lop: 4, cong: -1, tru: -1 }; }
    var out = [];
    function add(cong, nd, diem, icon, lop) {
      if (!nd) return;
      if (!isFinite(diem)) { var t = nqTach(nd); nd = t.nd; diem = t.diem; }
      out.push({ cong: cong, nd: nd, diem: isFinite(diem) ? Math.abs(diem) : null, icon: icon || nqIcon(nd, cong), lop: lop || "" });
    }
    for (var i = h + 1; i < rows.length; i++) {
      var x = rows[i];
      if (C.nd < 0) { if (x[C.cong]) add(true, x[C.cong], NaN, "", ""); if (x[C.tru]) add(false, x[C.tru], NaN, "", ""); continue; }
      var nd = x[C.nd] || "", d = C.diem >= 0 ? nqNum(x[C.diem]) : NaN, lo = C.loai >= 0 ? nqFold(x[C.loai]) : "";
      var cong = /^(tru|-|−|phat|bi tru)/.test(lo) ? false : /^(cong|\+|thuong|duoc cong)/.test(lo) ? true : null;
      if (cong === null) { if (!isFinite(d)) d = nqTach(nd).diem; cong = !(isFinite(d) && d < 0); }
      add(cong, nd, d, C.icon >= 0 ? x[C.icon] : "", C.lop >= 0 ? x[C.lop] : "");
    }
    return out;
  }
  function nqCache() { try { return JSON.parse(localStorage.getItem(NQ_LS)) || null; } catch (e) { return null; } }
  function nqSo() {
    if (nqSo.v !== undefined) return nqSo.v;
    try { nqSo.v = window.SoDiem && window.SoDiem.create ? window.SoDiem.create({ game: "Nội quy" }) : null; } catch (e) { nqSo.v = null; }
    return nqSo.v;
  }
  function nqQ() { return "'" + NQ_TAB.replace(/'/g, "''") + "'"; }
  // Đọc lại từ Google Sheet. Trả { rules } | { thieu: true } (chưa có trang) | { loi }
  function nqFetch() {
    var so = nqSo();
    if (!so || !so.getValues) return Promise.resolve({ loi: "Trò chơi này chưa nối Sổ điểm Google." });
    return so.getValues(nqQ() + "!A1:F200").then(function (rows) {
      var rules = nqParse(rows);
      try { localStorage.setItem(NQ_LS, JSON.stringify({ rules: rules, t: Date.now() })); } catch (e) {}
      return { rules: rules };
    }, function (e) {
      return (so.tabs ? so.tabs() : Promise.reject(e)).then(function (t) {
        var co = (t || []).some(function (x) { return nqFold(x) === nqFold(NQ_TAB); });
        return co ? { loi: so.explain ? so.explain(e) : String(e && e.message || e) } : { thieu: true };
      }, function (e2) { return { loi: so.explain ? so.explain(e2) : String(e2 && e2.message || e2) }; });
    });
  }
  function nqTaoMau() {
    var so = nqSo();
    if (!so || !so.addTab) return Promise.reject({ message: "Chưa nối Sổ điểm Google" });
    return so.addTab(NQ_TAB).then(function () { return so.putValues(nqQ() + "!A1:E" + NQ_MAU.length, NQ_MAU); });
  }
  function nqLop(key) { var k = String(key || ""), i = k.lastIndexOf(":"); return i >= 0 ? k.slice(i + 1) : ""; }
  function nqLoc(rules, key) {
    var lop = nqFold(nqLop(key)).replace(/^lop\s*/, "").replace(/\s/g, "");
    return (rules || []).filter(function (r) {
      if (!r.lop) return true;
      return String(r.lop).split(/[,;]/).some(function (l) { return nqFold(l).replace(/^lop\s*/, "").replace(/\s/g, "") === lop; });
    });
  }

  /* ---------- hộp quay ---------- */
  var cur = null;
  function open(o) {
    o = o || {};
    if (cur) close();
    css();
    var all = uniq(typeof o.names === "function" ? o.names() : (o.names || []));
    var key = o.key || "chung";
    var C = cfg(), busy = false, last = [], chosen = null, rot = 0, listOn = false, ticked = [];
    var gm = o.onGroup ? "app" : o.teamGhi ? "ghi" : o.ledger ? "ledger" : o.group ? "view" : null;
    var snd = function () { return typeof o.sound === "function" ? o.sound() !== false : o.sound !== false; };
    var veil = document.createElement("div"); veil.className = "qhs-veil";
    veil.innerHTML = '<div class="qhs-box" role="dialog" aria-modal="true" aria-labelledby="qhsT">' +
      '<div class="qhs-hd"><h2 id="qhsT">' + esc(o.title || "Quay chọn học sinh") + '</h2><span class="qhs-left" id="qhsLeft"></span><button class="qhs-x qhs-nqb" id="qhsNQb" aria-pressed="false">📜 Nội quy</button><button id="qhsX" aria-label="Đóng">Đóng ✕</button></div>' +
      '<div class="qhs-ctl"><div class="qhs-g"><b>Số bạn mỗi lần quay</b><span class="qhs-num"><button id="qhsM" aria-label="Bớt">−</button><input id="qhsN" type="number" min="1" inputmode="numeric" aria-label="Số bạn mỗi lần quay"><button id="qhsP" aria-label="Thêm">+</button></span></div>' +
      '<div class="qhs-g"><b>Hình thức</b><label class="qhs-ck"><input type="checkbox" data-m="vong"> 🎡 Quay theo vòng</label><label class="qhs-ck"><input type="checkbox" data-m="dua"> 🏁 Đường đua cả lớp</label></div>' +
      '<div class="qhs-g" id="qhsAni"><b>Con vật</b>' + ANIMALS.map(function (a) { return '<label class="qhs-ck"><input type="checkbox" data-a="' + a.id + '"> ' + a.icon + " " + a.ten + "</label>"; }).join("") + '<label class="qhs-ck"><input type="checkbox" data-a="ngau"> 🎲 Ngẫu nhiên</label></div></div>' +
      '<div class="qhs-main"><div class="qhs-col"><div class="qhs-stage" id="qhsStage"></div><div class="qhs-res" id="qhsRes"></div><div class="qhs-list" id="qhsList" hidden></div></div><aside class="qhs-nq" id="qhsNQ" aria-label="Nội quy cộng, trừ điểm" hidden></aside></div>' +
      '<div class="qhs-ft"><details class="qhs-his" id="qhsHis"></details><span class="qhs-sp"></span>' + (gm ? '<button id="qhsL">📋 Danh sách lớp</button>' : '') + '<button id="qhsR">Làm mới danh sách</button><button class="qhs-go" id="qhsGo">Quay</button></div></div>';
    (document.fullscreenElement || document.body).appendChild(veil);
    var $ = function (id) { return veil.querySelector("#" + id); };
    /* avatar (tuỳ chọn): o.avatar(tên) → link ảnh nhân vật của bạn đó, hiện cạnh tên khi quay trúng (thẻ Lớp dùng nhân vật chibi) */
    var avOf = function (n, c) { var u = ""; if (o.avatar) try { u = o.avatar(n) || ""; } catch (e) {} return u ? '<img class="' + c + '" src="' + esc(u) + '" alt="">' : ""; };
    var nIn = $("qhsN");
    function remaining() { var c = called(key); return all.filter(function (n) { return c.indexOf(n) < 0; }); }
    function clampN() { var r = remaining().length, v = Math.round(+nIn.value || 1); v = Math.max(1, Math.min(v, Math.max(1, r), 30)); nIn.value = v; nIn.max = Math.max(1, Math.min(r, 30)); C.n = v; setCfg(C); return v; }
    function sync() {
      var r = remaining();
      $("qhsLeft").textContent = all.length ? "Còn " + r.length + "/" + all.length + " bạn chưa được gọi" : "Chưa có danh sách";
      veil.querySelectorAll("[data-m]").forEach(function (i) { i.checked = i.dataset.m === C.mode; i.disabled = busy; });
      veil.querySelectorAll("[data-a]").forEach(function (i) { i.checked = i.dataset.a === C.ani; i.disabled = busy; });
      $("qhsAni").style.display = C.mode === "dua" ? "" : "none";
      $("qhsGo").disabled = busy || !r.length; $("qhsR").disabled = busy; $("qhsX").disabled = busy; nIn.disabled = busy; $("qhsM").disabled = busy; $("qhsP").disabled = busy;
      $("qhsGo").textContent = C.mode === "dua" ? "Xuất phát!" : "Quay";
      $("qhsNQb").disabled = busy;
      var c = called(key).filter(function (n) { return all.indexOf(n) >= 0; });
      if ($("qhsL")) { $("qhsL").disabled = busy || !all.length; $("qhsL").textContent = listOn ? "🎡 Về hộp quay" : "📋 Danh sách lớp"; }
      $("qhsStage").hidden = listOn; $("qhsRes").hidden = listOn; $("qhsList").hidden = !listOn; veil.querySelector(".qhs-ctl").hidden = listOn; $("qhsGo").hidden = listOn; $("qhsR").hidden = listOn;
      $("qhsHis").hidden = !c.length; $("qhsHis").innerHTML = c.length ? "<summary>Đã gọi " + c.length + " bạn</summary><p>" + c.map(esc).join(", ") + "</p>" : "";
    }
    function showRes() {
      var R = $("qhsRes");
      if (!last.length) { R.innerHTML = ""; return; }
      var hint = o.onChoose ? (o.chooseHint || "Bấm vào tên để chọn bạn trả lời") : "";
      R.innerHTML = (hint && last.length > 1 ? "<p>" + esc(hint) + "</p>" : "") + last.map(function (n, i) {
        var t = o.onChoose ? "button" : "span";
        return "<" + t + ' class="qhs-chip' + (n === chosen ? " on" : "") + '" data-n="' + esc(n) + '"><i>' + (i + 1) + "</i>" + avOf(n, "qhs-av") + esc(n) + "</" + t + ">";
      }).join("");
      if (gm === "app" || gm === "ledger" || gm === "ghi") R.insertAdjacentHTML("beforeend", "<p>Thảo luận nhóm? Bấm “📋 Danh sách lớp” để tích thêm các bạn cùng nhóm" + (gm !== "app" ? " và cộng điểm cho cả nhóm." : ".") + "</p>");
      if (o.onChoose) R.querySelectorAll("button[data-n]").forEach(function (b) { b.onclick = function () { chosen = b.dataset.n; try { o.onChoose(chosen); } catch (e) {} close(); }; });
      if (typeof nqDraw === "function" && $("qhsNQ")) { nqVua = null; nqDraw(); }
    }
    function drawWheel(P) {
      var n = P.length, seg = 360 / Math.max(n, 1), fs = Math.max(8, Math.min(22, 300 / Math.max(n, 1)));
      if (!n) return '<svg viewBox="0 0 400 400"><circle cx="200" cy="200" r="190" fill="#e8dcc2"/><text x="200" y="205" text-anchor="middle" font-size="20" font-weight="700" fill="#1d1a14">Đã gọi hết cả lớp</text></svg>';
      var sl = P.map(function (nm, k) {
        var a0 = (k * seg - 90) * Math.PI / 180, a1 = ((k + 1) * seg - 90) * Math.PI / 180, mid = (k + 0.5) * seg;
        var x0 = 200 + 190 * Math.cos(a0), y0 = 200 + 190 * Math.sin(a0), x1 = 200 + 190 * Math.cos(a1), y1 = 200 + 190 * Math.sin(a1);
        var path = n === 1 ? '<circle cx="200" cy="200" r="190" fill="' + WC[0] + '"/>' : '<path d="M200,200 L' + x0 + "," + y0 + " A190,190 0 " + (seg > 180 ? 1 : 0) + " 1 " + x1 + "," + y1 + ' Z" fill="' + WC[k % (n % 6 === 1 ? 5 : 6)] + '" stroke="#fffaf0" stroke-width="2"/>';
        var lab = nm.length > 18 ? nm.slice(0, 17) + "…" : nm;
        return path + '<text transform="rotate(' + (mid - 90) + ' 200 200) translate(' + (n === 1 ? 60 : 372) + ' 200)" text-anchor="end" dominant-baseline="middle" font-size="' + fs + '" font-weight="700" fill="#1d1a14">' + esc(lab) + "</text>";
      }).join("");
      return '<svg viewBox="0 0 400 400"><g class="qhs-spin" style="transform:rotate(' + rot + 'deg)">' + sl + '</g><circle cx="200" cy="200" r="24" fill="#1d1a14"/><path d="M186,0 L214,0 L200,32 Z" fill="#1d1a14" stroke="#fff" stroke-width="2"/></svg>';
    }
    function stage() {
      var S = $("qhsStage"), r = remaining();
      if (!all.length) { S.style.background = "#f3ead6"; S.innerHTML = '<p class="qhs-msg">' + esc(o.emptyMsg || "Chưa có danh sách học sinh. Cô nạp danh sách lớp trong phần Cài đặt trước nhé.") + "</p>"; return; }
      if (!r.length) { S.style.background = "#f3ead6"; S.innerHTML = '<p class="qhs-msg">Đã gọi hết cả lớp 🎉<br>Bấm “Làm mới danh sách” để quay lại từ đầu.</p>'; return; }
      if (C.mode === "vong") { S.style.background = "transparent"; S.innerHTML = '<div class="qhs-wheel">' + drawWheel(r) + "</div>"; }
      else { S.style.background = "transparent"; S.innerHTML = ""; preview(S, r); }
    }
    function aniOf() { return C.ani === "ngau" ? ANIMALS[Math.floor(Math.random() * 3)].id : C.ani; }
    /* Đường đua cả lớp: mọi bạn chưa được gọi chạy chung một đường, con vật chồng lên nhau, không hiện tên.
       Gần về đích, bạn được chọn mới vọt ra khỏi đàn, tên ló ra; một bạn dẫn đầu "mồi" thì vấp ngã. */
    function buildField(S, names, a) {
      var N = names.length, H = Math.round(Math.max(230, Math.min(window.innerHeight * 0.56, 470))), W = S.clientWidth || 600, big = window.innerWidth > 900;
      if (big) {
        /* máy tính, máy chiếu: đường đua lấp đầy chỗ trống của hộp (chừa hàng tên trúng và hàng nút bên dưới) */
        var bx = S.closest ? S.closest(".qhs-box") : null, off = bx ? S.getBoundingClientRect().top - bx.getBoundingClientRect().top : 230;
        H = Math.round(Math.max(260, Math.min(window.innerHeight - 20 - off - 140, W * 0.62, 1000)));
      }
      var s = Math.round(Math.max(30, Math.min(big ? 130 : 80, W / 8.5, H * 0.24 - Math.max(0, N - 12) * 0.5))), aw = Math.round(s * 1.4);
      var deco = a === "ca" ? "🫧" : a === "ong" ? "🌼" : "🌿";
      S.innerHTML = '<div class="qhs-field ' + a + (N > 24 ? " nhieu" : "") + '" style="height:' + H + 'px"><div class="qhs-fstart" style="left:' + (12 + aw) + 'px"></div><div class="qhs-ffin"></div>' +
        '<div class="qhs-boom" aria-live="polite"></div>' + names.map(function (n, i) {
          return '<div class="qhs-rn"><span class="qhs-glow" style="width:' + Math.round(aw * 1.4) + "px;height:" + Math.round(s * 1.5) + 'px;left:' + Math.round(-aw * 0.2) + "px;top:" + Math.round(-s * 0.25) + 'px"></span><span class="qhs-ani" style="width:' + aw + "px;height:" + s + 'px">' + sprite(a, i, LANE[i % LANE.length]) + '</span><span class="qhs-bub"></span></div>';
        }).join("") + "</div>";
      var F = S.querySelector(".qhs-field"), R = F.querySelectorAll(".qhs-rn"), top = a === "ngua" ? H * 0.06 : 4, bot = a === "ngua" ? H * 0.94 : H - 4;
      var B = BASE && NEN[a];
      if (B) {
        /* phủ kín khung, kéo ảnh cho vạch đích trong ảnh trùng chỗ con vật về đích (cách mép phải 20px) */
        var FW = F.clientWidth || W, k = Math.max(FW / B.w, H / B.h), bw = B.w * k, bh = B.h * k;
        var ox = Math.max(FW - bw, Math.min(0, FW - 20 - B.fx * k)), oy = (H - bh) * 0.6, url = BASE + "anh/" + B.f;
        F.style.background = 'url("' + url + '") ' + ox.toFixed(1) + "px " + oy.toFixed(1) + "px/" + bw.toFixed(1) + "px " + bh.toFixed(1) + "px no-repeat " + B.c;
        var lech = Math.abs(ox + B.fx * k - (FW - 20)) > 12, im = new Image();
        im.onload = function () { if (!lech) F.classList.add("anh"); };
        im.src = url;
        top = Math.max(2, B.y0 * H - s * (a === "ngua" ? 1 : 0)); bot = B.y1 * H;
      }
      var ys = names.map(function () { return Math.round(top + Math.random() * Math.max(1, bot - top - s)); });
      Array.prototype.forEach.call(R, function (el, i) { el.style.zIndex = 10 + ys[i]; });
      if (!B) for (var d = 0; d < 6; d++) { var e = document.createElement("span"); e.className = "qhs-deco"; e.textContent = deco; e.style.left = (15 + d * 13) + "%"; e.style.top = (Math.random() * 85) + "%"; F.appendChild(e); }
      return { F: F, R: R, ys: ys, aw: aw, top: top, h: Math.max(1, bot - top - s) };
    }
    function put(G, f) {
      var now = Date.now();
      if (!G.wT || now - G.wT > 500) { G.wT = now; G.W = G.F.clientWidth; }
      var x0 = 12, x1 = Math.max(x0 + 10, G.W - G.aw - 20);
      Array.prototype.forEach.call(G.R, function (el, i) { el.style.transform = "translate3d(" + (x0 + (x1 - x0) * Math.max(0, Math.min(1, f(i)))).toFixed(2) + "px," + G.ys[i] + "px,0)"; });
    }
    function preview(S, r) {
      clampN();
      var a = C.ani === "ngau" ? "ngua" : C.ani, G = buildField(S, shuffle(r), a);
      var j = G.ys.map(function () { return Math.random() * 0.02; });
      put(G, function (i) { return j[i]; });
      var c = document.createElement("div"); c.className = "qhs-cap"; c.textContent = "Cả lớp " + r.length + " bạn ở vạch xuất phát. Ai sẽ ló ra gần đích?"; G.F.appendChild(c);
    }
    function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
    async function spinWheel(k) {
      var got = [];
      for (var j = 0; j < k; j++) {
        var r = remaining(); if (!r.length) break;
        $("qhsStage").innerHTML = '<div class="qhs-wheel">' + drawWheel(r) + "</div>";
        var n = r.length, i = Math.floor(Math.random() * n), seg = 360 / n;
        var dur = j === 0 ? 4000 : Math.max(900, Math.min(2600, 9000 / k));
        var target = 360 - (i + 0.5) * seg + (Math.random() - 0.5) * seg * 0.6;
        rot = rot - ((rot % 360) + 360) % 360 + 360 * (j === 0 ? 6 : 3) + target;
        var g = $("qhsStage").querySelector(".qhs-spin");
        g.style.transitionDuration = dur + "ms"; void g.getBoundingClientRect(); g.style.transform = "rotate(" + rot + "deg)";
        var t0 = performance.now(), tk = 0;
        if (snd() && !reduce()) { (function tick() { var p = (performance.now() - t0) / dur; if (p >= 1 || !cur) return; beep(900, 0, 0.03, 0.06); tk = setTimeout(tick, 60 + 260 * p * p); })(); }
        await wait(reduce() ? 150 : dur + 120); clearTimeout(tk);
        got.push(r[i]); setCalled(key, called(key).concat([r[i]])); last = got.slice(); showRes(); sync();
        if (snd()) beep(660, 0, 0.12, 0.12); 
        if (j < k - 1) await wait(reduce() ? 100 : (k > 5 ? 300 : 650));
      }
      stage();
      return got;
    }
    async function race(k) {
      var r = remaining(); k = Math.min(k, r.length);
      var field = shuffle(r), win = shuffle(r).slice(0, k), N = field.length;
      var wi = field.map(function (n) { return win.indexOf(n); });
      var a = aniOf(), S = $("qhsStage"), G = buildField(S, field, a), R = G.R, boom = G.F.querySelector(".qhs-boom");
      /* bạn được chọn nằm ở các dải khác nhau theo chiều dọc để tên không đè nhau khi về đích */
      var band = shuffle(win.map(function (n, j) { return j; }));
      win.forEach(function (n, j) { var i = field.indexOf(n), y = G.top + G.h * (k === 1 ? 0.15 + Math.random() * 0.7 : (band[j] + 0.2 + Math.random() * 0.6) / k); G.ys[i] = Math.round(y); R[i].style.zIndex = 10 + G.ys[i]; });
      var cand = []; wi.forEach(function (w, i) { if (w < 0) cand.push(i); });
      var decoy = cand.length ? cand[Math.floor(Math.random() * cand.length)] : -1;
      /* b: chỗ trong đàn (-1 cuối, 1 đầu); bạn được chọn nấp ở giữa hoặc cuối đàn */
      var P = field.map(function (n, i) { return { b: wi[i] >= 0 ? -0.8 + Math.random() * 0.9 : Math.random() * 2 - 1, f: 0.6 + Math.random() * 0.8, ph: Math.random() * 6.28 }; });
      if (decoy >= 0) P[decoy].b = 1.15;
      /* cả lượt đua khoảng 3 giây (cô dặn): chạy chung 1,5 giây, bạn được chọn vọt lên, ló tên ở giây thứ 2,5 */
      var T1 = 1500, Ds = 1000, gap = Math.max(300, Math.min(700, 2100 / k)), T2 = T1 + 300;
      var go0 = win.map(function (n, j) { return T2 + j * gap; });
      var end = go0[k - 1] + Ds + 300, trip = go0[0] + Ds * 0.45, SP = 0.075;
      /* chuyển động mượt: đàn chạy theo một đường cong liền, mỗi con chỉ nhanh / chậm hơn đàn một chút theo thời gian
         (không bao giờ chạy lùi), vận tốc nối liền ở mọi chỗ chuyển: vào chặng cuối, vọt lên, vấp ngã */
      var VE = 0.58 * 0.65 / T1, TAU = 700;
      var packC = function (t) { if (t <= T1) { var u = t / T1; return 0.04 + 0.58 * ((u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)) * 0.35 + u * 0.65); } return 0.62 + VE * TAU * (1 - Math.exp(-(t - T1) / TAU)); };
      var tw = function (i, t) { return 150 * Math.sin(6.283 * P[i].f * t / 2000 + P[i].ph) * Math.min(1, t / 600); };
      var base = function (i, t) {
        var p = packC(Math.max(0, t + tw(i, t))) + SP * Math.min(1, t / 600) * P[i].b;
        if (i === decoy && t > T1) { var z = Math.min(1, (t - T1) / 350); p += 0.05 * z * z * (3 - 2 * z); }
        return Math.max(0, p);
      };
      var vel = function (i, t) { return (base(i, t + 8) - base(i, t - 8)) / 16; };
      var tripP = decoy >= 0 ? base(decoy, trip) : 0, tripV = decoy >= 0 ? vel(decoy, trip) : 0;
      var p0 = win.map(function (n, j) { return base(field.indexOf(n), go0[j]); }), v0 = win.map(function (n, j) { return vel(field.indexOf(n), go0[j]) * Ds; });
      var pos = function (i, t) {
        var w = wi[i];
        if (w >= 0 && t >= go0[w]) {
          var q = Math.min(1, (t - go0[w]) / Ds), D = 1 - p0[w], m0 = Math.min(v0[w], 2 * D), m1 = 1.4 * D, q2 = q * q, q3 = q2 * q;
          return p0[w] + m0 * (q3 - 2 * q2 + q) + D * (3 * q2 - 2 * q3) + m1 * (q3 - q2);
        }
        if (i === decoy && t >= trip) return tripP + tripV * 200 * (1 - Math.exp(-(t - trip) / 200));
        return base(i, t);
      };
      var st = win.map(function () { return 0; });
      function setBub(i, html) { R[i].querySelector(".qhs-bub").innerHTML = html; }
      function show(j) {
        var i = field.indexOf(win[j]);
        R[i].classList.add("lo"); setBub(i, (k > 1 ? '<span class="qhs-rank">' + (j + 1) + "</span>" : "") + esc(win[j]));
        boom.classList.remove("on"); void boom.offsetWidth;
        boom.innerHTML = (avOf(win[j], "qhs-avb") || "🎉 ") + esc(win[j]) + (k > 1 ? "<small>bạn thứ " + (j + 1) + " / " + k + "</small>" : "");
        boom.classList.add("on");
        if (snd()) { SFX.boom(0, j === 0 || j === k - 1); if (j === k - 1) SFX.cheer(0.15, k > 1 ? 3 : 2.6); else if (j === 0) SFX.cheer(0.1, 1.2); }
      }
      Array.prototype.forEach.call(R, function (el, i) { el.classList.add("qhs-go"); if (G.ys[i] < 34) el.classList.add("duoi"); });
      put(G, function (i) { return base(i, 0); });
      if (snd()) SFX.count();
      await wait(reduce() ? 0 : 600);
      if (reduce()) {
        put(G, function (i) { return wi[i] >= 0 ? 1 : 0.75; });
        win.forEach(function (n, j) { var i = field.indexOf(n); R[i].classList.add("vot"); R[i].style.zIndex = 5000 + G.ys[i]; show(j); });
      } else await new Promise(function (res) {
        var t0 = performance.now(), lastTick = 0, tripped = false, rolled = 0;
        (function fr(now) {
          if (!cur) return res();
          var t = now - t0; put(G, function (i) { return pos(i, t); });
          /* trống dồn trước mỗi lần ló tên: lần đầu dài từ lúc vào chặng cuối, các lần sau ngắn hơn */
          if (snd() && rolled < k) { var rv = go0[rolled] + Ds * 0.7, rs = rolled ? Math.max(rv - 1300, go0[rolled - 1] + Ds * 0.7 + 250) : T1 - 300; if (t >= rs) { if (rv - t > 200) SFX.roll(0, (rv - t) / 1000); rolled++; } }
          win.forEach(function (n, j) {
            var i = field.indexOf(n);
            if (st[j] === 0 && t >= go0[j]) { st[j] = 1; R[i].classList.add("vot", "dang"); R[i].style.zIndex = 5000 + G.ys[i]; setBub(i, "❓"); if (snd()) slide(400, 1600, 0, 0.5, 0.05, "triangle", 4000); }
            if (st[j] === 1 && t >= go0[j] + Ds * 0.7) { st[j] = 2; show(j); }
            if (st[j] === 2 && t >= go0[j] + Ds) { st[j] = 3; R[i].classList.remove("qhs-go", "dang"); }
          });
          if (!tripped && decoy >= 0 && t >= trip) { tripped = true; R[decoy].classList.add("trip"); R[decoy].classList.remove("qhs-go"); setBub(decoy, "💫 Ối!"); if (snd()) SFX.trip(0); }
          if (snd() && t < go0[k - 1] + Ds && t - lastTick > (t < T1 ? 190 - 70 * t / T1 : 120)) { lastTick = t; SFX.step(a, t < T1 ? 0.6 + 0.4 * t / T1 : 0.6); }
          if (t < end) requestAnimationFrame(fr); else res();
        })(performance.now());
      });
      Array.prototype.forEach.call(R, function (el, i) { if (wi[i] < 0) { el.classList.add("lose"); el.classList.remove("qhs-go"); } });
      setCalled(key, called(key).concat(win));
      return win;
    }
    async function go() {
      if (busy) return; var k = clampN(); if (!remaining().length) return;
      busy = true; last = []; chosen = null; showRes(); sync();
      var got = C.mode === "dua" ? await race(k) : await spinWheel(k);
      busy = false; if (!cur) return;
      last = got; showRes(); sync();
      if (snd() && C.mode !== "dua") { beep(523, 0, 0.15); beep(659, 0.12, 0.15); beep(784, 0.24, 0.3); }
      if (o.onPick) try { o.onPick(got.slice()); } catch (e) {}
    }
    veil.querySelectorAll("[data-m]").forEach(function (i) { i.onchange = function () { C.mode = i.dataset.m; setCfg(C); last = []; showRes(); sync(); stage(); }; });
    veil.querySelectorAll("[data-a]").forEach(function (i) { i.onchange = function () { C.ani = i.dataset.a; setCfg(C); sync(); stage(); }; });
    nIn.value = C.n; nIn.onchange = function () { clampN(); if (C.mode === "dua") stage(); };
    $("qhsM").onclick = function () { nIn.value = (+nIn.value || 1) - 1; nIn.onchange(); };
    $("qhsP").onclick = function () { nIn.value = (+nIn.value || 1) + 1; nIn.onchange(); };
    function drawList() {
      var Lst = $("qhsList"), cl = called(key), lg = gm === "ledger" ? ledger(key) : {};
      var head = gm === "app" ? "Tích chọn các bạn cùng nhóm (bạn vừa quay trúng đã được tích sẵn), rồi bấm “⭐ Chọn làm Đồng đội tốt”. Nhóm hiện trên màn hình; trả lời đúng thì cả nhóm cùng được cộng điểm."
        : gm === "ledger" ? "Tích chọn các bạn cùng nhóm (bạn vừa quay trúng đã được tích sẵn), rồi bấm “⭐ Chọn làm Đồng đội tốt”. Nhóm hiện trên màn hình; cô bấm “Trả lời đúng” là cả nhóm được cộng điểm, ghi vào Sổ điểm tích lũy khi kết thúc ván."
        : gm === "ghi" ? "Tích chọn các bạn cùng nhóm (bạn vừa quay trúng đã được tích sẵn), rồi bấm “⭐ Chọn làm Đồng đội tốt”. Nhóm hiện trên màn hình; cô bấm “Trả lời đúng” là cả nhóm được cộng ⭐ điểm tích luỹ ngay."
        : "Danh sách lớp theo thứ tự đã nạp.";
      var act = gm === "app" ? '<button class="qhs-go" id="qhsGrp">⭐ Chọn làm Đồng đội tốt</button>'
        : gm === "ledger" || gm === "ghi" ? '<span class="qhs-g"><b>Điểm mỗi lần đúng</b><span class="qhs-num"><input id="qhsPts" type="number" step="1" aria-label="Điểm mỗi lần trả lời đúng"></span></span><button class="qhs-go" id="qhsGrp">⭐ Chọn làm Đồng đội tốt</button>' : "";
      var lgNames = Object.keys(lg).filter(function (n) { return lg[n]; });
      Lst.innerHTML = '<p class="qhs-lh">' + esc(head) + '</p><div class="qhs-lt"><button id="qhsAllOff">Bỏ chọn hết</button><span id="qhsCnt"></span><span class="qhs-sp"></span>' + act + '</div><p class="qhs-msg2" id="qhsMsg" role="status"></p>' +
        '<ol class="qhs-ol">' + all.map(function (n, i) {
          return '<li><label class="qhs-li' + (last.indexOf(n) >= 0 ? " hit" : "") + '"><input type="checkbox" data-i="' + i + '"' + (ticked.indexOf(n) >= 0 ? " checked" : "") + '><span class="qhs-no">' + (i + 1) + '</span>' + avOf(n, "qhs-lav") + '<span class="qhs-nm">' + esc(n) + "</span>" +
            (cl.indexOf(n) >= 0 ? '<small>đã gọi</small>' : "") + (lg[n] ? '<b class="qhs-pt">+' + lg[n] + "</b>" : "") + "</label></li>";
        }).join("") + "</ol>" +
        (gm === "ledger" && lgNames.length ? '<div class="qhs-lt"><span>Điểm thảo luận nhóm chờ ghi sổ: ' + lgNames.map(function (n) { return esc(n) + " +" + lg[n]; }).join(", ") + '</span><span class="qhs-sp"></span><button id="qhsClr">Xoá điểm nhóm</button></div>' : "");
      var cnt = function () { $("qhsCnt").textContent = ticked.length ? "Đã chọn " + ticked.length + " bạn" : "Chưa chọn bạn nào"; };
      Lst.querySelectorAll("input[data-i]").forEach(function (cb) { cb.onchange = function () { var n = all[+cb.dataset.i]; ticked = ticked.filter(function (x) { return x !== n; }); if (cb.checked) ticked.push(n); ticked = all.filter(function (x) { return ticked.indexOf(x) >= 0; }); cnt(); }; });
      $("qhsAllOff").onclick = function () { ticked = []; drawList(); };
      if ($("qhsPts")) { $("qhsPts").value = C.pts; $("qhsPts").onchange = function () { var v = Math.round(+$("qhsPts").value); if (!isFinite(v) || !v) v = 10; C.pts = v; setCfg(C); $("qhsPts").value = v; }; }
      if ($("qhsGrp")) $("qhsGrp").onclick = function () {
        if (!ticked.length) { $("qhsMsg").textContent = "Cô tích chọn ít nhất một bạn nhé."; return; }
        var lead = last.filter(function (n) { return ticked.indexOf(n) >= 0; })[0] || ticked[0];
        var g = [lead].concat(ticked.filter(function (n) { return n !== lead; }));
        if ($("qhsPts")) $("qhsPts").onchange();
        setTeam({ key: key, names: g, got: 0 });
        if (o.onGroup) try { o.onGroup(g); } catch (e) {}
        if (snd()) { beep(523, 0, 0.12); beep(784, 0.12, 0.2); }
        close();
      };
      if ($("qhsClr")) $("qhsClr").onclick = function () { setLedger(key, null); drawList(); $("qhsMsg").textContent = "Đã xoá điểm thảo luận nhóm chưa ghi sổ."; };
      cnt();
    }
    if ($("qhsL")) $("qhsL").onclick = function () { listOn = !listOn; if (listOn) { ticked = all.filter(function (n) { return last.indexOf(n) >= 0; }); drawList(); } sync(); };
    if (o.startList && $("qhsL") && all.length) { var tm = getTeam(); listOn = true; ticked = tm && tm.key === key ? all.filter(function (n) { return tm.names.indexOf(n) >= 0; }) : []; last = tm && tm.key === key ? tm.names.slice(0, 1) : []; drawList(); }
    $("qhsR").onclick = function () { setCalled(key, []); last = []; showRes(); clampN(); sync(); stage(); };
    /* Nội quy cộng / trừ điểm bên cạnh vòng quay, đường đua */
    var nqOn = load().nq !== false, nqMsg = "", nqThieu = false, nqBusy = false, nqLoi = false;
    function nqDraw() {
      var A = $("qhsNQ"), b = $("qhsNQb"), ca = nqCache(), rules = NQ ? (NQ.rules() || []) : nqLoc(ca && ca.rules, key);
      A.hidden = !nqOn; b.setAttribute("aria-pressed", nqOn ? "true" : "false"); veil.querySelector(".qhs-box").classList.toggle("nq-on", nqOn);
      if (!nqOn) return;
      var ai = nqAi(), ghi = ai.length && (NQ ? !!NQ.ghi : nqSo() && nqSo().addPoints);
      var li = function (r) { var x = '<span class="ic" aria-hidden="true">' + esc(r.icon) + '</span><span class="nd">' + esc(r.nd) + "</span>" + (r.diem != null ? "<b>" + (r.cong ? "+" : "−") + r.diem + "</b>" : "");
        return "<li>" + (ghi && r.diem ? '<button type="button" class="qhs-nqg" data-nqi="' + rules.indexOf(r) + '">' + x + "</button>" : x) + "</li>"; };
      var cg = rules.filter(function (r) { return r.cong; }), tr = rules.filter(function (r) { return !r.cong; });
      A.innerHTML = '<div class="qhs-nqh"><b>📜 Nội quy lớp</b><button id="qhsNQr" title="Đọc lại nội quy từ Google Sheet" aria-label="Đọc lại nội quy">↻</button><button id="qhsNQx" title="Ẩn nội quy" aria-label="Ẩn nội quy">✕</button></div>' +
        (ghi && rules.length ? '<p class="qhs-nqai">Bấm một mục để ghi điểm cho <b>' + esc(ai.join(", ")) + "</b></p>" : "") +
        (nqVua ? '<p class="qhs-nqok">' + esc(nqVua.txt) + ' <button type="button" id="qhsNQu">↩ Huỷ</button></p>' : "") +
        (cg.length ? '<div class="qhs-nqc cong"><h3>➕ Cộng điểm</h3><ul>' + cg.map(li).join("") + "</ul></div>" : "") +
        (tr.length ? '<div class="qhs-nqc tru"><h3>➖ Trừ điểm</h3><ul>' + tr.map(li).join("") + "</ul></div>" : "") +
        (!rules.length && !nqThieu && !nqMsg ? '<p class="qhs-nqm">' + (nqBusy ? "Đang đọc nội quy từ Sổ điểm Google…" : "Trang “Nội quy” trong Sổ điểm Google chưa có dòng nào.") + "</p>" : "") +
        (nqThieu ? '<p class="qhs-nqm">Sổ điểm Google chưa có trang “Nội quy”. Bấm nút dưới để tạo trang mẫu, rồi cô sửa nội dung, điểm trên Google Sheet.</p><button class="qhs-nqmau" id="qhsNQm">📄 Tạo trang Nội quy mẫu</button>' : "") +
        (nqMsg ? '<p class="qhs-nqm' + (nqLoi ? " loi" : "") + '">' + esc(nqMsg) + "</p>" : "");
      $("qhsNQr").onclick = function () { nqLoad(); };
      A.querySelectorAll("[data-nqi]").forEach(function (b) { b.onclick = function () { var r = rules[+b.dataset.nqi]; nqGhi(ai, r.cong ? r.diem : -r.diem, "Nội quy: " + r.nd); }; });
      if ($("qhsNQu")) $("qhsNQu").onclick = function () { var v = nqVua; nqVua = null; nqGhi(v.ai, -v.d, "Huỷ: " + v.ly, true); };
      $("qhsNQx").onclick = function () { nqSet(false); };
      if ($("qhsNQm")) $("qhsNQm").onclick = function () {
        this.disabled = true; nqMsg = "Đang tạo trang “Nội quy”…"; nqThieu = false; nqDraw();
        nqTaoMau().then(function () { nqLoad("Đã tạo trang “Nội quy” mẫu. Cô mở Sổ điểm Google để sửa, rồi bấm ↻."); }, function (e) { nqLoi = true; nqMsg = "Chưa tạo được trang: " + String(e && e.message || e && e.code || e); nqDraw(); });
      };
    }
    // ghi điểm nội quy cho bạn vừa được chọn (bạn cô bấm chọn, hoặc các bạn vừa quay trúng) vào Sổ điểm, như điểm trò chơi
    var nqVua = null, lopK = nqLop(key), NQ = o.noiQuy || null;
    function nqAi() { return chosen ? [chosen] : last.slice(); }
    function nqXong(ai, d, ly, huy) {
      nqLoi = false; nqMsg = "";
      nqVua = huy ? null : { ai: ai, d: d, ly: ly.replace(/^Nội quy: /, ""), txt: "✅ " + (d > 0 ? "+" : "−") + Math.abs(d) + " cho " + ai.join(", ") + " · " + ly.replace(/^Nội quy: /, "") };
      if (huy) nqMsg = "Đã huỷ lần ghi vừa rồi.";
      if (snd()) { if (d > 0) { beep(659, 0, 0.1); beep(880, 0.1, 0.18); } else beep(220, 0, 0.25); }
      nqDraw();
    }
    function nqGhi(ai, d, ly, huy) {
      if (NQ && NQ.ghi) {
        if (!d) return;
        nqMsg = "Đang ghi điểm…"; nqLoi = false; nqDraw();
        Promise.resolve(NQ.ghi(ai.slice(), d, ly.replace(/^Nội quy: /, ""), !!huy)).then(function (ok) {
          if (!cur || cur.veil !== veil) return;
          if (ok) nqXong(ai, d, ly, huy); else { nqLoi = true; nqMsg = "Chưa ghi được điểm, cô thử lại khi có mạng."; nqDraw(); }
        });
        return;
      }
      var so = nqSo(), rows = [];
      if (!so || !d) return;
      var hasRoster = so.cachedRoster && Object.keys(so.cachedRoster() || {}).length;
      ai.forEach(function (n) { var hs = so.findStudent ? so.findStudent(lopK, n) : null; if (!hs && !hasRoster) hs = { lop: lopK, ten: n }; if (hs) rows.push({ lop: hs.lop, ten: hs.ten, diem: d, ghiChu: ly }); });
      if (!rows.length) { nqLoi = true; nqMsg = "Không thấy " + ai.join(", ") + " trong danh sách lớp của Sổ điểm."; nqDraw(); return; }
      try { so.addPoints(rows); } catch (e) {}
      nqXong(ai, d, ly, huy);
    }
    function nqLoad(done) {
      nqBusy = true; nqLoi = false; nqMsg = ""; nqDraw();
      (NQ ? (NQ.tai ? Promise.resolve(NQ.tai()).then(function (x) { return x || {}; }, function (e) { return { loi: String(e && e.message || e) }; }) : Promise.resolve({})) : nqFetch()).then(function (r) {
        if (!cur || cur.veil !== veil) return;
        nqBusy = false; nqThieu = !!r.thieu; nqLoi = !!r.loi; nqMsg = r.loi ? "Chưa đọc được nội quy mới. " + r.loi : (done || "");
        nqDraw();
      });
    }
    function nqSet(on) { nqOn = on; var d = load(); d.nq = on; store(d); nqDraw(); if (!busy && !listOn) stage(); if (on) nqLoad(); }
    $("qhsNQb").onclick = function () { if (!busy) nqSet(!nqOn); };
    $("qhsX").onclick = close; $("qhsGo").onclick = go;
    veil.addEventListener("click", function (e) { if (e.target === veil && !busy) close(); });
    cur = { veil: veil, key: function (e) { if (e.key === "Escape" && !busy) close(); }, onClose: o.onClose };
    document.addEventListener("keydown", cur.key);
    nqDraw(); clampN(); sync(); stage(); if (nqOn) nqLoad(); setTimeout(function () { $("qhsGo").focus(); }, 30);
  }
  function close() {
    if (!cur) return; var c = cur; cur = null;
    document.removeEventListener("keydown", c.key); c.veil.remove(); renderTeam();
    if (c.onClose) try { c.onClose(); } catch (e) {}
  }
  /* ---------- khung "Đồng đội tốt" nổi trên màn hình ---------- */
  var TO = null, tEl = null, lastKey = null, tMsg = {}, tBusy = false;
  function getTeam() { var t = load().team; return t && t.key && t.names && t.names.length ? t : null; }
  function setTeam(t) { var d = load(); if (t) d.team = t; else delete d.team; store(d); tMsg = {}; renderTeam(); }
  function topts() { try { return TO ? TO() || {} : {}; } catch (e) { return {}; } }
  var TCSS = '#qhs-team{position:fixed;z-index:2147482000;right:16px;bottom:16px;width:min(330px,calc(100vw - 24px));background:#fffaf0;color:#1d1a14;border:3px solid #ffc83d;border-radius:18px;box-shadow:0 12px 30px rgba(0,0,0,.35);font-family:"Be Vietnam Pro",system-ui,sans-serif;color-scheme:light}' +
    '#qhs-team .qt-hd{display:flex;align-items:center;gap:6px;padding:8px 10px;background:#ffc83d;border-radius:14px 14px 0 0;cursor:move;touch-action:none;user-select:none}' +
    '#qhs-team .qt-hd b{flex:1;font:800 1.2rem "Baloo 2",system-ui,sans-serif}#qhs-team button{font:600 .95rem "Be Vietnam Pro",system-ui,sans-serif;border:2px solid #1d1a14;border-radius:10px;background:#fff;color:#1d1a14;min-height:40px;padding:0 10px;cursor:pointer;margin:0;box-shadow:none}' +
    '#qhs-team .qt-hd button{min-height:32px;min-width:32px;padding:0 6px;background:#fffaf0}#qhs-team .qt-bd{padding:10px;display:flex;flex-direction:column;gap:8px}#qhs-team.min .qt-bd{display:none}' +
    '#qhs-team ol{margin:0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:6px;max-height:40vh;overflow:auto}#qhs-team li{background:#fff;border:2px solid #e3d6b8;border-radius:999px;padding:3px 12px;font-weight:700;font-size:1.05rem}#qhs-team li.lead{border-color:#ff4f8b;background:#ffe3ee}#qhs-team li img{width:26px;height:26px;object-fit:contain;vertical-align:middle;margin:-4px 4px -2px -6px}#qhs-team .qt-msg.loi{color:#b42318}#qhs-team button:disabled{opacity:.55;cursor:default}' +
    '#qhs-team .qt-ok{background:#2fbf71;border-color:#2fbf71;color:#fff;font-size:1.1rem;min-height:48px}#qhs-team .qt-row{display:flex;gap:6px}#qhs-team .qt-row button{flex:1}#qhs-team .qt-msg{margin:0;font-size:.9rem;color:#0f7b55;font-weight:700;min-height:1.1em}#qhs-team .qt-note{margin:0;font-size:.85rem;color:#5c5240}' +
    '#qhs-team button:focus-visible{outline:3px solid #4cc3e6;outline-offset:2px}@keyframes qtPulse{0%{transform:scale(1)}40%{transform:scale(1.06)}100%{transform:scale(1)}}#qhs-team.pulse{animation:qtPulse .5s}';
  function renderTeam() {
    var t = getTeam(), o = topts(), k = o.key;
    if (!TO || !t || t.key !== k || (o.teamValid && !o.teamValid())) { if (tEl) { tEl.remove(); tEl = null; } return; }
    if (!document.getElementById("qhs-team-css")) { var st = document.createElement("style"); st.id = "qhs-team-css"; st.textContent = TCSS; document.head.appendChild(st); }
    var host = document.fullscreenElement || document.body;
    if (!tEl) {
      tEl = document.createElement("div"); tEl.id = "qhs-team"; tEl.setAttribute("role", "region"); tEl.setAttribute("aria-label", "Đồng đội tốt");
      var pos = load().teamPos; if (pos) { tEl.style.left = pos.x + "px"; tEl.style.top = pos.y + "px"; tEl.style.right = "auto"; tEl.style.bottom = "auto"; }
      if (load().teamMin) tEl.classList.add("min");
    }
    if (tEl.parentNode !== host) host.appendChild(tEl);
    var ghi = !!o.teamGhi && !o.onGroup, led = (!!o.ledger || ghi) && !o.onGroup, p = cfg().pts;
    var av = function (n) { var u = ""; if (o.avatar) try { u = o.avatar(n) || ""; } catch (e) {} return u ? '<img src="' + esc(u) + '" alt="">' : ""; };
    tEl.innerHTML = '<div class="qt-hd"><b>⭐ Đồng đội tốt</b><span>' + t.names.length + ' bạn</span><button data-a="min" aria-label="Thu nhỏ / mở rộng">' + (tEl.classList.contains("min") ? "▢" : "–") + '</button></div>' +
      '<div class="qt-bd"><ol>' + t.names.map(function (n, i) { return '<li' + (i ? "" : ' class="lead"') + ">" + av(n) + esc(n) + "</li>"; }).join("") + "</ol>" +
      (led ? '<button class="qt-ok" data-a="ok">✓ Trả lời đúng: cả nhóm +' + p + "</button>" : '<p class="qt-note">Trả lời đúng thì cả nhóm cùng được cộng điểm.</p>') +
      '<p class="qt-msg' + (tMsg.loi ? " loi" : "") + '" role="status">' + (tMsg.txt ? esc(tMsg.txt) : led && t.got ? "Mỗi bạn đã được +" + t.got + (ghi ? " ⭐ điểm tích luỹ" : " (ghi vào sổ khi kết thúc ván)") : "") + "</p>" +
      (o.teamKhac ? '<button data-a="khac" title="Không trả lời được, hoặc cộng / trừ theo nội quy lớp">⭐± Điểm khác (theo nội quy lớp)</button>' : "") +
      (ghi && t.lastPts ? '<button data-a="huy">↩ Huỷ lần cộng vừa rồi (−' + t.lastPts + ")</button>" : "") +
      '<div class="qt-row"><button data-a="doi">Đổi nhóm</button><button data-a="xoa">Xoá nhóm</button></div></div>';
    tEl.querySelector('[data-a="min"]').onclick = function () { tEl.classList.toggle("min"); var d = load(); d.teamMin = tEl.classList.contains("min"); store(d); renderTeam(); };
    var ok = tEl.querySelector('[data-a="ok"]');
    var tSnd = function () { var x = o.sound; return x === undefined ? true : typeof x === "function" ? x() !== false : x !== false; };
    if (ok && ghi) ok.onclick = function () {
      var T = getTeam(); if (!T || tBusy) return; var pts = cfg().pts; tBusy = true; ok.disabled = true; tMsg = { txt: "Đang ghi điểm…" }; renderTeam();
      Promise.resolve(o.teamGhi(T.names.slice(), pts, "Đồng đội tốt: cả nhóm trả lời đúng")).then(function (r) { return r; }, function () { return false; }).then(function (r) {
        tBusy = false; var T2 = getTeam();
        if (r && T2) { T2.got = (T2.got || 0) + pts; T2.lastPts = pts; var d = load(); d.team = T2; store(d); tMsg = {}; if (tSnd()) { beep(523, 0, 0.12); beep(659, 0.1, 0.12); beep(784, 0.2, 0.25); } }
        else tMsg = { txt: "Chưa ghi được điểm, cô thử lại khi có mạng.", loi: 1 };
        renderTeam(); if (r && tEl) { tEl.classList.remove("pulse"); void tEl.offsetWidth; tEl.classList.add("pulse"); }
      });
    };
    var kh = tEl.querySelector('[data-a="khac"]');
    if (kh) kh.onclick = function () { var T = getTeam(); if (T) try { o.teamKhac(T.names.slice()); } catch (e) {} };
    var hu = tEl.querySelector('[data-a="huy"]');
    if (hu) hu.onclick = function () {
      var T = getTeam(); if (!T || !T.lastPts || tBusy) return; var pts = T.lastPts; tBusy = true; hu.disabled = true;
      Promise.resolve(o.teamGhi(T.names.slice(), -pts, "Huỷ: Đồng đội tốt (cô bấm nhầm)")).then(function (r) { return r; }, function () { return false; }).then(function (r) {
        tBusy = false; var T2 = getTeam();
        if (r && T2) { T2.got = (T2.got || 0) - pts; delete T2.lastPts; var d = load(); d.team = T2; store(d); tMsg = { txt: "Đã huỷ lần cộng vừa rồi." }; }
        else tMsg = { txt: "Chưa huỷ được, cô thử lại khi có mạng.", loi: 1 };
        renderTeam();
      });
    };
    if (ok && !ghi) ok.onclick = function () {
      var T = getTeam(); if (!T) return; var pts = cfg().pts, L = ledger(T.key);
      T.names.forEach(function (n) { L[n] = (L[n] || 0) + pts; }); setLedger(T.key, L);
      T.got = (T.got || 0) + pts; var d = load(); d.team = T; store(d);
      var snd = o.sound === undefined ? true : typeof o.sound === "function" ? o.sound() !== false : o.sound !== false;
      if (snd) { beep(523, 0, 0.12); beep(659, 0.1, 0.12); beep(784, 0.2, 0.25); }
      renderTeam(); tEl.classList.remove("pulse"); void tEl.offsetWidth; tEl.classList.add("pulse");
    };
    tEl.querySelector('[data-a="doi"]').onclick = function () { var x = topts(); x.startList = true; open(x); };
    tEl.querySelector('[data-a="xoa"]').onclick = function () { var x = topts(); setTeam(null); if (x.onTeamClear) try { x.onTeamClear(); } catch (e) {} };
    var hd = tEl.querySelector(".qt-hd");
    hd.onpointerdown = function (e) {
      if (e.target.closest("button")) return;
      var r = tEl.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top; hd.setPointerCapture(e.pointerId);
      hd.onpointermove = function (ev) { var x = Math.max(0, Math.min(innerWidth - 60, ev.clientX - dx)), y = Math.max(0, Math.min(innerHeight - 40, ev.clientY - dy)); tEl.style.left = x + "px"; tEl.style.top = y + "px"; tEl.style.right = "auto"; tEl.style.bottom = "auto"; };
      hd.onpointerup = function () { hd.onpointermove = null; var r2 = tEl.getBoundingClientRect(), d = load(); d.teamPos = { x: Math.round(r2.left), y: Math.round(r2.top) }; store(d); };
    };
  }
  function setup(getOpts) {
    TO = getOpts; renderTeam();
    if (!setup.on) { setup.on = 1; setInterval(function () { var o = topts(), k = o.key + "|" + (o.teamValid ? !!o.teamValid() : 1); if (k !== lastKey) { lastKey = k; renderTeam(); } }, 1000); document.addEventListener("fullscreenchange", renderTeam); }
  }
  window.QuayHS = {
    ANH: ANH, open: open, close: close, hookSo: hookSo, ledger: ledger, setup: setup, team: getTeam, setTeam: setTeam,
    reset: function (key) { setCalled(key || "chung", []); },
    called: called,
    remaining: function (key, names) { var c = called(key); return uniq(names || []).filter(function (n) { return c.indexOf(n) < 0; }); }
  };
})();

/* QUAY-HS END */
