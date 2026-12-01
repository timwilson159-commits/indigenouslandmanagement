/* The two reference popups: the Country Handbook, and About this room.
   Available from the top bar, the central console, and inside every room. They are free and unlimited. */
(function () {
  const { el } = ER;

  const term = (icon, word, meaning, example) =>
    el('div', { class: 'term-card' },
      el('div', { class: 'term-icon' }, icon),
      el('div', {}, el('h4', {}, word), el('p', {}, meaning), el('p', { class: 'term-eg' }, el('b', {}, 'Example: '), example)));

  function handbook() {
    return el('div', { class: 'ref' },
      el('p', { class: 'ref-lead' }, 'Key words and ideas from the rooms. You do not need to memorise them: you just need to be able to use them.'),
      el('div', { class: 'term-grid' },
        term('🌏', 'Country', 'For Aboriginal and Torres Strait Islander Peoples, Country is the land, waters, skies, plants, animals and people, all connected. People have a duty to care for it.', 'Caring for Country means looking after the plants, animals and water as well as the land.'),
        term('🔥', 'Cool (cultural) burn', 'A small, low, slow fire lit in the cooler months when the ground is damp. It burns grass and leaf litter but leaves the tree canopy alone.', 'Burning a patch of grass in the early dry season so the next summer has less fuel.'),
        term('🧩', 'Mosaic', 'A patchwork of burnt and unburnt ground. The burnt patches act as firebreaks and the unburnt patches are safe homes for animals.', 'Many small patches instead of one big burn.'),
        term('🌾', 'Fuel load', 'The dry grass, leaves and sticks that can burn. A big fuel load makes a big, hot fire.', 'Years of unburnt grass piled up in a bush paddock.'),
        term('🌱', 'Germination', 'When a seed starts to grow. Some seeds need heat, smoke or fire to germinate.', 'Wattle seeds have a hard coat that heat cracks open.'),
        term('♻️', 'Sustainable', 'Using resources in a way that lets them recover, so they will still be there for the future.', 'Digging only some tubers and replanting the tops.'),
        term('📜', 'Cultural protocol', 'A set of rules, passed down through generations, about who may take what, where and when. They are built from deep knowledge of Country.', 'No taking eggs in breeding season; sharing food by kinship rules.'),
        term('🗓️', 'Seasonal calendar', 'A calendar read from nature (flowers, animals, weather) rather than dates. It says when to burn, harvest and fish. Calendars differ from place to place.', 'Fish are harvested when the creeks run high.'),
        term('🌽', 'Monoculture', 'Growing one crop over a big area. It is simple to harvest but can be hit hard by pests and can wear out the soil.', 'A paddock of only wheat.'),
        term('🔬', 'First scientists', 'Aboriginal and Torres Strait Islander Peoples have observed, tested and shared knowledge about the natural world for tens of thousands of years.', 'Reading plants flowering to know when to burn.')),
      el('h4', { class: 'ref-sub' }, '⚖️ Two ways of managing land'),
      el('div', { class: 'vs-grid' },
        el('div', { class: 'vs-card' }, el('h4', {}, '🌿 Indigenous land management'), el('ul', {}, ['Regular patchy cool burns', 'Seasonal harvesting and resting patches', 'Many native species used', 'Fish traps that work with the flow', 'Knowledge shared over generations'].map((t) => el('li', {}, t)))),
        el('div', { class: 'vs-card' }, el('h4', {}, '🚜 Many western farm practices'), el('ul', {}, ['One crop over a big area (monoculture)', 'Non-native livestock', 'Dams and diversions on waterways', 'Food eaten and traded all year round', 'Fuel builds up, then hot wildfires'].map((t) => el('li', {}, t))))));
  }

  function about() {
    return el('div', { class: 'ref' },
      el('p', { class: 'ref-lead' }, 'We acknowledge the Aboriginal and Torres Strait Islander Peoples who have cared for Country for more than 65 000 years, and pay respect to Elders past and present. Their knowledge is science: observing, testing and sharing, for thousands of years.'),
      el('div', { class: 'vs-grid' },
        el('div', { class: 'vs-card scalar' }, el('h4', {}, '✅ What this room is'), el('ul', {}, [
          'Games and models that show some well-known ideas',
          'A starting point for your own research',
          'A way to think about how modern land management could learn from older knowledge'].map((t) => el('li', {}, t)))),
        el('div', { class: 'vs-card vector' }, el('h4', {}, '⚠️ What it is not'), el('ul', {}, [
          'The numbers are simplified, like any model',
          'Practices are different on every Nation\'s Country',
          'It cannot replace what local knowledge holders can teach'].map((t) => el('li', {}, t))))),
      el('p', { class: 'ref-lead' }, el('b', {}, 'Next step: '), 'Find out whose Country your school is on, and ask your teacher about inviting local Aboriginal knowledge holders or your local Aboriginal Education Consultative Group (AECG) to share their knowledge.'));
  }

  ER.reference = {
    handbook() {
      ER.sfx.open();
      ER.modal({ title: '📖 Country handbook', content: handbook(), className: 'ref-modal', buttons: [{ label: 'Back to work', class: 'btn-aqua btn-big' }] });
    },
    science() {
      ER.sfx.open();
      ER.modal({ title: '🌏 About this room', content: about(), className: 'ref-modal', buttons: [{ label: 'Back to work', class: 'btn-aqua btn-big' }] });
    },
    buttons() {
      return [
        el('button', { class: 'btn btn-ref', title: 'Country handbook', onclick: () => ER.reference.handbook() }, '📖 Handbook'),
        el('button', { class: 'btn btn-ref', title: 'About this room', onclick: () => ER.reference.science() }, '🌏 About'),
      ];
    },
  };
})();
