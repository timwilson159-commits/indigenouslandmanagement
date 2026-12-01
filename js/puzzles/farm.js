/* Room 6: Farm Makeover. Apply Indigenous land management ideas to a western-style farm.
   The farm model is a simplified teaching model (invented numbers). */
(function () {
  /* ---------- MODEL (pure, node-testable) ---------- */
  const BUDGET = 100, K = 50;
  const START = { soil: 28, water: 25, wild: 20, fire: 22, income: 55 };
  const TARGET = { soil: 65, water: 65, wild: 65, fire: 65 };
  const BREAK_EVEN = 40;
  const KEYS = ['soil', 'water', 'wild', 'fire'];
  const OPTS = [
    { id: 'pasture', cost: 15, icon: '🌼', name: 'Plant a diverse native pasture mix', why: 'Deep roots hold soil. Many plants feed many animals.', tags: 'Soil · Wildlife', fx: { soil: 20, water: 6, wild: 14, fire: 4, income: -4 } },
    { id: 'rotate', cost: 10, icon: '🔄', name: 'Rotate crops and add cover crops', why: 'Changing crops each year slows pests and feeds the soil.', tags: 'Soil · Income', fx: { soil: 16, water: 4, wild: 3, fire: 0, income: 8 } },
    { id: 'burn', cost: 18, icon: '🔥', name: 'Cool-burn program with a local ranger partnership', why: 'Small patchy fires in cool months leave less fuel for wildfire.', tags: 'Fire · Wildlife', fx: { soil: 4, water: 0, wild: 10, fire: 30, income: -3 } },
    { id: 'belts', cost: 14, icon: '🌳', name: 'Plant native tree shelter belts', why: 'Trees give homes, shade and shelter from wind.', tags: 'Wildlife · Water', fx: { soil: 8, water: 8, wild: 18, fire: 0, income: 0 } },
    { id: 'buffer', cost: 14, icon: '🌿', name: 'Fence stock out of the creek and plant a buffer', why: 'Plants filter runoff and stop the banks from collapsing.', tags: 'Water · Wildlife', fx: { soil: 8, water: 22, wild: 12, fire: 0, income: -4 } },
    { id: 'flows', cost: 20, icon: '💧', name: 'Release environmental flows (remove a diversion)', why: 'Water moves with the seasons again, like a natural creek.', tags: 'Water · Wildlife', fx: { soil: 2, water: 28, wild: 12, fire: 0, income: -12 } },
    { id: 'rest', cost: 12, icon: '🐄', name: 'Seasonal grazing rotation with rest', why: 'Move stock on so each paddock can recover.', tags: 'Soil · Fire', fx: { soil: 16, water: 5, wild: 6, fire: 8, income: -3 } },
    { id: 'food', cost: 16, icon: '🌰', name: 'Grow native food crops, harvested in season', why: 'Local plants suit the climate and can earn money.', tags: 'Income · Soil', fx: { soil: 6, water: 0, wild: 8, fire: 0, income: 16 } },
    { id: 'elders', cost: 10, icon: '🤝', name: 'Partner with local Aboriginal knowledge holders', why: 'Learn how to read Country from people who know it best.', tags: 'All-round', fx: { soil: 3, water: 3, wild: 5, fire: 6, income: 2 } },
    { id: 'breaks', cost: 12, icon: '🚒', name: 'Slash firebreaks and graze the fuel down', why: 'Cutting strips and grazing grass short means less to burn.', tags: 'Fire · Income', fx: { soil: -3, water: 0, wild: 0, fire: 26, income: 2 } },
    { id: 'pumps', cost: 12, icon: '🚰', name: 'Buy more irrigation pumps', why: 'Pump more water out of the creek to grow more crops.', tags: 'Income', fx: { soil: -14, water: -44, wild: -12, fire: 0, income: 16 } },
    { id: 'clear', cost: 8, icon: '🚧', name: 'Clear the last trees for more crop', why: 'More paddock space to plant.', tags: 'Income', fx: { soil: -16, water: -8, wild: -40, fire: -6, income: 14 } },
  ];
  const SYN = [
    { a: 'buffer', b: 'flows', fx: { water: 12, wild: 6 }, note: 'Creek buffer + environmental flows' },
    { a: 'burn', b: 'rest', fx: { fire: 8, soil: 5 }, note: 'Cool burns + grazing rotation' },
    { a: 'elders', b: 'burn', fx: { fire: 8, wild: 3 }, note: 'Knowledge holders + cool burns' },
    { a: 'belts', b: 'buffer', fx: { wild: 8, water: 3 }, note: 'Tree belts + creek buffer' },
    { a: 'pasture', b: 'rest', fx: { soil: 8 }, note: 'Native pasture + grazing rotation' },
    { a: 'breaks', b: 'rest', fx: { fire: 8, soil: 3 }, note: 'Firebreaks + grazing rotation' },
    { a: 'elders', b: 'food', fx: { income: 6, wild: 4 }, note: 'Knowledge holders + native food crops' },
  ];
  function rawGain(sel) {
    const r = { soil: 0, water: 0, wild: 0, fire: 0, income: 0 }; const s = new Set(sel);
    OPTS.forEach((o) => { if (s.has(o.id)) for (const k in o.fx) r[k] += o.fx[k]; });
    SYN.forEach((y) => { if (s.has(y.a) && s.has(y.b)) for (const k in y.fx) r[k] += y.fx[k]; });
    return r;
  }
  function meters(sel) {
    const r = rawGain(sel), m = {};
    KEYS.forEach((k) => {
      const s0 = START[k], g = r[k];
      m[k] = g >= 0 ? s0 + (100 - s0) * (1 - Math.exp(-g / K)) : Math.max(0, s0 + (g * s0) / 50);
    });
    m.income = Math.max(0, Math.min(100, START.income + r.income));
    return m;
  }
  const costOf = (sel) => OPTS.filter((o) => sel.includes(o.id)).reduce((a, o) => a + o.cost, 0);
  function evaluate(sel) {
    const m = meters(sel), spent = costOf(sel);
    const below = KEYS.filter((k) => m[k] < TARGET[k]);
    const incomeOk = m.income >= BREAK_EVEN;
    const pass = spent <= BUDGET && !below.length && incomeOk;
    let stars = 0;
    if (pass) { stars = 1; if (spent <= 85) stars++; if (KEYS.every((k) => m[k] >= 70)) stars++; }
    return { m, spent, below, incomeOk, pass, stars };
  }
  const activeSyn = (sel) => SYN.filter((y) => sel.includes(y.a) && sel.includes(y.b));
  const NAMES = { soil: 'Soil health', water: 'Water health', wild: 'Wildlife', fire: 'Fire safety', income: 'Farm income' };
  const MODEL = { OPTS, SYN, START, TARGET, BREAK_EVEN, BUDGET, meters, costOf, evaluate, activeSyn, rawGain };
  if (typeof module !== 'undefined') module.exports = MODEL;
  if (typeof ER === 'undefined') return;

  /* ---------- SCENE ---------- */
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  function sceneSVG() {
    let dry = '', shoots = '', rows = '', rot = '';
    for (let i = 0; i < 46; i++) {
      const x = 400 + ((i * 53) % 215), y = 205 + ((i * 37) % 80);
      dry += `<path d="M${x} ${y}l-3 -13M${x} ${y}l1 -15M${x} ${y}l4 -12"/>`;
    }
    for (let i = 0; i < 9; i++) { const x = 20 + i * 31; rows += `<rect x="${x}" y="178" width="22" height="108" rx="4"/>`; }
    for (let i = 0; i < 9; i++) { const x = 20 + i * 31; rot += `<rect x="${x}" y="178" width="22" height="108" rx="4" fill="${['#76b85b', '#e4c65a', '#9cc765'][i % 3]}"/>`; }
    for (let i = 0; i < 5; i++) shoots += `<ellipse cx="${430 + i * 42}" cy="${235 + (i % 2) * 28}" rx="20" ry="9"/>`;
    return `<svg viewBox="0 0 640 300" role="img" aria-label="Your farm. It changes as you choose upgrades." class="farm-svg">
 <rect id="fs-sky" width="640" height="300" fill="#8fd3f4"/>
 <rect id="fs-haze" width="640" height="150" fill="#ff9a3c" opacity="0"/>
 <circle cx="80" cy="45" r="24" fill="#ffe27a"/>
 <polygon points="0,150 90,105 180,145 280,95 400,145 520,100 640,140 640,160 0,160" fill="#7fae8a"/>
 <rect id="fs-ground" y="140" width="640" height="160" fill="#b08a5a"/>
 <g id="fs-field" fill="#d3b957"><rect x="14" y="172" width="288" height="120" rx="8" fill="#8c6a3f"/>${rows}</g>
 <g id="fs-rot" opacity="0"><rect x="14" y="172" width="288" height="120" rx="8" fill="#8c6a3f"/>${rot}</g>
 <g id="fs-dry" stroke="#d8b94a" stroke-width="2" fill="none" stroke-linecap="round">${dry}</g>
 <g id="fs-shoots" fill="#2c2a26" opacity="0">${shoots}</g>
 <path id="fs-creek" d="M330 140 C 312 190 348 215 326 252 S 342 290 336 304" fill="none" stroke="#5aa9e6" stroke-width="16" stroke-linecap="round"/>
 <rect id="fs-dam" x="296" y="214" width="72" height="14" rx="4" fill="#7a5a3a" stroke="#4d3822" stroke-width="2"/>
 <g id="fs-items"></g>
</svg>`;
  }
  const ITEMS = [];
  [[470, 40], [520, 62], [150, 48], [250, 30], [370, 55], [580, 36], [30, 90]].forEach((p, i) => ITEMS.push({ ch: '🐦', x: p[0], y: p[1], s: 20, on: (c) => i < Math.round(c.m.wild / 100 * 7) }));
  [[323, 170], [336, 202], [334, 245], [336, 278]].forEach((p, i) => ITEMS.push({ ch: '🐟', x: p[0] - 8, y: p[1], s: 15, on: (c) => i < Math.round(c.m.water / 100 * 4) }));
  [[556, 180], [598, 205]].forEach((p) => ITEMS.push({ ch: '🌳', x: p[0], y: p[1], s: 30, on: (c) => !c.sel.has('clear') }));
  [[556, 180], [598, 205]].forEach((p) => ITEMS.push({ ch: '🍂', x: p[0], y: p[1], s: 22, on: (c) => c.sel.has('clear') }));
  [40, 95, 150, 205, 260].forEach((x) => ITEMS.push({ ch: '🌳', x: x, y: 170, s: 26, on: (c) => c.sel.has('belts') }));
  [[292, 192], [356, 192], [290, 268], [358, 266]].forEach((p) => ITEMS.push({ ch: '🌿', x: p[0], y: p[1], s: 18, on: (c) => c.sel.has('buffer') }));
  ITEMS.push({ ch: '🐄', x: 316, y: 246, s: 24, on: (c) => !c.sel.has('buffer') });
  ITEMS.push({ ch: '🐄', x: 470, y: 218, s: 24, on: (c) => c.sel.has('buffer') });
  ITEMS.push({ ch: '🐄', x: 520, y: 270, s: 24, on: (c) => !c.sel.has('rest') });
  [[420, 290], [470, 252], [540, 235], [590, 280]].forEach((p) => ITEMS.push({ ch: '🌼', x: p[0], y: p[1], s: 16, on: (c) => c.sel.has('pasture') }));
  [[450, 238], [500, 266], [560, 242]].forEach((p) => ITEMS.push({ ch: '🌱', x: p[0], y: p[1], s: 16, on: (c) => c.sel.has('burn') }));
  [[60, 296], [140, 296], [220, 296]].forEach((p) => ITEMS.push({ ch: '🌰', x: p[0], y: p[1], s: 18, on: (c) => c.sel.has('food') }));
  ITEMS.push({ ch: '🤝', x: 500, y: 168, s: 24, on: (c) => c.sel.has('elders') });
  ITEMS.push({ ch: '💧', x: 322, y: 224, s: 24, on: (c) => c.sel.has('flows') });
  ITEMS.push({ ch: '🚰', x: 282, y: 236, s: 24, on: (c) => c.sel.has('pumps') });
  ITEMS.push({ ch: '🦘', x: 590, y: 255, s: 24, on: (c) => c.m.wild >= 55 });
  ITEMS.push({ ch: '🔥', x: 600, y: 150, s: 22, on: (c) => c.m.fire < 30 });

  /* ---------- STATION ---------- */
  const SORT = {
    west: ['Growing one crop across the whole farm', 'Keeping hard-hoofed, non-native stock in the paddock all year', 'Building a dam across the creek to store water', 'Eating the same foods all year, trucked in from far away'],
    ind: ['Lighting small, patchy cool burns in the cooler months', 'Harvesting foods in season, then resting the patch', 'Fish traps that work with the natural flow of the water', 'Planting many native species together'],
  };
  const SENT = [
    { a: ['plant many native species together', 'grow a single crop across every paddock', 'keep stock in one paddock all year', 'buy more pumps to take creek water'], ai: 0,
      b: ['cared for many native plants on Country', 'built stone traps to catch fish', 'shared a harvest using kinship rules', 'read the seasons from plants and animals'], bi: 0,
      c: ['roots hold soil and wildlife has homes', 'pests spread fast and the soil blows away', 'water is used up faster than it comes in', 'the land never gets any time to recover'], ci: 0 },
    { a: ['use small, cool burns in the cooler months', 'burn the whole farm all at once in summer', 'let dry grass keep building up for years', 'stop all burning anywhere on the farm for good'], ai: 0,
      b: ['lit small patchy fires in cool weather', 'replanted tubers back into the ground', 'built stone traps to catch fish', 'rested a patch so food could recover'], bi: 0,
      c: ['less fuel means later fires stay small and cool', 'more fuel means later fires burn hotter and wilder', 'fire burns the canopy off every tree each year', 'all the wildlife is pushed out of the area'], ci: 0 },
    { a: ['fence stock from the creek and plant a buffer', 'let cattle drink wherever they like in the creek', 'dam the creek to store more water for crops', 'clear all the trees right to the water edge'], ai: 0,
      b: ['kept banks planted and let water flow in season', 'lit small patchy fires in cool weather', 'rested a patch so food could recover', 'read the seasons from plants and animals'], bi: 0,
      c: ['water stays clean and fish and birds survive', 'the creek dries out faster every summer', 'mud and manure wash straight into the creek', 'fish are cut off from the water further upstream'], ci: 0 },
  ];
  const QUIZ = [{
    q: 'A farmer wants fewer large, hot wildfires. Which idea borrows from Indigenous land management?',
    opts: ['Use small cool burns led by knowledge holders', 'Let dry grass build up for many years in a row', 'Clear every tree off the property to remove fuel', 'Burn the whole farm once in the late dry season'],
    a: 'Use small cool burns led by knowledge holders',
  }];

  ER.register({
    id: 'farm', title: 'Farm Makeover', icon: '🚜', kind: 'game',
    tagline: 'Use Country knowledge to make a farm more sustainable',
    code: { letter: 'J', number: 6 },
    fact: 'Aboriginal and Torres Strait Islander Peoples managed Country for tens of thousands of years, using ideas like patchy cool burns, seasonal harvests and living with the natural flow of water. Today some farms and ranger groups work with knowledge holders to bring these ideas back.',
    hints: [
      'Each meter has a reason. Fire safety needs less fuel build-up, water health needs a healthy creek, soil needs roots, cover and rest. Look at the tags on each upgrade, and watch the meters when you try one.',
      'Fire safety is the hardest bar to lift: look for the upgrades tagged Fire. Some choices earn money but wreck a bar (watch the numbers after you add them), so skip those. Some pairs give a teamwork bonus. You cannot afford everything, so mix cheaper helpers.',
    ],
    answerKey() {
      const nm = (ids) => ids.map((i) => OPTS.find((o) => o.id === i).name).join('; ');
      const ex = [['rotate', 'burn', 'belts', 'buffer', 'elders'], ['rotate', 'burn', 'belts', 'buffer', 'rest'], ['rotate', 'belts', 'buffer', 'rest', 'breaks']];
      return ER.keyList([
        'Mission A, Western farm practices: ' + SORT.west.join('; ') + '.',
        'Mission A, Indigenous land management ideas: ' + SORT.ind.join('; ') + '.',
        'Mission B, many builds win. Fire safety needs a big boost: either the cool-burn program, or firebreaks plus a grazing rotation. Add a mix of creek, soil and wildlife helpers. Never buy the pumps or clear the trees. Examples: ' + ex.map((e) => '[' + nm(e) + ']').join(' or ') + '.',
        'Mission C, sentence 1: plant many native species together / cared for many native plants on Country / roots hold soil and wildlife has homes.',
        'Mission C, sentence 2: use small, cool burns in the cooler months / lit small patchy fires in cool weather / less fuel means later fires stay small and cool.',
        'Mission C, sentence 3: fence stock from the creek and plant a buffer / kept banks planted and let water flow in season / water stays clean and fish and birds survive.',
        'Quiz: use small cool burns led by knowledge holders.',
      ]);
    },
    build(body, api) {
      const { el } = ER;
      const done = { a: false, b: false, c: false };
      const timers = [];
      let solvedOnce = false, tabs = null;
      const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
      const check = () => {
        if (done.a && done.b && done.c && !solvedOnce) { solvedOnce = true; api.solve(); }
        try { if (tabs) tabs.refresh(); } catch (e) { console.error(e); }
      };

      /* ---- Mission A ---- */
      const hostA = el('div', { class: 'farm-a' });
      hostA.append(
        ER.notes({ title: 'Ranger notes: two ways of looking after land', points: [
          { icon: '🚜', text: 'Western farming brought one big crop (monoculture), hard-hoofed non-native stock and dams on creeks.' },
          { icon: '🚚', text: 'It also brought trucked and traded food, and eating the same foods all year.' },
          { icon: '🔥', text: 'Fuel can build up until a large, hot wildfire starts.' },
          { icon: '🌿', text: 'Aboriginal and Torres Strait Islander Peoples used many native plants, small cool burns, seasonal harvests and rest periods.' },
          { icon: '🐟', text: 'They also managed flowing water, for example with fish traps. Practices differ between Nations.' },
        ], tip: 'Ask yourself: does this practice work WITH the natural cycle, or against it?' }),
        ER.sortTask({
          trayTitle: 'Practices',
          bins: [
            { id: 'west', title: '🚜 Many western farm practices' },
            { id: 'ind', title: '🌿 Indigenous land management ideas' },
          ],
          cards: SORT.west.map((t) => ({ cat: 'west', content: el('span', {}, t) })).concat(SORT.ind.map((t) => ({ cat: 'ind', content: el('span', {}, t) }))),
          onSolved: () => { done.a = true; check(); },
        }));

      /* ---- Mission B ---- */
      const hostB = el('div', { class: 'farm-wrap' });
      let sel = [], history = [], busy = false;
      const sceneBox = el('div', { class: 'farm-scene card' });
      sceneBox.innerHTML = sceneSVG();
      const svg = sceneBox.querySelector('svg');
      const items = svg.querySelector('#fs-items');
      ITEMS.forEach((it) => {
        const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        t.setAttribute('x', it.x); t.setAttribute('y', it.y); t.setAttribute('font-size', it.s);
        t.setAttribute('class', 'farm-item'); t.textContent = it.ch; items.append(t); it.node = t;
      });
      const meterEls = {};
      const meterBox = el('div', { class: 'farm-meters card' });
      ['soil', 'water', 'wild', 'fire', 'income'].forEach((k) => {
        const fill = el('div', { class: 'farm-fill' }), num = el('b', {});
        const mark = el('i', { class: 'farm-mark', style: { left: (k === 'income' ? BREAK_EVEN : TARGET[k]) + '%' } });
        meterEls[k] = { fill, num };
        meterBox.append(el('div', { class: 'farm-meter' },
          el('span', { class: 'farm-mlabel' }, { soil: '🌱 ', water: '💧 ', wild: '🦘 ', fire: '🔥 ', income: '💰 ' }[k] + NAMES[k]),
          el('div', { class: 'farm-bar', 'data-k': k }, fill, mark), num));
      });
      meterBox.append(el('p', { class: 'muted small farm-legend' }, 'The line on each bar is the target. Income only needs to reach the break-even line.'));
      const budgetEl = el('div', { class: 'farm-budget' });
      const msg = el('p', { class: 'feedback', 'aria-live': 'polite' });
      const report = el('div', { class: 'farm-report' });
      const optEls = {};
      const grid = el('div', { class: 'farm-opts' });
      OPTS.forEach((o) => {
        const b = el('button', { type: 'button', class: 'farm-opt', 'aria-pressed': 'false', onclick: () => toggle(o.id) },
          el('span', { class: 'farm-oicon' }, o.icon),
          el('span', { class: 'farm-otext' }, el('b', {}, o.name), el('small', {}, o.why), el('em', {}, o.tags)),
          el('span', { class: 'farm-cost' }, o.cost + ' pts'));
        optEls[o.id] = b; grid.append(b);
      });
      const evalBtn2 = el('button', { type: 'button', class: 'btn btn-aqua farm-eval2', onclick: () => runEval(false) }, '📋 Evaluate');
      const chips = el('div', { class: 'farm-chips' });
      const strip = el('div', { class: 'farm-strip' }, chips, msg);
      const undoBtn = el('button', { type: 'button', class: 'btn btn-light', onclick: () => undo() }, '↩ Undo');
      const resetBtn = el('button', { type: 'button', class: 'btn btn-light', onclick: () => reset() }, '🔄 Reset farm');
      const evalBtn = el('button', { type: 'button', class: 'btn btn-aqua btn-big', onclick: () => runEval(false) }, '📋 Evaluate my farm');

      function refresh() {
        const ctx = { sel: new Set(sel), m: meters(sel) };
        const m = ctx.m, spent = costOf(sel);
        const q = (s) => svg.querySelector(s);
        q('#fs-ground').setAttribute('fill', hex(mix([176, 138, 90], [112, 191, 92], Math.min(1, m.soil / 80))));
        q('#fs-haze').setAttribute('opacity', ((100 - m.fire) / 100 * 0.35).toFixed(2));
        q('#fs-sky').setAttribute('fill', hex(mix([143, 211, 244], [190, 190, 170], (100 - m.fire) / 200)));
        q('#fs-dry').setAttribute('opacity', Math.max(0, Math.min(1, (80 - m.fire) / 60)).toFixed(2));
        q('#fs-shoots').setAttribute('opacity', sel.includes('burn') ? '0.5' : '0');
        const diverse = sel.includes('rotate') || sel.includes('pasture');
        q('#fs-rot').setAttribute('opacity', diverse ? '1' : '0');
        q('#fs-field').setAttribute('opacity', diverse ? '0' : '1');
        const creek = q('#fs-creek');
        creek.setAttribute('stroke-width', (4 + m.water / 100 * 18).toFixed(1));
        creek.setAttribute('stroke', hex(mix([150, 120, 80], [90, 169, 230], Math.min(1, m.water / 70))));
        q('#fs-dam').setAttribute('opacity', sel.includes('flows') ? '0' : '1');
        ITEMS.forEach((it) => it.node.classList.toggle('on', !!it.on(ctx)));
        KEYS.concat('income').forEach((k) => {
          const v = Math.round(m[k]), need = k === 'income' ? BREAK_EVEN : TARGET[k];
          meterEls[k].fill.style.width = v + '%';
          meterEls[k].fill.classList.toggle('ok', m[k] >= need);
          meterEls[k].num.textContent = v;
        });
        chips.replaceChildren(el('b', { class: 'farm-strip-budget' }, '💰 ' + (BUDGET - spent) + ' left'),
          ...['soil', 'water', 'wild', 'fire', 'income'].map((k) => el('span', { 'aria-hidden': 'true', class: 'farm-chip' + (m[k] >= (k === 'income' ? BREAK_EVEN : TARGET[k]) ? ' ok' : '') }, { soil: '🌱', water: '💧', wild: '🦘', fire: '🔥', income: '💰' }[k] + ' ' + Math.round(m[k]))), evalBtn2);
        budgetEl.replaceChildren(el('span', {}, 'Budget left: '), el('b', {}, String(BUDGET - spent)), el('span', {}, ' of ' + BUDGET));
        budgetEl.classList.toggle('low', BUDGET - spent < 10);
        OPTS.forEach((o) => {
          const on = sel.includes(o.id);
          optEls[o.id].classList.toggle('on', on);
          optEls[o.id].setAttribute('aria-pressed', on ? 'true' : 'false');
          optEls[o.id].classList.toggle('poor', !on && o.cost > BUDGET - spent);
        });
        undoBtn.disabled = busy || !history.length;
        resetBtn.disabled = busy || !sel.length;
        evalBtn.disabled = busy;
        evalBtn2.disabled = busy;
      }
      function toggle(id) {
        if (busy) return;
        const o = OPTS.find((x) => x.id === id);
        const before = activeSyn(sel).length, m0 = meters(sel);
        const delta = () => {
          const m1 = meters(sel);
          const d = ['soil', 'water', 'wild', 'fire', 'income'].map((k) => [k, Math.round(m1[k]) - Math.round(m0[k])]).filter((x) => x[1]);
          return d.length ? ' ' + d.map((x) => NAMES[x[0]] + ' ' + (x[1] > 0 ? '+' : '') + x[1]).join(', ') + '.' : '';
        };
        if (sel.includes(id)) {
          history.push(sel.slice()); sel = sel.filter((x) => x !== id); ER.sfx.tap(); ER.say(msg, 'Removed: ' + o.name + '.' + delta(), '');
        } else {
          if (costOf(sel) + o.cost > BUDGET) { ER.sfx.bad(); ER.say(msg, 'Not enough budget left for that one. Remove something first.', 'bad'); return; }
          history.push(sel.slice()); sel = sel.concat(id); ER.sfx.tap();
          if (activeSyn(sel).length > before) { ER.sfx.good(); ER.say(msg, '✨ Teamwork bonus!' + delta(), 'good'); }
          else ER.say(msg, 'Added: ' + o.name + '.' + delta(), '');
        }
        report.replaceChildren();
        refresh();
      }
      function undo() { if (busy || !history.length) return; sel = history.pop(); report.replaceChildren(); ER.say(msg, 'Undone.', ''); refresh(); }
      function reset() { if (busy) return; if (sel.length) history.push(sel.slice()); sel = []; report.replaceChildren(); ER.say(msg, 'Farm reset. Budget restored.', ''); refresh(); }

      const HINT = {
        soil: 'Soil needs roots, ground cover and rest periods.',
        water: 'Water health depends on a living creek: flow, banks and plants.',
        wild: 'Wildlife needs food, shelter and clean water.',
        fire: 'Fire safety: think about fuel build-up and how fire is used.',
        income: 'Income is under break-even: some choices cost sales, and a few earn a lot but hurt Country.',
      };
      function runEval(fast) {
        if (busy) return;
        busy = true; refresh();
        const res = evaluate(sel);
        report.replaceChildren();
        const list = el('ul', { class: 'farm-checks' });
        report.append(el('h4', {}, '📋 Farm report'), list);
        ER.say(msg, 'Inspector is walking the farm...', '');
        try { report.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* ignore */ }
        const order = KEYS.concat('income'); let i = 0;
        const finish = () => {
          busy = false;
          if (res.pass) {
            done.b = true;
            report.append(el('div', { class: 'farm-stars' }, '⭐'.repeat(res.stars) + '☆'.repeat(3 - res.stars)),
              el('p', { class: 'farm-verdict good' }, 'Sustainable farm! All four meters reached the target and the farm still makes money.'),
              el('p', { class: 'muted small' }, res.stars < 3 ? 'For more stars: spend 85 or less, and push every meter to 70 or more.' : 'Three stars. Great balance of Country care and income!'));
            const syn = activeSyn(sel);
            if (syn.length) report.append(el('p', { class: 'small' }, '✨ Teamwork bonuses you found: ' + syn.map((y) => y.note).join(', ') + '.'));
            ER.say(msg, '✅ Farm approved!', 'good');
            check();
          } else {
            const names = res.below.map((k) => NAMES[k]);
            report.append(el('div', { class: 'farm-stars' }, '☆☆☆'),
              el('p', { class: 'farm-verdict bad' }, 'Not yet sustainable. ' + (names.length ? 'Below target: ' + names.join(', ') + '. ' : '') + (res.incomeOk ? '' : 'Income is below break-even.')));
            ER.say(msg, 'Change your upgrades and evaluate again.', 'bad'); ER.shake(report);
          }
          refresh();
        };
        const step = () => {
          if (i < order.length) {
            const k = order[i++];
            const ok = k === 'income' ? res.incomeOk : !res.below.includes(k);
            const li = el('li', { class: ok ? 'good' : 'bad' }, (ok ? '✅ ' : '❌ ') + NAMES[k] + ': ' + Math.round(res.m[k]) + (k === 'income' ? ' (break-even ' + BREAK_EVEN + ')' : ' (target ' + TARGET[k] + ')'));
            if (!ok) li.append(el('small', {}, HINT[k]));
            list.append(li);
            if (ok) ER.sfx.good(); else ER.sfx.bad();
            if (fast) step(); else later(step, 450);
          } else finish();
        };
        step();
      }

      hostB.append(
        ER.notes({ title: 'Ranger notes: farm makeover', open: false, points: [
          { icon: '🎯', text: 'You have 100 points. Fix the farm with upgrades, but keep it making money.' },
          { icon: '🔎', text: 'Each upgrade has a reason: soil, water, wildlife or fire risk. Watch the bars.' },
          { icon: '🤝', text: 'Real knowledge belongs to specific Nations. Teachers can invite local Aboriginal knowledge holders or the local AECG.' },
          { icon: '🧪', text: 'Model: simplified numbers made up for this game.' },
        ] }),
        el('div', { class: 'farm-top' }, sceneBox,
          el('div', { class: 'farm-right' }, meterBox, el('div', { class: 'farm-side' }, budgetEl, el('div', { class: 'row-center farm-btns' }, undoBtn, resetBtn), evalBtn))),
        report,
        strip,
        el('h4', { class: 'farm-menu-title' }, '🛒 Upgrade menu (tap to buy, tap again to remove)'),
        grid);
      refresh();

      /* ---- Mission C ---- */
      const hostC = el('div', { class: 'farm-c' });
      const sels = [];
      const sentCard = el('div', { class: 'card farm-sent' }, el('h4', {}, '✍️ Build 3 recommendations'));
      SENT.forEach((s, si) => {
        const mk = (arr, idx, tag) => {
          const order = ER.shuffle(arr.map((t, i) => ({ t, ok: i === idx })));
          const sl = el('select', { 'aria-label': 'Sentence ' + (si + 1) + ' ' + tag }, el('option', { value: '' }, 'choose...'), order.map((o) => el('option', { value: o.ok ? 'ok' : 'no' }, o.t)));
          sels.push(sl); return sl;
        };
        sentCard.append(el('p', { class: 'farm-sentence' }, el('b', {}, (si + 1) + '. '), 'Farmers could ', mk(s.a, s.ai, 'part 1'), ' because Indigenous land managers ', mk(s.b, s.bi, 'part 2'), ' so ', mk(s.c, s.ci, 'part 3'), el('span', { class: 'farm-dot' }, '.')));
      });
      const cfb = el('p', { class: 'feedback', 'aria-live': 'polite' });
      const cbtn = el('button', { class: 'btn btn-aqua btn-big', type: 'button' }, '✔ Check my recommendations');
      let sentOk = false, quizOk = false;
      const quizHost = el('div', { class: 'farm-quiz' });
      const cdone = () => { if (sentOk && quizOk) { done.c = true; check(); } };
      cbtn.addEventListener('click', () => {
        const empty = sels.filter((s) => !s.value).length;
        if (empty) { ER.sfx.bad(); ER.say(cfb, `Choose an option in every box first (${empty} still empty).`, 'bad'); return; }
        const right = sels.filter((s) => s.value === 'ok').length;
        if (right === sels.length) {
          sentOk = true; sels.forEach((s) => (s.disabled = true)); cbtn.hidden = true; ER.sfx.good();
          ER.say(cfb, '✅ All recommendations are correct! One last question.', 'good');
          quizHost.hidden = false; cdone();
        } else {
          ER.sfx.bad(); ER.shake(sentCard); ER.cooldown(cbtn, 5);
          ER.say(cfb, `${right} of ${sels.length} choices are correct. Rethink the ones you are least sure about.`, 'bad');
        }
      });
      quizHost.hidden = true;
      quizHost.append(ER.quizSeq(QUIZ, () => { quizOk = true; cdone(); }, '🧠 Final question'));
      hostC.append(
        ER.notes({ title: 'Ranger notes: good recommendations', open: false, points: [
          { icon: '🔗', text: 'A good recommendation links an idea to a reason: soil, water, wildlife or fire risk.' },
          { icon: '🌱', text: 'Borrow ideas that work with Country: many native plants, cool burns, rest periods, flowing water.' },
        ] }),
        sentCard, el('div', { class: 'row-center' }, cbtn), cfb, quizHost);

      tabs = ER.missionTabs([
        { id: 'a', icon: '⚖️', label: 'Spot the difference', goal: 'Sort each practice into the right box.', node: hostA, done: () => done.a },
        { id: 'b', icon: '🚜', label: 'Farm makeover', goal: 'Spend your budget to make the farm sustainable and profitable.', node: hostB, done: () => done.b },
        { id: 'c', icon: '✍️', label: 'My recommendation', goal: 'Complete the sentences, then answer one question.', node: hostC, done: () => done.c },
      ]);
      body.append(el('p', { class: 'lead' }, '🚜 Help this farm borrow ideas from caring for Country.'), tabs.tabs, tabs.panel);

      if (ER.DEBUG) ER._farm = {
        MODEL, toggle, reset, undo, evaluate: () => runEval(true), get sel() { return sel.slice(); }, done,
        setSel(a) { sel = a.slice(); refresh(); },
      };
      return () => { timers.forEach(clearTimeout); busy = false; if (ER._farm) delete ER._farm; };
    },
  });
})();
