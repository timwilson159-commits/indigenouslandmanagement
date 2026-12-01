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

  /* ---------- Model C: fire interval, fire-sensitive woody plant ---------- */
  const PM = { start: 100, startAge: 8, K: 300, mature: 7, seeds: 3, decay: 0.03, G: 0.1, danger: 50, hotEst: 0.6, years: 80, graceFrom: 10 };
  function fireSim(interval, type) {
    const hot = type === 'hot', burnt = hot ? 1 : 0.7, est = hot ? PM.hotEst : 1;
    const ages = new Array(70).fill(0);
    ages[PM.startAge] = PM.start;
    let store = PM.start * PM.seeds * 3;
    const sum = (from) => ages.slice(from).reduce((a, c) => a + c, 0);
    const pts = [{ t: 0, plants: sum(0), adults: sum(PM.mature), store, fire: false }];
    for (let t = 1; t <= PM.years; t++) {
      for (let a = 69; a > 0; a--) ages[a] = (a === 69 ? ages[69] : 0) + ages[a - 1];
      ages[0] = 0;
      for (let a = 0; a < 70; a++) ages[a] *= 1 - (a < 7 ? 0.06 : a < 25 ? 0.02 : 0.12);
      store = Math.min(3000, (store + PM.seeds * sum(PM.mature)) * (1 - PM.decay));
      let fire = false;
      if (t % interval === 0) {
        fire = true;
        for (let a = 0; a < 70; a++) ages[a] *= 1 - burnt;
        let seedl = store * burnt * PM.G * est;
        store -= store * burnt;
        seedl = Math.max(0, Math.min(seedl, PM.K - sum(0)));
        ages[0] += seedl;
      }
      pts.push({ t, plants: sum(0), adults: sum(PM.mature), store, fire });
    }
    return pts;
  }
  function judge(pts) {
    let min = Infinity;
    for (let t = PM.graceFrom; t <= PM.years; t++) min = Math.min(min, Math.round(pts[t].plants));
    return { min, healthy: min >= PM.danger };
  }
  function healthyRange(type) {
    const ok = [];
    for (let i = 1; i <= 40; i++) if (judge(fireSim(i, type)).healthy) ok.push(i);
    return ok.length ? [ok[0], ok[ok.length - 1]] : null;
  }

  if (typeof module !== 'undefined') module.exports = { SPECIES, TREATMENTS, germ, countAtWeek, sproutOrder, fireSim, judge, healthyRange, PM };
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
      'Mission C: a Banksia-like plant needs about 7 years to make seed, and fire kills the adult plants. Too many fires and the line drops to zero. Too few and old plants die out. Look for a middle choice where the green line stays above the red danger line. Start with the cool, patchy burn: hot fires are harder on plants, so they need a longer gap.',
    ],
    answerKey() {
      const q = (s, t) => germ(SPECIES.findIndex((x) => x.id === s), TREATMENTS.findIndex((x) => x.id === t));
      const hr = healthyRange('hot'), cr = healthyRange('cool');
      return ER.keyList([
        'Mission A: Wattle = heat cracks the hard seed coat; Banksia = woody fruit opens after fire; Grasstree = flowers after fire; Gum tree = resprouts from buds under bark; Rainforest tree = killed by fire, so not burnt.',
        `Mission B (needs all 4 trays for Wattle, Banksia, Kangaroo grass): wattle heat tray = ${q('wattle', 'heat')} of 20 = ${(q('wattle', 'heat') / TRAY) * 100}%; best treatment for Kangaroo grass = Smoke water; Banksia smoke minus none = ${q('banksia', 'smoke')} - ${q('banksia', 'none')} = ${q('banksia', 'smoke') - q('banksia', 'none')} more seeds; fair test = change ONE thing at a time.`,
        `Mission C: healthy burn gaps (plants stay at ${PM.danger} or more from year ${PM.graceFrom}): hot fire ${hr ? hr[0] + ' to ' + hr[1] : 'none'} years, cool patchy fire ${cr ? cr[0] + ' to ' + cr[1] : 'none'} years. Quiz: (1) runs out of seed and slowly disappears, (2) each kind of plant reacts to fire in its own way, (3) fuel piles up and wildfire risk grows.`,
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

      /* ======== Mission C: how often to burn? ======== */
      let typeSel = 'cool', stopC = null;
      const chart = ER.liveChart({ w: 560, h: 300, xmax: 80, xstep: 10, ymax: 200, ystep: 50, xlabel: 'Time (years)', ylabel: 'Plants in the patch', hlines: [{ y: PM.danger, label: 'Danger line', color: '#d94a2b' }], autoMax: true });
      const interval = ER.slider({ label: '⏱️ Years between burns', min: 1, max: 40, step: 1, value: 5, unit: ' years' });
      const fireType = ER.choice({ label: '🔥 Type of fire', value: 'cool', options: [{ v: 'cool', t: '🌿 Cool, patchy burn' }, { v: 'hot', t: '🌋 Hot, big fire' }], onChange: (v) => { typeSel = v; } });
      const forest = el('div', { class: 'seed-forest' });
      const live = el('div', { class: 'live-line' }, 'Press Run to burn this patch for 80 years. It starts with 100 plants.');
      const verdict = el('p', { class: 'feedback', 'aria-live': 'polite' });
      const runC = el('button', { class: 'btn btn-aqua btn-big', onclick: runFire }, '▶ Run 80 years');
      function drawForest(p, fire) {
        const n = Math.max(0, Math.min(16, Math.round(p.plants / 12)));
        const ad = Math.min(n, Math.round((p.adults / Math.max(p.plants, 1)) * n));
        forest.replaceChildren(...[
          fire ? el('span', { class: 'seed-fire' }, '🔥🔥') : null,
          ...Array.from({ length: n }, (_, i) => el('span', { class: 'seed-tree' }, i < ad ? '🌳' : '🌱')),
          n === 0 ? el('span', { class: 'seed-bare' }, '🟫 bare ground') : null,
        ].filter(Boolean));
      }
      drawForest({ plants: 100, adults: 100 }, false);
      function runFire() {
        if (stopC) stopC();
        ER.sfx.tap();
        const iv = interval.get(), ty = typeSel;
        const pts = fireSim(iv, ty);
        chart.show([
          { name: 'All plants', color: '#2e9e4f', pts: pts.map((p) => [p.t, p.plants]) },
          { name: 'Seed-making plants (age 7+)', color: '#a0622d', dash: true, pts: pts.map((p) => [p.t, p.adults]) },
        ], 0);
        verdict.textContent = ''; verdict.className = 'feedback';
        runC.disabled = true;
        let i = 0;
        const fires = [];
        const extraSvg = () => fires.map((t) => `<line x1="${chart.X(t)}" x2="${chart.X(t)}" y1="${chart.Y(0)}" y2="${chart.Y(0) - 26}" stroke="#e8742a" stroke-width="3"/>`).join('');
        chart.setExtra('');
        stopC = ER.play(() => {
          i++;
          const p = pts[Math.min(i, PM.years)];
          if (p.fire) fires.push(p.t);
          chart.setExtra(extraSvg());
          chart.setUpTo(i);
          drawForest(p, p.fire);
          live.textContent = `Year ${p.t}: ${Math.round(p.plants)} plants` + (p.fire ? '   🔥 FIRE this year' : '');
          if (i >= PM.years) {
            stopC = null; runC.disabled = false;
            const j = judge(pts);
            if (j.healthy) {
              ER.say(verdict, `✅ Healthy: the plants always stayed above the danger line (lowest: ${j.min}). ${done.c ? '' : '🔓 Fire questions are open below.'}`, 'good');
              ER.sfx.good();
              if (!hasHealthy) { hasHealthy = true; check(); }
            } else if (iv < (healthyRange(ty) || [13])[0]) {
              ER.say(verdict, `⚠️ The plants dropped to ${j.min}. Burning this often is a problem: young plants were burnt before they could make seed.${ty === 'hot' ? ' Hot fires also kill more seedlings.' : ''} Try a longer gap.`, 'bad');
            } else {
              ER.say(verdict, `⚠️ The plants dropped to ${j.min}. With so few fires, old plants died out before new seedlings came up. Try a shorter gap.`, 'bad');
            }
            return false;
          }
        }, 45);
      }
      const notesC = ER.notes({
        icon: '📈', title: 'Ranger notes: fire gaps',
        points: [
          { icon: '🌰', text: 'This plant is Banksia-like. Fire kills the adults, and the burnt cones release seed.' },
          { icon: '⏳', text: 'A seedling needs about 7 years before it makes seed.' },
          { icon: '🔥', text: 'Burn too often: plants are burnt before they set seed, and they disappear.' },
          { icon: '🍂', text: 'Burn too rarely: old plants die and fuel builds up, so wildfires get worse.' },
        ],
        tip: 'Goal: find a gap between burns that keeps the green line above the red danger line (half the starting plants) for the whole run, from year 10 on.',
      });
      // each question gets an empty `extra` node: core quizSeq prints the text "null" when `extra` is missing
      quiz = ER.quizSeq([
        { q: 'A fire-sensitive plant needs about 7 years to make seed. What happens if it is burnt every 3 years?',
          opts: ['It runs out of seed and slowly disappears', 'It makes more seed with every new fire', 'It grows back stronger each time it burns', 'Nothing changes, because fire is natural'],
          a: 'It runs out of seed and slowly disappears' },
        { q: 'Why do Aboriginal and Torres Strait Islander Peoples choose what to burn place by place?',
          opts: ['Each kind of plant reacts to fire in its own way', 'Every plant in Australia needs fire in order to grow', 'Fire is only ever used to scare animals away from camp', 'Smoke is only useful for cooking and keeping warm'],
          a: 'Each kind of plant reacts to fire in its own way' },
        { q: 'What can happen to an area that is never burnt?',
          opts: ['Fuel piles up and wildfire risk grows', 'The soil turns to sand within weeks', 'All seeds sprout at once without fire', 'Nothing at all, fire is never needed'],
          a: 'Fuel piles up and wildfire risk grows' },
      ].map((q) => Object.assign({ extra: el('span') }, q)), () => { done.c = true; check(); }, '🧠 Fire question');
      quizNote = el('p', { class: 'muted small seed-quiznote' }, '🔒 Find a healthy fire gap to unlock the questions.');

      const nodeC = el('div', { class: 'seed-pane' },
        el('div', { class: 'seed-model' }, '🔬 Model: simplified numbers. Real fire plans are made by knowledge holders for their own Country. Teachers can invite local Aboriginal knowledge holders (for example through the local AECG).'),
        notesC,
        el('div', { class: 'card sim-card' },
          el('h4', {}, '🎛️ Fire plan for one patch of Country'),
          el('div', { class: 'controls-grid' }, interval.node, fireType.node),
          el('div', { class: 'row-center' }, runC),
          verdict, live, forest, chart.node, chart.legend()),
        quizNote, quiz);

      tabs = ER.missionTabs([
        { id: 'a', icon: '🌰', label: 'Meet the seeds', goal: 'Match each plant to how it responds to fire.', node: nodeA, done: () => done.a },
        { id: 'b', icon: '🧪', label: 'Seed lab', goal: 'Run the germination trays, then use your data to open the lock.', node: nodeB, done: () => done.b },
        { id: 'c', icon: '🔥📈', label: 'How often to burn?', goal: 'Find a healthy gap between burns, then answer the questions.', node: nodeC, done: () => done.c && hasHealthy },
      ]);

      body.append(el('p', { class: 'lead' }, '🌱 Fire can wake seeds up. Test it, then plan the burns!'), tabs.tabs, tabs.panel);
      refreshSel(); renderData(); refreshC();

      if (ER.DEBUG) ER._seed = { results, runOne: (s, t) => runOne(s, t, 5), fireSim, judge, healthyRange, done, get hasHealthy() { return hasHealthy; } };

      return () => {
        queueCancel = true;
        if (stopTray) stopTray();
        if (stopC) stopC();
        timers.forEach(clearTimeout); timers.clear();
      };
    },
  });
})();
