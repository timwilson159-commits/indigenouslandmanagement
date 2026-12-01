# Caring for Country: build notes for room authors

Year 9 Science (NSW Stage 5, Term 4) escape room: **Indigenous land management** (fire, seeds, sustainable harvesting, fish traps, seasons, and applying the ideas to modern western land management). Plain HTML/CSS/JS, no build step. Students have NOT been taught the content: **every room must teach it as they play**. Some rooms lean on literacy or numeracy rather than content knowledge.

Source lesson (teacher's slides): Indigenous people have managed Country for 65 000+ years; ways include fire farming, seasonal eating and farming, fishing techniques, water management. Western land management brought monoculture, non-native livestock, transport and trade of food, dams and diversions, and year-round eating. Success criteria: understand one Indigenous practice; make recommendations to make modern practices more sustainable. Syllabus dot points: sustainable harvesting practices and cultural protocols based on deep ecological understanding; burning methods and how fire is used; use Indigenous knowledge to suggest more sustainable western practices; "Burn & Grow" (fire and seed germination).

## Rooms (one author per file, do not edit any other file)

| id | file | title | code {letter, number} | skill emphasis |
|----|------|-------|----------------------|----------------|
| burn | js/puzzles/burn.js (+css/burn.css) | Cool Burn | {letter:'F', number:1} | fire sim game, % numeracy |
| seed | js/puzzles/seed.js (+css/seed.css) | Burn & Grow | {letter:'D', number:2} | experiment + data table, fire interval chart |
| harvest | js/puzzles/harvest.js (+css/harvest.css) | Harvest Rules | {letter:'U', number:3} | sustainable-yield numeracy, cultural protocols |
| fish | js/puzzles/fish.js (+css/fish.css) | Fish Traps | {letter:'L', number:4} | design/sim game, ratios + counting |
| season | js/puzzles/season.js (+css/season.css) | Season Calendar | {letter:'Q', number:5} | LITERACY: reading clues, logic, inference |
| farm | js/puzzles/farm.js (+css/farm.css) | Farm Makeover | {letter:'J', number:6} | applying Indigenous knowledge to western farming, budget numeracy |

The codes spell CARING after a +3 letter shift (do not change them). Hatch and shell are built by the lead; do not touch `main.js`, `door.js`, `index.html`, `css/style.css`, `css/extra.css`, `models.js`, `core.js`, `tools.js`, `extras.js`, `learn.js`.

## Station contract

```js
ER.register({
  id: 'burn', title: 'Cool Burn', icon: '🔥', kind: 'game',
  tagline: 'short, 6-10 words',
  code: { letter: 'F', number: 1 },
  fact: 'One or two sentences shown on the "station solved" popup (a real, accurate fact).',
  hints: ['hint 1', 'hint 2'],            // each costs the students 3 minutes, so make them genuinely helpful
  answerKey() { return ER.keyList([ 'Mission A: ...', 'Mission B: ...', ... ]); },  // shown after 5 min + 10 min penalty
  build(body, api) { /* append to body; call api.solve() once, when EVERY mission is complete */ return () => { /* cleanup: stop timers, remove window listeners */ }; },
});
```

Read these for helper APIs and working examples before writing code: `js/core.js` (ER.el, shuffle, say, shake, letterBoxes, dnd, matchTask, quizSeq, numberLock), `js/extras.js` (sortTask), `js/tools.js` (answerLock, cooldown, liveChart, play, slider, choice, **missionTabs**, keyList), `js/learn.js` (**ER.notes** teaching card). Working examples from the previous room (same helpers): `C:\Users\Tim\DataScienceEscapeRoom\js\puzzles\popn.js` (sim + tabs + lock + quiz), `market.js` (sort + match + quiz tabs), `garden.js` and `bunny.js` (canvas games with keyboard/mouse).

### Structure every room follows
* `ER.missionTabs([...])` with 3 clickable missions (mission = `{id, icon, label, goal (ONE short sentence), node, done: () => bool}`). The lead line above the tabs is one short sentence. No walls of text at the top of a page: put teaching in `ER.notes` cards (max ~5 short bullet points each) inside the relevant mission.
* Typical pattern: **A learn** (ranger notes + a quick sort/match/lock that checks it was understood) → **B play** (the interactive game or simulation) → **C apply** (a short quiz of 2-3 questions or a lock using what the game showed). A mission's `done` becomes true only when truly complete; solve the station with `check = () => { if (all done) api.solve(); }` wrapped so that `tabs.refresh()` can never block `api.solve()` (call solve first, refresh in try/catch).
* **Engagement over difficulty.** Fun, tactile, quick feedback, a clear goal. Students retry freely. But a lock/quiz must not be solvable by guessing one part at a time.
* **Feedback rules** (hard rules from the teacher): answer checks (locks, sorts, matches, quizzes) tell students only HOW MANY are right, never which. Use the shared helpers, which already do this and add cooldowns after a wrong try (`ER.cooldown(btn, 5)`). In quizzes, **the correct option must not be the longest or most detailed**: make all four options similar in length and style (the previous room had to fix this). Shuffle is built in. Simulations/games may report outcomes (that is their feedback), but never print the exact winning settings.
* Games must work with **mouse/touch and keyboard where keys are used**, on a Chromebook-sized screen (phones are a bonus: avoid horizontal scroll, canvases `max-width:100%`).
* **Sound must never block logic**: `ER.sfx.*` is safe (wrapped), but still call `api.solve()` before decorative work.
* Timers/animation: use `ER.play` or `requestAnimationFrame`, and **stop everything in the returned cleanup function** (also remove window listeners).
* Use only emoji + canvas/SVG + CSS for art (no external images, no fonts besides what is loaded). Keep everything in your own two files. Namespaced CSS: prefix every class with your id (e.g. `.burn-...`). Use the existing CSS classes from `css/style.css`/`css/extra.css` for cards (`card`, `sim-card`, `row-center`, `btn btn-aqua btn-big`, `btn-light`, `feedback`, `muted small`, `controls-grid`, `live-line`, `chart-legend`, `lead`).
* **Reading level:** Year 9, but many students are weak readers. Short sentences, key words in `<b>` (use `ER.el('b', ...)`), emoji as visual anchors, no paragraph longer than 2 sentences.
* Expose a test hook only when `ER.DEBUG` is true (e.g. `if (ER.DEBUG) ER._burn = {...}`), as the previous room did. Put the core model/simulation as pure functions at the top of your file inside the IIFE and, if useful, `if (typeof module !== 'undefined') module.exports = {...}` so it can be unit-tested in node.

## Cultural and content guidelines (important)
* Say "Aboriginal and Torres Strait Islander Peoples" (or "Aboriginal Peoples" / "First Nations peoples" where the source does). Capitalise **Country**, **Elders**, **Peoples**. Write about the practices with respect and as knowledge and science, never as myth, "primitive", or "superstition". Never speak in the voice of an Aboriginal or Torres Strait Islander person or invent a character who does. Do not write or invent Dreaming stories, ceremony details, sacred-site details, or secret/sacred knowledge. Do not imitate Aboriginal art styles (no dot-painting patterns, no X-ray or rainbow-serpent imagery).
* Practices differ between Nations and between places. Only state widely documented, general facts, say "in many places" / "some Nations" where appropriate, and where a specific example is well documented you may name it (Budj Bim eel systems of the Gunditjmara Peoples in Victoria, UNESCO World Heritage 2019; Brewarrina (Baiame's Ngunnhu) fish traps on the Barwon-Darling river, NSW, Ngemba and neighbouring Peoples; Yolngu and other Arnhem Land savanna fire management; murnong/yam daisy in south-eastern Australia; Torres Strait Islander garden agriculture and seasonal turtle/dugong management; the lesson itself acknowledges Wodi Wodi and Five Islands people of Country at Wollongong).
* Where the game uses invented numbers, calendars or rates, **make clear in the room that it is a simplified model/example** ("Model: simplified numbers"), exactly as a science model is labelled, and remind students that real knowledge belongs to specific Nations, who hold it today, and that teachers can invite local Aboriginal knowledge holders / the local AECG.
* Accurate science to embed (use freely, keep claims modest):
  * **Cultural/cool burning**: low-intensity, small, patchy "mosaic" fires, lit in cooler months (early dry season), often when the ground is damp or in the cooler part of the day, burning grass and leaf litter while trees' canopies survive. Reduces fuel so later fires are smaller and cooler; new green shoots attract grazing animals; clears tracks; controls some weeds; stimulates some seeds. Led by knowledge holders who read Country (plants flowering, animal behaviour, weather, dew, wind). "Right fire, right time, right place." Contrast: late dry season **wildfire** is hot, fast, large, burns canopy, kills hollow-bearing trees and animals. Savanna burning in northern Australia now also cuts greenhouse gas emissions.
  * **Fire and seeds ("Burn & Grow")**: many Australian plants have fire-linked germination. Wattles (Acacia) have hard seed coats that heat cracks. Smoke (chemicals such as karrikins) triggers germination in many species (smoke water is used in nurseries). Banksia and Hakea woody fruits (serotiny) open after fire and release seed. Grasstrees flower after fire. Some trees (many eucalypts) resprout from buds under bark; some rainforest plants are killed by fire and should not be burnt. Burn too often (before plants can flower and set seed again) and fire-sensitive plants disappear; burn too rarely and fuel and old seed banks build up. So fire **timing, frequency and mosaic** matter, and each Country needs its own knowledge.
  * **Sustainable harvesting and protocols**: take only what is needed; leave plenty (and the best breeding stock) for next time; replant (for example, murnong tops or tubers); rotate patches and rest them; do not take eggs or young or breeding animals in breeding season; follow seasonal rules (eat a food only when it is plentiful); sharing and kinship rules decide who may take and who gets a share; some places and species are protected by cultural protocol and totemic responsibility; Elders pass knowledge on. These are rules built from deep ecological understanding (growth rates, breeding times, numbers).
  * **Fish traps and water management**: stone fish traps (Brewarrina) and the Budj Bim eel channels, weirs and ponds are thousands of years old, harvested fish and eels from seasonal flows, held live fish, and let small fish go. Gates/gaps let juveniles escape; harvest is timed to seasonal runs.
  * **Seasonal calendars**: many Nations read seasons from nature (flowering, animal behaviour, weather), not from dates; the calendar decides when to burn, harvest, fish, and move, spreading pressure on resources across the year. Western management brought year-round eating, trade and transport of food.
  * **Western vs Indigenous**: monoculture (one crop, pests and soil loss) vs diverse planting; non-native livestock (hard hooves, overgrazing) vs native species; dams and diversions vs flowing water systems and seasonal flows; all-year eating vs seasonal eating; hot wildfire after fuel build-up vs regular cool burns. Good recommendations borrow ideas: diverse plantings/crop rotation, cool burns and mosaic fuel reduction, seasonal harvest limits, leaving buffers and environmental flows, native species, working with local knowledge holders.

## Testing
* Serve with a no-cache static server on YOUR OWN port (other authors are testing at the same time): e.g. `python -c "import http.server,socketserver,functools;..."` or a tiny no-cache handler. Plain `python -m http.server` caches stale scripts. Another author's port will differ. Open `http://localhost:<port>/?debug`.
* Use the built-in browser pane carefully: open your OWN tab with `tabs_create` and pass its `tabId` to every browser call (never navigate or close tabs you did not create). Verify: station opens from `ER._debug.open('<id>')`, every mission can be completed with real interactions, `api.solve()` fires exactly once when all done (check `ER._debug.state.solved`), no console errors, nothing overflows at ~1100px and ~390px width, and wrong answers give count-only feedback.
* Unit-test your model in node (balance, determinism, "is it winnable and not trivially winnable", no way to win by doing nothing or by one extreme setting).
* Do not commit or push anything.
