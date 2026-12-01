/* Station: Cool Burn. Cultural (cool) burning, mosaic burning and how it differs from hot late-season wildfire.
   Model: simplified numbers. The fire model below is pure (no DOM) so it can be unit-tested in node. */
(function () {
  /* ---------------------------------------------------------------- MODEL */
  const MAP = [
    '..T......~~...HT....',
    '.T....T..~~.......T.',
    '......R..~.....H....',
    '..H.....~~..T.....T.',
    '.....T..R~....T.....',
    '.....T.........H..Ch',
    '..T........H......hC',
    '..H......~~.....T...',
    'T......R.~~.........',
    '....T....~....HT....',
    '.T.......H.T.......T',
    '..T....R........T...',
  ];
  const W = 20, H = 12;
  const STICKS = 10;
  const P = {
    COOL_P: 0.5, COOL_DUR: 4, WILD_DUR: 3,
    G3: { e: 0.97, v: 0.85, w: 0.65 },   // wildfire spread into heavy fuel (east = downwind)
    G1: { e: 0.5, v: 0.4, w: 0.25 },     // ... and into low, cool-burnt fuel
    T_HI: 0.7, T_LO: 0.04,               // chance a tree catches from a hot / a low fire
  };
  const STARTS = [[0, 5], [1, 6]];
  const MINP = 3, NEED_PATCH = 3, PCT_MIN = 25, PCT_MAX = 60;

  function hash(a, b, c) {
    let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }
  /* The fire is "random" but fixed: every edge between two cells has its own fixed dice roll.
     So the same lit cells always give the same result, whatever order they are lit in. */
  function newWorld() {
    const type = [], fuel = [], animal = [];
    const emo = ['🐨', '🦉', '🦎', '🦇', '🦜', '🐨', '🦎', '🦉'];
    let hn = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = MAP[y][x], i = y * W + x;
      const t = ch === '.' ? 'g' : ch === 'T' ? 't' : ch === 'H' ? 'h' : ch === '~' ? 'w' : ch === 'R' ? 'r' : 'c';
      type[i] = t; fuel[i] = t === 'g' ? 3 : 0; animal[i] = t === 'h' ? emo[hn++ % emo.length] : '';
    }
    return {
      type, fuel, animal, burn: new Array(W * H).fill(-1), inten: new Array(W * H).fill(0),
      charred: new Array(W * H).fill(0), dead: new Array(W * H).fill(0), mode: 'cool', campBurnt: false, tick: 0,
    };
  }
  const DIRS = [[1, 0, 'e'], [-1, 0, 'w'], [0, 1, 'v'], [0, -1, 'v']];
  function grassTotal(w) { let n = 0; w.type.forEach((t) => { if (t === 'g') n++; }); return n; }
  function ignite(w, i, inten) { w.burn[i] = 0; w.inten[i] = inten; }
  function canLight(w, i) { return w.type[i] === 'g' && w.fuel[i] > 0 && w.burn[i] < 0; }
  function burning(w) { for (let i = 0; i < w.burn.length; i++) if (w.burn[i] >= 0) return true; return false; }
  function step(w) {
    const wild = w.mode === 'wild', dur = wild ? P.WILD_DUR : P.COOL_DUR, maxd = wild ? 2 : 3;
    const add = [];
    for (let i = 0; i < w.burn.length; i++) {
      const a = w.burn[i]; if (a < 0) continue;
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy, dn] of DIRS) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const j = ny * W + nx; if (w.burn[j] >= 0 || add.indexOf(j) >= 0) continue;
        const tj = w.type[j]; let p = 0;
        if (tj === 'g') {
          if (w.fuel[j] <= 0) continue;
          if (!wild) p = P.COOL_P; else p = (w.fuel[j] >= 3 ? P.G3 : P.G1)[dn];
        } else if ((tj === 't' || tj === 'h') && wild && !w.dead[j]) p = w.inten[i] >= 3 ? P.T_HI : P.T_LO;
        else continue;
        if (hash(i, j, wild ? 7 : 3) >= p) continue;
        const delay = 1 + Math.floor(hash(i, j, wild ? 11 : 5) * maxd);
        if (a + 1 === Math.min(delay, dur)) add.push(j);
      }
    }
    const out = [];
    for (let i = 0; i < w.burn.length; i++) {
      if (w.burn[i] < 0) continue;
      w.burn[i]++;
      if (w.burn[i] >= dur) {
        w.burn[i] = -1;
        if (w.type[i] === 'g') { w.fuel[i] = 0; w.charred[i] = wild ? 2 : 1; } else w.dead[i] = 1;
      }
    }
    for (const j of add) { ignite(w, j, w.type[j] === 'g' ? w.fuel[j] : 3); out.push(j); }
    if (wild) {
      for (let i = 0; i < w.burn.length; i++) if (w.burn[i] >= 0) {
        const x = i % W, y = (i / W) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          if (w.type[ny * W + nx] === 'c') w.campBurnt = true;
        }
      }
    }
    w.tick++;
    return out;
  }
  function seasonEnd(w) {
    for (let i = 0; i < w.fuel.length; i++) if (w.type[i] === 'g' && w.charred[i] === 1) w.fuel[i] = 1;
    w.mode = 'wild'; w.tick = 0;
  }
  function startWild(w) { for (const [x, y] of STARTS) { const i = y * W + x; if (w.type[i] === 'g' && w.fuel[i] > 0) ignite(w, i, w.fuel[i]); } }
  function stats(w) {
    const tot = grassTotal(w); let burnt = 0;
    for (let i = 0; i < w.type.length; i++) if (w.type[i] === 'g' && (w.charred[i] === 1 || (w.mode === 'cool' && w.burn[i] >= 0))) burnt++;
    return { tot, burnt, pct: Math.round(burnt / tot * 100) };
  }
  function refuge(w) {   // separate patches (4-connected, 3+ cells) of grass that the cool burn left unburnt
    const seen = new Set(); let n = 0;
    for (let i = 0; i < w.type.length; i++) {
      if (w.type[i] !== 'g' || w.charred[i] || seen.has(i)) continue;
      let size = 0; const st = [i]; seen.add(i);
      while (st.length) {
        const c = st.pop(); size++; const x = c % W, y = (c / W) | 0;
        for (const [dx, dy] of DIRS) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const j = ny * W + nx;
          if (w.type[j] === 'g' && !w.charred[j] && !seen.has(j)) { seen.add(j); st.push(j); }
        }
      }
      if (size >= MINP) n++;
    }
    return n;
  }
  function judge(coolStats, patches, w) {
    let hol = 0, hs = 0;
    w.type.forEach((t, i) => { if (t === 'h') { hol++; if (!w.dead[i]) hs++; } });
    const needH = Math.ceil(hol * 0.6);
    const r = { pct: coolStats.pct, patches, camp: !w.campBurnt, hollow: hs, hollowTotal: hol, needH };
    r.pctOK = r.pct >= PCT_MIN && r.pct <= PCT_MAX;
    r.patchOK = patches >= NEED_PATCH;
    r.hollowOK = hs >= needH;
    r.pass = r.camp && r.hollowOK && r.pctOK && r.patchOK;
    return r;
  }
  function simulate(lit) {
    const w = newWorld();
    lit.forEach((i) => { if (canLight(w, i)) ignite(w, i, 3); });
    let g = 0; while (burning(w) && g++ < 400) step(w);
    const st = stats(w), patches = refuge(w);
    seasonEnd(w); startWild(w); g = 0; while (burning(w) && g++ < 400) step(w);
    return judge(st, patches, w);
  }
  if (typeof module !== 'undefined') module.exports = { simulate, newWorld, W, H, P, MAP, STARTS, STICKS, canLight, step, burning, ignite, seasonEnd, startWild, stats, refuge, judge };
  if (typeof ER === 'undefined') return;

  /* ------------------------------------------------------------------ UI */
  const el = ER.el;
  const CS = 40, CW = W * CS, CH = H * CS;
  const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

  function mountFireGame(onPass) {
    let w = newWorld();
    let state = 'cool';      // cool | between | strike | wild | result
    let sticks = STICKS, lit = [];
    let coolStats = null, coolPatches = 0, result = null, passed = false;
    let tickAcc = 0, speed = 1, last = 0, raf = 0, dirty = true, destroyed = false;
    let flash = 0, cursor = { x: 10, y: 5 }, hoverOn = false;
    const particles = [];
    const timeouts = [];

    const stickBar = el('span', { class: 'burn-sticks' });
    const pctOut = el('b', { class: 'burn-pct' }, '0%');
    const phase = el('div', { class: 'burn-phase' });
    const canvas = el('canvas', { class: 'burn-canvas', tabindex: '0', role: 'application',
      'aria-label': 'Fire landscape. Tap a patch of dry grass to light a fire stick. With a keyboard use the arrow keys and Enter.' });
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = CW * dpr; canvas.height = CH * dpr;
    const ctx = canvas.getContext('2d');
    const base = document.createElement('canvas'); base.width = CW * dpr; base.height = CH * dpr;
    const bctx = base.getContext('2d');
    const msg = el('div', { class: 'burn-msg', 'aria-live': 'polite' });
    const endBtn = el('button', { class: 'btn btn-sun btn-big', type: 'button' }, '🌡️ Season ends');
    const resetBtn = el('button', { class: 'btn btn-light', type: 'button' }, '↺ Start again');
    const fastBtn = el('button', { class: 'btn btn-light', type: 'button', 'aria-pressed': 'false' }, '⏩ Fast: off');

    function later(fn, ms) { const id = setTimeout(() => { if (!destroyed) fn(); }, ms / speed); timeouts.push(id); return id; }

    /* ---------- drawing ---------- */
    function emoji(c, ch, x, y, size, alpha) {
      c.save(); if (alpha != null) c.globalAlpha = alpha;
      c.font = size + 'px ' + EMOJI_FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(ch, x, y); c.restore();
    }
    function drawBase() {
      const c = bctx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, CW, CH);
      for (let i = 0; i < W * H; i++) {
        const x = (i % W) * CS, y = ((i / W) | 0) * CS, t = w.type[i];
        if (t === 'g') drawGrass(c, i, x, y);
        else if (t === 'w') {
          c.fillStyle = '#4a8fc2'; c.fillRect(x, y, CS, CS);
          c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 2;
          for (let k = 0; k < 2; k++) { const yy = y + 12 + k * 15 + hash(i, k, 1) * 4; c.beginPath(); c.moveTo(x + 4, yy); c.quadraticCurveTo(x + 12, yy - 5, x + 20, yy); c.quadraticCurveTo(x + 28, yy + 5, x + 36, yy); c.stroke(); }
        } else if (t === 'r') {
          c.fillStyle = '#b3a58a'; c.fillRect(x, y, CS, CS);
          c.fillStyle = '#7d7466'; c.beginPath(); c.ellipse(x + 15, y + 25, 12, 9, 0, 0, 7); c.fill();
          c.fillStyle = '#948a7a'; c.beginPath(); c.ellipse(x + 24, y + 19, 10, 8, 0, 0, 7); c.fill();
          c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.ellipse(x + 21, y + 15, 5, 3, 0, 0, 7); c.fill();
        } else if (t === 'c') {
          c.fillStyle = '#d9c08b'; c.fillRect(x, y, CS, CS);
          c.fillStyle = 'rgba(150,100,50,0.25)'; c.fillRect(x + 4, y + CS - 8, CS - 8, 4);
          emoji(c, MAP[(i / W) | 0][i % W] === 'C' ? '🏕️' : '🏠', x + CS / 2, y + CS / 2 + 1, 30, w.campBurnt ? 0.5 : 1);
          if (w.campBurnt) { c.fillStyle = 'rgba(30,20,15,0.55)'; c.fillRect(x, y, CS, CS); c.strokeStyle = '#ff6b4a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 8, y + 8); c.lineTo(x + 32, y + 32); c.moveTo(x + 32, y + 8); c.lineTo(x + 8, y + 32); c.stroke(); }
        } else { // tree or hollow tree
          const dead = w.dead[i];
          c.fillStyle = dead ? '#3b2f28' : '#86a85f'; c.fillRect(x, y, CS, CS);
          if (dead) {
            c.strokeStyle = '#120d0a'; c.lineWidth = 4; c.lineCap = 'round';
            c.beginPath(); c.moveTo(x + 20, y + 36); c.lineTo(x + 20, y + 10); c.moveTo(x + 20, y + 24); c.lineTo(x + 10, y + 14); c.moveTo(x + 20, y + 19); c.lineTo(x + 30, y + 10); c.stroke();
          } else emoji(c, '🌳', x + CS / 2, y + CS / 2, 32);
          if (t === 'h') {
            c.save(); c.globalAlpha = dead ? 0.45 : 1;
            c.fillStyle = dead ? '#7a2e1c' : '#fff6d6'; c.beginPath(); c.arc(x + 29, y + 29, 10, 0, 7); c.fill();
            c.strokeStyle = dead ? '#c0492e' : '#a8782a'; c.lineWidth = 2; c.stroke(); c.restore();
            emoji(c, w.animal[i], x + 29, y + 30, 14, dead ? 0.55 : 1);
            if (dead) { c.strokeStyle = '#ff6b4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 22, y + 22); c.lineTo(x + 36, y + 36); c.moveTo(x + 36, y + 22); c.lineTo(x + 22, y + 36); c.stroke(); }
          }
        }
      }
      if (w.mode === 'wild') { c.fillStyle = 'rgba(255,120,30,0.10)'; c.fillRect(0, 0, CW, CH); }
      dirty = false;
    }
    function drawGrass(c, i, x, y) {
      const f = w.fuel[i], ch = w.charred[i];
      let bg, blade, n, hmax;
      if (f >= 3) { bg = '#cfae55'; blade = '#8d7228'; n = 7; hmax = 14; }
      else if (f === 1) { bg = '#a9c46b'; blade = '#5d9a33'; n = 6; hmax = 7; }
      else { bg = ch === 2 ? '#2a2320' : '#4b3d34'; blade = '#7a6a60'; n = 0; hmax = 0; }
      c.fillStyle = bg; c.fillRect(x, y, CS, CS);
      c.strokeStyle = blade; c.lineWidth = 2; c.lineCap = 'round';
      for (let k = 0; k < n; k++) {
        const bx = x + 5 + hash(i, k, 21) * (CS - 10), by = y + 12 + hash(i, k, 22) * (CS - 14), hh = hmax * (0.6 + hash(i, k, 23) * 0.6);
        c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + (hash(i, k, 24) - 0.5) * 6, by - hh); c.stroke();
      }
      if (f <= 0) {
        c.fillStyle = 'rgba(200,190,180,0.35)';
        for (let k = 0; k < 5; k++) c.fillRect(x + 4 + hash(i, k, 31) * 30, y + 4 + hash(i, k, 32) * 30, 3, 2);
      } else if (ch === 1) {
        c.fillStyle = 'rgba(40,30,20,0.35)';
        for (let k = 0; k < 4; k++) c.fillRect(x + 4 + hash(i, k, 41) * 30, y + 4 + hash(i, k, 42) * 30, 3, 3);
      }
      c.strokeStyle = 'rgba(60,40,20,0.12)'; c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, CS - 1, CS - 1);
    }
    function spawnSmoke(i, wild) {
      if (particles.length > 260) return;
      const x = (i % W) * CS + CS / 2 + (Math.random() - 0.5) * CS * 0.6, y = ((i / W) | 0) * CS + CS * 0.4;
      particles.push({ x, y, vx: (wild ? 22 : 6) + Math.random() * 10, vy: -(wild ? 34 : 20) - Math.random() * 18, age: 0, max: 1.4 + Math.random() * 1.4, r: wild ? 7 + Math.random() * 8 : 4 + Math.random() * 5, k: wild ? 0 : 1, spark: false });
      if (wild && Math.random() < 0.5) particles.push({ x, y, vx: 30 + Math.random() * 40, vy: -40 - Math.random() * 50, age: 0, max: 0.6 + Math.random() * 0.5, r: 1.8, k: 2, spark: true });
    }
    function burstAt(i) {
      const x = (i % W) * CS + CS / 2, y = ((i / W) | 0) * CS + CS / 2;
      for (let k = 0; k < 10; k++) particles.push({ x, y, vx: (Math.random() - 0.5) * 90, vy: -20 - Math.random() * 70, age: 0, max: 0.5 + Math.random() * 0.4, r: 2.2, k: 2, spark: true });
    }
    function frame(ts) {
      if (destroyed) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
      if (canvas.offsetParent !== null) {
        if (state === 'cool' || state === 'wild') {
          tickAcc += dt * 1000 * speed;
          const iv = state === 'wild' ? 130 : 240;
          while (tickAcc >= iv) { tickAcc -= iv; doTick(); if (state !== 'cool' && state !== 'wild') break; }
        }
        render(dt);
      }
    }
    function doTick() {
      const out = step(w); dirty = true;
      if (state === 'wild') {
        for (const i of out) if ((w.type[i] === 'h' || w.type[i] === 't') && Math.random() < 0.2) ER.sfx.tap();
        if (!burning(w)) finishWild();
      } else { updateHud(); }
    }
    function render(dt) {
      if (dirty) drawBase();
      const c = ctx; c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, CW, CH);
      c.drawImage(base, 0, 0, CW, CH);
      const t = performance.now() / 1000, hot = w.mode === 'wild';
      for (let i = 0; i < W * H; i++) {
        if (w.burn[i] < 0) continue;
        const x = (i % W) * CS, y = ((i / W) | 0) * CS;
        c.fillStyle = hot ? 'rgba(255,60,10,0.50)' : 'rgba(255,170,40,0.40)'; c.fillRect(x, y, CS, CS);
        const fl = Math.sin(t * 9 + i * 1.7), fl2 = Math.cos(t * 11 + i * 2.3);
        if (hot) {
          emoji(c, '🔥', x + CS / 2 + fl * 2, y + CS / 2 - 3 + fl2 * 2, 40 + fl * 3);
          emoji(c, '🔥', x + CS / 2 - 8, y + CS * 0.72, 22 + fl2 * 2);
        } else {
          emoji(c, '🔥', x + CS / 2 + fl * 1.5, y + CS * 0.66 + fl2 * 1.5, 25 + fl * 2);
        }
        if (Math.random() < dt * (hot ? 3.2 : 2.4)) spawnSmoke(i, hot);
      }
      for (let k = particles.length - 1; k >= 0; k--) {
        const p = particles[k]; p.age += dt;
        if (p.age >= p.max) { particles.splice(k, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; if (!p.spark) { p.r += dt * 4; p.vx += dt * 6; }
        const f = 1 - p.age / p.max;
        if (p.spark) { c.fillStyle = 'rgba(255,' + (150 + 80 * f | 0) + ',40,' + f + ')'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
        else { c.fillStyle = p.k ? 'rgba(235,235,230,' + 0.38 * f + ')' : 'rgba(55,50,48,' + 0.55 * f + ')'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
      }
      if (state === 'cool' && (hoverOn || document.activeElement === canvas) && sticks > 0) {
        const i = cursor.y * W + cursor.x, ok = canLight(w, i);
        c.strokeStyle = ok ? '#fff' : 'rgba(255,255,255,0.35)'; c.lineWidth = 3; c.strokeRect(cursor.x * CS + 2, cursor.y * CS + 2, CS - 4, CS - 4);
        if (ok) emoji(c, '🔥', cursor.x * CS + CS / 2, cursor.y * CS + CS / 2, 20, 0.7);
      }
      if (state === 'cool') {   // show in advance where lightning will strike, so students can plan
        for (const [sx, sy] of STARTS) {
          c.fillStyle = 'rgba(50,40,90,0.75)'; c.beginPath(); c.arc(sx * CS + CS / 2, sy * CS + CS / 2, 16, 0, 7); c.fill();
          emoji(c, '⚡', sx * CS + CS / 2, sy * CS + CS / 2 + 1, 22, 0.85 + 0.15 * Math.sin(t * 3));
        }
      }
      if (state === 'strike') {
        c.fillStyle = 'rgba(30,25,50,0.35)'; c.fillRect(0, 0, CW, CH);
        for (const [sx, sy] of STARTS) {
          const gx = sx * CS + CS / 2, gy = sy * CS + CS / 2;
          c.strokeStyle = '#fff7a8'; c.lineWidth = 5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(gx + 30, 0);
          for (let k = 1; k <= 6; k++) c.lineTo(gx + (k % 2 ? -10 : 14) * (1 - k / 7) + 4, (gy / 6) * k);
          c.lineTo(gx, gy); c.stroke();
        }
        flash = Math.max(0, flash - dt * 1.5);
        c.fillStyle = 'rgba(255,255,240,' + (0.55 * flash) + ')'; c.fillRect(0, 0, CW, CH);
        STARTS.forEach(([sx, sy]) => emoji(c, '⚡', sx * CS + CS / 2, sy * CS + CS / 2, 36));
      }
    }

    /* ---------- state & hud ---------- */
    function updateHud() {
      stickBar.textContent = '';
      for (let k = 0; k < STICKS; k++) stickBar.append(el('span', { class: 'burn-stick' + (k < sticks ? '' : ' used') }, el('i')));
      stickBar.append(el('b', { class: 'burn-left' }, ` ${sticks} left`));
      const s = stats(w); pctOut.textContent = (state === 'cool' ? s.pct : (coolStats ? coolStats.pct : 0)) + '%';
      endBtn.disabled = !(state === 'cool' && !burning(w));
      resetBtn.disabled = state === 'between' || state === 'strike';
    }
    function setPhase(txt, cls) { phase.textContent = txt; phase.className = 'burn-phase ' + (cls || ''); }
    function lightAt(i) {
      if (state !== 'cool') return;
      if (sticks <= 0) { ER.say(msg, 'No sticks left. Watch the fire, then press Season ends.', 'bad'); msg.classList.add('burn-msg'); return; }
      if (!canLight(w, i)) return;
      ignite(w, i, 3); sticks--; lit.push(i); dirty = true; burstAt(i); ER.sfx.tap();
      msg.className = 'burn-msg'; msg.textContent = '';
      updateHud();
      if (sticks === 0) setPhase('🌿 No sticks left. Let the fires die down, then press Season ends.', 'cool');
    }
    function endSeason() {
      if (state !== 'cool' || burning(w)) return;
      coolStats = stats(w); coolPatches = refuge(w);
      state = 'between'; seasonEnd(w); dirty = true; updateHud();
      msg.textContent = ''; msg.className = 'burn-msg';
      setPhase('⏳ Months pass... burnt ground grows back low and green. The dry season gets hotter.', 'between');
      later(() => {
        state = 'strike'; flash = 1; setPhase('⚡ Late dry season: lightning strikes on the far side!', 'wild');
        ER.sfx.hurt(); updateHud();
        later(() => { startWild(w); state = 'wild'; tickAcc = 0; setPhase('🔥 WILDFIRE! Hot, fast and wind-driven. Watch what the fuel does.', 'wild'); updateHud(); }, 1500);
      }, 1800);
    }
    function finishWild() {
      state = 'result'; dirty = true;
      result = judge(coolStats, coolPatches, w);
      showResult(result); updateHud();
    }
    function showResult(r) {
      const line = (ok, text) => el('li', { class: ok ? 'good' : 'bad' }, (ok ? '✅ ' : '❌ ') + text);
      const pctWord = r.pct < PCT_MIN ? 'too little burnt, most fuel was left heavy' : r.pct > PCT_MAX ? 'too much burnt, that is not a patchy mosaic' : 'a good amount';
      const box = el('div', { class: 'burn-result ' + (r.pass ? 'win' : 'lose') },
        el('h4', {}, r.pass ? '🎉 Country cared for!' : '🔥 Not this time. Try a new pattern.'),
        el('ul', {},
          line(r.camp, r.camp ? '🏕️ The camp is safe.' : '🏕️ The wildfire reached the camp.'),
          line(r.hollowOK, `🌳 Habitat trees saved: ${r.hollow} of ${r.hollowTotal} (you need ${r.needH}).`),
          line(r.pctOK, `🌾 Your cool burn covered ${r.pct}% of the grass: ${pctWord}.`),
          line(r.patchOK, r.patchOK ? '🌿 Enough unburnt refuge patches were left for animals.' : '🌿 Too few unburnt refuge patches were left for animals.')));
      if (!r.pass) {
        const tip = r.pct < PCT_MIN ? 'Light more of your sticks, and spread them out over the map.'
          : r.pct > PCT_MAX ? 'Too much ground burnt. Light fires further apart so they stay small.'
          : (!r.camp || !r.hollowOK) ? 'Think about where the wildfire has to pass to reach the camp and the habitat trees. Burnt ground slows it down.'
          : 'Leave some separate islands of unburnt grass. Do not light one long line or one big blob.';
        box.append(el('p', { class: 'muted small' }, 'Press "Start again" and try a new pattern. ' + tip));
      }
      else box.append(el('p', { class: 'muted small' }, 'Small, patchy cool burns cut the fuel in the right places, so the late wildfire was weaker and stopped.'));
      msg.className = 'burn-msg'; msg.replaceChildren(box);
      try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ }
      setPhase(r.pass ? '✅ Mission complete: you built a mosaic.' : '↺ Press "Start again" to try another pattern.', r.pass ? 'good' : 'cool');
      if (r.pass) { ER.sfx.good(); if (!passed) { passed = true; try { onPass(); } catch (e) { console.error(e); } } } else ER.sfx.bad();
    }
    function reset() {
      if (state === 'between' || state === 'strike') return;
      timeouts.splice(0).forEach(clearTimeout);
      w = newWorld(); state = 'cool'; sticks = STICKS; lit = []; coolStats = null; result = null; particles.length = 0; tickAcc = 0; dirty = true;
      msg.textContent = ''; msg.className = 'burn-msg';
      setPhase('🌿 Cool early dry season: ground is damp and the air is cool. Light your fire sticks.', 'cool');
      updateHud();
    }

    /* ---------- input ---------- */
    function cellFromEvent(e) {
      const r = canvas.getBoundingClientRect();
      return { x: Math.max(0, Math.min(W - 1, Math.floor((e.clientX - r.left) / r.width * W))), y: Math.max(0, Math.min(H - 1, Math.floor((e.clientY - r.top) / r.height * H))) };
    }
    canvas.addEventListener('pointermove', (e) => { cursor = cellFromEvent(e); hoverOn = true; });
    canvas.addEventListener('pointerleave', () => { hoverOn = false; });
    canvas.addEventListener('click', (e) => { cursor = cellFromEvent(e); lightAt(cursor.y * W + cursor.x); });
    canvas.addEventListener('keydown', (e) => {
      const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (m) { cursor = { x: Math.max(0, Math.min(W - 1, cursor.x + m[0])), y: Math.max(0, Math.min(H - 1, cursor.y + m[1])) }; hoverOn = false; e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ') { lightAt(cursor.y * W + cursor.x); e.preventDefault(); }
    });
    endBtn.addEventListener('click', () => { ER.sfx.tap(); endSeason(); });
    resetBtn.addEventListener('click', () => { ER.sfx.tap(); reset(); });
    fastBtn.addEventListener('click', () => {
      speed = speed > 1 ? 1 : 5;
      fastBtn.textContent = speed > 1 ? '⏩ Fast: on' : '⏩ Fast: off'; fastBtn.setAttribute('aria-pressed', speed > 1 ? 'true' : 'false');
    });

    const legendItem = (sw, txt) => el('span', { class: 'burn-leg' }, el('i', { class: 'burn-sw', style: sw }), txt);
    const legend = el('div', { class: 'burn-legend' },
      legendItem({ background: '#cfae55' }, 'heavy dry grass'), legendItem({ background: '#a9c46b' }, 'low fresh grass'),
      legendItem({ background: '#4b3d34' }, 'burnt'), el('span', { class: 'burn-leg' }, '🌳 tree'), el('span', { class: 'burn-leg' }, '🐨 habitat tree'),
      legendItem({ background: '#4a8fc2' }, 'river'), el('span', { class: 'burn-leg' }, '🏕️ camp'), el('span', { class: 'burn-leg' }, '⚡ lightning will strike here'));
    const goal = el('div', { class: 'burn-goal' },
      el('b', {}, '🎯 To win: '), `camp safe · ${Math.ceil(8 * 0.6)} of 8 habitat trees saved · ${PCT_MIN}% to ${PCT_MAX}% of grass cool-burnt · at least ${NEED_PATCH} unburnt patches left for animals`);

    const node = el('div', { class: 'burn-game' },
      el('div', { class: 'burn-bar' },
        el('div', { class: 'burn-stat' }, el('span', { class: 'muted small' }, 'Fire sticks'), stickBar),
        el('div', { class: 'burn-stat' }, el('span', { class: 'muted small' }, 'Grass burnt'), pctOut)),
      goal,
      phase,
      el('div', { class: 'burn-canvas-wrap' }, canvas),
      legend,
      el('div', { class: 'row-center burn-btns' }, endBtn, fastBtn, resetBtn),
      msg);
    reset();
    raf = requestAnimationFrame(frame);

    if (ER.DEBUG) ER._burn = {
      W, H, simulate, get world() { return w; }, get state() { return state; }, get result() { return result; },
      light: lightAt, endSeason, reset, setSpeed(s) { speed = s; }, get sticks() { return sticks; }, get lit() { return lit; },
      stats: () => stats(w),
    };
    return {
      node,
      destroy() { destroyed = true; cancelAnimationFrame(raf); timeouts.forEach(clearTimeout); },
    };
  }

  /* ----------------------------------------------------------- STATION */
  const QUIZ = [
    { q: 'Why are small cool burns lit early in the dry season?',
      opts: ['The fire stays low and slow because the ground is damp', 'The fire burns fast and hot so all the fuel goes at once', 'The canopy burns away so that new trees can grow back', 'Wildfires can only happen in the cool part of the year'],
      a: 'The fire stays low and slow because the ground is damp' },
    { q: 'How does a cool burn help protect Country from wildfire later?',
      opts: ['It cuts the fuel, so later fires are smaller and cooler', 'It leaves heavy fuel in place so that fires cannot spread', 'It makes every tree in the forest impossible to burn', 'It stops lightning from ever striking the ground again'],
      a: 'It cuts the fuel, so later fires are smaller and cooler' },
  ];
  // burnt cells of the fixed 5 x 4 picture in mission C (row by row)
  const PIC = ['##...', '#...#', '...##', '.#...'];

  ER.register({
    id: 'burn',
    title: 'Cool Burn',
    icon: '🔥',
    kind: 'game',
    tagline: 'Light small cool fires to stop a big wildfire',
    code: { letter: 'F', number: 1 },
    fact: 'Aboriginal rangers in northern Australia lead savanna burning: cool fires lit in the early dry season leave a mosaic of burnt and unburnt ground, so late-season wildfires are smaller and the program also cuts greenhouse gas emissions.',
    hints: [
      'Fire runs fast through thick dry grass but slows down in ground that was burnt earlier and has only regrown low. Look at the river: where could the wildfire get across it to reach the camp?',
      'Light small fires as spaced-out dots, not one big blob or one solid line. Try a few between the lightning and the river, and a few near the river and the habitat trees (🐨). Leave islands of grass unburnt. You do not need all 10 sticks.',
    ],
    answerKey() {
      return ER.keyList([
        'Mission A: Cool burn = lit in the cool early dry season, low flames, patchy mosaic, ground damp, led by people who read Country. Wildfire = burns hot in the late dry season, spreads fast and wide, burns the canopy and kills hollow trees, fed by years of built-up fuel.',
        'Mission B: the wildfire starts on the left (the lightning marks) and is pushed east to the camp. A design that wins: two spaced-out columns of small fires, one just right of the lightning (about column 4) and one at the river (about column 9), 6 or 7 fires in all, each 2 to 3 squares apart. Many other patterns work. You need the camp safe, 5 of 8 habitat trees saved, 25-60% of the grass burnt and at least 3 separate unburnt patches. One big blob or one long solid line fails.',
        'Mission C: 7 cells are burnt out of 20, which is 35%. 40% of 20 cells is 8 cells.',
        'Quiz: cool burns stay low and slow because the ground is damp; they cut fuel so later fires are smaller and cooler.',
      ]);
    },
    build(body, api) {
      const done = { a: false, b: false, c: false };
      let tabs = null, solved = false;
      const check = () => {
        if (!solved && done.a && done.b && done.c) { solved = true; api.solve(); }
        try { if (tabs) tabs.refresh(); } catch (e) { console.error(e); }
      };

      /* A: fire types */
      const nodeA = el('div', {},
        ER.notes({
          icon: '📒', title: 'Ranger notes: two kinds of fire',
          points: [
            { icon: '🌿', text: 'Aboriginal and Torres Strait Islander Peoples have used fire to care for Country for thousands of years.' },
            { icon: '🔥', text: 'A cool (cultural) burn is small, slow and low. It is lit early in the dry season, when the ground is damp. It burns grass and leaf litter, not the tree canopy.' },
            { icon: '🧩', text: 'Burns are lit in patches, so the ground is a mosaic of burnt and unburnt.' },
            { icon: '🍂', text: 'A cool burn clears away dry grass (fuel). With less fuel, a later fire has less to burn.' },
            { icon: '🌡️', text: 'A late dry season wildfire is hot, fast and huge. It is fed by built-up fuel, burns the canopy and kills trees and animals.' },
            { icon: '👁️', text: 'Knowledge holders read Country to choose the right fire, at the right time, in the right place.' },
          ],
          tip: 'Cool burns also bring fresh green shoots for animals, clear paths and protect hollow trees.',
        }),
        ER.sortTask({
          trayTitle: 'Fire cards',
          bins: [
            { id: 'cool', title: '🌿 Cool (cultural) burn', desc: 'Low, slow, patchy' },
            { id: 'hot', title: '🔥 Hot wildfire', desc: 'Fast, huge, destructive' },
          ],
          cards: [
            { cat: 'cool', content: 'Lit in the cool early dry season' },
            { cat: 'cool', content: 'Low flames that leave the tree canopy green' },
            { cat: 'cool', content: 'Patchy mosaic of burnt and unburnt ground' },
            { cat: 'cool', content: 'Lit by people who read Country, when the ground is damp' },
            { cat: 'hot', content: 'Burns hot in the late dry season' },
            { cat: 'hot', content: 'Spreads fast and wide, pushed by the wind' },
            { cat: 'hot', content: 'Burns the canopy and kills hollow trees and animals' },
            { cat: 'hot', content: 'Fed by years of built-up fuel, very hard to stop' },
          ],
          onSolved: () => { done.a = true; check(); },
        }));

      /* B: the fire game */
      const game = mountFireGame(() => { done.b = true; check(); });
      const nodeB = el('div', {},
        ER.notes({
          icon: '🔥', title: 'How to play',
          points: [
            { icon: '🔥', text: `You have ${STICKS} fire sticks. Tap the dry grass to light small cool fires. They spread slowly and only burn grass.` },
            { icon: '🎯', text: 'Goals: keep the camp 🏕️ safe, save most habitat trees 🐨, and leave a patchy mosaic (not too little burnt, not too much).' },
            { icon: '⚡', text: 'When you press Season ends, lightning starts a hot wildfire at the ⚡ spots on the left.' },
            { icon: '🧩', text: 'Why a mosaic works: burnt patches have little fuel left, so the wildfire slows down there.' },
            { icon: '🌿', text: 'Unburnt patches (3 or more grass cells joined together) are safe homes for animals.' },
          ],
          tip: 'Model: simplified numbers. Real burning is planned by knowledge holders of each Country. Teachers can invite local Aboriginal knowledge holders or the local AECG.',
        }),
        game.node);

      /* C: check the numbers */
      let lockDone = false, quizDone = false;
      const maybeC = () => { if (lockDone && quizDone) { done.c = true; check(); } };
      const grid = el('div', { class: 'burn-pic', role: 'img', 'aria-label': 'A grid of 20 cells, 5 across and 4 down. Burnt cells are dark, unburnt cells are green.' },
        PIC.join('').split('').map((ch) => el('span', { class: 'burn-pc ' + (ch === '#' ? 'b' : 'g') }, ch === '#' ? '🔥' : '🌿')));
      const lock = ER.answerLock({
        wrongNote: 'Count the cells again, then check your sum.',
        title: '🧮 Count and calculate',
        note: 'Each square is one cell of grass. Dark squares (🔥) are burnt.',
        items: [
          { q: 'How many cells are burnt?', a: 7, tol: 0 },
          { q: 'What percent of the 20 cells is burnt?', a: 35, tol: 0, unit: '%' },
          { q: 'How many burnt cells would make exactly 40%?', a: 8, tol: 0 },
        ],
        checkText: '🔓 Check my numbers',
        onSolved: () => { lockDone = true; maybeC(); },
      });
      const quiz = ER.quizSeq(QUIZ.map((q) => Object.assign({ extra: el('span') }, q)), () => { quizDone = true; maybeC(); }, '🧠 Why cool burn?');
      const nodeC = el('div', {},
        el('div', { class: 'card burn-pic-card' },
          el('h4', {}, '🔥 A small burnt patch'),
          el('p', { class: 'muted small' }, '5 cells across and 4 cells down. 🔥 = burnt, 🌿 = unburnt.'), grid),
        lock.node, quiz);

      tabs = ER.missionTabs([
        { id: 'a', icon: '🔎', label: 'Fire types', goal: 'Sort the cards into cool burn or wildfire.', node: nodeA, done: () => done.a },
        { id: 'b', icon: '🔥', label: 'Light the mosaic', goal: 'Light a cool-burn mosaic that saves the camp and habitat from the wildfire.', node: nodeB, done: () => done.b },
        { id: 'c', icon: '🧮', label: 'Check the numbers', goal: 'Work out the numbers, then answer the two questions.', node: nodeC, done: () => done.c },
      ]);
      body.append(el('p', { class: 'lead' }, '🔥 Use fire the cool way to care for Country.'), tabs.tabs, tabs.panel);
      if (ER.DEBUG) ER._burnStation = { done, get solved() { return solved; } };
      return () => { game.destroy(); };
    },
  });
})();
