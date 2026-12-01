/* Station 4: Fish Traps. Stone fish-trap design game + seasonal stock model. (Simplified model, not real numbers.) */
(function () {
  /* ================= MODEL (pure functions, also unit-tested in node) ================= */
  const COLS = 24, ROWS = 14;
  const RIVER_TOP = 1, RIVER_BOT = 10;           // river rows (0 and 11 are banks)
  const MOUTH = { c0: 14, c1: 15, row: 11 };     // opening from the river into the pond
  const POND = { c0: 12, c1: 17, r0: 12, r1: 13 };
  const BUDGET = 30;
  let NEED = 6;                                // fish the community needs each season
  const START = { J: 18, M: 16, L: 34 };          // river stock at the start (juvenile, medium, large)
  const START_TOTAL = START.J + START.M + START.L;
  const HEALTHY = 0.7;                            // stock must stay at or above this share of the start
  const SEASONS = 3;
  const P = { birth: 1.5, cap: 130, ls: 0.75 };
  const GAPS = { none: 0, small: 2, medium: 3, large: 4 }; // fish SMALLER than this size slip out (1 young, 2 medium, 3 large)

  /* kinds of cell: 0 land, 1 river, 2 mouth or pond */
  function kindAt(c, r) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return 0;
    if (r >= RIVER_TOP && r <= RIVER_BOT) return 1;
    if (r === MOUTH.row && c >= MOUTH.c0 && c <= MOUTH.c1) return 2;
    if (r >= POND.r0 && r <= POND.r1 && c >= POND.c0 && c <= POND.c1) return 2;
    return 0;
  }
  const idx = (c, r) => r * COLS + c;
  function emptyWalls() { return new Uint8Array(COLS * ROWS); }
  function canBuild(c, r) { return c >= 1 && c <= COLS - 2 && r >= RIVER_TOP && r <= RIVER_BOT; }
  function countWalls(w) { let n = 0; for (let i = 0; i < w.length; i++) n += w[i] ? 1 : 0; return n; }

  function rng(seed) {                             // mulberry32
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashDesign(walls, gap, year) {
    let h = 2166136261 ^ (year * 7919) ^ (GAPS[gap] * 104729);
    for (let i = 0; i < walls.length; i++) if (walls[i]) { h ^= i + 1; h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  /* distance (through water) to the downstream end, and a flow direction for every river cell */
  function flowField(walls) {
    const D = new Int32Array(COLS * ROWS).fill(-1);
    const q = [];
    for (let r = RIVER_TOP; r <= RIVER_BOT; r++) if (!walls[idx(COLS - 1, r)]) { D[idx(COLS - 1, r)] = 0; q.push([COLS - 1, r]); }
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let h = 0; h < q.length; h++) {
      const [c, r] = q[h];
      dirs.forEach(([dc, dr]) => {
        const nc = c + dc, nr = r + dr;
        if (kindAt(nc, nr) !== 1 || walls[idx(nc, nr)] || D[idx(nc, nr)] >= 0) return;
        D[idx(nc, nr)] = D[idx(c, r)] + 1; q.push([nc, nr]);
      });
    }
    const G = new Float32Array(COLS * ROWS * 2);
    for (let r = RIVER_TOP; r <= RIVER_BOT; r++) for (let c = 0; c < COLS; c++) {
      const d = D[idx(c, r)];
      if (d < 0) continue;
      let gx = 0, gy = 0;
      dirs.forEach(([dc, dr]) => {
        const nc = c + dc, nr = r + dr;
        if (kindAt(nc, nr) !== 1) return;
        const nd = D[idx(nc, nr)];
        if (nd >= 0 && nd < d) { gx += dc * (d - nd); gy += dr * (d - nd); }
      });
      const m = Math.hypot(gx, gy) || 1;
      G[idx(c, r) * 2] = gx / m; G[idx(c, r) * 2 + 1] = gy / m;
    }
    return { D, G };
  }
  function riverOpen(walls) {                       // can water (and fish) get from the upstream end to the downstream end?
    const { D } = flowField(walls);
    for (let r = RIVER_TOP; r <= RIVER_BOT; r++) if (D[idx(0, r)] >= 0) return true;
    return false;
  }

  let POND_PULL = 0.75;
  /* One season's run. Step it for animation, or run it to the end for the result. */
  function createSeason(walls, gap, stock, year) {
    const rand = rng(hashDesign(walls, gap, year));
    const open = riverOpen(walls);
    const ff = flowField(walls);
    const fish = [];
    ['J', 'M', 'L'].forEach((k, ki) => {
      for (let i = 0; i < stock[k]; i++) fish.push({
        size: ki + 1, x: 0.4, y: RIVER_TOP + 0.5 + rand() * (RIVER_BOT - RIVER_TOP),
        start: Math.floor(rand() * 180), speed: 0.075 + rand() * 0.035 + (ki === 2 ? 0.01 : 0),
        state: open ? 'wait' : 'stuck', ang: 0, wob: rand() * 6.28, lure: 0.2 + rand() * 1.6,
      });
    });
    return { walls, gap, stock, year, fish, tick: 0, open, ff, rand, maxTicks: 1200, done: !open };
  }
  function stepSeason(S) {
    if (S.done) return;
    S.tick++;
    const { walls, ff, rand } = S;
    let active = 0;
    for (const f of S.fish) {
      if (f.state === 'wait') { if (S.tick >= f.start) f.state = 'swim'; else { active++; continue; } }
      if (f.state !== 'swim') continue;
      active++;
      const c = Math.min(COLS - 1, Math.max(0, Math.floor(f.x))), r = Math.floor(f.y);
      let dx = 1, dy = 0;
      if (kindAt(c, r) === 1) {
        const gi = idx(c, r) * 2;
        if (ff.D[idx(c, r)] >= 0) { dx = 0.35 + ff.G[gi] * 1.25; dy = ff.G[gi + 1] * 1.25; }
        // a little eddy draws fish near the mouth (bank row only)
        if (r >= RIVER_BOT - 2 && f.x > MOUTH.c0 - 2 && f.x < MOUTH.c1 + 2) dy += POND_PULL * f.lure * (r - (RIVER_BOT - 3)) / 3;
        f.wob += 0.12 + rand() * 0.1;
        dy += Math.sin(f.wob) * 0.35 + (rand() - 0.5) * 0.7;
        dx += (rand() - 0.5) * 0.3;
      } else { dx = 0; dy = 1; }                    // inside the mouth: swim into the pond
      const m = Math.hypot(dx, dy) || 1;
      const vx = dx / m * f.speed, vy = dy / m * f.speed;
      const free = (x, y) => {
        const k = kindAt(Math.floor(x), Math.floor(y));
        return k === 2 || (k === 1 && !walls[idx(Math.floor(x), Math.floor(y))]);
      };
      const nx = f.x + vx, ny = f.y + vy;
      if (nx >= COLS - 0.3 && kindAt(COLS - 1, Math.floor(f.y)) === 1) { f.state = 'passed'; f.x = COLS - 0.3; continue; }
      if (free(nx, ny)) { f.x = nx; f.y = ny; }
      else if (free(nx, f.y)) f.x = nx;
      else if (free(f.x, ny)) f.y = ny;
      else { f.y += (rand() - 0.5) * 0.08; }
      f.ang = Math.atan2(vy, vx);
      if (f.y >= POND.r0 + 0.1 && kindAt(Math.floor(f.x), Math.floor(f.y)) === 2) f.state = 'pond';
      if (f.x < 0.1) f.x = 0.1;
    }
    if (active === 0 || S.tick >= S.maxTicks) {
      S.fish.forEach((f) => { if (f.state === 'swim' || f.state === 'wait') f.state = 'stuck'; });
      S.done = true;
    }
  }
  /* outcome after the run: which pond fish are kept, which slip out through the gap */
  function seasonResult(S) {
    const gs = GAPS[S.gap];
    const caught = { J: 0, M: 0, L: 0 }, released = { J: 0, M: 0, L: 0 }, passed = { J: 0, M: 0, L: 0 };
    const key = ['', 'J', 'M', 'L'];
    S.fish.forEach((f) => {
      const k = key[f.size];
      if (f.state === 'pond') { if (f.size < gs) { released[k]++; f.slips = true; } else caught[k]++; }
      else passed[k]++;
    });
    const surv = { J: S.stock.J - caught.J, M: S.stock.M - caught.M, L: S.stock.L - caught.L };
    return {
      year: S.year, run: Object.assign({}, S.stock), caught, released, passed, blocked: !S.open,
      totalCaught: caught.J + caught.M + caught.L,
      totalReleased: released.J + released.M + released.L,
      surv,
    };
  }
  /* next year's run, from the fish left alive. Juveniles grow up, adults make new juveniles. */
  function nextStock(res) {
    let { J, M, L } = res.surv;
    if (res.blocked) { J = Math.round(J * 0.6); M = Math.round(M * 0.6); L = Math.round(L * 0.6); }
    const total = J + M + L, breeders = M + L;
    const births = Math.round(breeders * P.birth * Math.max(0, 1 - total / P.cap) * (res.blocked ? 0.5 : 1));
    return { J: births, M: Math.round(J * 0.85), L: Math.round(M * 0.9 + L * P.ls) };
  }
  const stockTotal = (s) => s.J + s.M + s.L;

  function finishSeason(S) { let g = 0; while (!S.done && g++ < 5000) stepSeason(S); return S; }
  function runAll(walls, gap) {
    let stock = Object.assign({}, START);
    const seasons = [];
    for (let y = 1; y <= SEASONS; y++) {
      const S = finishSeason(createSeason(walls, gap, stock, y));
      const res = seasonResult(S);
      res.next = nextStock(res);
      res.health = (res.next.M + res.next.L) / (START.M + START.L);
      seasons.push(res);
      stock = res.next;
    }
    return evaluate(seasons);
  }
  function evaluate(seasons) {
    const feedOk = seasons.every((s) => s.totalCaught >= NEED);
    const healthOk = seasons.every((s) => s.health >= HEALTHY);
    const young = seasons.reduce((a, s) => a + s.caught.J, 0), all = seasons.reduce((a, s) => a + s.totalCaught, 0);
    const youngOk = young <= 0.1 * all;            // young fish must be let go, not kept
    return { seasons, feedOk, healthOk, youngOk, win: feedOk && healthOk && youngOk };
  }

  const MODEL = { COLS, ROWS, RIVER_TOP, RIVER_BOT, MOUTH, POND, BUDGET, NEED, START, START_TOTAL, HEALTHY, SEASONS, GAPS, kindAt, idx, emptyWalls, canBuild, countWalls,
    flowField, riverOpen, createSeason, stepSeason, seasonResult, nextStock, runAll, evaluate, stockTotal, finishSeason,
    setPull(v) { POND_PULL = v; }, P, setNeed(n) { NEED = n; } };
  if (typeof module !== 'undefined') module.exports = MODEL;
  if (typeof ER === 'undefined') return;
  window.FISHMODEL = MODEL;

  /* ================= STATION UI ================= */
  const { el } = ER;
  const M = MODEL;
  const CELL = 40, CW = COLS * CELL, CH = ROWS * CELL;
  const GAP_PX = { none: 0, small: 10, medium: 17, large: 28 };
  const FISH_LEN = [0, 7, 11, 16], FISH_THICK = [0, 4, 6, 8.5];
  const FISH_COL = [null, '#ffe27a', '#d6e8f7', '#ff8a3d'];
  const CLS = ['', 'J', 'M', 'L'];
  const hash2 = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  ER.register({
    id: 'fish',
    title: 'Fish Traps',
    icon: '🐟',
    kind: 'game',
    tagline: 'Build a stone fish trap that feeds people and fish',
    code: { letter: 'L', number: 4 },
    fact: 'Stone fish traps like Baiame’s Ngunnhu at Brewarrina (NSW) and the Budj Bim eel systems of the Gunditjmara Peoples (Victoria, World Heritage listed in 2019) are thousands of years old. Their walls, gaps and ponds guided fish, let young fish go and worked with the flow of the water.',
    hints: [
      'Mission B: fish drift DOWNSTREAM with the water and slide along walls. Try a wall that starts on the top bank and slopes down towards the pond opening on the bottom bank, and leave water open beside it so the river still flows.',
      'Mission B: catching nearly every fish empties the river, so leave some water open for fish to pass. Pick a gap that lets the young fish go (a large gap lets almost every fish go, so you catch nothing). Read the table after each run: too few caught means guide more fish in, too many adults taken means let more pass.',
    ],
    answerKey() {
      return ER.keyList([
        'Mission A: V-shaped stone walls = guide fish into the pond; a gap = lets small young fish go; harvest in the seasonal run = fish are plentiful and moving; channels and weirs = work with the natural flow; holding pond = keeps fish alive until needed.',
        'Mission B (one example): a diagonal line of 8 stones. Start at the top bank, about a third of the way across the river, and go one step right and one step down each time. End two rows above the bottom bank, just above the pond opening, so water stays open beside the wall. Choose the Small (or Medium) gap. You need at least 6 fish each season, young fish let go, and the gauge above the line. A Large gap catches nothing and No gap keeps young fish, so both fail.',
        'Mission C: total caught = 24 + 20 + 28 = 72; Season 1 young fish released = 15 of 20 = 75%; Season 3 run minus Season 1 run = 100 - 80 = 20 more fish. Quiz: gaps let young fish grow up (so there are fish next year); timing fishing to the run means fish are plentiful.',
      ]);
    },
    build(body, api) {
      const done = { a: false, b: false, c: false };
      let raf = 0;
      const cleanups = [];
      let solvedOnce = false;

      /* ---------------- Mission A: read the river ---------------- */
      const notes = ER.notes({
        icon: '📒', title: 'Ranger notes: stone fish traps',
        points: [
          { icon: '🧱', text: 'Stone fish traps are thousands of years old. Two famous ones are Baiame’s Ngunnhu at Brewarrina (NSW) and the Budj Bim eel channels, weirs and ponds (Gunditjmara Peoples, Victoria).' },
          { icon: '🌊', text: 'Stone walls steer fish into ponds, where they stay alive until they are needed.' },
          { icon: '🌧️', text: 'Harvest is timed to the seasonal run, when floods or rising water move the fish.' },
          { icon: '🐟', text: 'Gaps and gates let small, young fish go, so there are fish next year.' },
          { icon: '🤝', text: 'Care for the traps is shared across Peoples and passed down the generations.' },
        ],
        tip: 'Channels and weirs work WITH the flow of the water. Big dams block it.',
      });
      const matchNode = ER.matchTask({
        layout: 'wide', noun: 'matched correctly', checkText: '✔ Check my matches',
        slots: [
          { label: 'V-shaped stone walls', accept: 'v' },
          { label: 'A gap in the pond wall', accept: 'gap' },
          { label: 'Harvest in the seasonal run', accept: 'run' },
          { label: 'Channels and weirs', accept: 'flow' },
          { label: 'A holding pond', accept: 'pond' },
        ],
        cards: [
          { id: 'v', content: 'Steer fish along the wall into the pond' },
          { id: 'gap', content: 'Let small, young fish swim away to grow' },
          { id: 'run', content: 'Fish when floods or rising water move them' },
          { id: 'flow', content: 'Move water and fish with the natural flow' },
          { id: 'pond', content: 'Keep the catch alive until it is needed' },
        ],
        onSolved: () => { done.a = true; check(); },
      });
      const nodeA = el('div', {}, notes,
        el('div', { class: 'card' }, el('h4', {}, '🔎 Match each feature to its job'), matchNode),
        el('p', { class: 'muted small' }, 'Model note: the game in Mission B uses simplified numbers. Real knowledge about fish and traps belongs to the Nations who care for that Country. Teachers can invite local Aboriginal knowledge holders or the local AECG to share more.'));

      /* ---------------- Mission B: build a trap ---------------- */
      let walls = M.emptyWalls();
      let history = [];
      let gap = 'none';
      let tool = 'build';
      let running = false;
      let speed = 1, fast = false;
      let S = null, phase = 'idle', phaseT = 0, seasonNo = 0, stock = null, results = [];
      let basket = 0, pondFish = [], outFish = [], keptFx = [];
      let kb = { c: 8, r: 5, on: false }, hover = null;
      let msgs = { text: 'Paint stones on the river. Then press "Let the run come".', kind: '' };

      const canvas = el('canvas', { class: 'fish-canvas', width: CW, height: CH, tabindex: '0', 'aria-label': 'Top-down river. Click or drag to place stones. Arrow keys move, Space places or removes a stone.' });
      const ctx = canvas.getContext('2d');
      const live = el('div', { class: 'live-line', 'aria-live': 'polite' }, msgs.text);
      const stonesPill = el('span', { class: 'fish-pill' });
      const toolSeg = ER.choice({ label: 'Tool', options: [{ v: 'build', t: '🧱 Place stones' }, { v: 'erase', t: '🧽 Take away' }], value: 'build', onChange: (v) => { tool = v; } });
      const gapSeg = ER.choice({ label: 'Gap in the pond wall (fish smaller than the gap slip out)', options: [{ v: 'none', t: '🚫 No gap' }, { v: 'small', t: 'Small gap' }, { v: 'medium', t: 'Medium gap' }, { v: 'large', t: 'Large gap' }], value: gap, onChange: (v) => { if (!running) gap = v; else gapSeg.set(gap); } });
      let moveView = false;
      const moveBtn = el('button', { class: 'btn btn-light fish-movebtn', onclick: () => { moveView = !moveView; moveBtn.textContent = moveView ? '✋ Moving the view: on (tap to paint again)' : '✋ Move the view: off'; canvas.style.touchAction = moveView ? 'auto' : 'none'; canvas.classList.toggle('moving', moveView); } }, '✋ Move the view: off');
      const runBtn = el('button', { class: 'btn btn-aqua btn-big', onclick: () => startRun() }, '🌊 Let the run come');
      const fastBtn = el('button', { class: 'btn btn-light', onclick: () => { fast = !fast; fastBtn.textContent = fast ? '⏩ Fast: on' : '⏩ Fast: off'; if (running && speed < 40) speed = fast ? 10 : 1; } }, '⏩ Fast: off');
      const skipBtn = el('button', { class: 'btn btn-light', onclick: () => { speed = 40; skipBtn.disabled = true; } }, '⏭ Skip to results');
      skipBtn.disabled = true;
      const undoBtn = el('button', { class: 'btn btn-light', onclick: () => { if (running || !history.length) return; walls = history.pop(); ER.sfx.tap(); refreshStones(); } }, '↩ Undo');
      const clearBtn = el('button', { class: 'btn btn-light', onclick: () => { if (running || !M.countWalls(walls)) return; history.push(walls.slice()); walls = M.emptyWalls(); ER.sfx.tap(); refreshStones(); } }, '🗑 Clear');
      const gaugeFill = el('div', { class: 'fish-gauge-fill' });
      const gaugeLbl = el('span', { class: 'fish-gauge-lbl' });
      const gauge = el('div', { class: 'fish-gauge' }, gaugeFill, el('i', { class: 'fish-gauge-line', style: { left: (M.HEALTHY / 1.2 * 100) + '%' } }));
      const tbody = el('tbody');
      const table = el('div', { class: 'fish-table-wrap' }, el('table', { class: 'fish-table' },
        el('thead', {}, el('tr', {}, ['Season', 'In the run', 'Large caught', 'Medium caught', 'Young caught', 'Total caught', 'Let go*', 'Adults next year'].map((h) => el('th', {}, h)))), tbody));

      function refreshStones() {
        const left = BUDGET - M.countWalls(walls);
        stonesPill.textContent = `🧱 Stones left: ${left} of ${BUDGET}`;
        stonesPill.classList.toggle('low', left <= 3);
        undoBtn.disabled = running || !history.length;
        clearBtn.disabled = running;
      }
      function setGauge(h, label) {
        const pct = Math.max(0, Math.min(1.2, h)) / 1.2 * 100;
        gaugeFill.style.width = pct + '%';
        gaugeFill.classList.toggle('bad', h < M.HEALTHY);
        gaugeLbl.textContent = label;
      }
      setGauge(1, `River stock: healthy. Adult fish at the start: ${START.M + START.L}.`);
      function say(text, kind) { live.textContent = text; live.className = 'live-line ' + (kind || ''); }

      /* painting */
      let painting = null; // {mode, last:[c,r], changed}
      const cellAt = (e) => { const p = ER.canvasPoint(canvas, e); return [Math.floor(p.x / CELL), Math.floor(p.y / CELL)]; };
      function setCell(c, r, mode) {
        if (!M.canBuild(c, r)) return false;
        const i = M.idx(c, r);
        if (mode === 'build') {
          if (walls[i]) return false;
          if (M.countWalls(walls) >= BUDGET) { stonesPill.classList.add('low'); if (painting) painting.over = true; return false; }
          walls[i] = 1; return true;
        }
        if (!walls[i]) return false;
        walls[i] = 0; return true;
      }
      function strokeTo(c, r) {
        let [c0, r0] = painting.last;
        const n = Math.max(Math.abs(c - c0), Math.abs(r - r0)) || 1;
        for (let k = 0; k <= n; k++) {
          const cc = Math.round(c0 + (c - c0) * k / n), rr = Math.round(r0 + (r - r0) * k / n);
          if (setCell(cc, rr, painting.mode)) painting.changed = true;
        }
        painting.last = [c, r];
        refreshStones();
      }
      canvas.addEventListener('pointerdown', (e) => {
        if (running || moveView) return;
        e.preventDefault();
        canvas.focus({ preventScroll: true });
        const mode = (e.button === 2 || tool === 'erase') ? 'erase' : 'build';
        const [c, r] = cellAt(e);
        painting = { mode, last: [c, r], changed: false, snap: walls.slice() };
        try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        strokeTo(c, r);
        if (painting.changed) ER.sfx.tap();
        if (painting.over) say('Out of stones! Take some away to build somewhere else.', 'bad');
      });
      canvas.addEventListener('pointermove', (e) => {
        const [c, r] = cellAt(e);
        hover = [c, r];
        if (painting) {
          strokeTo(c, r);
          if (painting.over) say('Out of stones! Take some away to build somewhere else.', 'bad');
        }
      });
      const endPaint = () => {
        if (painting && painting.changed) { history.push(painting.snap); if (history.length > 40) history.shift(); }
        painting = null; refreshStones();
      };
      canvas.addEventListener('pointerup', endPaint);
      canvas.addEventListener('pointercancel', endPaint);
      canvas.addEventListener('pointerleave', () => { hover = null; });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      canvas.addEventListener('focus', () => { kb.on = true; });
      canvas.addEventListener('blur', () => { kb.on = false; });
      canvas.addEventListener('keydown', (e) => {
        const k = e.key;
        if (k === 'ArrowLeft') kb.c = Math.max(1, kb.c - 1);
        else if (k === 'ArrowRight') kb.c = Math.min(COLS - 2, kb.c + 1);
        else if (k === 'ArrowUp') kb.r = Math.max(RIVER_TOP, kb.r - 1);
        else if (k === 'ArrowDown') kb.r = Math.min(RIVER_BOT, kb.r + 1);
        else if (k === ' ' || k === 'Enter') {
          if (running) return;
          history.push(walls.slice());
          const had = walls[M.idx(kb.c, kb.r)];
          if (!setCell(kb.c, kb.r, had ? 'erase' : 'build')) { history.pop(); if (!had) say('Out of stones! Take some away first.', 'bad'); }
          refreshStones();
        } else return;
        e.preventDefault();
      });

      /* ---- the run ---- */
      function startRun() {
        if (running) return;
        running = true; ER.sfx.tap();
        results = []; tbody.replaceChildren(); stock = Object.assign({}, START); seasonNo = 0;
        walls = walls.slice(); // freeze a copy for the run
        runBtn.disabled = true; skipBtn.disabled = false; speed = fast ? 10 : 1;
        gapSeg.set(gap); refreshStones();
        setGauge(1, `River stock: healthy. Adult fish at the start: ${START.M + START.L}.`);
        nextSeason();
      }
      function nextSeason() {
        seasonNo++;
        S = M.createSeason(walls, gap, stock, seasonNo);
        phase = 'swim'; phaseT = 0; basket = 0; pondFish = []; outFish = []; keptFx = [];
        say(S.open ? `🌧️ Season ${seasonNo} of ${M.SEASONS}: the run is coming! ${stockTotal(stock)} fish are swimming down the river.` : `🚧 Season ${seasonNo}: your wall blocks the whole river!`, S.open ? '' : 'bad');
      }
      function endSeasonHarvest() {
        const res = M.seasonResult(S);
        res.next = M.nextStock(res);
        res.health = (res.next.M + res.next.L) / (START.M + START.L);
        results.push(res);
        S.fish.forEach((f) => {
          if (f.state !== 'pond') return;
          if (f.slips) { f.out = [[17.5, 12.5], [18.5, 12.5], [18.5, 11.1], [19.4, 9.9]]; f.step = 0; f.mode = 'out'; }
          else { f.mode = 'kept'; f.fade = 1; }
        });
        phase = 'harvest'; phaseT = 0;
        say(`🧺 Harvest! ${res.totalCaught} fish caught${res.totalReleased ? `, ${res.totalReleased} small ones slip out through the gap` : ''}.`, '');
      }
      function addRow(res) {
        const tot = res.totalCaught;
        tbody.append(el('tr', {},
          el('td', {}, el('b', {}, String(res.year))),
          el('td', {}, `${stockTotal(res.run)}`),
          el('td', {}, String(res.caught.L)), el('td', {}, String(res.caught.M)), el('td', {}, String(res.caught.J)),
          el('td', { class: tot >= M.NEED ? 'ok' : 'no' }, `${tot} ${tot >= M.NEED ? '✅' : '❌'}`),
          el('td', {}, String(res.totalReleased)),
          el('td', { class: res.health >= M.HEALTHY ? 'ok' : 'no' }, `${res.next.M + res.next.L} ${res.health >= M.HEALTHY ? '✅' : '⚠️'}`)));
        setGauge(res.health, `Adult fish ready for next season: ${res.next.M + res.next.L} (needs ${Math.ceil(M.HEALTHY * (START.M + START.L))}+).`);
      }
      function finishRun() {
        running = false; phase = 'idle'; speed = 1; runBtn.disabled = false; skipBtn.disabled = true; runBtn.textContent = '🔁 Run it again';
        const ev = M.evaluate(results);
        S = null; pondFish = []; outFish = []; keptFx = [];
        refreshStones();
        if (ev.win) {
          say(`✅ The trap worked! Every season fed the community (at least ${M.NEED} fish) and the river stayed healthy.`, 'good');
          ER.sfx.good();
          if (!done.b) { done.b = true; check(); }
        } else {
          const lines = [];
          if (results.some((r) => r.blocked)) lines.push('🚧 Your wall blocked the whole river. The water and fish could not get past, so there was no run. Let the river keep flowing.');
          else {
            const low = results.filter((r) => r.totalCaught < M.NEED);
            if (low.length) lines.push(`🍽️ Season ${low.map((r) => r.year).join(' and ')}: not enough fish for the community (need ${M.NEED}). Can your walls guide more fish into the pond?`);
            if (!ev.healthOk) lines.push('⚠️ Too many adult fish were taken, so the river stock is falling. Let more fish pass or go free.');
            if (!ev.youngOk) lines.push('🐟 Young fish were kept in the pond. They would have grown up. Choose a gap so small fish can swim free.');
          }
          say(lines.join(' ') || 'Not quite. Change the design and try again.', 'bad');
          ER.sfx.bad();
        }
      }

      function update() {
        if (!running || !S) return;
        const n = phase === 'swim' ? (speed === 1 ? 3 : speed) : (speed === 1 ? 2 : speed);
        if (phase === 'swim') {
          phaseT += n;
          let k = Math.floor(phaseT); phaseT -= k;
          while (k-- > 0 && !S.done) { M.stepSeason(S); }
          // fish that have just reached the pond start wandering
          S.fish.forEach((f) => { if (f.state === 'pond' && !f.mode) { f.mode = 'in'; f.tx = 0; basket++; } });
          if (S.done) endSeasonHarvest();
        } else if (phase === 'harvest') {
          const frames = Math.max(1, Math.round(n));
          for (let i = 0; i < frames; i++) {
            phaseT++;
            S.fish.forEach((f) => {
              if (f.mode === 'out') {
                const wp = f.out[f.step];
                if (wp) { const d = Math.hypot(wp[0] - f.x, wp[1] - f.y); if (d < 0.08) f.step++; else { f.ang = Math.atan2(wp[1] - f.y, wp[0] - f.x); f.x += Math.cos(f.ang) * 0.06; f.y += Math.sin(f.ang) * 0.06; } }
                else { f.ang = 0; f.x += 0.07; if (f.x > COLS + 0.5) f.mode = 'gone'; }
              } else if (f.mode === 'kept' && phaseT > 20) f.fade = Math.max(0, f.fade - 0.04);
              else if (f.mode === 'in') wander(f);
            });
          }
          const left = S.fish.some((f) => f.mode === 'out') || phaseT < 50;
          if (!left || phaseT > 900) { addRow(results[results.length - 1]); phase = 'between'; phaseT = 0; }
        } else if (phase === 'between') {
          phaseT += Math.max(1, n);
          if (phaseT > 30) {
            stock = results[results.length - 1].next;
            if (seasonNo < M.SEASONS) nextSeason(); else finishRun();
          }
        }
        // pond wanderers while swimming
        if (phase === 'swim') S.fish.forEach((f) => { if (f.mode === 'in') wander(f); });
      }
      function wander(f) {
        if (!f.tx || Math.hypot(f.tx - f.x, f.ty - f.y) < 0.1) { f.tx = 12.5 + Math.random() * 4.9; f.ty = 12.35 + Math.random() * 1.3; }
        const a = Math.atan2(f.ty - f.y, f.tx - f.x);
        f.ang = a; f.x += Math.cos(a) * 0.025; f.y += Math.sin(a) * 0.025;
      }

      /* ---- drawing ---- */
      function fishShape(x, y, ang, size, alpha) {
        const L = FISH_LEN[size], T = FISH_THICK[size];
        ctx.save(); ctx.translate(x * CELL, y * CELL); ctx.rotate(ang); ctx.globalAlpha = alpha == null ? 1 : alpha;
        ctx.fillStyle = FISH_COL[size]; ctx.strokeStyle = '#0b2a4a'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-L * 0.8, 0); ctx.lineTo(-L * 1.7, -T * 1.1); ctx.lineTo(-L * 1.7, T * 1.1); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(0, 0, L, T, 0, 0, 6.2832); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0b2a4a'; ctx.beginPath(); ctx.arc(L * 0.55, -T * 0.25, Math.max(1, T * 0.22), 0, 6.2832); ctx.fill();
        ctx.restore();
      }
      function drawStone(c, r, t) {
        const x = c * CELL, y = r * CELL, h = hash2(c, r);
        ctx.fillStyle = 'rgba(8,40,80,0.25)'; ctx.beginPath(); ctx.ellipse(x + 22, y + 24, 19, 16, 0, 0, 6.2832); ctx.fill();
        const g = ctx.createLinearGradient(x, y, x + CELL, y + CELL);
        g.addColorStop(0, '#c9c4b8'); g.addColorStop(1, '#8b8578');
        ctx.fillStyle = g; ctx.strokeStyle = '#5a554b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(x + 2.5, y + 2.5, CELL - 5, CELL - 5, 11 + h * 5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.ellipse(x + 13 + h * 4, y + 12, 7, 4, -0.5, 0, 6.2832); ctx.fill();
        ctx.strokeStyle = 'rgba(70,64,52,0.5)'; ctx.lineWidth = 1.2; ctx.beginPath();
        ctx.moveTo(x + 14 + h * 10, y + 22); ctx.lineTo(x + 22 + h * 8, y + 29); ctx.stroke();
      }
      function draw(t) {
        const w = canvas.width, rowsY = RIVER_TOP * CELL, riverH = (RIVER_BOT - RIVER_TOP + 1) * CELL;
        // land
        ctx.fillStyle = '#8fcf6a'; ctx.fillRect(0, 0, w, CH);
        ctx.fillStyle = '#7bbd58';
        for (let c = 0; c < COLS; c++) for (const r of [0, 11, 12, 13]) { const h = hash2(c + 40, r); if (h > 0.55) { ctx.fillRect(c * CELL + h * 24, r * CELL + 8 + h * 20, 3, 8); ctx.fillRect(c * CELL + h * 24 + 5, r * CELL + 12 + h * 18, 3, 7); } }
        // river water
        const wg = ctx.createLinearGradient(0, rowsY, 0, rowsY + riverH);
        wg.addColorStop(0, '#5db8f0'); wg.addColorStop(0.5, '#3a96dd'); wg.addColorStop(1, '#2e82c8');
        ctx.fillStyle = wg; ctx.fillRect(0, rowsY, w, riverH);
        ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        for (let r = RIVER_TOP; r <= RIVER_BOT; r++) for (let k = 0; k < 4; k++) {
          const off = ((t * 24 + k * 250 + r * 97) % (w + 120)) - 60, y = r * CELL + 8 + hash2(k, r) * 26;
          ctx.beginPath(); ctx.moveTo(off, y); ctx.quadraticCurveTo(off + 10, y - 4, off + 20, y); ctx.quadraticCurveTo(off + 30, y + 4, off + 40, y); ctx.stroke();
        }
        ctx.fillStyle = '#e6d9a8'; ctx.fillRect(0, rowsY - 5, w, 5); ctx.fillRect(0, rowsY + riverH, w, 5);
        // outlet channel (for fish let go) and pond
        ctx.fillStyle = '#2f8fd6'; ctx.fillRect(18 * CELL, 11 * CELL, CELL, CELL * 1.6);
        ctx.fillStyle = '#e6d9a8'; ctx.fillRect(18 * CELL - 4, 11 * CELL, 4, CELL * 1.6); ctx.fillRect(19 * CELL, 11 * CELL, 4, CELL * 1.6);
        const pg = ctx.createLinearGradient(0, 12 * CELL, 0, 14 * CELL);
        pg.addColorStop(0, '#2b86cf'); pg.addColorStop(1, '#1f6fb5');
        ctx.fillStyle = '#c9b98a'; ctx.beginPath(); ctx.roundRect(POND.c0 * CELL - 8, 12 * CELL - 4, (POND.c1 - POND.c0 + 1) * CELL + 16, 2 * CELL + 4, 14); ctx.fill();
        ctx.fillStyle = pg; ctx.beginPath(); ctx.roundRect(POND.c0 * CELL, 12 * CELL, (POND.c1 - POND.c0 + 1) * CELL, 2 * CELL - 6, 10); ctx.fill();
        ctx.fillStyle = '#2f8fd6'; ctx.fillRect(MOUTH.c0 * CELL, 11 * CELL - 2, (MOUTH.c1 - MOUTH.c0 + 1) * CELL, CELL + 6);
        ctx.fillStyle = '#c9b98a'; ctx.fillRect(MOUTH.c0 * CELL - 6, 11 * CELL, 6, CELL); ctx.fillRect((MOUTH.c1 + 1) * CELL, 11 * CELL, 6, CELL);
        // pond east wall with the gap
        const gx = (POND.c1 + 1) * CELL - 4, gp = GAP_PX[gap], gy = 12.5 * CELL;
        ctx.fillStyle = '#9a9486'; ctx.strokeStyle = '#5a554b'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(gx, 12 * CELL - 2, 12, gy - gp / 2 - (12 * CELL - 2), 4); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.roundRect(gx, gy + gp / 2, 12, 14 * CELL - 6 - (gy + gp / 2), 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#243b55'; ctx.font = '700 18px Fredoka, sans-serif'; ctx.textAlign = 'right';
        ctx.fillText('pond opening →', MOUTH.c0 * CELL - 12, 11.6 * CELL); ctx.textAlign = 'left';
        ctx.fillText('POND', POND.c0 * CELL + 8, 13.55 * CELL + 2);
        ctx.fillText(gap === 'none' ? 'no gap' : gap + ' gap', (POND.c1 + 1) * CELL + 20, 13.55 * CELL + 2);
        // labels
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '600 18px Fredoka, sans-serif';
        ctx.fillText('upstream →', 8, 0.62 * CELL); ctx.textAlign = 'right'; ctx.fillText('→ downstream', w - 8, 0.62 * CELL);
        ctx.fillStyle = '#243b55'; ctx.textAlign = 'left';
        // stones
        for (let r = RIVER_TOP; r <= RIVER_BOT; r++) for (let c = 0; c < COLS; c++) if (walls[M.idx(c, r)]) drawStone(c, r, t);
        // hover/keyboard cursor
        const mark = (c, r, col) => { if (!M.canBuild(c, r)) return; ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash([6, 4]); ctx.strokeRect(c * CELL + 2, r * CELL + 2, CELL - 4, CELL - 4); ctx.setLineDash([]); };
        if (!running && hover) mark(hover[0], hover[1], tool === 'erase' ? '#ff6b4a' : '#fff');
        if (!running && kb.on) mark(kb.c, kb.r, '#ffd24a');
        // fish
        if (S) {
          S.fish.forEach((f) => {
            if (f.state === 'wait' || f.mode === 'gone') return;
            if (f.state === 'passed') return;
            if (f.mode === 'kept') { if (f.fade > 0) fishShape(f.x, f.y, f.ang, f.size, f.fade); return; }
            const bob = (f.state === 'swim' || f.state === 'stuck') ? Math.sin(t * 6 + f.wob) * 0.04 : 0;
            fishShape(f.x, f.y + bob, f.ang || 0, f.size, 1);
          });
          ctx.fillStyle = '#fff'; ctx.strokeStyle = '#243b55'; ctx.lineWidth = 3; ctx.font = '700 21px Fredoka, sans-serif'; ctx.textAlign = 'left';
          const txt = `Season ${seasonNo} of ${M.SEASONS}   🧺 in pond: ${basket}`;
          ctx.strokeText(txt, 8, CH - 10); ctx.fillText(txt, 8, CH - 10);
        } else if (phase === 'idle' && !M.countWalls(walls)) {
          ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.font = '700 24px Fredoka, sans-serif'; ctx.textAlign = 'center';
          ctx.fillText('Drag on the river to place stones', w / 2, 5.6 * CELL);
        }
      }
      let t0 = performance.now(), centred = false;
      function frame(now) {
        raf = requestAnimationFrame(frame);
        if (!canvas.offsetParent) { t0 = now; return; }
        if (!centred) { centred = true; fishWrap.scrollLeft = (fishWrap.scrollWidth - fishWrap.clientWidth) * 0.5; }
        try { update(); draw((now - t0) / 1000); } catch (e) { console.error(e); running = false; runBtn.disabled = false; }
      }
      raf = requestAnimationFrame(frame);
      cleanups.push(() => cancelAnimationFrame(raf));

      const fishWrap = el('div', { class: 'fish-canvas-wrap' }, canvas);
      const legend = el('div', { class: 'fish-legend' },
        el('span', {}, el('i', { class: 'fish-dot s1' }), ' young fish'), el('span', {}, el('i', { class: 'fish-dot s2' }), ' medium fish'), el('span', {}, el('i', { class: 'fish-dot s3' }), ' large fish'),
        el('span', {}, '🧱 stone'));
      const nodeB = el('div', {},
        el('div', { class: 'card sim-card fish-card' },
          el('h4', {}, '🧱 Build your fish trap'),
          el('p', { class: 'muted small' }, `The community needs ${M.NEED} fish each season. Model: simplified numbers.`),
          el('ul', { class: 'fish-how' },
            el('li', {}, '🌊 Fish swim DOWNSTREAM (left to right) and slide along walls.'),
            el('li', {}, '🧱 Paint walls to steer them to the pond opening. Keep some water open: a wall across the whole river blocks it.'),
            el('li', {}, '🕳️ Pick a gap. Fish SMALLER than the gap slip out of the pond: small gap = young fish go, medium = young and medium go, large = only the biggest stay.'),
            el('li', {}, '🎯 Win: 3 seasons with enough fish, young fish let go, and the river gauge above the line.')),
          el('div', { class: 'controls-grid' }, toolSeg.node, gapSeg.node),
          el('div', { class: 'row-center fish-bar' }, stonesPill, undoBtn, clearBtn, moveBtn),
          legend,
          fishWrap,
          el('div', { class: 'row-center fish-bar' }, runBtn, fastBtn, skipBtn),
          live,
          el('div', { class: 'fish-gauge-box' }, el('b', {}, '🌊 River stock gauge'), gauge, gaugeLbl),
          table,
          el('p', { class: 'muted small' }, '*Let go = small fish that slipped out through the gap. Young fish let go grow up and join the next run.')));

      /* ---------------- Mission C: catch numbers ---------------- */
      const example = el('table', { class: 'fish-table fish-example' },
        el('thead', {}, el('tr', {}, ['Season', 'Fish in the run', 'Fish caught', 'Young fish in the run', 'Young fish let go'].map((h) => el('th', {}, h)))),
        el('tbody', {}, [[1, 80, 24, 20, 15], [2, 88, 20, 30, 24], [3, 100, 28, 36, 30]].map((r) => el('tr', {}, r.map((v, i) => el('td', {}, i === 0 ? el('b', {}, String(v)) : String(v)))))));
      const lock = ER.answerLock({
        wrongNote: 'Check the catch table again, row by row.',
        title: '🧮 Read the catch table',
        note: 'An example trap, with simplified model numbers. Use the table to answer.',
        items: [
          { q: 'How many fish were caught in all three seasons together?', a: 72, unit: 'fish', ph: 'fish' },
          { q: 'In Season 1, what percent of the young fish were let go?', a: 75, unit: '%', ph: '%' },
          { q: 'How many more fish were in the Season 3 run than in the Season 1 run?', a: 20, unit: 'fish', ph: 'fish' },
        ],
        onSolved: () => { lockDone = true; checkC(); },
      });
      let lockDone = false, quizDone = false;
      const checkC = () => { if (lockDone && quizDone && !done.c) { done.c = true; check(); } };
      const quiz = ER.quizSeq([
        { q: 'Why do stone traps have gaps that let small fish swim free?',
          opts: ['So young fish grow up and there are fish next year', 'Because small fish are never good enough to keep or eat', 'So the stone walls need fewer stones to build', 'To make the water in the pond flow faster and colder'],
          a: 'So young fish grow up and there are fish next year' },
        { q: 'Why was fishing timed to the seasonal run?',
          opts: ['Many fish are on the move, so less effort is wasted', 'Fish are only alive in the river on one day each year', 'The stone walls only work when the river is dry and low', 'People could not fish at any other time of the year'],
          a: 'Many fish are on the move, so less effort is wasted' },
      ], () => { quizDone = true; checkC(); }, '🧠 Question');
      const nodeC = el('div', {}, el('div', { class: 'card' }, el('h4', {}, '📊 Example catch table'), el('div', { class: 'fish-table-wrap' }, example)), lock.node, quiz);

      /* ---------------- tabs + solve ---------------- */
      const tabs = ER.missionTabs([
        { id: 'a', icon: '🔎', label: 'Read the river', goal: 'Learn how stone traps work, then match each feature to its job.', node: nodeA, done: () => done.a },
        { id: 'b', icon: '🧱', label: 'Build a trap', goal: `Build a trap that catches ${M.NEED}+ fish in each of 3 seasons and keeps the river healthy.`, node: nodeB, done: () => done.b },
        { id: 'c', icon: '🧮', label: 'Catch numbers', goal: 'Read the catch table and explain why gaps and timing matter.', node: nodeC, done: () => done.c },
      ]);
      function check() {
        if (done.a && done.b && done.c && !solvedOnce) { solvedOnce = true; api.solve(); }
        try { tabs.refresh(); } catch (e) { console.error(e); }
      }
      refreshStones();
      body.append(el('p', { class: 'lead' }, '🐟 Build a stone fish trap that feeds the community and keeps fish for next year.'), tabs.tabs, tabs.panel);

      if (ER.DEBUG) ER._fish = {
        model: M, done, get walls() { return walls; },
        setWalls(cells) { walls = M.emptyWalls(); cells.forEach(([c, r]) => { walls[M.idx(c, r)] = 1; }); refreshStones(); },
        setGap(g) { gap = g; gapSeg.set(g); },
        run() { startRun(); speed = 60; },
        step(n, t) { for (let i = 0; i < n; i++) update(); draw(t || 1); }, get running() { return running; }, get results() { return results; }, tabs,
      };
      return () => { cleanups.forEach((f) => f()); };
    },
  });
})();
