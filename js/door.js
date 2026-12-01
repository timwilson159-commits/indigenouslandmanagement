/* The ranger gate: a knowledge check, a numbers check, then a shift cypher that spells CARING. */
(function () {
  const { el, sfx } = ER;
  const ANSWER = 'CARING';
  const SHIFT = 3;
  const CATS = ['Cool burn', 'Seeds and fire', 'Harvest rule', 'Fish and water', 'Western practice'];

  // Wrong answers redraw from here, so the pool is big.
  const BANK = [
    ['A small, patchy fire lit in the cool early dry season.', 'Cool burn'],
    ['A fire that burns the grass but leaves the tree tops alone.', 'Cool burn'],
    ['Burning a patch now so next summer has less fuel.', 'Cool burn'],
    ['A low fire lit while the ground is still damp.', 'Cool burn'],
    ['A patchwork of burnt and unburnt ground that slows a big fire.', 'Cool burn'],
    ['Smoke helps wattle and other seeds start to grow.', 'Seeds and fire'],
    ['A hard seed coat is cracked open by heat.', 'Seeds and fire'],
    ['Banksia cones open after a fire and drop their seed.', 'Seeds and fire'],
    ['Some plants need years after a fire to grow and set seed again.', 'Seeds and fire'],
    ['Leaving the tops of the yam daisy in the ground to regrow.', 'Harvest rule'],
    ['Resting a patch for a season so it can recover.', 'Harvest rule'],
    ['Not taking eggs while animals are breeding.', 'Harvest rule'],
    ['Only taking what the group needs and sharing it by kinship rules.', 'Harvest rule'],
    ['Stone walls that guide fish into a holding pond.', 'Fish and water'],
    ['A trap with a gap that lets small fish swim out.', 'Fish and water'],
    ['Eel channels and ponds dug beside a creek.', 'Fish and water'],
    ['Channels and weirs that work with the natural flow of a creek.', 'Fish and water'],
    ['Growing one crop across a whole paddock.', 'Western practice'],
    ['A dam built across a creek to store water for irrigation.', 'Western practice'],
    ['Eating the same foods all year round.', 'Western practice'],
    ['Farming hard-hooved animals from other countries.', 'Western practice'],
  ];

  function draw(n, used) {
    let pool = BANK.map((_, i) => i).filter((i) => !used.has(i));
    if (pool.length < n) { used.clear(); pool = BANK.map((_, i) => i); }
    const picked = [];
    for (const c of ER.shuffle(CATS)) {
      if (picked.length >= n) break;
      const opts = pool.filter((i) => BANK[i][1] === c && !picked.includes(i));
      if (opts.length) picked.push(opts[Math.floor(Math.random() * opts.length)]);
    }
    picked.forEach((i) => used.add(i));
    return ER.shuffle(picked).map((i) => ({ t: BANK[i][0], cat: BANK[i][1] }));
  }
  const used = new Set();
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  // Numeracy questions made fresh every time (whole-number answers only).
  const SUMS = [
    () => { const n = pick([20, 40, 60, 80]), p = pick([10, 25, 50]); return { q: `A cool burn covers ${p}% of a ${n} hectare block. How many hectares are burnt?`, a: n * p / 100, unit: 'hectares' }; },
    () => { const a = pick([20, 40, 50]), p = pick([20, 30, 40, 60]); return { q: `${a} seeds were sown and ${a * p / 100} germinated. What percent germinated?`, a: p, unit: '%' }; },
    () => { const k = pick([4, 5, 6, 8]), e = pick([3, 4, 5, 6]); return { q: `${k * e} fish are shared equally between ${k} families. How many fish does each family get?`, a: e, unit: 'fish' }; },
    () => { const w = pick([6, 8, 12, 15]), h = pick([4, 5, 10]); return { q: `A burn patch is ${w} m long and ${h} m wide. What is its area?`, a: w * h, unit: 'm²' }; },
    () => { const st = pick([200, 300, 400]), r = pick([40, 50, 60]), d = pick([20, 30]), s = pick([2, 3, 4]); return { q: `A patch has ${st} tubers. Each season ${r} tubers regrow and you dig up ${d}. How many tubers are in the patch after ${s} seasons?`, a: st + s * (r - d), unit: 'tubers' }; },
    () => { const t = pick([8, 10, 12]), k = pick([3, 4, 5]); return { q: `A fire crew can burn ${t} patches a day. How many patches can they burn in ${k} days?`, a: t * k, unit: 'patches' }; },
    () => { const t = pick([200, 300, 400, 500]), p = pick([25, 40, 60]); return { q: `${t} fish swim up a creek in the run. ${p}% are too small and are let go. How many fish are let go?`, a: t * p / 100, unit: 'fish' }; },
  ];

  function makeGate({ title, intro, buttonText, onPass, kind }) {
    const list = el('div');
    const fb = el('p', { class: 'feedback', 'aria-live': 'polite' });
    const btn = el('button', { class: 'btn btn-aqua btn-big' }, buttonText);
    let picks = [], items = [], inputs = [];

    function render() {
      list.innerHTML = '';
      if (kind === 'sums') {
        items = ER.shuffle(SUMS).slice(0, 4).map((f) => f());
        inputs = items.map(() => el('input', { type: 'text', inputmode: 'decimal', maxlength: '6', autocomplete: 'off', placeholder: 'number' }));
        inputs.forEach((inp) => {
          inp.addEventListener('input', () => { inp.value = inp.value.replace(/[^0-9.\-]/g, ''); });
          inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') btn.click(); });
        });
        items.forEach((s, i) => list.append(el('div', { class: 'scenario' }, el('span', { class: 's-num' }, String(i + 1)), el('span', {}, s.q, el('b', { class: 'unit' }, ' (' + s.unit + ')')), inputs[i])));
        return;
      }
      items = draw(4, used);
      picks = items.map(() => null);
      items.forEach((s, i) => {
        const picksEl = el('div', { class: 'law-picks' });
        CATS.forEach((c) => {
          picksEl.append(el('button', {
            class: 'law-pick', type: 'button',
            onclick: () => { picks[i] = c; [...picksEl.children].forEach((x) => x.classList.toggle('on', x.textContent === c)); sfx.tap(); },
          }, c));
        });
        list.append(el('div', { class: 'scenario' }, el('span', { class: 's-num' }, String(i + 1)), el('span', {}, s.t), picksEl));
      });
    }

    btn.addEventListener('click', () => {
      let right;
      if (kind === 'sums') {
        if (inputs.some((x) => !x.value)) { sfx.bad(); ER.say(fb, 'Answer every question.', 'bad'); return; }
        right = items.filter((s, i) => Math.abs(Number(ER.num(inputs[i].value)) - s.a) < 1e-9).length;
      } else {
        if (picks.some((p) => !p)) { sfx.bad(); ER.say(fb, 'Choose a type for every statement.', 'bad'); return; }
        right = picks.filter((p, i) => p === items[i].cat).length;
      }
      if (right === items.length) {
        sfx.good();
        ER.say(fb, '✅ Check passed.', 'good');
        btn.disabled = true;
        list.classList.add('locked-panel');
        onPass();
      } else {
        sfx.bad();
        ER.say(fb, `${right} of ${items.length} correct. The gate has wiped the panel and loaded NEW ${kind === 'sums' ? 'questions' : 'statements'}.`, 'bad');
        render();
        ER.cooldown(btn, 5);
      }
    });

    render();
    return el('div', { class: 'card gate-card' }, el('h4', {}, title), el('p', {}, intro), list, el('div', { class: 'row-center' }, btn), fb);
  }

  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  function cipherKey() {
    // two short tables (A-M, N-Z) so the key fits on a phone without side-scrolling
    const half = (from, to) => {
      const idx = Array.from({ length: to - from }, (_, k) => from + k);
      const row = (label, fn, cls) => el('tr', { class: cls }, el('th', {}, label), ...idx.map((i) => el('td', {}, fn(i))));
      return el('div', { class: 'tabula-scroll' }, el('table', { class: 'shift-key' },
        row('Real', (i) => A[i], 'plain'),
        row('Coded', (i) => A[(i + SHIFT) % 26], 'coded')));
    };
    return el('div', {}, half(0, 13), half(13, 26));
  }

  ER.door = {
    id: 'door',
    title: 'Ranger gate',
    icon: '🚪',
    kind: 'door',
    tagline: 'Pass two checks, then decode the password',
    bank: BANK,
    hints: [
      'Every coded letter was made by moving a real letter FORWARD 3 places in the alphabet (A becomes D, B becomes E...). To decode, go BACK 3 places, or find your coded letter in the bottom row of the key and read the real letter above it.',
      'The password is one word with 6 letters. It is what a ranger does for Country, and what the people who have looked after it for over 65 000 years have always done.',
    ],
    build(body, api) {
      if (!api.allDone) return buildLocked(body, api);
      return buildGate(body, api);
    },
  };

  function buildLocked(body, api) {
    const have = api.codes().length;
    body.append(
      el('div', { class: 'card door-locked' },
        el('div', { class: 'big-lock' }, '🔒'),
        el('h3', {}, `The ranger gate needs all ${ER.puzzles.length} codes. You have ${have}.`),
        el('div', { class: 'lock-lights' }, ...Array.from({ length: ER.puzzles.length }, (_, i) => el('span', { class: i < have ? 'on' : '' }))),
        el('p', {}, 'Rooms still to finish:'),
        el('ul', { class: 'missing-list' }, api.missing().map((d) => el('li', {}, el('span', {}, d.icon), ' ', d.title))),
        el('p', { class: 'muted' }, 'Finish every room, then come back. The gate will check what you know about caring for Country, then check your numbers, before it shows you the decoder.')));
    return null;
  }

  function buildGate(body, api) {
    const codes = api.codes().map((d) => d.code).sort((a, b) => a.number - b.number);

    body.append(el('div', { class: 'card door-intro' },
      el('div', { class: 'door-intro-icon' }, '🔐'),
      el('div', {},
        el('h3', {}, 'Ranger gate release'),
        el('p', {}, 'The gate only opens for rangers who know their stuff. There is a ', el('b', {}, 'knowledge check'), ', a ', el('b', {}, 'numbers check'), ', then a coded password made from your 6 letters.'),
        el('p', { class: 'muted small' }, 'Get a check wrong and the gate wipes the panel and loads brand new questions, so think before you click.'))));

    const decodeBoxes = ER.letterBoxes(ANSWER.length, { label: 'Password letter' });
    const symbolRow = el('div', { class: 'symbol-row' },
      codes.map((c, i) => el('div', { class: 'symbol-slot' },
        el('small', {}, '#' + c.number),
        el('span', { class: 'code-letter-tile' }, c.letter),
        decodeBoxes.inputs[i])));

    const submitFb = el('p', { class: 'feedback', 'aria-live': 'polite' });
    const submitBtn = el('button', { class: 'btn btn-sun btn-big' }, '🔓 Open the gate');
    submitBtn.disabled = true;
    submitBtn.addEventListener('click', () => {
      if (!decodeBoxes.full()) { sfx.bad(); ER.say(submitFb, `Fill in all ${ANSWER.length} letters first.`, 'bad'); return; }
      const v = ER.norm(decodeBoxes.value());
      if (v === ANSWER) {
        decodeBoxes.lock();
        submitBtn.disabled = true;
        sfx.solve();
        ER.say(submitFb, '🔓 PASSWORD ACCEPTED. Gate opening...', 'good');
        setTimeout(() => api.escape(), 1400);
      } else {
        sfx.bad();
        const right = [...v].filter((ch, i) => ch === ANSWER[i]).length;
        ER.say(submitFb, `${right} of ${ANSWER.length} letters are correct. Check your shifting again.`, 'bad');
        ER.cooldown(submitBtn, 10);
      }
    });

    const decodePanel = el('div', { class: 'card locked-panel' },
      el('h4', {}, '🔠 Step 3: decode the password'),
      el('p', {}, 'Your coded letters are shown in number order. Shift each one back to its real letter using the key above, and type it underneath.'),
      symbolRow,
      el('div', { class: 'row-center' }, submitBtn),
      submitFb);

    const keyPanel = el('div', { class: 'card locked-panel' },
      el('h4', {}, '🗝️ Shift key: the smoke moved every letter 3 places forward'),
      el('p', { class: 'muted small' }, 'Find your coded letter in a "Coded" row. The real letter is directly above it.'),
      cipherKey());

    const gate2Host = el('div');
    const gate1 = makeGate({
      title: '🛡️ Step 1: knowledge check. Which kind of practice?',
      intro: 'Choose the type that best fits each statement.',
      buttonText: '🔓 Submit knowledge check',
      kind: 'cats',
      onPass: () => {
        decodePanel.classList.remove('locked-panel');
        keyPanel.classList.remove('locked-panel');
        gate2Host.append(makeGate({
          title: '🧮 Step 2: numbers check. Rangers do sums',
          intro: 'Work out each answer and type the number.',
          buttonText: '🔓 Submit numbers check',
          kind: 'sums',
          onPass: () => {
            submitBtn.disabled = false;
            submitBtn.classList.add('armed');
            sfx.good();
            decodeBoxes.focus();
          },
        }));
      },
    });

    body.append(gate1, gate2Host, keyPanel, decodePanel);
    return null;
  }
})();
