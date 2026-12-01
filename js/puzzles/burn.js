/* Station: Cool Burn. Cultural (cool) burning, mosaic burning and how it differs from hot late-season wildfire.
   Model: simplified numbers. The fire model below is pure (no DOM) so it can be unit-tested in node.
   Two environments share one engine: each is a plain definition (map, lightning spots, wind, sticks, pass rules). */
(function () {
  /* ---------------------------------------------------------------- MODEL */
  /* Map key: . grass   T tree   H habitat (hollow) tree   F fire-sensitive tree   ~ water   R rock
              C camp    N town house */
  const MAP1 = [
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
  const MAP2 = [
    'TTT~~TTTTTT..NNN.TTT',
    'TTT~~TTTTTTT..N..TTT',
    'TTTTTTTTTTTTT....TTT',
    'RRRRRRRRRRRRR....RRR',
    '....................',
    '.T...FFF.......T....',
    '.....FFF............',
    '...........R...~~...',
    '..R........R...~~..T',
    '.......T............',
    '.T.....R.......T....',
    '..........R.........',
  ];
  const W = 20, H = 12;
  const P = {
    COOL_P: 0.5, COOL_DUR: 4, WILD_DUR: 3,
    G3: { e: 0.97, v: 0.85, w: 0.65 },   // wildfire spread into heavy fuel (e = downwind, v = across the wind, w = into the wind)
    G1: { e: 0.5, v: 0.4, w: 0.25 },     // ... and into low, cool-burnt fuel
    T_HI: 0.7, T_LO: 0.04,               // chance a tree catches from a hot / a low fire
  };
  const ENVS = [
    {
      id: 'wood', name: 'Grassy woodland', short: 'Grassy woodland', map: MAP1,
      blurb: 'A river, a camp and old habitat trees. The wildfire is pushed east by the wind.',
      starts: [[0, 5], [1, 6]], wind: [1, 0], windText: 'blows east →', sticks: 10,
      strikeText: 'on the far side, on the left', protect: 'the camp',
      rules: { camp: true, hollowFrac: 0.6, stand: false, pctMin: 25, pctMax: 60, patches: 3, minP: 3 },
    },
    {
      id: 'hill', name: 'Hillside forest', short: 'Hillside forest', map: MAP2,
      blurb: 'A town sits behind a rock ridge, with one narrow gap. Fire-sensitive palms grow in the open. The wildfire is pushed north.',
      starts: [[3, 11], [9, 10], [16, 11]], wind: [0, -1], windText: 'blows north ↑', sticks: 8,
      strikeText: 'at the bottom of the hill', protect: 'the town',
      rules: { camp: true, hollowFrac: 0, stand: true, pctMin: 30, pctMax: 55, patches: 2, minP: 3 },
    },
  ];

  function hash(a, b, c) {
    let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }
  /* The fire is "random" but fixed: every edge between two cells has its own fixed dice roll.
     So the same lit cells always give the same result, whatever order they are lit in. */
  function newWorld(env) {
    env = env || ENVS[0];
    const type = [], fuel = [], animal = [];
    const emo = ['🐨', '🦉', '🦎', '🦇', '🦜', '🐨', '🦎', '🦉'];
    let hn = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const ch = env.map[y][x], i = y * W + x;
      const t = ch === '.' ? 'g' : ch === 'T' ? 't' : ch === 'H' ? 'h' : ch === 'F' ? 's' : ch === '~' ? 'w' : ch === 'R' ? 'r' : 'c';
      type[i] = t; fuel[i] = t === 'g' ? 3 : 0; animal[i] = t === 'h' ? emo[hn++ % emo.length] : '';
    }
    return {
      env, type, fuel, animal, burn: new Array(W * H).fill(-1), inten: new Array(W * H).fill(0),
      charred: new Array(W * H).fill(0), dead: new Array(W * H).fill(0), mode: 'cool', campBurnt: false, tick: 0,
    };
  }
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const isTree = (t) => t === 't' || t === 'h' || t === 's';
  function grassTotal(w) { let n = 0; w.type.forEach((t) => { if (t === 'g') n++; }); return n; }
  function ignite(w, i, inten) { w.burn[i] = 0; w.inten[i] = inten; }
  function canLight(w, i) { return w.type[i] === 'g' && w.fuel[i] > 0 && w.burn[i] < 0; }
  function burning(w) { for (let i = 0; i < w.burn.length; i++) if (w.burn[i] >= 0) return true; return false; }
  function step(w) {
    const wild = w.mode === 'wild', dur = wild ? P.WILD_DUR : P.COOL_DUR, maxd = wild ? 2 : 3;
    const wind = w.env.wind;
    const add = [];
    for (let i = 0; i < w.burn.length; i++) {
      const a = w.burn[i]; if (a < 0) continue;
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const dot = dx * wind[0] + dy * wind[1], dn = dot > 0 ? 'e' : dot < 0 ? 'w' : 'v';
        const j = ny * W + nx; if (w.burn[j] >= 0 || add.indexOf(j) >= 0) continue;
        const tj = w.type[j]; let p = 0;
        if (tj === 'g') {
          if (w.fuel[j] <= 0) continue;
          if (!wild) p = P.COOL_P; else p = (w.fuel[j] >= 3 ? P.G3 : P.G1)[dn];
        } else if (isTree(tj) && wild && !w.dead[j]) p = w.inten[i] >= 3 ? P.T_HI : P.T_LO;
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
  function startWild(w) { for (const [x, y] of w.env.starts) { const i = y * W + x; if (w.type[i] === 'g' && w.fuel[i] > 0) ignite(w, i, w.fuel[i]); } }
  function stats(w) {
    const tot = grassTotal(w); let burnt = 0;
    for (let i = 0; i < w.type.length; i++) if (w.type[i] === 'g' && (w.charred[i] === 1 || (w.mode === 'cool' && w.burn[i] >= 0))) burnt++;
    return { tot, burnt, pct: Math.round(burnt / tot * 100) };
  }
  function refuge(w) {   // separate patches (4-connected, minP+ cells) of grass that the cool burn left unburnt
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
      if (size >= w.env.rules.minP) n++;
    }
    return n;
  }
  function judge(coolStats, patches, w) {
    const R = w.env.rules;
    let hol = 0, hs = 0, st = 0, ss = 0;
    w.type.forEach((t, i) => {
      if (t === 'h') { hol++; if (!w.dead[i]) hs++; }
      if (t === 's') { st++; if (!w.dead[i]) ss++; }
    });
    const needH = Math.ceil(hol * R.hollowFrac);
    const r = { pct: coolStats.pct, patches, camp: !w.campBurnt, hollow: hs, hollowTotal: hol, needH, stand: ss, standTotal: st };
    r.pctOK = r.pct >= R.pctMin && r.pct <= R.pctMax;
    r.patchOK = patches >= R.patches;
    r.hollowOK = hs >= needH;
    r.standOK = ss >= st;                 // fire-sensitive trees: every single one must survive
    r.pass = r.camp && r.hollowOK && r.standOK && r.pctOK && r.patchOK;
    return r;
  }
  function simulate(lit, envIdx) {
    const w = newWorld(ENVS[envIdx || 0]);
    lit.forEach((i) => { if (canLight(w, i)) ignite(w, i, 3); });
    let g = 0; while (burning(w) && g++ < 400) step(w);
    const st = stats(w), patches = refuge(w);
    seasonEnd(w); startWild(w); g = 0; while (burning(w) && g++ < 400) step(w);
    return judge(st, patches, w);
  }
  if (typeof module !== 'undefined') module.exports = { simulate, newWorld, W, H, P, ENVS, canLight, step, burning, ignite, seasonEnd, startWild, stats, refuge, judge };
  if (typeof ER === 'undefined') return;

  /* ------------------------------------------------------------------ UI */
  const el = ER.el;
  const CS = 40, CW = W * CS, CH = H * CS;
  const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

  function mountFireGame(envIdx, onPass) {
    const env = ENVS[envIdx], R = env.rules, STICKS = env.sticks, STARTS = env.starts;
    let w = newWorld(env);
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
          emoji(c, env.map[(i / W) | 0][i % W] === 'C' ? '🏕️' : '🏠', x + CS / 2, y + CS / 2 + 1, 30, w.campBurnt ? 0.5 : 1);
          if (w.campBurnt) { c.fillStyle = 'rgba(30,20,15,0.55)'; c.fillRect(x, y, CS, CS); c.strokeStyle = '#ff6b4a'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 8, y + 8); c.lineTo(x + 32, y + 32); c.moveTo(x + 32, y + 8); c.lineTo(x + 8, y + 32); c.stroke(); }
        } else { // tree, hollow tree or fire-sensitive tree
          const dead = w.dead[i];
          c.fillStyle = dead ? '#3b2f28' : t === 's' ? '#4f9a74' : '#86a85f'; c.fillRect(x, y, CS, CS);
          if (dead) {
            c.strokeStyle = '#120d0a'; c.lineWidth = 4; c.lineCap = 'round';
            c.beginPath(); c.moveTo(x + 20, y + 36); c.lineTo(x + 20, y + 10); c.moveTo(x + 20, y + 24); c.lineTo(x + 10, y + 14); c.moveTo(x + 20, y + 19); c.lineTo(x + 30, y + 10); c.stroke();
          } else emoji(c, t === 's' ? '🌴' : '🌳', x + CS / 2, y + CS / 2, 32);
          if (t === 's') {
            c.save(); c.strokeStyle = dead ? '#ff6b4a' : '#e9fff3'; c.lineWidth = 2; c.setLineDash([5, 4]); c.strokeRect(x + 2, y + 2, CS - 4, CS - 4); c.restore();
            if (dead) { c.strokeStyle = '#ff6b4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 8, y + 8); c.lineTo(x + 32, y + 32); c.moveTo(x + 32, y + 8); c.lineTo(x + 8, y + 32); c.stroke(); }
          }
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
      const wx = env.wind[0], wy = env.wind[1];
      const sp = wild ? 30 : 10;   // smoke drifts the way the wind blows
      particles.push({ x, y, vx: wx * (sp + Math.random() * 10), vy: wy * (sp + Math.random() * 10) - (wild ? 34 : 20) - Math.random() * 18, age: 0, max: 1.4 + Math.random() * 1.4, r: wild ? 7 + Math.random() * 8 : 4 + Math.random() * 5, k: wild ? 0 : 1, spark: false });
      if (wild && Math.random() < 0.5) particles.push({ x, y, vx: wx * (30 + Math.random() * 40), vy: wy * (30 + Math.random() * 40) - 40 - Math.random() * 50, age: 0, max: 0.6 + Math.random() * 0.5, r: 1.8, k: 2, spark: true });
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
        for (const i of out) if (isTree(w.type[i]) && Math.random() < 0.2) ER.sfx.tap();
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
        p.x += p.vx * dt; p.y += p.vy * dt; if (!p.spark) p.r += dt * 4;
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
        state = 'strike'; flash = 1; setPhase('⚡ Late dry season: lightning strikes ' + env.strikeText + '!', 'wild');
        ER.sfx.hurt(); updateHud();
        later(() => { startWild(w); state = 'wild'; tickAcc = 0; setPhase('🔥 WILDFIRE! Hot, fast and wind-driven (the wind ' + env.windText + '). Watch what the fuel does.', 'wild'); updateHud(); }, 1500);
      }, 1800);
    }
    function finishWild() {
      state = 'result'; dirty = true;
      result = judge(coolStats, coolPatches, w);
      showResult(result); updateHud();
    }
    function showResult(r) {
      const line = (ok, text) => el('li', { class: ok ? 'good' : 'bad' }, (ok ? '✅ ' : '❌ ') + text);
      const pctWord = r.pct < R.pctMin ? 'too little burnt, most fuel was left heavy' : r.pct > R.pctMax ? 'too much burnt, that is not a patchy mosaic' : 'a good amount';
      const place = env.id === 'hill' ? '🏠 The town' : '🏕️ The camp';
      const lines = [line(r.camp, r.camp ? `${place} is safe.` : `${place === '🏠 The town' ? '🏠 The wildfire reached the town.' : '🏕️ The wildfire reached the camp.'}`)];
      if (R.hollowFrac) lines.push(line(r.hollowOK, `🌳 Habitat trees saved: ${r.hollow} of ${r.hollowTotal} (you need ${r.needH}).`));
      if (R.stand) lines.push(line(r.standOK, `🌴 Fire-sensitive trees saved: ${r.stand} of ${r.standTotal} (you need all ${r.standTotal}).`));
      lines.push(line(r.pctOK, `🌾 Your cool burn covered ${r.pct}% of the grass: ${pctWord}.`));
      lines.push(line(r.patchOK, r.patchOK ? '🌿 Enough unburnt refuge patches were left for animals.' : '🌿 Too few unburnt refuge patches were left for animals.'));
      const box = el('div', { class: 'burn-result ' + (r.pass ? 'win' : 'lose') },
        el('h4', {}, r.pass ? '🎉 Country cared for!' : '🔥 Not this time. Try a new pattern.'), el('ul', {}, ...lines));
      if (!r.pass) {
        const tip = r.pct < R.pctMin ? 'Light more of your sticks, and spread them out over the map.'
          : r.pct > R.pctMax ? 'Too much ground burnt. Light fires further apart so they stay small.'
          : (R.stand && !r.standOK) ? 'Fire-sensitive trees must not burn at all. A fire next to them is very likely to catch them. What could you burn first, around them, to take away the fuel?'
          : (!r.camp || !r.hollowOK) ? `Think about where the wildfire has to pass to reach ${env.protect}${R.hollowFrac ? ' and the habitat trees' : ''}. Burnt ground slows it down.`
          : 'Leave some separate islands of unburnt grass. Do not light one long line or one big blob.';
        box.append(el('p', { class: 'muted small' }, 'Press "Start again" and try a new pattern. ' + tip));
      }
      else box.append(el('p', { class: 'muted small' }, 'Small, patchy cool burns cut the fuel in the right places, so the late wildfire was weaker and stopped.'));
      msg.className = 'burn-msg'; msg.replaceChildren(box);
      try { box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ }
      setPhase(r.pass ? '✅ Environment complete: you built a mosaic.' : '↺ Press "Start again" to try another pattern.', r.pass ? 'good' : 'cool');
      if (r.pass) { ER.sfx.good(); if (!passed) { passed = true; try { onPass(); } catch (e) { console.error(e); } } } else ER.sfx.bad();
    }
    function reset() {
      if (state === 'between' || state === 'strike') return;
      timeouts.splice(0).forEach(clearTimeout);
      w = newWorld(env); state = 'cool'; sticks = STICKS; lit = []; coolStats = null; result = null; particles.length = 0; tickAcc = 0; dirty = true;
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
      legendItem({ background: '#4b3d34' }, 'burnt'), el('span', { class: 'burn-leg' }, '🌳 tree'),
      R.hollowFrac ? el('span', { class: 'burn-leg' }, '🐨 habitat tree') : '',
      R.stand ? el('span', { class: 'burn-leg' }, '🌴 fire-sensitive tree') : '',
      legendItem({ background: '#4a8fc2' }, env.id === 'hill' ? 'spring' : 'river'),
      env.id === 'hill' ? legendItem({ background: '#b3a58a' }, 'rock') : '',
      el('span', { class: 'burn-leg' }, env.id === 'hill' ? '🏠 town' : '🏕️ camp'), el('span', { class: 'burn-leg' }, '⚡ lightning will strike here'));
    const hollowN = w.type.filter((t) => t === 'h').length, standN = w.type.filter((t) => t === 's').length;
    const goalBits = [env.id === 'hill' ? 'town safe' : 'camp safe'];
    if (R.hollowFrac) goalBits.push(`${Math.ceil(hollowN * R.hollowFrac)} of ${hollowN} habitat trees saved`);
    if (R.stand) goalBits.push(`all ${standN} fire-sensitive trees 🌴 unburnt`);
    goalBits.push(`${R.pctMin}% to ${R.pctMax}% of grass cool-burnt`, `at least ${R.patches} unburnt patches left for animals`);
    const goal = el('div', { class: 'burn-goal' }, el('b', {}, '🎯 To win: '), goalBits.join(' · '));

    const node = el('div', { class: 'burn-game' },
      el('p', { class: 'burn-blurb' }, el('b', {}, env.name + '. '), env.blurb),
      el('div', { class: 'burn-bar' },
        el('div', { class: 'burn-stat' }, el('span', { class: 'muted small' }, 'Fire sticks'), stickBar),
        el('div', { class: 'burn-stat' }, el('span', { class: 'muted small' }, 'Grass burnt'), pctOut),
        el('div', { class: 'burn-stat' }, el('span', { class: 'muted small' }, 'Wildfire wind'), el('b', { class: 'burn-wind' }, '💨 ' + env.windText))),
      goal,
      phase,
      el('div', { class: 'burn-canvas-wrap' }, canvas),
      legend,
      el('div', { class: 'row-center burn-btns' }, endBtn, fastBtn, resetBtn),
      msg);
    reset();
    raf = requestAnimationFrame(frame);

    const dbg = {
      W, H, simulate: (l) => simulate(l, envIdx), get world() { return w; }, get state() { return state; }, get result() { return result; },
      light: lightAt, endSeason, reset, setSpeed(s) { speed = s; }, get sticks() { return sticks; }, get lit() { return lit; },
      stats: () => stats(w), env,
    };
    if (ER.DEBUG) { if (envIdx === 0) ER._burn = dbg; else ER._burn2 = dbg; }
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
  // burnt cells of the fixed 5 x 4 picture in mission 2 (row by row)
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
      'Environment 1: fire runs fast through thick dry grass but slows down in ground that was burnt earlier and has only regrown low. Look at the river: where could the wildfire get across it to reach the camp? Think about spaced-out small fires, with gaps of unburnt grass between them.',
      'Environment 2 is a different puzzle. The wind and the lightning are in new places, and the fire-sensitive trees 🌴 must not burn at all. A fire right beside heavy dry grass catches them easily, so think about what to burn first, around them. You will also need to protect the town.',
    ],
    answerKey() {
      return ER.keyList([
        'Environment 1 (Grassy woodland): the lightning is on the left and the wind pushes the wildfire east to the camp. You need the camp safe, 5 of 8 habitat trees saved, 25-60% of the grass burnt and at least 3 separate unburnt patches. One big blob or one long solid line fails. An example that wins (column, row, counted from the top left, 6 fires): (11,10) (16,9) (10,7) (12,5) (9,9) (16,12). Many other spaced-out patterns also work.',
        'Environment 2 (Hillside forest): the lightning is at the bottom and the wind pushes the wildfire north, up through the narrow gap in the rock ridge to the town. You need the town safe, ALL 6 fire-sensitive palms unburnt, 30-55% of the grass burnt and at least 2 unburnt patches. Idea: burn the grass all around the palms, and plug the gap near the town. An example that wins (8 fires): in the gap (14,2) (16,3); around the palms (6,5) (4,5) (5,7) (9,6); and in the field (8,8) (14,6). The Environment 1 pattern does not win here.',
        'Mission 2: 7 cells are burnt out of 20, which is 35%. 40% of 20 cells is 8 cells.',
        'Quiz: cool burns stay low and slow because the ground is damp; they cut fuel so later fires are smaller and cooler.',
      ]);
    },
    build(body, api) {
      const done = { game: false, nums: false };
      const passedEnv = [false, false];
      let tabs = null, solved = false;
      const check = () => {
        if (!solved && done.game && done.nums) { solved = true; api.solve(); }
        try { if (tabs) tabs.refresh(); } catch (e) { console.error(e); }
      };

      /* Mission 1: the fire game, two environments */
      const games = [null, null];
      const panels = [], btns = [];
      let active = 0;
      const showEnv = (k) => {
        active = k;
        panels.forEach((p, n) => { p.hidden = n !== k; });
        btns.forEach((b, n) => { b.classList.toggle('on', n === k); b.setAttribute('aria-selected', n === k ? 'true' : 'false'); });
      };
      const updateTicks = () => {
        btns.forEach((b, n) => { b.querySelector('.burn-tick').textContent = passedEnv[n] ? ' ✅' : ''; b.classList.toggle('ok', passedEnv[n]); });
      };
      const onPass = (k) => () => {
        passedEnv[k] = true;
        try { updateTicks(); } catch (e) { console.error(e); }
        if (passedEnv[0] && passedEnv[1]) done.game = true;
        check();
      };
      ENVS.forEach((e, k) => {
        games[k] = mountFireGame(k, onPass(k));
        panels.push(el('div', { class: 'burn-envpanel', role: 'tabpanel' }, games[k].node));
        const b = el('button', { class: 'burn-envtab', type: 'button', role: 'tab', 'aria-selected': 'false' },
          el('span', {}, `Environment ${k + 1}: ${e.short}`), el('span', { class: 'burn-tick' }));
        b.addEventListener('click', () => { ER.sfx.tap(); showEnv(k); });
        btns.push(b);
      });
      const envTabs = el('div', { class: 'burn-envtabs', role: 'tablist', 'aria-label': 'Choose an environment' }, ...btns);
      showEnv(0);

      const nodeGame = el('div', {},
        ER.notes({
          icon: '📒', title: 'Ranger notes: cool burn or wildfire?',
          points: [
            { icon: '🌿', text: 'A cool (cultural) burn is small, slow and low. It is lit in the cooler months, when the ground is damp. It burns grass, not the tree canopy.' },
            { icon: '🌡️', text: 'A late dry season wildfire is hot, fast and huge. It is pushed by wind, burns the canopy and kills trees and animals.' },
            { icon: '🍂', text: 'Dry grass is fuel. A cool burn clears fuel, so a later fire has less to burn and slows down.' },
            { icon: '🧩', text: 'Burns are lit in patches. This mosaic of burnt and unburnt ground gives animals safe islands and stops fire spreading.' },
            { icon: '👁️', text: 'Knowledge holders read Country (plants, animals, weather, wind) to choose the right fire, at the right time, in the right place.' },
          ],
          tip: 'Model: simplified numbers. Real burning is planned by knowledge holders of each Country. Teachers can invite local Aboriginal knowledge holders or the local AECG.',
        }),
        el('p', { class: 'muted small burn-how' }, '🔥 Tap dry grass to light fire sticks. Press ', el('b', {}, 'Season ends'), ' to see lightning start a wildfire. Pass both environments.'),
        envTabs, ...panels);

      /* Mission 2: check the numbers */
      let lockDone = false, quizDone = false;
      const maybeNums = () => { if (lockDone && quizDone) { done.nums = true; check(); } };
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
        onSolved: () => { lockDone = true; maybeNums(); },
      });
      const quiz = ER.quizSeq(QUIZ.map((q) => Object.assign({ extra: el('span') }, q)), () => { quizDone = true; maybeNums(); }, '🧠 Why cool burn?');
      const nodeNums = el('div', {},
        el('div', { class: 'card burn-pic-card' },
          el('h4', {}, '🔥 A small burnt patch'),
          el('p', { class: 'muted small' }, '5 cells across and 4 cells down. 🔥 = burnt, 🌿 = unburnt.'), grid),
        lock.node, quiz);

      tabs = ER.missionTabs([
        { id: 'game', icon: '🔥', label: 'Light the mosaic', goal: 'Light a cool-burn mosaic that saves the people and the Country in both environments.', node: nodeGame, done: () => done.game },
        { id: 'nums', icon: '🧮', label: 'Check the numbers', goal: 'Work out the numbers, then answer the two questions.', node: nodeNums, done: () => done.nums },
      ]);
      body.append(el('p', { class: 'lead' }, '🔥 Use fire the cool way to care for Country.'), tabs.tabs, tabs.panel);
      if (ER.DEBUG) ER._burnStation = { done, passedEnv, get solved() { return solved; }, showEnv };
      return () => { games.forEach((g) => g && g.destroy()); };
    },
  });
})();
