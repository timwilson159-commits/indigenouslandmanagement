# Caring for Country: Land Management Escape Room

A Year 9 Science (Term 4, Environmental Sustainability) escape room about **Indigenous land management**. Plain HTML/CSS/JS, no build step: open `index.html` through any web server (or GitHub Pages).

Students are junior rangers who must show they understand how Aboriginal and Torres Strait Islander Peoples have cared for Country, then use what they learned to unlock the ranger gate. **The content is taught inside the rooms**, so no prior teaching is needed. Two rooms lean on literacy and numeracy rather than content knowledge.

## Rooms

| Room | What students do | Teaches | Skill |
|------|------------------|---------|-------|
| 🔥 Cool Burn | Learn from short ranger notes, then light a mosaic of small patches to stop a wildfire in two different environments (a grassy woodland, then a hillside with a town and fire-sensitive palms), then check the numbers | Cool/cultural burning, mosaic, fuel load, protecting what must not burn | Fire sim, percentages |
| 🌱 Burn & Grow | Match plants to fire responses, run a seed germination experiment, then play fire manager for a Banksia grove: light burns at the right time to keep it alive for 80 years | Heat/smoke germination, serotiny, fire frequency | Data table, fair testing, timing |
| 🍠 Harvest Rules | Match protocols to reasons, then feed a community for 12 seasons without crashing the patches | Sustainable harvesting, cultural protocols | Sustainable-yield numeracy |
| 🐟 Fish Traps | Build stone fish traps on two different rivers (a straight reach, then a braided island river), then work with a catch table | Fish traps, gaps for small fish, seasonal runs, water management | Design sim, counting, percentages |
| 🗓️ Season Calendar | Read a journal, crack a clue-based logic grid (the Rain Season job is given as a start), complete a cloze paragraph | Seasonal calendars read from nature | **Literacy**, inference, logic |
| 🚜 Farm Makeover | Sort western vs Indigenous practices, then rebuild a farm on a budget | Applying Indigenous knowledge to modern farming | Budget numeracy |

**The ranger gate** needs all six coded letters, then a knowledge check (sort statements by practice) and a **numbers check** (fresh sums every attempt), then a shift cipher (+3) that spells **CARING**.

Rules built in: a visible timer; a hint adds 3 minutes; answers can only be revealed after 5 minutes in a room and add 10 minutes; wrong answers only say how many are right, never which; check buttons have a short cooldown so students cannot guess one part at a time.

## Syllabus links (NSW Stage 5, 4.4.2)
* Sustainable harvesting practices and cultural protocols based on deep ecological understanding: Harvest Rules, Fish Traps, Season Calendar.
* Burning methods and how fire is used: Cool Burn, Burn & Grow.
* Using Indigenous knowledge to make western land management more sustainable: Farm Makeover.

## Notes for teachers
* **Cultural respect and accuracy.** Practices differ between Nations and places. The rooms use general, widely documented ideas, and clearly label the simplified numbers and invented example calendar as models. They do not claim to represent any one Nation's knowledge. Please invite local Aboriginal knowledge holders or your local AECG to share local examples, and consider having them look over the content before use. The lesson's Acknowledgement of Country (Wodi Wodi and Five Islands people) is on your slides.
* **Progress is only kept while the page is open.** Refreshing restarts the room.
* **Debug hooks** (`?debug` in the address) expose `ER._debug` for testing: `solveAll()`, `open('<room id>')`. Don't share the debug link with students.
* The answer password (`CARING`) and room answers are readable in the source; this is a classroom activity, not a secure lock.

## Files
`js/main.js` room, timer, hints, reveal; `js/door.js` the ranger gate; `js/puzzles/*.js` the six rooms (each with its own `css/*.css`); `js/core.js`, `tools.js`, `extras.js`, `learn.js` shared helpers; `js/reference.js` the Country handbook and "About this room"; `BUILD_NOTES.md` the contract the rooms were built to.
