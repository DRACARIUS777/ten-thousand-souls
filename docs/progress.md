# Progress and how to resume

Read `docs/design.md` first (design + code contracts, section 4 = settled conventions), then this file.
Tests: `node tests/<name>.test.js`. Play it headless: `node tools/play.js tools/<driver>.js [WxH]`, screenshots land in `tools/out/`. Balance bot: `node tools/balance.js`.
New game by taps alone, to floor 10: `node tools/play.js tools/natural.js [WxH]`. From a saved world on: add `START=world.json TOP=20 MINUTES=25`.
Every floor in real browsers, with a list of bugs: `node tools/playtest.js [quick | floors] [WxH]`. Run `quick` after every change to the game, the affected floors when fights or numbers changed, and all of them before a merge into main.

## Status
All modules exist and all six test suites pass.

## Settled while building
- Ordinary souls are the game: start with 300 stardust; the Legends banner opens, and legends may join the party, after floor 10.
- Morale lost per floor is capped, so one bad floor does not make everyone refuse to climb.
- Earth battles pay stardust at most once per 10 real minutes.
- Two free calls: three in the opening, ten after floor 5 (flag S.g.story.flags.freeTen).

## Direction
The game is unforgiving: once you lose, you lose your characters. No mercy systems. Removed 2026-12-27: Ledger's favour, foes weakening after defeats, essence refund on death. Do not soften floor 5.
Bot after that, 6 seeds: 4 reach floor 30, two stall at 24 and 28 with 50-66 deaths.

## Done 2026-12-27, second session
Free first Call can be declined and taken later; favour scene gone; x1 while somebody bleeds; advised power and risk labels measured; "N enemies still standing"; exact Call prices; after a loss the main button goes to the champions unless a straight retry makes sense; no timed save during a fight.

## Done 2026-12-27, third session
tools/natural.js plays a new game by taps alone. Twelve staff posts (Sanctum, Staff). Potential shown on every pull, F to S. Foes on floors 7-14 tougher to balance the posts. "Send them home" in a letter works for somebody on a post and is greyed out during an errand. First floors no longer say "Risky". The floor sheet says so when everybody left is on a post.
A careful tapped game reaches floor 10 in 25-30 fights, about 17 minutes of play and an hour of resting. Climbing at "Risky" or worse wiped the party both times.

## Done 2026-12-27, fourth session
Letters name the champion and what became of them; 5 unread at most; Goals badge is "!". City markers at world zoom. Fighters drawn apart in a melee (view only). Floors 12-30 tougher, modifiers from floor 15, risk labels measured again, The Undercroft has its own foe curve now, so it did not change. Fixed: helpers summoned in a fight had no face and broke the drawing. `tools/balance.js` prints win rates for each risk label.

## Done 2026-12-27, fifth session
One in three champions is born adept at something. Fighting trains health, attack, defence and crit up to a limit per level; 10 and 30 wins teach a skill. Extra skills used to make people worse (they shared energy with the class skill); fixed. Foes from floor 7 up raised to pay for it, labels measured again.
One tapped game with these numbers: floors 1-9 without a death, then all four climbers lost to the floor 10 boss at "Could go either way"; still rebuilding at level 9 when the 25 minutes ran out.

## Done 2026-12-27, sixth session
Some champions practise alone in the arena; unhappy people may refuse to go home and grow twice as far and three times as fast after floor 10; a secret heart (cruel to kind) tilts chances from floor 20: kind players sometimes get more, cruel ones sometimes meet a stronger boss, and the game never tells anybody. Foes from floor 12 up raised to pay for it. `tools/balance.js --nights` plays with 8-hour breaks. No tapped game was played with these numbers yet.

## Done 2026-12-28
Floors 10 to 20 played by taps from three worlds the bot had brought there. One reached floor 20 in 11 fights without a death, one got to 16 and one to 12; both of those lost a trained party and were still farming floors 7 to 9 when the 25 minutes ran out.
Fixed on the way: people strolling over Sanctum buildings, unreadable gear rows, a bonus named twice, busy legends in "Best party", the mourning lines, the cut-off countdown.
Not explained: twice, on a busy computer, the first tap on "Best party" did nothing. Some 60 further taps, with a slowed page, a frozen page and long presses, all worked. `tools/natural.js` now prints the party and the page errors if it happens again.
Floors 31 to 60 tougher (foes +15% at 35, +25% at 45, +30% at 60), honest labels on their elite and boss floors; `tools/balance.js --deep --worlds=N` for more than three worlds.
Advised power raised on floors 12 to 30 and 40 to 44 so the labels are honest (fights unchanged); Titan counter, result page and saved best show the same number; a legend who falls in a won fight is marked on the result page.
Two different powers never show as the same rounded number. Smaller rewards on floors 31 to 60 were tried and rejected (see decision.md).
Feelings and sickness (`src/feel.js`): eager, unwilling, sick and nine more, sick beds in the infirmary, and a list of who is recovering, sick or eager on the floor page. `tools/balance.js --nofeel` plays without them.

## Done 2026-12-29
What stays with people (`src/life.js`): scars and fears, feuds, last words and promises, changed characters, stepping in front of a blow, news from home by letter, children of the fallen. `tools/balance.js --nolife` plays without them. 120 worlds: 54 instead of 69 pass floor 30.
The full play test found five bugs in the letters from home, the Undercroft and the reload in a fight; all fixed (see decision.md).
Battle experience (`Champs.fought`, `Balance.exp`): levels without fights are worth less, ranks bring better moves and tactics, known enemies take more damage. Foes from floor 11 up raised to pay for it, labels measured again. Shown on the champion page, the cards, the floor page and the result page.
Three older bugs fixed: loyalty after a reload, pulling out while paused, posts during an Undercroft run.
Ledger explains twelve rules the first time each one happens (`Story.lesson`).

## Done 2026-12-30
Battle experience, the three bug fixes and the lessons were played by taps, and what was found is fixed (see decision.md). The energy head start for ranks is gone.
The Stair is easier from floor 10 to 80 (`EASE` in `src/balance.js`): every new floor up to 100 is won at least 40% of the time. `tools/balance.js` lists floors that fall below it.
The floor page's healer warning names the mender Best party takes. Eight known problems fixed: experience from low floors, the arena and Veterans, closing the page in a fight, people on a descent, scenes lost on a reload, Pause at the end of a fight, the tip after a wipe, names on memorials (see decision.md).
The lantern and the cart can be lost now: enemies run for them (`Balance.prop`).
The whole look is a paper theatre now (see decision.md 2026-12-31), with Back and Notes in the top bar, 12 classes, 12 buildings with one job each, houses, gifts, and people standing where they are.
Two older bugs fixed: a party that died on the Stair went on in the Undercroft, and the story missed deaths settled at the next start.

## Done 2027-01-01
Part A of `docs/next-upgrade-plan.md`: gear screens show what fights count, several people can be sent home at once, "Nowhere else to be" instead of "does not want to go back" (about 1 in 20 of those Called), and the arena in the Training Yard. `tools/balance.js --noarena` plays without the arena. Parts B to F are not built.
Sending several people home: the buttons say which one really sends, closing the preview says nobody went, and a double click no longer sends people unread or closes the box. Full play test clean.

## Next
Seen in the play test and left for a decision:
- The bosses of 40, 50 and 60 were made a little tougher again (80% of full strength). A rested, well-chosen party at the advised power still nearly always wins there.
- A party without a mender loses most fights on 12 to 22 at the advised power (older than the easing), and one with neither mender nor warden cannot win 40 and 60 there. The floor page now warns when no healer goes; the missing warden is not mentioned.
- A party without a warden often loses the cart high up: at the advised power, powers on Auto, 23% wins on floor 82 (50% before the cart could be lost), 85% on 69. The floor page does not mention a missing warden.
- Reloading while the first Genesis speech is still open cancels that Genesis and keeps the old world (older, nothing is lost).

Played after the easing: floors 1-100, 101, 110, 125 and 150 on desktop, every floor up to 100 that was still missing on the phone, the six bosses of 10 to 60 and six lantern and cart floors in real time, new games by taps to floors 8 and 10. Not tested: green among veterans at real speed, Genesis during a descent, a real phone.

Ideas, if the climb should change: a longer way from floor 30 to 60 needs something new to do there, not smaller rewards.
