/* Room 3: Harvest Rules. Sustainable harvesting protocols (Aboriginal and Torres Strait Islander Peoples).
   Model: simplified numbers. The pure model is at the top so it can be unit-tested in node. */
(function () {
  /* ---------------- model (pure) ---------------- */
  const PATCHES = [
    { name: 'Creek flat', K: 120, start: 90 },
    { name: 'Red rise', K: 100, start: 80 },
    { name: 'Gum ridge', K: 80, start: 60 },
  ];
  const TYPES = {
    grow: { g: 1.0, hurt: 1.0, icon: '🌱', name: 'Growing season', tip: 'Plants regrow fast.' },
    flower: { g: 0.8, hurt: 1.5, icon: '🌼', name: 'Flowering season', tip: 'Plants are setting seed. Digging hurts 1.5 times more.' },
    dormant: { g: 0.3, hurt: 1.0, icon: '🍂', name: 'Dormant season', tip: 'Plants are resting. Very little regrowth.' },
  };
  const CAL = ['grow', 'grow', 'flower', 'dormant', 'grow', 'grow', 'flower', 'dormant', 'grow', 'grow', 'flower', 'dormant'];
  const NEED = [42, 44, 49, 44, 49, 52, 57, 49, 52, 57, 62, 52];
  const R = 0.8, REPLANT_BACK = 0.25, REPLANT_BOOST = 1.25, REST_BOOST = 1.3, CRASH_AT = 0.15, CRASH_MULT = 0.2, GOAL = 0.6;

  function start() {
    return { season: 0, pops: PATCHES.map((p) => p.start), over: null, hist: [PATCHES.map((p) => p.start)], mood: 3, food: 0, need: NEED[0], res: null };
  }
  function patchStep(P, K, type, o) {
    const t = TYPES[type];
    const rest = !!o.rest;
    const d = rest ? 0 : Math.max(0, Math.min(Math.floor(o.dig || 0), P));
    const loss = Math.min(P, Math.round(d * t.hurt));
    let P1 = P - loss;
    const replant = !!o.replant && d > 0;
    if (replant && P1 > 0) P1 += Math.round(REPLANT_BACK * d);
    P1 = Math.min(P1, K);
    const crashed = P1 < CRASH_AT * K;
    const rate = R * t.g * (rest ? REST_BOOST : 1) * (replant ? REPLANT_BOOST : 1) * (crashed ? CRASH_MULT : 1);
    const P2 = Math.max(0, Math.min(K, P1 + Math.round(rate * P1 * (1 - P1 / K))));
    return { pop: P2, food: d, crashed, loss, left: P1 };
  }
  // orders: [{dig, replant, rest} x3]
  function step(st, orders) {
    if (st.over) return st;
    const s = st.season, type = CAL[s];
    let food = 0;
    const res = [];
    const pops = st.pops.map((P, i) => { const r = patchStep(P, PATCHES[i].K, type, orders[i] || {}); food += r.food; res.push(r); return r.pop; });
    const need = NEED[s];
    const n = { season: s + 1, pops, over: null, food, need, res, hist: st.hist.concat([pops]), mood: 3, prev: st.pops };
    const gone = pops.findIndex((p) => p < 1);
    if (food < need) { n.over = 'hunger'; n.mood = 0; }
    else if (gone >= 0) { n.over = 'gone'; n.gone = gone; n.mood = 1; }
    else if (n.season >= 12) {
      const ok = pops.every((p, i) => p >= GOAL * PATCHES[i].start);
      n.over = ok ? 'win' : 'weak';
      n.mood = ok ? 5 : 2;
    } else n.mood = food >= need * 1.2 ? 5 : 4;
    return n;
  }
  const HV = { PATCHES, TYPES, CAL, NEED, GOAL, start, step, patchStep };
  if (typeof module !== 'undefined') module.exports = HV;
  if (typeof ER === 'undefined') return;

  /* ---------------- room ---------------- */
  const MOODS = ['😢', '😟', '😕', '🙂', '😊', '😄'];
  const COLORS = ['#e08a00', '#0e7f9b', '#7c5cff'];

  ER.register({
    id: 'harvest',
    title: 'Harvest Rules',
    icon: '🍠',
    kind: 'game',
    tagline: 'Dig, replant and rest patches to feed everyone',
    code: { letter: 'U', number: 3 },
    fact: 'Aboriginal and Torres Strait Islander Peoples built harvesting rules from deep knowledge of how fast plants and animals grow and breed. In many places these rules include taking only what is needed, replanting, resting patches, and seasonal limits, such as for turtle and dugong hunting in the Torres Strait.',
    hints: [
      'Read the number after "Need". Split it between the 3 patches, so no patch is dug hard. Aim for a total just above the need: digging much more than the group needs does harm.',
      'Look at the "Replant tops" tick box on each patch. Then check the season strip: flowering seasons hurt more, and a patch that falls very low almost stops regrowing. Rest a patch that is dropping.',
    ],
    answerKey() {
      return ER.keyList([
        'Mission A: Leave the tops in the ground = buried pieces grow into new plants; Rest a patch = the patch gets a break to recover; No egg collecting = young hatch and numbers stay up; Only take what the group needs = plenty stays behind; Share by kinship rules = fair shares, nobody over-takes.',
        'Mission B (example win; the dig numbers reset each season): every season dig about one third of the food needed from EACH patch (needed 42 means about 14 each), tick Replant tops on every patch, and do not overshoot the need by much (digging 25% extra every season crashes a patch). Without Replant tops the smallest patch is wiped out around season 8. Resting one patch in turn also works, with replanting. The dig numbers and ticks are kept from season to season, so only small changes are needed.',
        'Mission C: 100 tubers each season (25% of 400); 15 tubers per family (120 / 8); 70 (% left: 300 - 90 = 210, and 210 / 300 = 70%).',
        'Quiz: the protocols match how fast plants and animals regrow and breed.',
      ]);
    },
    build(body, api) {
      const { el } = ER;
      const done = { a: false, b: false, c: false };
      let solved = false, tabs = null;
      const check = () => {
        if (!solved && done.a && done.b && done.c) { solved = true; api.solve(); }
        try { if (tabs) tabs.refresh(); } catch (e) { console.error(e); }
      };

      /* ---------- Mission A: protocols ---------- */
      const nodeA = el('div', { class: 'harvest-pane' },
        ER.notes({
          icon: '📜', title: 'Ranger notes: harvest rules',
          points: [
            { icon: '🍠', text: 'Aboriginal and Torres Strait Islander Peoples have used harvest rules for many thousands of years. The rules match how fast plants and animals grow and breed.' },
            { icon: '⚖️', text: 'In many places: take only what is needed and leave plenty behind.' },
            { icon: '🌿', text: 'Leave tops or small tubers in the ground, and they regrow. Rest a patch so it recovers. Do not take eggs in breeding season, so young can hatch.' },
            { icon: '🐢', text: 'In the Torres Strait there are seasonal rules for hunting turtle and dugong. Elders pass this knowledge on.' },
            { icon: '🤝', text: 'Kinship rules decide who may take and how food is shared. Some species and places are protected by cultural protocol.' },
          ],
          tip: 'Taking everything at once is the opposite: the food runs out.',
        }),
        ER.matchTask({
          layout: 'wide',
          checkText: '✔ Check my matches',
          noun: 'protocols matched to the right reason',
          slots: [
            { label: '🌿 Leave the tops in the ground', accept: 'replant' },
            { label: '😴 Rest a patch for a season', accept: 'rest' },
            { label: '🥚 No egg collecting in breeding season', accept: 'eggs' },
            { label: '⚖️ Only take what the group needs', accept: 'need' },
            { label: '🤝 Share the catch by kinship rules', accept: 'share' },
          ],
          cards: [
            { id: 'replant', content: 'Buried pieces grow into new plants' },
            { id: 'rest', content: 'The patch gets a break to recover' },
            { id: 'eggs', content: 'Young hatch and grow, so numbers stay up' },
            { id: 'need', content: 'Plenty is left, so food never runs out' },
            { id: 'share', content: 'Everyone gets a fair share, nobody over-takes' },
          ],
          onSolved: () => { done.a = true; check(); },
        }));

      /* ---------- Mission B: harvest game ---------- */
      let st = HV.start(), replantRuns = 0;
      const orders = PATCHES.map(() => ({ dig: 0, replant: false, rest: false }));
      const chart = ER.liveChart({ w: 560, h: 250, xmax: 12, xstep: 1, ymax: 120, ystep: 20, xlabel: 'Season', ylabel: 'Tubers' });
      const seriesOf = () => PATCHES.map((p, i) => ({ name: p.name, color: COLORS[i], pts: st.hist.map((h, s) => [s, h[i]]) }));
      chart.show(seriesOf());

      const calStrip = el('div', { class: 'harvest-cal', role: 'list', 'aria-label': 'The 12 seasons' });
      const seasonInfo = el('div', { class: 'harvest-seasoninfo' });
      const moodBox = el('div', { class: 'harvest-mood' });
      const meterFill = el('div', { class: 'harvest-meter-fill' });
      const meterTxt = el('div', { class: 'harvest-meter-txt' });
      const lastTxt = el('p', { class: 'muted small harvest-last' });
      const resultBox = el('div', { class: 'card harvest-result', hidden: true });
      const nextBtn = el('button', { class: 'btn btn-aqua btn-big', type: 'button' }, '➡️ Next season');
      const restartBtn = el('button', { class: 'btn btn-light', type: 'button' }, '🔄 Restart');

      const cards = PATCHES.map((p, i) => {
        const slots = Math.round(p.K / 10);
        const field = el('div', { class: 'harvest-field' });
        const tubers = [];
        for (let k = 0; k < slots; k++) { const t = el('span', { class: 'harvest-tuber', 'aria-hidden': 'true' }, '🍠'); tubers.push(t); field.append(t); }
        const icon = el('span', { class: 'harvest-picon' });
        const popTxt = el('b', { class: 'harvest-pop' });
        const bar = el('div', { class: 'harvest-bar' }, el('div', { class: 'harvest-bar-fill' }), el('div', { class: 'harvest-bar-goal', title: '60% of the start' }));
        const status = el('div', { class: 'harvest-status' });
        const slider = el('input', { type: 'range', min: 0, max: 1, step: 1, value: 0, 'aria-label': 'Tubers to dig from ' + p.name });
        const num = el('b', { class: 'harvest-num', 'aria-live': 'polite' }, '0');
        const minus = el('button', { type: 'button', class: 'harvest-step', 'aria-label': 'Dig one fewer' }, '−');
        const plus = el('button', { type: 'button', class: 'harvest-step', 'aria-label': 'Dig one more' }, '+');
        const replantCb = el('input', { type: 'checkbox', 'aria-label': 'Replant tops in ' + p.name });
        const replantLab = el('label', { class: 'harvest-toggle' }, replantCb, el('span', {}, '🌿 Replant tops'));
        const restBtn = el('button', { type: 'button', class: 'harvest-rest', 'aria-pressed': 'false' }, '😴 Rest this patch');
        const left = el('div', { class: 'harvest-left' });
        const setDig = (v) => { orders[i].dig = Math.max(0, Math.min(Math.floor(+v || 0), Math.floor(st.pops[i]))); refresh(); };
        slider.addEventListener('input', () => { ER.sfx.tap(); setDig(slider.value); });
        minus.addEventListener('click', () => { ER.sfx.tap(); setDig(orders[i].dig - 1); });
        plus.addEventListener('click', () => { ER.sfx.tap(); setDig(orders[i].dig + 1); });
        replantCb.addEventListener('change', () => { ER.sfx.tap(); orders[i].replant = replantCb.checked; refresh(); });
        restBtn.addEventListener('click', () => { ER.sfx.tap(); orders[i].rest = !orders[i].rest; if (orders[i].rest) orders[i].dig = 0; refresh(); });
        const node = el('div', { class: 'harvest-patch' },
          el('div', { class: 'harvest-phead' }, icon, el('div', {}, el('h4', {}, p.name), el('div', { class: 'muted small' }, 'Start: ' + p.start)), popTxt),
          field, bar, status,
          el('div', { class: 'harvest-dig' }, el('span', { class: 'harvest-diglabel' }, 'Dig:'), minus, num, plus),
          slider, left,
          el('div', { class: 'harvest-opts' }, replantLab, restBtn));
        return { node, tubers, icon, popTxt, bar, status, slider, num, minus, plus, replantCb, replantLab, restBtn, left };
      });

      function refresh() {
        const over = !!st.over;
        const s = Math.min(st.season, 11);
        const type = HV.TYPES[CAL[s]];
        calStrip.replaceChildren(...CAL.map((c, k) => el('div', {
          role: 'listitem',
          class: 'harvest-chip' + (k === st.season && !over ? ' now' : '') + (k < st.season ? ' past' : ''),
          title: HV.TYPES[c].name + ', needs ' + NEED[k],
        }, el('span', {}, HV.TYPES[c].icon), el('b', {}, String(NEED[k])), el('small', {}, 'S' + (k + 1)))));
        seasonInfo.replaceChildren(
          el('b', {}, over ? 'Run finished' : `Season ${st.season + 1} of 12`),
          ' ' + (over ? '' : `${type.icon} ${type.name}. ${type.tip} `),
          over ? null : el('span', { class: 'harvest-need' }, `Need ${NEED[s]} 🍠`));
        let planned = 0;
        cards.forEach((c, i) => {
          const o = orders[i], P = st.pops[i], p = PATCHES[i];
          const maxD = Math.floor(P);
          if (o.dig > maxD) o.dig = maxD;
          if (o.rest) o.dig = 0;
          planned += o.dig;
          const frac = P / p.K;
          const crash = P < CRASH_AT * p.K;
          c.icon.textContent = P < 1 ? '🏜️' : crash ? '🥀' : frac < 0.5 ? '🌿' : '🌼';
          c.popTxt.textContent = Math.round(P) + ' 🍠';
          const fill = c.bar.firstChild;
          fill.style.width = Math.min(100, frac * 100) + '%';
          fill.className = 'harvest-bar-fill ' + (P >= GOAL * p.start ? 'ok' : crash ? 'bad' : 'warn');
          c.bar.lastChild.style.left = (GOAL * p.start / p.K) * 100 + '%';
          c.status.textContent = P < 1 ? '🏜️ Gone!' : crash ? '⚠️ Crashed: regrowth is very slow' : P >= GOAL * p.start ? '✅ Above the 60% line' : '⚠️ Below the 60% line';
          c.status.className = 'harvest-status ' + (crash ? 'bad' : P >= GOAL * p.start ? 'ok' : 'warn');
          c.node.className = 'harvest-patch ' + (crash ? 'is-crash' : frac < 0.5 ? 'is-low' : 'is-ok');
          const r = HV.patchStep(P, p.K, CAL[s], o);
          const showFull = Math.round(r.left / 10), showNow = Math.round(P / 10);
          c.tubers.forEach((t, k) => { t.className = 'harvest-tuber' + (k < showFull ? '' : k < showNow ? ' dug' : ' empty'); });
          c.slider.max = Math.max(1, maxD);
          c.slider.value = o.dig;
          c.slider.disabled = over || o.rest || maxD < 1;
          c.minus.disabled = c.plus.disabled = over || o.rest;
          c.num.textContent = o.dig;
          c.replantCb.disabled = over || o.rest;
          c.replantLab.classList.toggle('off', c.replantCb.disabled);
          c.replantLab.title = 'Put some tops back after digging: the patch regrows faster';
          c.replantCb.checked = !!o.replant;
          c.restBtn.disabled = over;
          c.restBtn.classList.toggle('on', !!o.rest);
          c.restBtn.setAttribute('aria-pressed', o.rest ? 'true' : 'false');
          c.restBtn.textContent = o.rest ? '😴 Resting (tap to dig)' : '😴 Rest this patch';
          c.left.textContent = over ? '' : (o.rest ? 'Resting: extra recovery.' : `Left after digging: ${r.left} 🍠`);
        });
        const need = NEED[s];
        meterFill.style.width = Math.min(100, (planned / need) * 100) + '%';
        meterFill.className = 'harvest-meter-fill ' + (planned >= need ? 'ok' : 'bad');
        meterTxt.textContent = over ? 'Run finished. Press Play again below.' : planned >= need ? `🧺 Season ${st.season + 1} ${type.icon} ${type.name.split(' ')[0]}: digging ${planned} of ${need} needed. The group will eat.` : `🧺 Season ${st.season + 1} ${type.icon} ${type.name.split(' ')[0]}: digging ${planned} of ${need} needed. Not enough yet!`;
        moodBox.replaceChildren(el('span', { class: 'harvest-mood-face' }, MOODS[st.mood]), el('small', {}, 'Community mood'));
        nextBtn.disabled = over;
        nextBtn.textContent = over ? '➡️ Next season' : st.season >= 11 ? '🏁 Finish the final season' : '➡️ Next season';
        chart.show(seriesOf());
        showResult();
      }

      let wasOver = false;
      function showResult() {
        const o = st.over;
        if (!o) { resultBox.hidden = true; wasOver = false; return; }
        const f = st.food, n = st.need, s = st.season;
        const low = PATCHES.filter((p, i) => st.pops[i] < GOAL * p.start).map((p) => p.name);
        const noRep = replantRuns === 0 ? ' You never ticked Replant tops.' : '';
        const g = st.gone || 0, gr = (st.res && st.res[g]) || { left: 0 };
        const msgs = {
          hunger: [`😢 The group went hungry in season ${s}.`, `You dug ${f} 🍠 but ${n} were needed. The patches were too low to feed everyone: ${PATCHES.map((p, i) => p.name + ' ' + st.prev[i] + ' → ' + st.pops[i]).join(', ')}.${noRep} Spread the digging and keep each patch healthy.`],
          gone: [`💥 ${PATCHES[g].name} was wiped out in season ${s}.`, `It had ${st.prev ? st.prev[g] : '?'}, you dug it down to ${gr.left}, and it was too low to grow back.${CAL[s - 1] === 'flower' ? ' Flowering seasons hurt 1.5 times more.' : ''}${noRep} Dig a little from EACH patch, and watch the bars.`],
          weak: [`⚠️ Everyone ate, but ${low.join(' and ')} finished below the 60% line.`, `Those patches are not ready for next time.${noRep} Try Replant tops, dig less from a low patch, and rest it for a season.`],
          win: ['🎉 Harvest Rules complete!', 'You fed the group in all 12 seasons and kept every patch above 60% of its start. That is sustainable harvesting: take enough, leave enough, replant, rest.'],
        }[o];
        resultBox.hidden = false;
        resultBox.className = 'card harvest-result ' + (o === 'win' ? 'win' : 'lose');
        resultBox.replaceChildren(el('h4', {}, msgs[0]), el('p', {}, msgs[1]),
          el('div', { class: 'row-center' }, el('button', { class: 'btn btn-aqua', type: 'button', onclick: restart }, '🔄 Play again')));
        if (!wasOver) { try { resultBox.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* ignore */ } }
        wasOver = true;
      }

      function restart() {
        ER.sfx.tap();
        st = HV.start(); replantRuns = 0;
        orders.forEach((o) => { o.dig = 0; o.replant = false; o.rest = false; });
        lastTxt.textContent = '';
        refresh();
      }
      restartBtn.addEventListener('click', restart);

      nextBtn.addEventListener('click', () => {
        if (st.over) return;
        const planned = orders.reduce((a, o) => a + (o.rest ? 0 : o.dig), 0), needNow = NEED[st.season];
        const maxPossible = st.pops.reduce((a, P) => a + Math.floor(P), 0);
        if (planned < needNow && maxPossible < needNow) {
          // Not enough tubers exist at all: dig everything and let the run end honestly (no dead end).
          orders.forEach((o, i) => { o.rest = false; o.dig = Math.floor(st.pops[i]); });
        } else if (planned < needNow) {
          lastTxt.textContent = `Not yet! The group needs ${needNow} 🍠 and you planned ${planned}. Dig a little more, from every patch.`;
          ER.sfx.bad(); ER.shake(meterTxt);
          return;
        }
        const prev = st;
        st = HV.step(prev, orders.map((o) => ({ dig: o.dig, replant: o.replant, rest: o.rest })));
        const t = HV.TYPES[CAL[prev.season]];
        lastTxt.textContent = `${t.icon} Season ${st.season}: dug ${st.food} (needed ${st.need}). ` + PATCHES.map((p, i) => `${p.name} ${prev.pops[i]} → ${st.pops[i]}`).join(', ') + (st.over ? '.' : '. Your digs are kept: change them if you need to.');
        if (orders.some((o) => o.replant && !o.rest && o.dig > 0)) replantRuns++;
        if (st.over === 'win') { done.b = true; check(); }
        try { if (st.over === 'win') ER.sfx.good(); else if (st.over) ER.sfx.bad(); else ER.sfx.tap(); } catch (e) { /* sound never blocks */ }
        orders.forEach((o) => { o.rest = false; }); // digs and replant ticks carry over: fewer clicks each season
        refresh();
        cards.forEach((c) => { c.node.classList.remove('pulse'); void c.node.offsetWidth; c.node.classList.add('pulse'); });
      });

      const nodeB = el('div', { class: 'harvest-pane' },
        el('div', { class: 'harvest-badge' }, '🔬 Model: simplified numbers. Real harvest rules belong to specific Nations, who hold that knowledge today. Teachers can invite local Aboriginal knowledge holders or the local AECG to share more.'),
        el('ul', { class: 'harvest-how' },
          el('li', {}, '🎯 Feed the group for 12 seasons. End with every patch above its 60% line.'),
          el('li', {}, '🍠 Each tuber dug is 1 food. Each picture in a patch is 10 tubers. Dig a share from EACH patch.'),
          el('li', {}, '🌿 Replant tops: some tubers go back in, so the patch regrows faster.'),
          el('li', {}, '😴 Rest: no digging this season, extra recovery.')),
        calStrip, seasonInfo,
        el('div', { class: 'harvest-patches' }, cards.map((c) => c.node)),
        el('div', { class: 'card harvest-board' },
          el('div', { class: 'harvest-meter-row' }, moodBox,
            el('div', { class: 'harvest-meter-box' }, el('div', { class: 'harvest-meter' }, meterFill), meterTxt),
            el('div', { class: 'harvest-btns' }, nextBtn, restartBtn)),
          lastTxt),
        resultBox,
        el('div', { class: 'card harvest-chartcard' }, el('h4', {}, '📈 Tubers in each patch'), chart.node, chart.legend()));

      /* ---------- Mission C: numeracy ---------- */
      const lock = ER.answerLock({
        wrongNote: 'Work through each sum one step at a time.',
        title: '🧮 Sums for Country',
        note: 'Model: simplified numbers. Work it out, then type the answers.',
        items: [
          { q: 'A patch has 400 tubers and regrows by 25% of that each season. How many can be dug each season to still have 400 next season?', a: 100, unit: 'tubers' },
          { q: '120 tubers are shared equally between 8 families. How many does each family get?', a: 15, unit: 'tubers' },
          { q: 'You take 90 tubers from a patch of 300. What percentage of the patch is left?', a: 70, unit: '%' },
        ],
        onSolved: () => { done.c1 = true; both(); },
      });
      const quiz = ER.quizSeq([
        { q: 'Why do harvest protocols such as resting patches and seasonal rules work?',
          opts: [
            'They match how fast plants and animals regrow',
            'They make every patch give more food each day',
            'They stop families from ever sharing any food',
            'They only matter when the food is already gone',
          ],
          a: 'They match how fast plants and animals regrow' },
        { q: 'You dig a patch but put some tops back in the soil. Why?',
          opts: [
            'New plants grow from them, so the patch refills',
            'The tops make the other tubers taste much sweeter',
            'It stops the rain from washing the tubers away',
            'Tops are heavy, so they help the soil stay flat',
          ],
          a: 'New plants grow from them, so the patch refills' },
        { q: 'Why might a community not take eggs in the breeding season?',
          opts: [
            'Young can hatch, so there are animals next year',
            'Eggs are always empty at that time of the year',
            'Animals need the eggs to build their nests with',
            'Eggs taste bad whenever the weather is warm',
          ],
          a: 'Young can hatch, so there are animals next year' },
      ], () => { done.c2 = true; both(); }, '🧠 Question');
      function both() { if (done.c1 && done.c2) { done.c = true; check(); } }
      const nodeC = el('div', { class: 'harvest-pane' }, lock.node, quiz);

      tabs = ER.missionTabs([
        { id: 'a', icon: '📜', label: 'Protocols', goal: 'Match each harvest rule to the reason it works.', node: nodeA, done: () => done.a },
        { id: 'b', icon: '🍠', label: 'Harvest game', goal: 'Feed the group for 12 seasons and keep every patch above 60%.', node: nodeB, done: () => done.b },
        { id: 'c', icon: '🧮', label: 'Sums for Country', goal: 'Answer the sums, then the 3 questions.', node: nodeC, done: () => done.c },
      ]);
      body.append(el('p', { class: 'lead' }, '🍠 Take enough to eat, and leave enough to grow back.'), tabs.tabs, tabs.panel);
      refresh();

      if (ER.DEBUG) ER._harvest = {
        HV, orders, done, refresh, restart,
        get st() { return st; },
        next: () => nextBtn.click(),
      };
      return () => { /* no timers or window listeners to remove */ };
    },
  });
})();
