/* Room 2: Burn & Grow. Fire, smoke and seeds (seed lab + fire-interval model). */
(function () {
  /* ---------- Model B: seed lab (simplified numbers, deterministic) ---------- */
  const TREATMENTS = [
    { id: 'none', icon: '🚫', name: 'No treatment', short: 'None', color: '#9a8f7e', desc: 'Control tray: nothing is done to the seeds.' },
    { id: 'water', icon: '💧', name: 'Soak in water', short: 'Water', color: '#3a9ad9', desc: 'Seeds soaked in cool water for a day.' },
    { id: 'smoke', icon: '💨', name: 'Smoke water', short: 'Smoke', color: '#7b6fa6', desc: 'Seeds watered with smoke water (made by bubbling smoke through water).' },
    { id: 'heat', icon: '🔥', name: 'Heat shock', short: 'Heat', color: '#e8742a', desc: 'A short, careful burst of heat, like a fire passing over.' },
  ];
  const SPECIES = [
    { id: 'wattle', icon: '🌼', name: 'Wattle', need: true, data: [3, 5, 8, 16] },
    { id: 'banksia', icon: '🌰', name: 'Banksia', need: true, data: [2, 4, 10, 14] },
    { id: 'grass', icon: '🌾', name: 'Kangaroo grass', need: true, data: [4, 6, 15, 7] },
    { id: 'rain', icon: '🌴', name: 'Rainforest tree', need: false, data: [13, 15, 12, 2] },
  ];
  const TRAY = 20;
  const WEEKS = 8;
  const FRAC = [0.05, 0.2, 0.45, 0.7, 0.85, 0.94, 0.98, 1];
  const countAtWeek = (total, w) => (w >= WEEKS ? total : Math.floor(total * FRAC[w - 1] + 1e-9));
  const germ = (si, ti) => SPECIES[si].data[ti];
  function sproutOrder(si, ti) {
    let s = (si + 1) * 7919 + (ti + 1) * 104729;
    const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    const a = Array.from({ length: TRAY }, (_, i) => i);
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* ---------- Model C: grove game, fire-sensitive woody plant (deterministic, yearly steps) ---------- */
  const PM = { start: 100, startAge: 8, K: 300, mature: 7, seeds: 3, decay: 0.03, G: 0.1, hotEst: 0.6, years: 80, lost: 30, warn: 50, minGap: 2 };
  function newGrove() {
    const ages = new Array(70).fill(0);
    ages[PM.startAge] = PM.start;
    return { ages, store: PM.start * PM.seeds * 3, t: 0, last: -99, fires: [] };
  }
  const total = (s, from = 0) => s.ages.slice(from).reduce((a, c) => a + c, 0);
  function canBurn(s) { return s.t - s.last >= PM.minGap; }
  // advance one year; fire = null | 'cool' | 'hot'. Returns what the fire did (or null).
  function stepGrove(s, fire) {
    const ages = s.ages;
    if (fire && !canBurn(s)) fire = null;
    s.t++;
    for (let a = 69; a > 0; a--) ages[a] = (a === 69 ? ages[69] : 0) + ages[a - 1];
    ages[0] = 0;
    for (let a = 0; a < 70; a++) ages[a] *= 1 - (a < 7 ? 0.06 : a < 25 ? 0.02 : 0.12);
    s.store = Math.min(3000, (s.store + PM.seeds * total(s, PM.mature)) * (1 - PM.decay));
    if (!fire) return null;
    const hot = fire === 'hot', burnt = hot ? 1 : 0.7, est = hot ? PM.hotEst : 1;
    const youngKilled = total(s, 0) - total(s, PM.mature);
    const before = total(s);
    for (let a = 0; a < 70; a++) ages[a] *= 1 - burnt;
    let seedl = s.store * burnt * PM.G * est;
    s.store -= s.store * burnt;
    seedl = Math.max(0, Math.min(seedl, PM.K - total(s)));
    ages[0] += seedl;
    s.fires.push(s.t); s.last = s.t;
    return { type: fire, seedlings: seedl, youngKilled: youngKilled * burnt, killed: before * burnt };
  }
  function counts(s) {
    let seed = 0, young = 0, adult = 0, old = 0;
    s.ages.forEach((n, a) => { if (a < 3) seed += n; else if (a < PM.mature) young += n; else if (a < 25) adult += n; else old += n; });
    return { seed, young, adult, old, total: seed + young + adult + old, makers: adult + old, store: s.store };
  }
  // null while the grove goes on; otherwise 'win' | 'often' | 'aged'
  function groveEnd(s) {
    if (total(s) < PM.lost) return s.last > 0 && s.t - s.last <= 12 ? 'often' : 'aged';
    return s.t >= PM.years ? 'win' : null;
  }
  // strategy(s) -> null | 'cool' | 'hot'. Plays a whole run, returns {end, t}.
  function playRun(strategy) {
    const s = newGrove();
    let end = null;
    while (!end) { stepGrove(s, strategy(s)); end = groveEnd(s); }
    return { end, t: s.t, fires: s.fires.length, s };
  }
  const everyGap = (n, type) => (s) => (s.t + 1 - Math.max(s.last, 0) >= n ? type : null);
  function winRange(type) {
    const ok = [];
    for (let n = 2; n <= 45; n++) if (playRun(everyGap(n, type)).end === 'win') ok.push(n);
    return ok.length ? [ok[0], ok[ok.length - 1]] : null;
  }

  if (typeof module !== 'undefined') module.exports = { SPECIES, TREATMENTS, germ, countAtWeek, sproutOrder, newGrove, stepGrove, counts, groveEnd, playRun, everyGap, winRange, canBurn, PM };
  if (typeof ER === 'undefined') return;

  ER.register({
    id: 'seed',
    title: 'Burn & Grow',
    icon: '🌱',
    kind: 'game',
    tagline: 'Test how smoke and fire wake up sleeping seeds',
    code: { letter: 'D', number: 2 },
    fact: 'Smoke water is used in plant nurseries because chemicals in smoke, such as karrikins, trigger many Australian seeds to germinate. Aboriginal and Torres Strait Islander Peoples have long used fire with deep knowledge of which plants on their Country need it.',
    hints: [
      'Mission B: you need ALL four treatments for Wattle, Banksia and Kangaroo grass. Use "Run all 4 trays" to save time, then read your table. For a percentage, divide the germinated seeds by 20 and times by 100.',
      'Mission C: watch the plant pictures. Only the 🌳 with a 🌰 can make seed, and a fire kills them. Seedlings 🌱 and young plants 🌿 cannot make seed yet. Do not burn straight after the last fire, and do not wait forever either. Cool burns are gentler than hot fires.',
      'Mission C: the grove picture tells you when it is ready. After a burn, wait while the young plants grow up and the seed-making number climbs. Burn again once most plants are old enough to make seed. If the grove goes bare you were too early, and if the 🌳 look pale and the numbers fall you waited too long.',
    ],
    answerKey() {
      const q = (s, t) => germ(SPECIES.findIndex((x) => x.id === s), TREATMENTS.findIndex((x) => x.id === t));
      const hr = winRange('hot'), cr = winRange('cool');
      return ER.keyList([
        'Mission A: Wattle = heat cracks the hard seed coat; Banksia = woody fruit opens after fire; Grasstree = flowers after fire; Gum tree = resprouts from buds under bark; Rainforest tree = killed by fire, so not burnt.',
        `Mission B (needs all 4 trays for Wattle, Banksia, Kangaroo grass): wattle heat tray = ${q('wattle', 'heat')} of 20 = ${(q('wattle', 'heat') / TRAY) * 100}%; best treatment for Kangaroo grass = Smoke water; Banksia smoke minus none = ${q('banksia', 'smoke')} - ${q('banksia', 'none')} = ${q('banksia', 'smoke') - q('banksia', 'none')} more seeds; fair test = change ONE thing at a time.`,
        `Mission C (grove game, manual play): the rule is "wait until the young plants are old enough to make seed (about 7 years), then burn". Safe gap between burns for an 80-year run: cool patchy burn about ${cr ? cr[0] + ' to ' + cr[1] : '?'} years, hot fire about ${hr ? hr[0] + ' to ' + hr[1] : '?'} years (a fire needs 2 years of fuel first). Burning every 7 years or less loses the grove, no fire at all loses it by about year 23. Quiz: (1) runs out of seed and dies out, (2) once the young plants could make seed, (3) fuel builds up and wildfires get worse.`,
      ]);
    },
    build(body, api) {
      const { el } = ER;
      const done = { a: false, b: false, c: false };
      const timers = new Set();
      let solvedOnce = false, hasHealthy = false, tabs = null, quiz = null, quizNote = null;
      const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };

      function refreshC() {
        if (quiz) quiz.hidden = !hasHealthy;
        if (quizNote) quizNote.hidden = hasHealthy;
      }
      function check() {
        if (done.a && done.b && done.c && hasHealthy && !solvedOnce) { solvedOnce = true; api.solve(); }
        try { refreshC(); if (tabs) tabs.refresh(); } catch (e) { console.error(e); }
      }

      /* ======== Mission A: meet the seeds ======== */
      const notesA = ER.notes({
        icon: '🌰', title: 'Ranger notes: seeds and fire',
        points: [
          { icon: '🌼', text: 'Wattle (Acacia) seeds have a hard coat. Heat cracks it so water can get in.' },
          { icon: '💨', text: 'Smoke makes many seeds germinate. Nurseries use smoke water.' },
          { icon: '🌰', text: 'Banksia and Hakea have woody fruits that open after fire and drop their seed.' },
          { icon: '🌾', text: 'Grasstrees flower after fire. Many gum trees resprout from buds under the bark.' },
          { icon: '🌴', text: 'Some rainforest plants are killed by fire, so they are NOT burnt.' },
        ],
        tip: 'Not every plant wants fire. Aboriginal and Torres Strait Islander Peoples know which plants live on their Country, so they decide what is burnt, where and when.',
      });
      const cardTxt = (icon, txt) => el('span', {}, el('span', { class: 'seed-cardico' }, icon), ' ', txt);
      const matchA = ER.matchTask({
        layout: 'list', noun: 'plants are matched', checkText: '✔ Check my matches',
        slots: [
          { label: '🌼 Wattle', accept: 'wattle' },
          { label: '🌰 Banksia', accept: 'banksia' },
          { label: '🌾 Grasstree', accept: 'grass' },
          { label: '🌳 Gum tree', accept: 'gum' },
          { label: '🌴 Rainforest tree', accept: 'rain' },
        ],
        cards: [
          { id: 'wattle', content: cardTxt('🔥', 'Hard seed coat: heat cracks it open') },
          { id: 'banksia', content: cardTxt('🌰', 'Woody fruit opens after fire and drops seed') },
          { id: 'grass', content: cardTxt('🌸', 'Flowers after a fire has passed') },
          { id: 'gum', content: cardTxt('🌱', 'Resprouts from buds under the bark') },
          { id: 'rain', content: cardTxt('⛔', 'Killed by fire, so it is not burnt') },
        ],
        onSolved: () => { done.a = true; check(); },
      });
      const nodeA = el('div', { class: 'seed-pane' }, notesA,
        el('div', { class: 'card' }, el('h4', {}, '🧩 Match each plant to how it responds to fire'),
          el('div', { class: 'seed-match' }, matchA)));

      /* ======== Mission B: seed lab ======== */
      const results = SPECIES.map(() => TREATMENTS.map(() => null));
      let curSp = 0, curTr = 0, busy = false, stopTray = null, queueCancel = false;

      const spBtns = SPECIES.map((s, i) => el('button', { type: 'button', class: 'seg-btn seed-spbtn', onclick: () => { if (!busy) { curSp = i; ER.sfx.tap(); refreshSel(); } } },
        s.icon + ' ' + s.name + (s.need ? '' : ' (bonus)')));
      const trBtns = TREATMENTS.map((t, i) => el('button', { type: 'button', class: 'seg-btn seed-trbtn', onclick: () => { if (!busy) { curTr = i; ER.sfx.tap(); refreshSel(); } } }, t.icon + ' ' + t.name));
      const trDesc = el('p', { class: 'muted small seed-desc' });
      const cells = Array.from({ length: TRAY }, () => el('span', { class: 'seed-cell' }, el('i', { class: 'seed-pip' }), el('span', { class: 'seed-shoot' })));
      const trayEl = el('div', { class: 'seed-tray', 'aria-label': 'Tray of 20 seeds' }, cells);
      const weekEl = el('div', { class: 'seed-week' }, 'Pick a plant and a treatment, then press Run.');
      const countEl = el('div', { class: 'seed-count' }, '');
      const runBtn = el('button', { class: 'btn btn-aqua btn-big', onclick: () => runOne(curSp, curTr, 420) }, '▶ Run this tray');
      const allBtn = el('button', { class: 'btn btn-light', onclick: () => runAll() }, '⏩ Run all 4 trays for this plant');

      function refreshSel() {
        spBtns.forEach((b, i) => b.classList.toggle('on', i === curSp));
        trBtns.forEach((b, i) => b.classList.toggle('on', i === curTr));
        trDesc.textContent = TREATMENTS[curTr].icon + ' ' + TREATMENTS[curTr].desc;
        [...spBtns, ...trBtns, runBtn, allBtn].forEach((b) => (b.disabled = busy));
        if (!busy) showTray(curSp, curTr);
      }
      function showTray(si, ti) {
        const r = results[si][ti];
        const order = sproutOrder(si, ti);
        const set = new Set(r == null ? [] : order.slice(0, r));
        cells.forEach((c, i) => { c.classList.toggle('sprout', set.has(i)); c.classList.remove('pop'); c.lastChild.textContent = set.has(i) ? '🌱' : ''; });
        weekEl.textContent = r == null ? 'Tray ready: 20 seeds, same soil, same light, same warmth.' : `Finished: ${SPECIES[si].name} + ${TREATMENTS[ti].name}`;
        countEl.textContent = r == null ? '' : `${r} of ${TRAY} germinated`;
      }
      function runOne(si, ti, weekMs, cb) {
        if (busy && !cb) return;
        busy = true; refreshSel();
        const order = sproutOrder(si, ti), total = germ(si, ti);
        cells.forEach((c) => { c.classList.remove('sprout', 'pop'); c.lastChild.textContent = ''; });
        weekEl.textContent = `⏳ Week 0 of ${WEEKS}: ${SPECIES[si].name} + ${TREATMENTS[ti].name}`;
        countEl.textContent = '0 of ' + TRAY;
        let w = 0, shown = 0;
        ER.sfx.tap();
        try { trayEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ }
        stopTray = ER.play(() => {
          w++;
          const n = countAtWeek(total, w);
          for (; shown < n; shown++) { const c = cells[order[shown]]; c.classList.add('sprout', 'pop'); c.lastChild.textContent = '🌱'; }
          weekEl.textContent = `⏳ Week ${w} of ${WEEKS}: ${SPECIES[si].name} + ${TREATMENTS[ti].name}`;
          countEl.textContent = `${n} of ${TRAY} germinated`;
          if (w >= WEEKS) {
            results[si][ti] = total;
            ER.sfx.good();
            busy = false; stopTray = null;
            renderData();
            if (cb) cb(); else { refreshSel(); weekEl.textContent = `✅ Week ${WEEKS}: result saved in your table.`; countEl.textContent = `${total} of ${TRAY} germinated`; }
            return false;
          }
        }, weekMs);
      }
      function runAll() {
        if (busy) return;
        queueCancel = false;
        let ti = 0;
        const step = () => {
          if (queueCancel) return;
          if (ti >= TREATMENTS.length) { busy = false; refreshSel(); weekEl.textContent = '✅ All four trays finished: see your table.'; return; }
          curTr = ti++;
          runOne(curSp, curTr, 130, () => { busy = true; later(step, 250); });
        };
        step();
      }

      const tableHost = el('div', { class: 'seed-table-wrap' });
      const chartHost = el('div', { class: 'seed-chart' });
      const status = el('p', { class: 'seed-status' });
      function renderTable() {
        const head = el('tr', {}, el('th', {}, 'Plant'), TREATMENTS.map((t) => el('th', {}, t.icon, el('br'), t.short)));
        const rows = SPECIES.map((s, si) => el('tr', {}, el('th', { class: 'seed-rowh' }, s.icon + ' ' + s.name, s.need ? '' : el('small', {}, ' bonus')),
          TREATMENTS.map((t, ti) => {
            const v = results[si][ti];
            return el('td', { class: v == null ? 'seed-empty' : 'seed-has' }, v == null ? '–' : String(v));
          })));
        tableHost.replaceChildren(el('table', { class: 'seed-table' }, el('caption', {}, 'Seeds germinated out of 20'), el('thead', {}, head), el('tbody', {}, rows)));
      }
      function renderChart() {
        const W = 560, H = 250, L = 38, R = 8, T = 14, B = 52;
        const pw = W - L - R, ph = H - T - B, gw = pw / SPECIES.length, bw = (gw - 22) / 4;
        const Y = (v) => T + ph - (v / TRAY) * ph;
        let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart of seeds germinated out of 20">`;
        for (let v = 0; v <= TRAY; v += 5) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e3d6bd"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="#5b4630">${v}</text>`;
        s += `<text transform="translate(11 ${T + ph / 2}) rotate(-90)" text-anchor="middle" font-size="12" font-weight="600" fill="#3d2d1c">Seeds germinated (out of 20)</text>`;
        SPECIES.forEach((sp, si) => {
          const gx = L + si * gw + 11;
          TREATMENTS.forEach((t, ti) => {
            const v = results[si][ti]; const x = gx + ti * bw;
            if (v != null) {
              s += `<rect x="${x + 1}" y="${Y(v)}" width="${bw - 2}" height="${Y(0) - Y(v)}" rx="3" fill="${t.color}"/><text x="${x + bw / 2}" y="${Y(v) - 3}" text-anchor="middle" font-size="11" font-weight="600" fill="#3d2d1c">${v}</text>`;
            } else s += `<rect x="${x + 1}" y="${Y(0) - 2}" width="${bw - 2}" height="2" fill="#d6c8ac"/>`;
          });
          s += `<text x="${L + si * gw + gw / 2}" y="${H - B + 18}" text-anchor="middle" font-size="12" font-weight="600" fill="#3d2d1c">${sp.name.replace('Kangaroo grass', 'Kangaroo gr.').replace('Rainforest tree', 'Rainforest')}</text>`;
        });
        s += `<line x1="${L}" x2="${W - R}" y1="${Y(0)}" y2="${Y(0)}" stroke="#5b4630" stroke-width="1.5"/></svg>`;
        chartHost.innerHTML = s;
        chartHost.append(el('div', { class: 'chart-legend' }, TREATMENTS.map((t) => el('span', {}, el('i', { style: { background: t.color } }), t.short))));
      }
      let lockNode = null;
      function renderData() {
        renderTable(); renderChart();
        const need = SPECIES.map((s, i) => ({ s, n: results[i].filter((v) => v == null).length })).filter((x) => x.s.need && x.n);
        const r = need.length === 0;
        status.textContent = r ? '✅ Data complete! Now answer the questions below using YOUR table.' : '🔒 To unlock the questions: test ALL 4 treatments on Wattle, Banksia and Kangaroo grass. Still to do: ' + need.map((x) => `${x.s.name} (${x.n})`).join(', ') + '.';
        status.classList.toggle('ok', r);
        if (lockNode) lockNode.hidden = !r;
      }

      const lock = ER.answerLock({
        wrongNote: 'Look at the results table again.',
        title: '🔓 Questions about your data',
        note: 'Use your results table and bar chart. Percent = germinated ÷ 20 × 100.',
        items: [
          { q: 'What percentage of the Wattle seeds germinated after the HEAT SHOCK tray?', a: (germ(0, 3) / TRAY) * 100, tol: 0.5, unit: '%' },
          { q: 'Which treatment worked best for Kangaroo grass?', a: 'Smoke water', choices: ['No treatment', 'Soak in water', 'Smoke water', 'Heat shock'] },
          { q: 'How many MORE Banksia seeds germinated with smoke than with no treatment?', a: germ(1, 2) - germ(1, 0), tol: 0, unit: 'seeds' },
          { q: 'In a fair test, how many things should you change at a time?', a: 'One', choices: ['One', 'Two', 'All of them'] },
        ],
        onSolved: () => { done.b = true; check(); },
      });
      lockNode = lock.node;

      const notesB = ER.notes({
        icon: '🧪', title: 'Fair testing',
        points: [
          { icon: '🌱', text: 'Every tray has the same number of seeds (20).' },
          { icon: '☀️', text: 'Same soil, same light, same warmth and same water.' },
          { icon: '🔁', text: 'Change ONE thing only: the treatment. Then you can compare.' },
          { icon: '🚫', text: 'The "no treatment" tray is the control. It shows what happens on its own.' },
        ],
      });
      const nodeB = el('div', { class: 'seed-pane' },
        el('div', { class: 'seed-model' }, '🔬 Model: simplified numbers. Real seed trials give messier results. Each tray always gives the same result here.'),
        notesB,
        el('div', { class: 'seed-goal' }, '🎯 ', el('b', {}, 'Goal: '), 'test ', el('b', {}, 'all 4 treatments'), ' on ', el('b', {}, 'Wattle, Banksia and Kangaroo grass'), ' (12 trays). You need the full table to answer the questions. Rainforest tree is a bonus.'),
        el('div', { class: 'card sim-card seed-lab' },
          el('h4', {}, '🧪 Seed lab: choose a plant and a treatment'),
          el('div', { class: 'seed-pick' }, el('b', {}, '1. Plant'), el('div', { class: 'seg' }, spBtns)),
          el('div', { class: 'seed-pick' }, el('b', {}, '2. Treatment'), el('div', { class: 'seg' }, trBtns)),
          trDesc,
          el('div', { class: 'seed-fixed' }, '✔ Same for every tray: 20 seeds · same soil · same light · same warmth'),
          el('div', { class: 'row-center' }, runBtn, allBtn),
          el('div', { class: 'seed-stage' }, weekEl, trayEl, countEl)),
        el('div', { class: 'card' }, el('h4', {}, '📋 Your results'), status, tableHost, chartHost),
        lockNode);

      /* ======== Mission C: how often to burn? (hands-on grove game) ======== */
      const CELLS = 40, COLS = 10, PER_CELL = PM.K / CELLS;
      const SLOT = (() => { let x = 12345; const a = Array.from({ length: CELLS }, (_, i) => i); for (let i = a.length - 1; i > 0; i--) { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; })();
      const STAGE_ICON = { seed: '🌱', young: '🌿', adult: '🌳', old: '🌳', empty: '' };
      let g = newGrove(), mode = 'pause', stopC = null, over = null, tries = 1, hold = false, planN = 12, auto = false;
      const hist = [PM.start];
      const lastStage = new Array(CELLS).fill('empty');

      const gcells = Array.from({ length: CELLS }, () => el('span', { class: 'seed-gcell st-empty' }));
      const grove = el('div', { class: 'seed-grove', role: 'img', 'aria-label': 'A grove of bush plants. Each picture is one patch of plants.' }, gcells);
      const flames = el('div', { class: 'seed-flames', 'aria-hidden': 'true' });
      const resultTitle = el('div', { class: 'seed-restitle' });
      const resultText = el('p', { class: 'seed-restext' });
      const retryBtn = el('button', { type: 'button', class: 'btn btn-aqua btn-big', onclick: () => resetGrove() }, '🔄 Try again');
      const result = el('div', { class: 'seed-result', hidden: true, 'aria-live': 'polite' }, resultTitle, resultText, retryBtn);
      const stage = el('div', { class: 'seed-gstage' }, grove, flames, result);

      const yearEl = el('b', { class: 'seed-year' }, '0');
      const yearBar = el('i', { style: { width: '0%' } });
      const healthBar = el('i', { style: { width: '0%' } });
      const healthTxt = el('span', { class: 'seed-healthtxt' }, '');
      const stMakers = el('b', {}, '0'), stYoung = el('b', {}, '0'), stSeed = el('b', {}, '0'), stTries = el('b', {}, '1');
      const news = el('p', { class: 'seed-news', 'aria-live': 'polite' }, 'Press ▶ Play and watch the grove grow. You decide when to burn.');
      const spark = el('div', { class: 'seed-spark' });

      const playBtn = el('button', { type: 'button', class: 'btn btn-light seed-tbtn', onclick: () => setMode('play') }, '▶ Play');
      const fastBtn = el('button', { type: 'button', class: 'btn btn-light seed-tbtn', onclick: () => setMode('fast') }, '⏩ Fast');
      const pauseBtn = el('button', { type: 'button', class: 'btn btn-light seed-tbtn', onclick: () => setMode('pause') }, '⏸ Pause');
      const stepBtn = el('button', { type: 'button', class: 'btn btn-light seed-tbtn', onclick: () => { setMode('pause'); advance(null); } }, '⏭ +1 year');
      const coolBtn = el('button', { type: 'button', class: 'btn btn-aqua btn-big seed-fbtn', onclick: () => lightFire('cool') }, '🔥 Light a cool burn');
      const hotBtn = el('button', { type: 'button', class: 'btn btn-light seed-fbtn seed-hotbtn', onclick: () => lightFire('hot') }, '🌋 Hot fire');
      const timeBtns = { play: playBtn, fast: fastBtn, pause: pauseBtn };

      function drawGrid(c) {
        const list = [];
        const bounds = [['old', c.old], ['adult', c.adult], ['young', c.young], ['seed', c.seed]];
        let cum = 0, done = 0;
        bounds.forEach(([k, n]) => { cum += n; const upto = Math.min(CELLS, Math.round(cum / PER_CELL)); for (; done < upto; done++) list.push(k); });
        const want = new Array(CELLS).fill('empty');
        list.forEach((k, i) => { want[SLOT[i]] = k; });
        want.forEach((k, i) => {
          const cell = gcells[i];
          if (k !== lastStage[i]) {
            cell.className = 'seed-gcell st-' + k;
            cell.textContent = STAGE_ICON[k];
            if (k === 'seed') { void cell.offsetWidth; cell.classList.add('pop'); }
            lastStage[i] = k;
          }
        });
      }
      function spk() {
        const W = 400, H = 64, n = PM.years, X = (t) => (t / n) * W, Y = (v) => H - 4 - Math.min(1, v / 300) * (H - 10);
        let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Small picture of the number of plants over the years, with orange marks for fire years"><line x1="0" x2="${W}" y1="${Y(PM.warn)}" y2="${Y(PM.warn)}" stroke="#d9a441" stroke-dasharray="4 4"/><line x1="0" x2="${W}" y1="${Y(PM.lost)}" y2="${Y(PM.lost)}" stroke="#d94a2b" stroke-dasharray="4 4"/>`;
        g.fires.forEach((t) => { s += `<line x1="${X(t)}" x2="${X(t)}" y1="${H}" y2="${H - 16}" stroke="#e8742a" stroke-width="4"/>`; });
        s += `<polyline fill="none" stroke="#2e9e4f" stroke-width="2.5" stroke-linejoin="round" points="${hist.map((v, t) => X(t).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}"/></svg>`;
        spark.innerHTML = s;
      }
      function render() {
        const c = counts(g);
        yearEl.textContent = String(g.t);
        yearBar.style.width = (g.t / PM.years) * 100 + '%';
        stMakers.textContent = String(Math.round(c.makers));
        stYoung.textContent = String(Math.round(c.seed + c.young));
        stSeed.textContent = String(Math.round(c.store / 10));
        stTries.textContent = String(tries);
        healthBar.style.width = Math.min(100, (c.total / 150) * 100) + '%';
        healthBar.className = c.total < PM.lost + 10 ? 'bad' : c.total < PM.warn ? 'warn' : '';
        healthTxt.textContent = `${Math.round(c.total)} plants` + (c.total < PM.warn ? ' (getting low)' : '');
        if (!hold) drawGrid(c);
        grove.classList.toggle('seed-dim', false);
        const can = !over && canBurn(g);
        coolBtn.disabled = hotBtn.disabled = !can;
        coolBtn.textContent = !over && !can ? '🍂 Fuel is building up…' : '🔥 Light a cool burn';
        stepBtn.disabled = !!over;
        Object.keys(timeBtns).forEach((k) => { timeBtns[k].classList.toggle('on', mode === k); timeBtns[k].disabled = !!over; });
        spk();
      }
      function flameShow(kind) {
        const hot = kind === 'hot';
        flames.className = 'seed-flames on ' + (hot ? 'hot' : 'cool');
        flames.replaceChildren(...Array.from({ length: CELLS }, (_, i) => {
          const col = i % COLS;
          const skip = !hot && ((i * 7 + 3) % 5 < 2);
          return el('span', { style: { animationDelay: col * 70 + 'ms' } }, skip ? '' : '🔥');
        }));
        later(() => { flames.className = 'seed-flames'; flames.replaceChildren(); }, 1700);
      }
      function setMode(m) {
        if (over) return;
        mode = m;
        if (stopC) { stopC(); stopC = null; }
        if (m !== 'pause') stopC = ER.play(() => { tick(); }, m === 'fast' ? 105 : 420);
        if (m === 'pause') auto = false;
        ER.sfx.tap();
        render();
      }
      function tick() {
        let f = null;
        if (auto && g.t + 1 - Math.max(g.last, 0) >= planN) f = 'cool';
        advance(f);
      }
      function lightFire(kind) {
        if (over || !canBurn(g)) return;
        auto = false;
        advance(kind);
      }
      function advance(fire) {
        if (over) return;
        const res = stepGrove(g, fire);
        hist.push(Math.round(counts(g).total));
        if (res) {
          flameShow(res.type);
          hold = true;
          later(() => { hold = false; render(); }, 750);
          ER.sfx.tap();
          const hotTxt = res.type === 'hot' ? 'Hot fire' : 'Cool burn';
          const sad = res.youngKilled >= 15;
          news.textContent = `🔥 ${hotTxt} in year ${g.t}! ${Math.round(res.killed)} plants burnt` + (sad ? `, and ${Math.round(res.youngKilled)} of them were too young to have made seed. ` : '. ') + `Seed was released: ${Math.round(res.seedlings)} new seedlings are sprouting.`;
          news.className = 'seed-news' + (sad ? ' bad' : '');
        } else if (!over && g.t % 5 === 0) {
          const c = counts(g);
          if (c.total < PM.warn) { news.textContent = '⚠️ The grove is getting small. Look at the plants: what does it need?'; news.className = 'seed-news bad'; }
        }
        const end = groveEnd(g);
        render();
        if (end) finish(end, !!res);
      }
      function finish(end, afterFire) {
        over = end;
        if (stopC) { stopC(); stopC = null; }
        mode = 'pause'; auto = false;
        const show = () => {
          hold = false; render();
          result.hidden = false;
          result.className = 'seed-result ' + (end === 'win' ? 'win' : 'lose');
          if (end === 'win') {
            resultTitle.textContent = '🎉 A healthy grove for 80 years!';
            resultText.textContent = hasHealthy && done.c ? 'Well done. You kept the grove going.' : '🔓 The fire questions are open below.';
            ER.sfx.good();
            if (!hasHealthy) { hasHealthy = true; check(); }
          } else if (end === 'often') {
            resultTitle.textContent = '🔥 The grove has been lost';
            resultText.textContent = 'The fires came too close together. Young plants were burnt before they could make seed, so the seed ran out.';
          } else {
            resultTitle.textContent = '🍂 The grove has been lost';
            resultText.textContent = 'With no fire, the old plants died out and no new seed was released.';
          }
          if (end !== 'win') ER.sfx.bad && ER.sfx.bad();
          retryBtn.textContent = end === 'win' ? '🔄 Play again' : '🔄 Try again';
          try { if (end !== 'win') retryBtn.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
          render();
        };
        if (afterFire) later(show, 900); else show();
      }
      function resetGrove() {
        if (stopC) { stopC(); stopC = null; }
        if (over) tries++;
        g = newGrove(); over = null; mode = 'pause'; auto = false; hold = false;
        hist.length = 0; hist.push(PM.start);
        lastStage.fill('empty');
        result.hidden = true; flames.className = 'seed-flames'; flames.replaceChildren();
        news.textContent = 'New grove! Press ▶ Play and watch the plants grow.'; news.className = 'seed-news';
        ER.sfx.tap();
        render();
      }
      // plan mode (autopilot)
      const planVal = el('b', { class: 'seed-planval' }, String(planN));
      const planMinus = el('button', { type: 'button', class: 'btn btn-light seed-step', 'aria-label': 'One year less between burns', onclick: () => { planN = Math.max(2, planN - 1); planVal.textContent = String(planN); } }, '−');
      const planPlus = el('button', { type: 'button', class: 'btn btn-light seed-step', 'aria-label': 'One year more between burns', onclick: () => { planN = Math.min(40, planN + 1); planVal.textContent = String(planN); } }, '+');
      const autoBtn = el('button', { type: 'button', class: 'btn btn-light seed-tbtn', onclick: () => { resetGrove(); auto = true; news.textContent = `🤖 Autopilot: a cool burn every ${planN} years.`; setMode('fast'); } }, '🤖 Autopilot');
      const planBox = el('details', { class: 'seed-plan' }, el('summary', {}, '📅 Plan mode: set a burn rhythm instead'),
        el('div', { class: 'seed-planrow' }, el('span', {}, 'Burn every'), planMinus, planVal, planPlus, el('span', {}, 'years'), autoBtn),
        el('p', { class: 'muted small' }, 'Autopilot restarts the grove and lights a cool burn on your rhythm. Fire is more fun when YOU choose the moment.'));

      const notesC = ER.notes({
        icon: '🔥', title: 'Ranger notes: fire and the grove',
        points: [
          { icon: '⏳', text: 'A seedling needs years of growing before it can make seed.' },
          { icon: '🌰', text: 'Fire kills the adult plants, but burnt cones drop seed that sprouts after the fire.' },
          { icon: '⚠️', text: 'Burn at the wrong time and the young plants are wiped out before they make seed.' },
          { icon: '🍂', text: 'Too little fire and the old plants die with no new seed. Cool, patchy burns are gentler than hot fires.' },
        ],
        tip: 'Real fire plans are made by knowledge holders for their own Country. Here you only get a simple picture of why timing matters.',
      });
      // each question gets an empty `extra` node: core quizSeq prints the text "null" when `extra` is missing
      quiz = ER.quizSeq([
        { q: 'A fire-sensitive plant needs about 7 years to make seed. What happens if it is burnt every 3 years?',
          opts: ['It runs out of seed and dies out', 'It makes more seed with every new fire', 'It grows back stronger each time it burns', 'Nothing changes, because fire is natural'],
          a: 'It runs out of seed and dies out' },
        { q: 'In the grove game, when was the best time to light a burn?',
          opts: ['Once the young plants could make seed', 'As soon as the last fire had cooled down', 'Every single year so fuel never builds up', 'Never, because fire only ever harms plants'],
          a: 'Once the young plants could make seed' },
        { q: 'What can happen to an area that is never burnt?',
          opts: ['Fuel builds up and wildfires get worse', 'The soil turns to sand within a few weeks', 'All the seeds sprout at once without fire', 'Nothing happens, because fire is never needed'],
          a: 'Fuel builds up and wildfires get worse' },
      ].map((q) => Object.assign({ extra: el('span') }, q)), () => { done.c = true; check(); }, '🧠 Fire question');
      quizNote = el('p', { class: 'muted small seed-quiznote' }, '🔒 Win the grove game to unlock the questions.');

      const nodeC = el('div', { class: 'seed-pane' },
        el('div', { class: 'seed-model' }, '🔬 Model: simplified numbers. Real fire plans are made by knowledge holders for their own Country. Teachers can invite local Aboriginal knowledge holders (for example through the local AECG).'),
        el('div', { class: 'seed-goal' }, '🎯 ', el('b', {}, 'You are the fire manager. '), 'Keep the grove alive for ', el('b', {}, '80 years'), '. Press Play, then light a burn when ', el('b', {}, 'YOU'), ' think the grove is ready.'),
        el('div', { class: 'card sim-card seed-game' },
          el('div', { class: 'seed-top' },
            el('div', { class: 'seed-yearbox' }, '📅 Year ', yearEl, ' of ', String(PM.years), el('span', { class: 'seed-bar' }, yearBar)),
            el('div', { class: 'seed-healthbox' }, '🌿 Grove: ', healthTxt, el('span', { class: 'seed-bar seed-hbar' }, healthBar, el('u', { class: 'seed-m50', title: 'Low' }), el('u', { class: 'seed-m30', title: 'Lost' })))),
          stage,
          el('div', { class: 'seed-legend' }, el('span', {}, '🌱 seedling'), el('span', {}, '🌿 young'), el('span', { class: 'seed-lg-adult' }, '🌳 makes seed'), el('span', { class: 'seed-lg-old' }, '🌳 old, dying')),
          el('div', { class: 'seed-stats' },
            el('div', {}, '🌳 Plants old enough to make seed: ', stMakers),
            el('div', {}, '🌱 Seedlings and young plants: ', stYoung),
            el('div', {}, '🌰 Seed in the soil: ', stSeed),
            el('div', { class: 'seed-tries' }, 'Try number ', stTries)),
          news,
          el('div', { class: 'seed-ctl' }, el('div', { class: 'seed-ctlrow' }, el('b', {}, '⏱️ Time'), playBtn, fastBtn, pauseBtn, stepBtn),
            el('div', { class: 'seed-ctlrow' }, el('b', {}, '🔥 Fire'), coolBtn, hotBtn)),
          el('div', { class: 'seed-sparkwrap' }, el('span', { class: 'muted small' }, 'Plants over time (orange marks = fires; dashed lines = low and lost)'), spark),
          planBox),
        notesC,
        quizNote, quiz);

      tabs = ER.missionTabs([
        { id: 'a', icon: '🌰', label: 'Meet the seeds', goal: 'Match each plant to how it responds to fire.', node: nodeA, done: () => done.a },
        { id: 'b', icon: '🧪', label: 'Seed lab', goal: 'Run the germination trays, then use your data to open the lock.', node: nodeB, done: () => done.b },
        { id: 'c', icon: '🔥📈', label: 'How often to burn?', goal: 'Light burns at the right time to keep the grove alive, then answer the questions.', node: nodeC, done: () => done.c && hasHealthy },
      ]);

      body.append(el('p', { class: 'lead' }, '🌱 Fire can wake seeds up. Test it, then plan the burns!'), tabs.tabs, tabs.panel);
      refreshSel(); renderData(); refreshC(); render();

      if (ER.DEBUG) ER._seed = { results, runOne: (s, t) => runOne(s, t, 5), done, advance, resetGrove, lightFire, setMode, get g() { return g; }, get over() { return over; }, get hasHealthy() { return hasHealthy; } };

      return () => {
        queueCancel = true;
        if (stopTray) stopTray();
        if (stopC) stopC();
        timers.forEach(clearTimeout); timers.clear();
      };
    },
  });
})();
