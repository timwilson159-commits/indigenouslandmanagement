/* Caring for Country: the ranger station, movement, code log, mission timer, hint and reveal rules, scenes and modals. */
(function () {
  const { el, sfx } = ER;
  const W = 320, H = 224, S = 3;
  const HINT_PENALTY = 180;   // seconds added per hint (3 minutes)
  const REVEAL_PENALTY = 600; // seconds added for revealing a station's answers (10 minutes)
  const REVEAL_AFTER = 300;   // seconds a student must have spent on a station before answers can be revealed (5 minutes)

  const canvas = document.getElementById('room');
  const ctx = canvas.getContext('2d');
  const roomView = document.getElementById('room-view');
  const puzzleView = document.getElementById('puzzle-view');
  const promptEl = document.getElementById('prompt');
  const notesList = document.getElementById('notes-list');
  const hudCodes = document.getElementById('hud-codes');
  const hudTime = document.getElementById('hud-time');
  const hudTimer = document.getElementById('hud-timer');

  const state = {
    solved: [],
    timerOn: false,
    startTime: 0,
    elapsed: 0,
    penalty: 0,
    hintsUsed: 0,
    revealsUsed: 0,
    revealed: {},
    timeIn: {},
    escaped: false,
    current: null,
    cleanup: null,
  };

  // ---------- Modals ----------
  ER.modal = function ({ title, content, buttons = [], className = '', dismissable = true }) {
    const root = document.getElementById('modal-root');
    const box = el('div', { class: 'modal ' + className, role: 'dialog', 'aria-modal': 'true' });
    const overlay = el('div', { class: 'overlay' }, box);
    const opener = document.activeElement;
    let closed = false;
    // Esc closes only the top-most popup; Tab stays inside it
    const onKey = (e) => {
      if (closed || root.lastElementChild !== overlay) return;
      if (e.key === 'Escape' && dismissable) { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') {
        const f = [...box.querySelectorAll('button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')].filter((n) => !n.disabled && n.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], lastEl = f[f.length - 1];
        if (!box.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
        else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
      }
    };
    const close = () => {
      if (closed) return;
      closed = true;
      document.removeEventListener('keydown', onKey);
      overlay.classList.add('closing');
      setTimeout(() => overlay.remove(), 180);
      if (opener && opener !== document.body && document.contains(opener) && !opener.disabled) { try { opener.focus(); } catch (e) { /* ignore */ } }
    };
    if (title) box.append(el('h2', { class: 'modal-title' }, title));
    if (content) box.append(content.nodeType ? content : el('div', { html: content }));
    const row = el('div', { class: 'modal-buttons' });
    buttons.forEach((b) =>
      row.append(el('button', {
        class: 'btn ' + (b.class || ''),
        onclick: () => { if (b.close !== false) close(); if (b.onClick) b.onClick(); },
      }, b.label))
    );
    if (buttons.length) box.append(row);
    if (dismissable) overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay) close(); });
    document.addEventListener('keydown', onKey);
    root.append(overlay);
    setTimeout(() => { const b = row.querySelector('button'); if (b) b.focus(); }, 60);
    return { close, box };
  };
  const modalOpen = () => !!document.querySelector('#modal-root .overlay:not(.closing)');

  // ---------- Layout of the station ----------
  const STATIONS = {
    burn: { x: 48, y: 34, front: [64, 78] },
    seed: { x: 256, y: 34, front: [272, 78] },
    harvest: { x: 18, y: 92, front: [34, 138] },
    fish: { x: 270, y: 92, front: [286, 138] },
    season: { x: 60, y: 150, front: [76, 196] },
    farm: { x: 228, y: 150, front: [244, 196] },
  };
  const DOOR = { x: 136, y: 2, w: 48, h: 30, front: [160, 46] };
  const CONSOLE = { x: 140, y: 96, w: 40, h: 30, front: [160, 140] };
  const DECOR = [
    { type: 'crate', x: 20, y: 184, w: 26, h: 22 },
    { type: 'locker', x: 278, y: 180, w: 24, h: 26 },
    { type: 'lamp', x: 122, y: 36, w: 12, h: 14 },
    { type: 'lamp', x: 186, y: 36, w: 12, h: 14 },
  ];
  const SOLIDS = [
    ...Object.values(STATIONS).map((s) => ({ x: s.x, y: s.y, w: 32, h: 32 })),
    { x: CONSOLE.x, y: CONSOLE.y, w: CONSOLE.w, h: CONSOLE.h },
    ...DECOR,
  ];

  const player = { x: 160, y: 150, dir: 'down', moving: false, anim: 0, target: null, queue: [], pendingOpen: null, stepT: 0 };

  function blocked(x, y) {
    const l = x - 5, r = x + 5, t = y - 6, b = y;
    if (l < 16 || r > 304 || t < 34 || b > 206) return true;
    for (const s of SOLIDS) {
      if (r > s.x && l < s.x + s.w && b > s.y && t < s.y + s.h) return true;
    }
    return false;
  }

  // Click-to-walk: a small grid search so the player walks AROUND the field guide and stations instead of getting stuck on them.
  const CELL = 4;
  // blocked with a little margin, so waypoints never sit exactly on an edge
  const blockedM = (x, y) => blocked(x, y) || blocked(x + 2, y + 2) || blocked(x - 2, y - 2) || blocked(x + 2, y - 2) || blocked(x - 2, y + 2);
  function findPath(sx, sy, gx, gy) {
    const cols = Math.ceil(W / CELL), rows = Math.ceil(H / CELL);
    const key = (c, r) => r * cols + c;
    const sc = Math.round(sx / CELL), sr = Math.round(sy / CELL);
    const free = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && !blockedM(c * CELL, r * CELL);
    const prev = new Map([[key(sc, sr), -1]]);
    const q = [[sc, sr]];
    let best = [sc, sr], bd = Infinity;
    for (let i = 0; i < q.length; i++) {
      const [c, r] = q[i];
      const d = Math.hypot(c * CELL - gx, r * CELL - gy);
      if (d < bd) { bd = d; best = [c, r]; }
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nc = c + dc, nr = r + dr, k = key(nc, nr);
        if (prev.has(k) || !free(nc, nr)) continue;
        if (dc && dr && (!free(c + dc, r) || !free(c, r + dr))) continue;
        prev.set(k, key(c, r));
        q.push([nc, nr]);
      }
    }
    const pts = [];
    for (let k = key(best[0], best[1]); k !== -1; k = prev.get(k)) pts.push([(k % cols) * CELL, Math.floor(k / cols) * CELL]);
    pts.reverse();
    if (bd < CELL) pts.push([gx, gy]); // the exact spot is reachable
    // straighten: drop waypoints that can be skipped in a clear line
    const clear = (a, b) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
      for (let i = 1; i <= n; i++) if (blockedM(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false;
      return true;
    };
    const out = [];
    let cur = [sx, sy], i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !clear(cur, pts[j])) j--;
      cur = pts[j]; out.push(cur); i = j + 1;
    }
    return out;
  }
  function walkTo(x, y, pend) {
    const path = findPath(player.x, player.y, x, y);
    player.queue = path.slice(1);
    player.target = path.length ? path[0] : null;
    player.pendingOpen = pend || null;
  }

  function rectDist(px, py, s, w = 32, h = 32) {
    const cx = Math.max(s.x, Math.min(px, s.x + w));
    const cy = Math.max(s.y, Math.min(py, s.y + h));
    return Math.hypot(px - cx, py - cy);
  }

  function nearest() {
    let best = null, bd = 1e9;
    for (const id in STATIONS) {
      const d = rectDist(player.x, player.y - 3, STATIONS[id]);
      if (d < 14 && d < bd) { bd = d; best = id; }
    }
    const dc = rectDist(player.x, player.y - 3, CONSOLE, CONSOLE.w, CONSOLE.h);
    if (dc < 14 && dc < bd) { bd = dc; best = 'console'; }
    const dd = Math.hypot(player.x - DOOR.front[0], player.y - DOOR.front[1]);
    if (dd < 18 && dd < bd) best = 'door';
    return best;
  }

  // ---------- Sprites ----------
  const PAL = { k: '#1a120b', h: '#7a5a34', o: '#c9722d', m: '#e8b98a', w: '#ffffff', s: '#e8b98a', y: '#6f9e45', Y: '#4f7a2e', b: '#6b5a3a', g: '#c9b27a', c: '#f2b632' };
  const TOP_DOWN = ['...kkkkkk...', '..khhhhhhk..', '.khhhhhhhhk.', '.kommmmmmok.', '.kmwmmmmwmk.', '.kssssssssk.', '..kssoossk..', '..kyyyyyyk..', '.kyycyycyyk.', 'kyyyyyyyyyyk', 'ksyyyYYyyysk', '.kkyyyyyykk.'];
  const TOP_UP = ['...kkkkkk...', '..khhhhhhk..', '.khhhhhhhhk.', '.kohhhhhhok.', '.khhhhhhhhk.', '.khhhhhhhhk.', '..kkhhhhkk..', '..kyggggyk..', '.kyyggggyyk.', 'kyyyggggyyyk', 'ksyyggggyysk', '.kkyyyyyykk.'];
  const TOP_SIDE = ['...kkkkkk...', '..khhhhhhk..', '.khhhhhhhhk.', '.khhoommmmk.', '.khhhsmwmmk.', '.khhssssssk.', '..khsssssok.', '..kkyyyyyk..', '..gkyycyyk..', '..gkyyysyk..', '..gkyyysyk..', '...kyyyyyk..'];
  const LEGS_A = ['..kbbkkbbk..', '..kbbkkbbk..', '.kbbbkkbbbk.', '.kkkkkkkkkk.'];
  const LEGS_B = ['..kbbkkbbk..', '..kbbkkbbk..', '.kbbbk.kbbk.', '.kkkkk.kkk..'];
  const SIDE_A = ['...kbbbbk...', '...kbbbbk...', '...kbbbbk...', '...kkkkkkk..'];
  const SIDE_B = ['...kbbbbk...', '..kbbkkbbk..', '.kbbk..kbbk.', '.kkk....kkk.'];
  const mirror = (rows) => rows.map((r) => r.split('').reverse().join(''));

  function makeSprite(rows) {
    const c = document.createElement('canvas');
    c.width = 12; c.height = 16;
    const x = c.getContext('2d');
    rows.forEach((r, j) => {
      for (let i = 0; i < 12; i++) {
        const ch = r[i];
        if (ch && ch !== '.') { x.fillStyle = PAL[ch]; x.fillRect(i, j, 1, 1); }
      }
    });
    return c;
  }
  const SPR = {
    down: [makeSprite([...TOP_DOWN, ...LEGS_A]), makeSprite([...TOP_DOWN, ...LEGS_B]), makeSprite([...TOP_DOWN, ...LEGS_A]), makeSprite([...TOP_DOWN, ...mirror(LEGS_B)])],
    up: [makeSprite([...TOP_UP, ...LEGS_A]), makeSprite([...TOP_UP, ...LEGS_B]), makeSprite([...TOP_UP, ...LEGS_A]), makeSprite([...TOP_UP, ...mirror(LEGS_B)])],
    right: [makeSprite([...TOP_SIDE, ...SIDE_A]), makeSprite([...TOP_SIDE, ...SIDE_B])],
    left: [makeSprite(mirror([...TOP_SIDE, ...SIDE_A])), makeSprite(mirror([...TOP_SIDE, ...SIDE_B]))],
  };

  // ---------- Drawing ----------
  const px = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const circle = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };

  function drawFloor(t) {
    px(16, 32, 288, 176, '#3b2a1b');
    for (let ty = 2; ty < 13; ty++) {
      for (let tx = 1; tx < 19; tx++) {
        px(tx * 16, ty * 16, 15, 15, (tx + ty) % 2 ? '#4a3724' : '#42301f');
      }
    }
    ctx.strokeStyle = 'rgba(255,194,51,0.14)';
    ctx.lineWidth = 0.5;
    for (let tx = 1; tx <= 19; tx++) { ctx.beginPath(); ctx.moveTo(tx * 16, 32); ctx.lineTo(tx * 16, 208); ctx.stroke(); }
    for (let ty = 2; ty <= 13; ty++) { ctx.beginPath(); ctx.moveTo(16, ty * 16); ctx.lineTo(304, ty * 16); ctx.stroke(); }
    for (let i = 0; i < 7; i++) {
      const a = 0.25 + 0.25 * Math.sin(t * 3 - i * 0.6);
      px(154, 40 + i * 8, 12, 3, `rgba(255,194,51,${a})`);
    }
    [[40, 116], [268, 118], [100, 150]].forEach(([x, y]) => {
      px(x, y, 18, 9, '#2b3a1a');
      for (let i = 0; i < 4; i++) px(x + 2 + i * 4, y + 2, 2, 5, '#4f6a2f');
    });
  }

  function drawWalls(t) {
    px(0, 0, W, 32, '#2a1d14');
    px(0, 26, W, 6, '#1a120b');
    for (let x = 0; x < W; x += 32) { px(x, 0, 1, 26, '#3a2a1c'); circle(x + 4, 4, 1, '#5a4228'); circle(x + 28, 4, 1, '#5a4228'); }
    px(0, 32, 16, 176, '#33241a');
    px(304, 32, 16, 176, '#33241a');
    px(0, 208, W, 16, '#1a120b');
    px(6, 32, 4, 176, '#ffc233');
    px(310, 32, 4, 176, '#7fd45a');
    for (let y = 48; y < 208; y += 40) { px(4, y, 8, 3, '#b8860b'); px(308, y, 8, 3, '#2f7d32'); }
    for (let x = 0; x < W; x += 16) px(x, 212, 8, 3, '#4f6a2f');

    // bush windows: hills, sun and drifting smoke
    [[64, 14, 0], [256, 14, 40]].forEach(([cx, cy, off]) => {
      circle(cx, cy, 11, '#5a4228');
      circle(cx, cy, 9, '#7a5a38');
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, 9, 0, Math.PI * 2); ctx.clip();
      px(cx - 10, cy - 10, 20, 20, '#f6c26b');
      px(cx - 10, cy - 10, 20, 9, '#f08a3c');
      circle(cx + 3, cy - 1, 4, '#ffe9a8');
      ctx.fillStyle = '#4a6b2a'; ctx.beginPath(); ctx.moveTo(cx - 10, cy + 10); ctx.lineTo(cx - 5, cy + 2); ctx.lineTo(cx + 1, cy + 6); ctx.lineTo(cx + 6, cy + 1); ctx.lineTo(cx + 10, cy + 10); ctx.fill();
      for (let i = 0; i < 3; i++) circle(cx - 6 + ((t * 2 + i * 7 + off) % 20), cy - 3 + Math.sin(t + i) * 2, 2.5, 'rgba(120,100,90,0.45)');
      ctx.restore();
      circle(cx - 3, cy - 4, 2, 'rgba(255,255,255,0.25)');
    });

    // ranger gate: timber frame and slats, a lock that glows green once every code is found
    px(DOOR.x, DOOR.y, DOOR.w, DOOR.h, '#2b1d12');
    px(DOOR.x + 2, DOOR.y + 2, DOOR.w - 4, DOOR.h - 4, '#7a5a34');
    for (let i = 0; i < 6; i++) { px(DOOR.x + 3 + i * 7, DOOR.y + 3, 6, DOOR.h - 5, i % 2 ? '#8a6a3e' : '#6b4a2a'); px(DOOR.x + 3 + i * 7, DOOR.y + 3, 1, DOOR.h - 5, '#4b3220'); }
    px(DOOR.x + 2, DOOR.y + 8, DOOR.w - 4, 3, '#3b2a1b');
    px(DOOR.x + 2, DOOR.y + 20, DOOR.w - 4, 3, '#3b2a1b');
    const all = state.solved.length === ER.puzzles.length;
    const pulse = all ? 0.5 + 0.5 * Math.sin(t * 5) : 0;
    if (all) circle(160, 17, 9 + pulse * 2, `rgba(127,212,90,${0.25 + pulse * 0.25})`);
    px(156, 11, 8, 3, all ? '#7fd45a' : '#9aa7a0');
    px(155, 14, 10, 8, all ? '#2f7d32' : '#c9a15a');
    px(155, 14, 10, 1, all ? '#7fd45a' : '#e8c880');
    px(159, 17, 2, 3, '#0b0b0b');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 5px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GATE', 160, 31.5);

    const n = ER.puzzles.length;
    const lx = [92, 102, 112, 208, 218, 228].slice(0, n);
    lx.forEach((x, i) => {
      const on = i < state.solved.length;
      if (on) circle(x, 12, 4, 'rgba(255,194,51,0.35)');
      circle(x, 12, 2.6, on ? '#ffc233' : '#6a5238');
      circle(x - 0.8, 11.2, 0.8, 'rgba(255,255,255,0.7)');
    });
  }

  function drawConsole(t) {
    const { x, y, w, h } = CONSOLE;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x + 2, y + h - 3, w - 4, 5);
    px(x, y + 8, w, h - 8, '#5b4128');
    px(x, y + 8, w, 2, '#7a5a38');
    px(x + 3, y + 12, w - 6, h - 16, '#2b1d12');
    const cx = x + w / 2, cy = y + 6;
    ctx.strokeStyle = `rgba(255,194,51,${0.5 + 0.2 * Math.sin(t * 2)})`;
    ctx.lineWidth = 0.8;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 10 - i * 2, 4 + i, t * 0.6 + i, 0, Math.PI * 2);
      ctx.stroke();
    }
    circle(cx, cy, 2.5, '#ffe08a');
    ctx.fillStyle = '#ffc233';
    ctx.font = 'bold 5px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FIELD GUIDE', cx, y + h - 4);
    px(x + 5, y + h - 12, 6, 3, '#ff6b4a');
    px(x + w - 11, y + h - 12, 6, 3, '#7fd45a');
  }

  function drawDecor(d, t) {
    if (d.type === 'crate') {
      px(d.x, d.y + 6, d.w, d.h - 6, '#4f6a2f');
      px(d.x, d.y + 6, d.w, 2, '#7a5a38');
      px(d.x + 2, d.y + 10, d.w - 4, 1, '#2b1d12');
      px(d.x + 4, d.y, 14, 8, '#ffc233');
      px(d.x + 6, d.y + 2, 10, 4, '#2b1d12');
    } else if (d.type === 'locker') {
      px(d.x, d.y, d.w, d.h, '#4a3321');
      px(d.x + d.w / 2, d.y, 1, d.h, '#2b3a1a');
      for (let i = 0; i < 3; i++) { px(d.x + 3, d.y + 4 + i * 3, 7, 1, '#7a5a38'); px(d.x + 14, d.y + 4 + i * 3, 7, 1, '#7a5a38'); }
      px(d.x + 9, d.y + 15, 2, 3, '#ffc233');
      px(d.x + 14, d.y + 15, 2, 3, '#ffc233');
    } else if (d.type === 'lamp') {
      px(d.x + 4, d.y, 4, 10, '#4b3826');
      px(d.x + 1, d.y + 9, 10, 4, '#2b3a1a');
      const glow = 0.35 + 0.2 * Math.sin(t * 2 + d.x);
      ctx.fillStyle = `rgba(255,194,51,${glow})`;
      ctx.beginPath(); ctx.moveTo(d.x + 1, d.y + 13); ctx.lineTo(d.x + 11, d.y + 13); ctx.lineTo(d.x + 15, d.y + 26); ctx.lineTo(d.x - 3, d.y + 26); ctx.fill();
      px(d.x + 2, d.y + 11, 8, 2, '#ffe08a');
    }
  }

  const screen = (x, y, w, h, bg) => { px(x, y, w, h, '#0b1020'); px(x + 1, y + 1, w - 2, h - 2, bg || '#07213a'); };
  const base = (x, y) => { px(x + 1, y + 10, 30, 20, '#5a4028'); px(x + 1, y + 10, 30, 2, '#7a5a38'); };

  const STATION_ART = {
    burn(x, y, t) {
      px(x + 1, y + 20, 30, 10, '#5a4028'); px(x + 1, y + 20, 30, 2, '#7a5a38');
      px(x + 6, y + 22, 20, 3, '#3b2a1b'); px(x + 8, y + 19, 16, 3, '#6b4a2a');
      const f = Math.sin(t * 9);
      ctx.fillStyle = '#e2672c'; ctx.beginPath(); ctx.moveTo(x + 9, y + 21); ctx.lineTo(x + 16, y + 4 + f * 1.5); ctx.lineTo(x + 23, y + 21); ctx.fill();
      ctx.fillStyle = '#ffc233'; ctx.beginPath(); ctx.moveTo(x + 12, y + 21); ctx.lineTo(x + 16, y + 10 - f); ctx.lineTo(x + 20, y + 21); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.moveTo(x + 14, y + 21); ctx.lineTo(x + 16, y + 15); ctx.lineTo(x + 18, y + 21); ctx.fill();
      px(x + 27, y + 12, 1, 12, '#7a5a34'); circle(x + 27, y + 11, 1.5, f > 0 ? '#ffc233' : '#e2672c');
      for (let i = 0; i < 3; i++) circle(x + 10 + ((t * 6 + i * 9) % 14), y + 3 - ((t * 8 + i * 5) % 6), 0.8, 'rgba(255,200,80,0.8)');
    },
    seed(x, y, t) {
      px(x + 1, y + 18, 30, 12, '#4a3321'); px(x + 1, y + 18, 30, 2, '#6b4a2a');
      [[5, 0], [12, 1], [19, 2], [26, 3]].forEach(([dx, k]) => {
        const h = 3 + ((Math.floor(t * 1.2) + k) % 4) * 2.4;
        px(x + dx, y + 24 - h, 1, h, '#5fbf4a');
        circle(x + dx - 1.5, y + 24 - h, 2, '#7fd45a'); circle(x + dx + 2.5, y + 24 - h + 1, 2, '#5fbf4a');
      });
      px(x + 2, y + 25, 28, 2, '#2e2012');
      circle(x + 28, y + 6, 3, '#9aa7a0'); circle(x + 25, y + 4, 3.5, '#b8c2bc');
    },
    harvest(x, y, t) {
      px(x + 1, y + 20, 30, 10, '#6b5a2a'); px(x + 1, y + 20, 30, 2, '#8a7236');
      ctx.fillStyle = '#c9a15a'; ctx.beginPath(); ctx.moveTo(x + 5, y + 14); ctx.lineTo(x + 21, y + 14); ctx.lineTo(x + 19, y + 26); ctx.lineTo(x + 7, y + 26); ctx.fill();
      for (let i = 0; i < 4; i++) px(x + 6 + i * 4, y + 15, 1, 11, '#a98040');
      px(x + 5, y + 14, 16, 2, '#a98040');
      circle(x + 10, y + 12, 2.6, '#d98a3a'); circle(x + 15, y + 11, 2.6, '#c97a2a'); circle(x + 18, y + 13, 2.2, '#e0a050');
      px(x + 24, y + 6, 2, 22, '#7a5a34'); px(x + 23, y + 4, 4, 3, '#4f7a2e');
      for (let i = 0; i < 3; i++) circle(x + 6 + i * 4, y + 8 - (Math.sin(t * 2 + i) > 0.5 ? 1 : 0), 1.8, '#7fd45a');
    },
    fish(x, y, t) {
      px(x + 1, y + 4, 30, 26, '#2f6fa8'); px(x + 1, y + 4, 30, 2, '#5fa0d8');
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.7;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + 3, y + 9 + i * 7); for (let k = 0; k < 26; k++) ctx.lineTo(x + 3 + k, y + 9 + i * 7 + Math.sin(k * 0.6 + t * 3 + i) * 1.2); ctx.stroke(); }
      [[6, 8], [9, 12], [12, 16], [20, 16], [23, 12], [26, 8]].forEach(([dx, dy]) => { circle(x + dx, y + dy + 4, 2.6, '#9aa4a8'); circle(x + dx - 0.6, y + dy + 3.4, 1.2, '#c4ccd0'); });
      const fx = x + 6 + ((t * 5) % 20);
      px(fx, y + 21, 5, 2, '#ffc233'); px(fx - 2, y + 21, 2, 2, '#ffc233');
    },
    season(x, y, t) {
      px(x + 1, y + 20, 30, 10, '#5a4028'); px(x + 1, y + 20, 30, 2, '#7a5a38');
      const cx = x + 16, cy = y + 13;
      ['#7fd45a', '#f2b632', '#e2672c', '#4aa3d8'].forEach((c, i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 11, i * Math.PI / 2, (i + 1) * Math.PI / 2); ctx.fill(); });
      circle(cx, cy, 3, '#2b1d12');
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(t * 0.8) * 9, cy + Math.sin(t * 0.8) * 9); ctx.stroke();
      circle(cx, cy, 1.3, '#ffffff');
    },
    farm(x, y, t) {
      px(x + 1, y + 14, 30, 16, '#6f9e45'); px(x + 1, y + 14, 30, 2, '#8cc060');
      for (let i = 0; i < 5; i++) px(x + 2 + i * 6, y + 18, 3, 11, i % 2 ? '#8a7236' : '#5a8a35');
      px(x + 6, y + 8, 12, 8, '#d94a2b'); px(x + 11, y + 4, 6, 5, '#c0e4ff'); px(x + 4, y + 13, 8, 8, '#2b1d12'); circle(x + 8, y + 17, 4, '#2b1d12'); circle(x + 8, y + 17, 1.5, '#9a8060');
      circle(x + 20, y + 19, 2.5, '#2b1d12'); px(x + 17, y + 14, 8, 2, '#9a8060');
      if (Math.sin(t * 6) > 0.4) circle(x + 5, y + 5, 1.5, 'rgba(180,180,180,0.7)');
    },
  };

  function drawStation(id, s, t, isNear) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(s.x + 2, s.y + 29, 28, 4);
    STATION_ART[id](s.x, s.y, t);
    if (isNear) {
      ctx.strokeStyle = `rgba(255,194,51,${0.6 + 0.4 * Math.sin(t * 8)})`;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(s.x - 1, s.y - 1, 34, 34);
    }
  }

  function drawIcons(t, near) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ER.puzzles.forEach((def, i) => {
      const s = STATIONS[def.id];
      if (!s) return;
      const bob = Math.sin(t * 2.4 + i) * 1.5;
      const cx = s.x + 16, cy = s.y - 5 + bob;
      const solved = state.solved.includes(def.id);
      circle(cx, cy, 6.5, solved ? '#7fd45a' : near === def.id ? '#ffc233' : '#e8eefc');
      ctx.strokeStyle = '#0b1020'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, Math.PI * 2); ctx.stroke();
      ctx.font = '7px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
      ctx.fillStyle = '#000';
      ctx.fillText(solved ? '✅' : def.icon, cx, cy + 0.5);
    });
    const cbob = Math.sin(t * 2) * 1.2;
    const ccx = CONSOLE.x + CONSOLE.w / 2, ccy = CONSOLE.y - 6 + cbob;
    circle(ccx, ccy, 6.5, near === 'console' ? '#ffc233' : '#e8eefc');
    ctx.strokeStyle = '#0b1020'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.arc(ccx, ccy, 6.5, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '7px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    ctx.fillStyle = '#000';
    ctx.fillText('📖', ccx, ccy + 0.5);
    ctx.textBaseline = 'alphabetic';
  }

  function drawPlayer() {
    const p = player;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 5, 2, 0, 0, Math.PI * 2); ctx.fill();
    const frames = SPR[p.dir];
    const f = p.moving ? Math.floor(p.anim * 8) % frames.length : 0;
    ctx.drawImage(frames[f], Math.round(p.x - 6), Math.round(p.y - 16));
  }

  function draw(t) {
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const near = nearest();
    drawFloor(t);
    drawWalls(t);
    const ents = [];
    Object.entries(STATIONS).forEach(([id, s]) => ents.push({ y: s.y + 32, fn: () => drawStation(id, s, t, near === id) }));
    DECOR.forEach((d) => ents.push({ y: d.y + d.h, fn: () => drawDecor(d, t) }));
    ents.push({ y: CONSOLE.y + CONSOLE.h, fn: () => drawConsole(t) });
    ents.push({ y: player.y, fn: drawPlayer });
    ents.sort((a, b) => a.y - b.y).forEach((e) => e.fn());
    if (near === 'console') {
      ctx.strokeStyle = `rgba(255,194,51,${0.6 + 0.4 * Math.sin(t * 8)})`;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(CONSOLE.x - 1, CONSOLE.y - 1, CONSOLE.w + 2, CONSOLE.h + 2);
    }
    if (near === 'door') {
      ctx.strokeStyle = `rgba(255,255,255,${0.6 + 0.4 * Math.sin(t * 8)})`;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(DOOR.x - 1, DOOR.y - 1, DOOR.w + 2, DOOR.h + 2);
    }
    drawIcons(t, near);
    updatePrompt(near);
  }

  // ---------- Prompt ----------
  let lastPrompt = undefined;
  function updatePrompt(near) {
    if (near === lastPrompt) return;
    lastPrompt = near;
    promptEl.innerHTML = '';
    if (!near) { promptEl.hidden = true; return; }
    let icon = '📖', title = 'Handbook console';
    if (near !== 'console') {
      const def = near === 'door' ? ER.door : ER.get(near);
      icon = def.icon;
      title = (state.solved.includes(near) ? 'Replay ' : 'Open ') + def.title;
    }
    promptEl.append(
      el('button', { class: 'btn btn-sun prompt-btn', onclick: () => openScene(near) },
        el('span', { class: 'prompt-icon' }, icon),
        el('span', {}, title),
        el('kbd', {}, 'E'))
    );
    promptEl.hidden = false;
  }

  // ---------- Input ----------
  const held = new Set();
  const roomActive = () => !roomView.hidden && !modalOpen();
  const isTyping = (e) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;

  window.addEventListener('keydown', (e) => {
    if (!roomActive() || isTyping(e)) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) {
      held.add(k);
      player.target = null;
      player.queue = [];
      player.pendingOpen = null;
      e.preventDefault();
    } else if (k === 'e' || ((k === ' ' || k === 'enter') && (e.target === document.body || e.target === canvas))) {
      const n = nearest();
      if (n) { e.preventDefault(); openScene(n); }
    }
  });
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointerdown', (e) => {
    if (!roomActive()) return;
    sfx.unlock();
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    for (const id in STATIONS) {
      const s = STATIONS[id];
      if (x >= s.x - 2 && x <= s.x + 34 && y >= s.y - 14 && y <= s.y + 34) {
        if (nearest() === id) { openScene(id); return; }
        walkTo(s.front[0], s.front[1], id);
        return;
      }
    }
    if (x >= CONSOLE.x - 2 && x <= CONSOLE.x + CONSOLE.w + 2 && y >= CONSOLE.y - 14 && y <= CONSOLE.y + CONSOLE.h + 2) {
      if (nearest() === 'console') { openScene('console'); return; }
      walkTo(CONSOLE.front[0], CONSOLE.front[1], 'console');
      return;
    }
    if (x >= DOOR.x && x <= DOOR.x + DOOR.w && y <= DOOR.y + DOOR.h + 6) {
      if (nearest() === 'door') { openScene('door'); return; }
      walkTo(DOOR.front[0], DOOR.front[1], 'door');
      return;
    }
    walkTo(x, y, null);
  });

  // ---------- Update loop ----------
  function update(dt) {
    let vx = 0, vy = 0;
    if (held.has('arrowleft') || held.has('a')) vx -= 1;
    if (held.has('arrowright') || held.has('d')) vx += 1;
    if (held.has('arrowup') || held.has('w')) vy -= 1;
    if (held.has('arrowdown') || held.has('s')) vy += 1;
    const speed = 68;
    let arrived = false;
    if (!vx && !vy && player.target) {
      const dx = player.target[0] - player.x, dy = player.target[1] - player.y;
      const d = Math.hypot(dx, dy);
      if (d < 1.5) {
        if (player.queue && player.queue.length) { player.target = player.queue.shift(); return; }
        arrived = true;
      }
      else { vx = dx / d; vy = dy / d; }
      if (d < speed * dt) { vx *= d / (speed * dt); vy *= d / (speed * dt); }
    } else if (vx && vy) { vx *= 0.7071; vy *= 0.7071; }

    let moved = false;
    if (vx || vy) {
      const mx = vx * speed * dt, my = vy * speed * dt;
      if (mx && !blocked(player.x + mx, player.y)) { player.x += mx; moved = true; }
      if (my && !blocked(player.x, player.y + my)) { player.y += my; moved = true; }
      if (Math.abs(vx) > Math.abs(vy)) player.dir = vx > 0 ? 'right' : 'left';
      else player.dir = vy > 0 ? 'down' : 'up';
      if (!moved && player.target) { player.queue = []; arrived = true; }
    }
    player.moving = moved;
    if (moved) {
      player.anim += dt;
      player.stepT += dt;
      if (player.stepT > 0.28) { player.stepT = 0; sfx.step(); }
    }
    if (arrived) {
      const pend = player.pendingOpen;
      player.target = null;
      player.queue = [];
      player.pendingOpen = null;
      if (pend && nearest() === pend) openScene(pend);
    }
  }

  const fmtTime = (s) => {
    s = Math.max(0, Math.floor(s));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  };

  let last = performance.now();
  let revealTick = null; // set by an open scene, refreshes the reveal button countdown
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!roomView.hidden) {
      if (!modalOpen()) update(dt);
      draw(now / 1000);
    }
    requestAnimationFrame(frame);
  }

  // The mission clock and the per-station stopwatch run on a plain interval (not the draw loop),
  // so they keep correct time whatever the frame rate.
  // performance.now() is monotonic, so changing the computer's clock cannot speed up, slow down or rewind the timer.
  const nowS = () => performance.now() / 1000;
  let lastTick = nowS();
  setInterval(() => {
    const now = nowS();
    const dt = Math.max(0, Math.min(2, now - lastTick));
    lastTick = now;
    if (state.timerOn) {
      state.elapsed = now - state.startTime;
      const txt = fmtTime(state.elapsed + state.penalty);
      if (hudTime.textContent !== txt) hudTime.textContent = txt;
      // time spent on this station counts towards unlocking the answer reveal
      if (state.current && document.visibilityState === 'visible') {
        state.timeIn[state.current] = (state.timeIn[state.current] || 0) + dt;
        if (revealTick) revealTick();
      }
    }
  }, 250);

  // ---------- Code log ----------
  function renderNotes(newId) {
    notesList.innerHTML = '';
    ER.puzzles.forEach((def) => {
      const solved = state.solved.includes(def.id);
      notesList.append(el('li', { class: 'note' + (solved ? ' solved' : '') + (def.id === newId ? ' new' : '') },
        el('span', { class: 'note-icon' }, def.icon),
        el('div', { class: 'note-text' },
          el('b', {}, def.title),
          solved ? null : el('span', { class: 'note-missing' }, 'Code not found yet')),
        solved ? ER.codeTile(def.code) : el('span', { class: 'code-tiles empty' }, el('span', { class: 'tile' }, '?'), el('span', { class: 'tile' }, '?'))));
    });
    hudCodes.textContent = `${state.solved.length} / ${ER.puzzles.length}`;
  }

  function penaltyFlash(text) {
    hudTimer.classList.remove('penalty');
    void hudTimer.offsetWidth;
    hudTimer.classList.add('penalty');
    const pop = el('div', { class: 'penalty-pop' }, text);
    document.body.append(pop);
    setTimeout(() => pop.remove(), 2600);
  }

  // ---------- Scenes ----------
  function openScene(id) {
    if (modalOpen()) return;
    if (id === 'console') {
      sfx.open();
      ER.modal({
        title: '📖 Field guide',
        content: el('div', {},
          el('p', {}, 'The ranger station\'s field guide. Open either page as often as you like. Reading it is free: hints and revealed answers are what cost you time.'),
          el('div', { class: 'row-center' },
            el('button', { class: 'btn btn-aqua btn-big', onclick: () => ER.reference.handbook() }, '📖 Country handbook'),
            el('button', { class: 'btn btn-sun btn-big', onclick: () => ER.reference.science() }, '🌏 About this room'))),
        className: 'ref-modal',
        buttons: [{ label: 'Close', class: 'btn-light' }],
      });
      return;
    }
    const def = id === 'door' ? ER.door : ER.get(id);
    if (!def) return;
    sfx.unlock();
    sfx.open();
    held.clear();
    player.target = null;
    player.queue = [];
    player.pendingOpen = null;
    state.current = id;
    roomView.hidden = true;
    puzzleView.hidden = false;
    puzzleView.innerHTML = '';

    // ----- hints (+3 minutes) -----
    const hintBox = el('div', { class: 'hint-box', hidden: true });
    let shown = 0;
    const hints = def.hints || [];
    const hintBtn = el('button', { class: 'btn btn-sun' }, '💡 Hint (+3 min)');
    hintBtn.addEventListener('click', () => {
      if (shown >= hints.length || modalOpen()) return;
      ER.modal({
        title: '⏱️ A hint costs 3 minutes',
        content: el('p', {}, 'Taking a hint adds ', el('b', {}, '3 minutes'), ' to your escape time. Are you sure you want it?'),
        buttons: [
          { label: 'Yes, show the hint', class: 'btn-sun btn-big', onClick: takeHint },
          { label: 'No, I\'ll keep thinking', class: 'btn-light' },
        ],
      });
    });
    function takeHint() {
      if (shown >= hints.length) return;
      sfx.hint();
      state.penalty += HINT_PENALTY;
      state.hintsUsed++;
      penaltyFlash('⏱️ +3:00 hint penalty');
      hintBox.hidden = false;
      hintBox.append(el('div', { class: 'hint' }, el('b', {}, 'Hint ' + (shown + 1) + ': '), hints[shown]));
      shown++;
      const left = hints.length - shown;
      hintBtn.textContent = left ? '💡 Another hint (+3 min)' : '💡 No more hints';
      hintBtn.disabled = !left;
    }

    // ----- answer reveal (unlocks after 5 minutes on this station, costs 10 minutes) -----
    const answerBox = el('div', { class: 'answer-box', hidden: true });
    const revealBtn = el('button', { class: 'btn btn-coral' }, '🔑 Reveal answers');
    const canReveal = () => (state.timeIn[id] || 0) >= REVEAL_AFTER;
    const refreshReveal = () => {
      if (state.revealed[id]) { revealBtn.textContent = '🔑 Show answers again'; revealBtn.disabled = false; return; }
      if (canReveal()) { revealBtn.textContent = '🔑 Reveal answers (+10 min)'; revealBtn.disabled = false; }
      else { revealBtn.textContent = `🔒 Answers unlock in ${fmtTime(REVEAL_AFTER - (state.timeIn[id] || 0) + 0.99)}`; revealBtn.disabled = true; }
    };
    revealTick = () => { if (state.solved.includes(id) && !state.revealed[id]) revealBtn.hidden = true; if (!revealBtn.disabled && !state.revealed[id]) return; refreshReveal(); };
    function showAnswers() {
      answerBox.hidden = false;
      answerBox.innerHTML = '';
      answerBox.append(el('b', {}, '🔑 Answer key for this station'), def.answerKey ? def.answerKey() : el('p', {}, 'No key for this station.'));
      answerBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    revealBtn.addEventListener('click', () => {
      if (state.revealed[id]) { showAnswers(); return; }
      if (!canReveal() || modalOpen()) return;
      ER.modal({
        title: '🔑 Reveal the answers?',
        content: el('p', {}, 'This shows the answers for this station and adds ', el('b', {}, '10 minutes'), ' to your escape time. You will still need to enter them yourself. Only do this if you are truly stuck.'),
        buttons: [
          { label: 'Yes, reveal (+10 min)', class: 'btn-coral btn-big', onClick: () => {
            if (state.revealed[id]) return;
            sfx.hint();
            state.penalty += REVEAL_PENALTY;
            state.revealsUsed++;
            state.revealed[id] = true;
            penaltyFlash('⏱️ +10:00 answers revealed');
            refreshReveal();
            showAnswers();
          } },
          { label: 'No, keep trying', class: 'btn-light' },
        ],
      });
    });
    refreshReveal();
    const showReveal = id !== 'door' && !state.solved.includes(id) && def.answerKey;

    const head = el('header', { class: 'scene-head' },
      el('button', { class: 'btn btn-back', onclick: () => {
        // leaving rebuilds the room next time, so warn before throwing away unfinished work
        if (state.solved.includes(id) || modalOpen()) { closeScene(); return; }
        ER.modal({
          title: '⬅ Leave this room?',
          content: el('p', {}, 'If you leave, this room starts again from the beginning next time. Codes you have already earned are kept.'),
          buttons: [
            { label: 'Stay and keep playing', class: 'btn-aqua btn-big' },
            { label: 'Leave the room', class: 'btn-light', onClick: closeScene },
          ],
        });
      } }, '⬅ Back to station'),
      el('div', { class: 'scene-title' },
        el('span', { class: 'scene-icon' }, def.icon),
        el('div', {}, el('h2', {}, def.title), el('p', {}, def.tagline))),
      el('div', { class: 'tools' }, ...ER.reference.buttons(), hintBtn, showReveal ? revealBtn : null));

    const banner = state.solved.includes(id) && id !== 'door'
      ? el('div', { class: 'solved-banner' }, el('span', {}, '✅ Already solved! Your code is in the log:'), ER.codeTile(def.code))
      : null;
    const body = el('div', { class: 'scene-body' });
    const scene = el('div', { class: 'scene kind-' + def.kind }, head, hintBox, answerBox, banner, body);
    puzzleView.append(scene);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    const api = {
      sfx,
      alreadySolved: state.solved.includes(id),
      solve: () => solvePuzzle(def),
      codes: () => state.solved.map((sid) => ER.get(sid)),
      missing: () => ER.puzzles.filter((p) => !state.solved.includes(p.id)),
      allDone: state.solved.length === ER.puzzles.length,
      escape: showEscape,
    };
    try {
      state.cleanup = def.build(body, api) || null;
    } catch (err) {
      console.error(err);
      body.append(el('p', { class: 'feedback bad' }, 'Oops, this room had a problem loading. Go back and try again.'));
    }
  }

  function closeScene() {
    if (state.cleanup) { try { state.cleanup(); } catch (e) { console.error(e); } }
    state.cleanup = null;
    state.current = null;
    revealTick = null;
    puzzleView.hidden = true;
    puzzleView.innerHTML = '';
    roomView.hidden = false;
    lastPrompt = undefined;
    sfx.back();
    canvas.focus();
  }
  ER.closeScene = closeScene;

  function solvePuzzle(def) {
    if (state.solved.includes(def.id)) return;
    state.solved.push(def.id);
    renderNotes(def.id);
    sfx.solve();
    setTimeout(() => {
      const content = el('div', { class: 'reward' },
        el('div', { class: 'reward-burst' }, '🎉'),
        el('p', { class: 'reward-lead' }, 'Room complete. This coded letter has been added to your Code Log.'),
        el('div', { class: 'reward-tiles' }, ER.codeTile(def.code)),
        def.fact ? el('div', { class: 'fact-card' }, el('b', {}, '🌏 Did you know? '), def.fact) : null,
        el('p', { class: 'muted small' }, state.solved.length === ER.puzzles.length
          ? '🚪 That is all the codes. Head to the RANGER GATE at the top of the station.'
          : `${state.solved.length} of ${ER.puzzles.length} codes found.`));
      ER.modal({
        title: `${def.icon} ${def.title} solved!`,
        content,
        className: 'reward-modal',
        buttons: [
          { label: '⬅ Back to the station', class: 'btn-aqua btn-big', onClick: closeScene },
          { label: 'Stay here', class: 'btn-light' },
        ],
      });
    }, 650);
  }

  function showEscape() {
    if (state.timerOn) state.elapsed = nowS() - state.startTime;
    state.escaped = true;
    state.timerOn = false;
    sfx.escape();
    const confetti = el('div', { class: 'confetti', 'aria-hidden': 'true' });
    const colors = ['#7fd45a', '#ffc233', '#ff6b4a', '#7c5cff', '#22c55e', '#ffffff'];
    for (let i = 0; i < 70; i++) {
      confetti.append(el('i', { style: {
        left: Math.random() * 100 + '%',
        background: colors[i % colors.length],
        animationDelay: Math.random() * 2.5 + 's',
        animationDuration: 2.5 + Math.random() * 2 + 's',
        transform: `rotate(${Math.random() * 360}deg)`,
      } }));
    }
    const extras = [];
    if (state.hintsUsed) extras.push(`${state.hintsUsed} hint${state.hintsUsed === 1 ? '' : 's'}`);
    if (state.revealsUsed) extras.push(`${state.revealsUsed} answer reveal${state.revealsUsed === 1 ? '' : 's'}`);
    const content = el('div', { class: 'escape-content' },
      confetti,
      el('h2', { class: 'escape-title' }, 'GATE OPEN!'),
      el('p', { class: 'escape-time' }, `⏱️ Escape time: ${fmtTime(state.elapsed + state.penalty)}`),
      el('p', { class: 'muted small' }, extras.length
        ? `(${fmtTime(state.elapsed)} of work, plus ${extras.join(' and ')} = +${fmtTime(state.penalty)})`
        : 'No hints and no revealed answers. Outstanding.'),
      el('div', { class: 'answer-word' }, ...'CARING'.split('').map((c) => el('span', {}, c))),
      el('div', { class: 'fact-card' },
        el('b', {}, '🌏 Caring for Country: '),
        'Aboriginal and Torres Strait Islander Peoples have cared for Country for more than 65 000 years, using deep knowledge of fire, plants, animals, water and seasons. You used some of those ideas to burn safely, grow seeds, harvest fairly, build fish traps, read the seasons and fix a farm. Real knowledge belongs to the Nations who hold it today, so ask your local community for their stories.'),
      el('p', { class: 'muted' }, 'You tested ideas, read the clues, did the sums and cracked the code. Show your teacher this screen!'));
    ER.modal({
      content,
      className: 'escape-modal',
      dismissable: false,
      buttons: [
        { label: '🏠 Back to the station', class: 'btn-light', onClick: closeScene },
        { label: '🔁 Play again', class: 'btn-sun btn-big', onClick: () => location.reload() },
      ],
    });
  }

  // ---------- Intro / help ----------
  function showIntro(first) {
    const content = el('div', { class: 'intro' },
      el('p', { class: 'intro-story' },
        'You are a junior ranger at the ', el('b', {}, 'Country Care Station'), '. Fire season is coming and the ', el('b', {}, 'ranger gate'),
        ' is locked until you can show you understand how Aboriginal and Torres Strait Islander Peoples have cared for ', el('b', {}, 'Country'),
        ' for more than 65 000 years. Learn the ideas in each room, then use them to get out.'),
      el('ul', { class: 'intro-steps' },
        el('li', {}, el('span', {}, '🚶'), el('div', {}, el('b', {}, 'Explore. '), 'Walk with ', el('kbd', {}, 'WASD'), ' or the ', el('kbd', {}, 'arrow keys'), ', or click where you want to go.')),
        el('li', {}, el('span', {}, '🧩'), el('div', {}, el('b', {}, 'Play 6 rooms. '), 'Walk up to a glowing room and press ', el('kbd', {}, 'E'), ' or click it. Any order. Each room teaches you something as you play.')),
        el('li', {}, el('span', {}, '🔠'), el('div', {}, el('b', {}, 'Collect coded letters. '), 'Each room gives a coded letter and a number. They are logged for you.')),
        el('li', {}, el('span', {}, '📖'), el('div', {}, el('b', {}, 'Use the field guide. '), 'In the middle of the station and on the top buttons: key words and ideas. Free, any time.')),
        el('li', {}, el('span', {}, '⏱️'), el('div', {}, el('b', {}, 'The clock is running. '), 'A hint adds ', el('b', {}, '3 minutes'), '. Answers can only be revealed after 5 minutes in a room, and add ', el('b', {}, '10 minutes'), '. Wrong answers never tell you which part was wrong.')),
        el('li', {}, el('span', {}, '🚪'), el('div', {}, el('b', {}, 'Escape. '), 'At the ranger gate, pass a knowledge check, a numbers check and decode your letters.'))),
      el('div', { class: 'row-center' },
        el('button', { class: 'btn btn-aqua', onclick: () => ER.reference.handbook() }, '📖 Country handbook'),
        el('button', { class: 'btn btn-aqua', onclick: () => ER.reference.science() }, '🌏 About this room')),
      el('p', { class: 'muted small' }, '⚠️ Progress is only kept while this page is open, so don\'t refresh or close the tab.'));
    ER.modal({
      title: first ? '🔥 Welcome to Country Care Station' : '❓ How to play',
      content,
      className: 'intro-modal',
      dismissable: !first,
      buttons: [{
        label: first ? '🔥 Start the clock' : 'Got it!',
        class: 'btn-sun btn-big',
        onClick: () => {
          sfx.unlock();
          if (!state.timerOn && !state.escaped) { state.timerOn = true; state.startTime = nowS() - state.elapsed; }
          canvas.focus();
        },
      }],
    });
  }

  // ---------- Top bar ----------
  const soundBtn = document.getElementById('btn-sound');
  soundBtn.addEventListener('click', () => {
    sfx.setMuted(!sfx.muted);
    soundBtn.textContent = sfx.muted ? '🔇' : '🔊';
    if (!sfx.muted) sfx.tap();
  });
  document.getElementById('btn-help').addEventListener('click', () => showIntro(false));
  document.getElementById('btn-handbook').addEventListener('click', () => ER.reference.handbook());
  document.getElementById('btn-science').addEventListener('click', () => ER.reference.science());

  window.addEventListener('beforeunload', (e) => {
    if (state.solved.length && !state.escaped) { e.preventDefault(); e.returnValue = ''; }
  });

  const rain = document.getElementById('bubbles');
  for (let i = 0; i < 36; i++) {
    const sz = 2 + Math.random() * 3;
    rain.append(el('span', { style: {
      left: Math.random() * 100 + '%',
      width: sz + 'px', height: sz + 'px',
      background: i % 3 ? '#ff9a3c' : '#ffd36b', boxShadow: '0 0 6px #ff7a1c',
      opacity: 0.25 + Math.random() * 0.5,
      animationDuration: 6 + Math.random() * 9 + 's',
      animationDelay: -Math.random() * 12 + 's',
    } }));
  }

  canvas.tabIndex = 0;
  renderNotes();
  requestAnimationFrame(frame);
  showIntro(true);

  ER.DEBUG = location.search.indexOf('debug') !== -1; // test hooks only exist with ?debug in the address
  if (ER.DEBUG) ER._debug = {
    state,
    solveAll() { ER.puzzles.forEach((p) => { if (!state.solved.includes(p.id)) state.solved.push(p.id); }); renderNotes(); },
    open: openScene,
    player,
    walkTo,
    step(seconds) { for (let t = 0; t < seconds; t += 0.02) update(0.02); },
    redraw(t) { draw(t || 1); },
  };
})();
