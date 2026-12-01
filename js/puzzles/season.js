/* Station: Season Calendar (LITERACY room). Reading, inference and sentence skills.
   Everything here is an invented EXAMPLE, clearly labelled, not any real Nation's calendar. */
(function () {
  /* ---------- Mission B model: pure functions (unit-tested in node) ---------- */
  // Seasons form a loop: Rain -> Flood -> Cold -> Hot -> back to Rain.
  const SEASONS = [
    { id: 'rain', name: 'Rain Season', emoji: '🌧️', wet: true },
    { id: 'flood', name: 'Flood Season', emoji: '🌊', wet: true },
    { id: 'cold', name: 'Cold Season', emoji: '❄️', wet: false },
    { id: 'hot', name: 'Hot Season', emoji: '☀️', wet: false },
  ];
  // activity ids: 0 fire, 1 tubers, 2 seeds, 3 fish. sign ids: 0 clouds, 1 frogs, 2 mist, 3 flowers
  const ACTS = ['🔥 Cool burn', '🥔 Dig tubers', '🌾 Collect seeds', '🐟 Catch fish and eels'];
  const SIGNS = ['🌩️ Thunder clouds build', '🐸 Frogs call at night', '🌫️ Mist on the river', '🌼 Yellow flowers bloom'];
  const next = (s) => (s + 1) % 4;
  const prev = (s) => (s + 3) % 4;
  // a[s] = activity in season s, g[s] = sign in season s
  const where = (arr, v) => arr.indexOf(v);
  const CLUES = [
    { t: 'No fire is lit in the <b>Hot Season</b>.', ok: (a) => where(a, 0) !== 3 },
    { t: 'Fish are caught in the season <b>right after</b> the thunder clouds build.', ok: (a, g) => where(a, 3) === next(where(g, 0)) },
    { t: 'Tubers are dug in the season <b>right before</b> the fish season.', ok: (a) => where(a, 1) === prev(where(a, 3)) },
    { t: 'Seeds are collected in the same season that the yellow flowers bloom.', ok: (a, g) => where(a, 2) === where(g, 3) },
    { t: 'Frogs call in one of the two <b>wet</b> seasons (Rain or Flood).', ok: (a, g) => where(g, 1) <= 1 },
    { t: 'Mist on the river is <b>not</b> seen in a wet season.', ok: (a, g) => where(g, 2) >= 2 },
    { t: 'The cool burn is done in the season with mist on the river.', ok: (a, g) => where(a, 0) === where(g, 2) },
    { t: 'Yellow flowers do <b>not</b> bloom in a wet season.', ok: (a, g) => where(g, 3) >= 2 },
  ];
  const SOL_ACT = [1, 3, 0, 2];   // Rain: tubers, Flood: fish, Cold: fire, Hot: seeds
  const SOL_SIGN = [0, 1, 2, 3];
  function perms(a) { return a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])); }
  function solutions() {
    const out = [];
    perms([0, 1, 2, 3]).forEach((a) => perms([0, 1, 2, 3]).forEach((g) => { if (CLUES.every((c) => c.ok(a, g))) out.push({ a, g }); }));
    return out;
  }
  if (typeof module !== 'undefined') module.exports = { CLUES, SOL_ACT, SOL_SIGN, solutions, perms };
  if (typeof ER === 'undefined') return;

  /* ---------- content ---------- */
  const SEL = (opts) => ER.shuffle(opts);
  const J_SEASONS = ['Storm Season', 'Green Season', 'Cool Dry Season', 'Hot Dry Season'];
  const J_ACTS = ['Catch fish and eels', 'Dig tubers', 'Do cool burns', 'Collect seeds'];
  const J_SIGNS = ['Creeks rise', 'Green shoots appear', 'Heavy dew', 'Wattle trees flower'];

  const CLOZE = [
    ['Many Aboriginal and Torres Strait Islander Peoples read the seasons from ', { o: ['flowers, animals and the weather', 'dates printed on a wall calendar', 'the price of food in the shops', 'the time shown on a kitchen clock'], a: 0 }, '.'],
    [' The calendar spreads the harvest across the year, so no single ', { o: ['food or place gets overused', 'food or place is ever rested', 'plant ever sets any seed at all', 'river or creek ever has a name'], a: 0 }, '.'],
    [' Modern food systems move food over long distances, so we can eat the same foods ', { o: ['all year round', 'in one season only', 'without any transport', 'only if it is local'], a: 0 }, '.'],
    [' That removes the rest time that lets plants and animals ', { o: ['recover and breed again', 'vanish from Country for good', 'stop growing for a year', 'move away into the town'], a: 0 }, '.'],
    [' Real calendars differ from place to place, because each Nation reads its own ', { o: ['Country and its signs', 'map copied from a book', 'weather forecast app', 'list of school holidays'], a: 0 }, '.'],
    [' A modern fishing business could ', { o: ['rest fish breeding areas each year', 'fish the same spot every day of the year', 'catch even more fish when stock is low', 'ignore local knowledge to save some time'], a: 0 }, '.'],
  ];

  ER.register({
    id: 'season',
    title: 'Season Calendar',
    icon: '🗓️',
    kind: 'literacy',
    tagline: 'Read nature’s signs to crack the calendar',
    code: { letter: 'Q', number: 5 },
    fact: 'Many Aboriginal and Torres Strait Islander Peoples use seasonal calendars based on natural signs, such as flowering plants and animal behaviour, not dates. Calendars differ between regions: some have four seasons, others have more.',
    hints: [
      'In Mission B, start with a clue that rules things out, such as "No fire in the Hot Season". Then tick clues off as you use them. The loop matters: after the last season, the first one comes again.',
      'Try pairing things first. "Seeds with the yellow flowers" and "burn with the mist" each link two things together, so you can place a whole pair at once. In Mission C, read the whole sentence aloud before you choose.',
    ],
    answerKey() {
      return ER.keyList([
        'A (journal): after Hot Dry comes Storm Season. Fish are running when creeks rise. Green Season = dig tubers. There are 4 seasons.',
        'B (grid): ' + SEASONS.map((s, i) => `${s.name} = ${ACTS[SOL_ACT[i]].replace(/^\S+ /, '')} + ${SIGNS[SOL_SIGN[i]].replace(/^\S+ /, '')}`).join('; ') + '.',
        'C (cloze): flowers, animals and the weather / food or place gets overused / all year round / recover and breed again / Country and its signs / rest fish breeding areas each year.',
        'C (quiz): "Rest each paddock in turn so plants can regrow."',
      ]);
    },
    build(body, api) {
      const { el } = ER;
      const done = { a: false, b: false, c: false };
      const timers = [];
      let tabs, solvedFired = false;
      const modelNote = (extra) => el('p', { class: 'season-model' }, '🧪 ', el('b', {}, 'Example calendar made for this game: not a real Nation’s calendar. '), extra || '');
      const refresh = () => { try { tabs.refresh(); } catch (e) { /* never block solving */ } };
      const check = () => {
        if (done.a && done.b && done.c && !solvedFired) { solvedFired = true; api.solve(); }
        refresh();
      };

      /* ---------- Mission A: Ranger's journal ---------- */
      const seasonBlock = (cls, emoji, name, signs, doing) => el('div', { class: 'season-j ' + cls },
        el('div', { class: 'season-j-h' }, el('span', { class: 'season-big' }, emoji), el('b', {}, name)),
        el('p', {}, el('span', {}, 'Sign: '), signs), el('p', {}, el('span', {}, 'Job: '), doing));
      const journal = el('div', { class: 'card season-journal' },
        el('h4', {}, '📖 Ranger’s field journal'),
        modelNote(),
        el('div', { class: 'season-j-grid' },
          seasonBlock('sj-storm', '⛈️', 'Storm Season', el('span', {}, 'Storm clouds build. ', el('b', {}, 'Creeks rise'), ' and fish run.'), el('span', {}, 'The group ', el('b', {}, 'catches fish and eels'), '.')),
          seasonBlock('sj-green', '🌱', 'Green Season', el('span', {}, el('b', {}, 'Green shoots'), ' push up. Birds nest.'), el('span', {}, 'The group ', el('b', {}, 'digs tubers'), '.')),
          seasonBlock('sj-cool', '🍂', 'Cool Dry Season', el('span', {}, 'Cold mornings with ', el('b', {}, 'heavy dew'), '.'), el('span', {}, 'The group lights small ', el('b', {}, 'cool burns'), '.')),
          seasonBlock('sj-hot', '☀️', 'Hot Dry Season', el('span', {}, el('b', {}, 'Wattle trees flower'), '. Seed pods dry.'), el('span', {}, 'The group ', el('b', {}, 'collects seeds'), '. No fires: hot fires spread fast.'))),
        el('p', { class: 'season-loop' }, '🔁 After the Hot Dry Season, the storm clouds come back and the loop starts again. Nature gives the signal, not a date.'));
      const lockA = ER.answerLock({
        wrongNote: 'Read the journal again, slowly.',
        title: '🔍 Did you read it carefully?',
        items: [
          { q: 'Which season comes right after the Hot Dry Season?', choices: SEL(J_SEASONS), a: 'Storm Season' },
          { q: 'Which sign tells the group fish are running?', choices: SEL(J_SIGNS), a: 'Creeks rise' },
          { q: 'What job is done in the Green Season?', choices: SEL(J_ACTS), a: 'Dig tubers' },
          { q: 'How many seasons are in this example calendar?', a: 4, tol: 0, ph: 'number' },
        ],
        checkText: '🔓 Check my answers',
        onSolved: () => { done.a = true; check(); },
      });
      const nodeA = el('div', { class: 'season-mission' }, journal, lockA.node);

      /* ---------- Mission B: Crack the calendar ---------- */
      const selA = [], selG = [];
      const mkSel = (opts, label) => el('select', { 'aria-label': label }, el('option', { value: '' }, 'choose...'), ...opts.map((o, i) => el('option', { value: String(i) }, o)));
      const cells = SEASONS.map((s, i) => {
        const sa = mkSel(ACTS, s.name + ' job');
        const sg = mkSel(SIGNS, s.name + ' sign');
        selA.push(sa); selG.push(sg);
        if (i === 0) { sa.value = String(SOL_ACT[0]); sa.disabled = true; sa.classList.add('given'); }
        return el('div', { class: 'season-cell sc-' + s.id },
          el('div', { class: 'season-cell-h' }, el('span', { class: 'season-big' }, s.emoji), el('b', {}, s.name), el('small', {}, s.wet ? 'wet' : 'dry')),
          el('label', {}, el('span', {}, 'Job'), sa, i === 0 ? el('small', { class: 'season-given' }, '🔒 given to get you started') : null), el('label', {}, el('span', {}, 'Sign'), sg),
          el('span', { class: 'season-arrow', 'aria-hidden': 'true' }, i < 3 ? '➜' : '↩'));
      });
      const clueList = el('ol', { class: 'season-clues' }, CLUES.map((c, i) => {
        const cb = el('input', { type: 'checkbox', 'aria-label': 'Clue ' + (i + 1) + ' used' });
        const li = el('li', {}, el('label', {}, cb, el('span', { class: 'sc-text', html: c.t })));
        cb.addEventListener('change', () => { li.classList.toggle('used', cb.checked); ER.sfx.tap(); });
        return li;
      }));
      const markDups = () => [selA, selG].forEach((grp) => {
        const vals = grp.map((x) => x.value);
        grp.forEach((x) => x.classList.toggle('dup', x.value !== '' && vals.filter((v) => v === x.value).length > 1));
      });
      [...selA, ...selG].forEach((x) => x.addEventListener('change', markDups));
      const fbB = el('p', { class: 'feedback', 'aria-live': 'polite' });
      const btnB = el('button', { class: 'btn btn-aqua btn-big' }, '✔ Check my calendar');
      const gridB = el('div', { class: 'season-grid' }, cells);
      btnB.addEventListener('click', () => {
        if (done.b) return;
        const vals = [...selA, ...selG].map((s) => s.value);
        const empty = vals.filter((v) => v === '').length;
        if (empty) { ER.sfx.bad(); ER.say(fbB, `Fill every choice first (${empty} still empty).`, 'bad'); return; }
        const av = selA.map((s) => +s.value), gv = selG.map((s) => +s.value);
        if (new Set(av).size < 4 || new Set(gv).size < 4) { ER.sfx.bad(); ER.say(fbB, 'Each job and each sign is used exactly once, one per season.', 'bad'); return; }
        const right = av.filter((v, i) => i > 0 && v === SOL_ACT[i]).length + gv.filter((v, i) => v === SOL_SIGN[i]).length; // Rain's job is given
        if (right === 7) {
          done.b = true;
          ER.sfx.good();
          [...selA, ...selG].forEach((s) => (s.disabled = true));
          gridB.classList.add('solved');
          btnB.hidden = true;
          ER.say(fbB, '✅ Calendar cracked! All 7 choices are right.', 'good');
          check();
        } else {
          ER.sfx.bad();
          ER.shake(gridB);
          ER.say(fbB, `${right} of 7 choices are right. Use the clues again.`, 'bad');
          ER.cooldown(btnB, 6);
        }
      });
      const nodeB = el('div', { class: 'season-mission' },
        el('div', { class: 'card' },
          el('h4', {}, '🔍 Crack the calendar'),
          modelNote('This is a different example place from the journal.'),
          el('p', {}, 'Give each season ', el('b', {}, 'one job'), ' and ', el('b', {}, 'one sign'), '. The Rain Season job is given to get you started. Each job and sign is used once (a red box means you used it twice). The seasons loop, so after ', el('b', {}, 'Hot'), ' comes ', el('b', {}, 'Rain'), ' again.'),
          gridB, el('div', { class: 'row-center' }, btnB), fbB),
        el('div', { class: 'card' },
          el('h4', {}, '📋 Clues'),
          el('p', { class: 'muted small' }, 'Tick a clue when you have used it. Nothing is checked here. Tip: start with the clues that say ', el('b', {}, 'not'), ' or ', el('b', {}, 'no'), '.'),
          clueList));

      /* ---------- Mission C: Say it right ---------- */
      const blanks = [];
      const para = el('div', { class: 'season-cloze' });
      CLOZE.forEach((parts) => {
        const line = el('p', { class: 'season-sent' });
        para.append(line);
        parts.forEach((p) => {
          if (typeof p === 'string') { line.append(p.trim() === '.' ? p : p.replace(/^ /, '')); return; }
          const opts = SEL(p.o);
          const s = el('select', { class: 'season-blank', 'aria-label': 'Blank ' + (blanks.length + 1) }, el('option', { value: '' }, '(' + (blanks.length + 1) + ') choose...'), ...opts.map((o) => el('option', { value: o }, o)));
          blanks.push({ s, a: p.o[p.a] });
          line.append(s);
        });
      });
      const fbC = el('p', { class: 'feedback', 'aria-live': 'polite' });
      const btnC = el('button', { class: 'btn btn-aqua btn-big' }, '✔ Check my paragraph');
      const quizHost = el('div', { class: 'season-quiz' });
      quizHost.hidden = true;
      btnC.addEventListener('click', () => {
        const empty = blanks.filter((b) => !b.s.value).length;
        if (empty) { ER.sfx.bad(); ER.say(fbC, `Fill every blank first (${empty} still empty).`, 'bad'); return; }
        const right = blanks.filter((b) => b.s.value === b.a).length;
        if (right === blanks.length) {
          ER.sfx.good();
          blanks.forEach((b) => { b.s.disabled = true; b.s.classList.add('ok'); });
          btnC.hidden = true;
          ER.say(fbC, '✅ Paragraph complete! One more question.', 'good');
          quizHost.hidden = false;
        } else {
          ER.sfx.bad();
          ER.shake(para);
          ER.say(fbC, `${right} of ${blanks.length} blanks are right. Read each sentence aloud.`, 'bad');
          ER.cooldown(btnC, 5);
        }
      });
      quizHost.append(ER.quizSeq([{
        q: 'A farm manager asks how to learn from seasonal calendars. Which sentence is a GOOD recommendation?',
        opts: [
          'Rest each paddock in turn so plants can regrow.',
          'Plant the same crop in every paddock all year round.',
          'Add more animals to each paddock to earn more money.',
          'Use a fixed date on the calendar and ignore the weather.',
        ],
        a: 'Rest each paddock in turn so plants can regrow.',
      }], () => { done.c = true; check(); }, '🧠 Recommendation'));
      const nodeC = el('div', { class: 'season-mission' },
        el('div', { class: 'card' },
          el('h4', {}, '✍️ Say it right'),
          el('p', { class: 'muted small' }, 'Choose the best words for each blank.'),
          para, el('div', { class: 'row-center' }, btnC), fbC),
        quizHost,
        el('div', { class: 'card season-find' },
          el('h4', {}, '🧭 Find your own'),
          el('p', {}, 'Real calendars belong to ', el('b', {}, 'specific Nations'), '. Some are published, and the number of seasons is different in different regions.'),
          el('p', {}, 'Ask your teacher about inviting a local Aboriginal knowledge holder, or the local AECG, to share the calendar for ', el('b', {}, 'your'), ' Country.')));

      /* ---------- tabs ---------- */
      tabs = ER.missionTabs([
        { id: 'a', icon: '📖', label: 'Ranger’s journal', goal: 'Read the journal, then answer the questions.', node: nodeA, done: () => done.a },
        { id: 'b', icon: '🔍', label: 'Crack the calendar', goal: 'Use the clues to fill the calendar.', node: nodeB, done: () => done.b },
        { id: 'c', icon: '✍️', label: 'Say it right', goal: 'Finish the paragraph, then spot the best idea.', node: nodeC, done: () => done.c },
      ]);
      body.append(el('div', { class: 'season-room' },
        el('p', { class: 'lead' }, '🗓️ Seasons are read from nature, not from a wall calendar.'),
        tabs.tabs, tabs.panel));

      if (ER.DEBUG) ER._season = {
        done,
        solveA() { done.a = true; check(); },
        solveB() { selA.forEach((s, i) => (s.value = String(SOL_ACT[i]))); selG.forEach((s, i) => (s.value = String(SOL_SIGN[i]))); btnB.click(); },
        solveC() { blanks.forEach((b) => (b.s.value = b.a)); btnC.click(); },
        blanks, selA, selG, clueList,
      };
      return () => { timers.forEach((f) => { try { f(); } catch (e) { /* ignore */ } }); };
    },
  });
})();
