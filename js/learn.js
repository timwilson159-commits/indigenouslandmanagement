/* Teaching helper used by every room: a short "Ranger notes" card that teaches the content BEFORE or WHILE students play.
   points: [{icon, text}] or plain strings. Keep each point to one short sentence (Year 9, mixed literacy). */
(function () {
  const { el } = ER;
  ER.notes = function ({ icon = '📒', title = 'Ranger notes', points = [], tip, open = true }) {
    const body = el('div', { class: 'rn-body' },
      el('ul', { class: 'rn-list' }, points.map((p) => {
        const o = typeof p === 'string' ? { text: p } : p;
        return el('li', {}, el('span', { class: 'rn-ico' }, o.icon || '•'), el('span', {}, o.text));
      })),
      tip ? el('p', { class: 'rn-tip' }, el('b', {}, 'Ranger tip: '), tip) : null);
    const d = el('details', { class: 'ranger-notes' }, el('summary', {}, el('span', {}, icon), ' ', title), body);
    if (open) d.setAttribute('open', '');
    return d;
  };
})();
