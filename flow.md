# How it runs

`index.html` loads plain scripts in order: numbers (`balance`), world (`land`, `sim`), data (`data-*`), rules (`champs`, `feel`, `life`, `arena`, `story`, `meta`, `under`), picture and sound (`art`, `audio`), the shell (`ui`), screens (`earth`, `arena-view`, `scr-*`, `opening`) and last `main`.
All saved data is one object, `Sim.S`. The game part is `S.g`.

```mermaid
flowchart LR
  main --> Sim & Meta & Story & UI
  UI --> screens --> Champs & Arena & Meta & Under & Sim
  Champs & Sim & Arena --> Meta
  Meta -- events --> UI & Story
  main <--> IndexedDB
```

## Start-up (`main.js`)
1. Read the saved world from IndexedDB, or make one with `Sim.create`.
2. `Sim.load`, then `Meta.attach` adds `S.g` or any part an older save lacks. `Champs.syncLegends` turns pulled legends into champions.
3. `UI.start` builds the bar and navigation and shows the first screen.
4. `ArenaView.recover` settles a fight cut off by a reload. `Story.hook` runs before it, so the story hears who died.
5. After a long absence `welcome` calls `Meta.offline` and shows what happened.
6. A new game starts `Opening.start`: Ledger's scenes, then `firstThree` → `Champs.callFree(3)`. If the player says no, `Opening.owed` keeps the free three waiting on the Call and Champions screens.

## Every frame (`main.js:frame`)
1. On the Earth screen, elapsed time times the speed becomes Earth minutes: `Sim.step` once per minute.
2. `UI.tick` lets the open screen draw. Four times a second `UI.pulse` refreshes text.
3. Once a second `second` calls `Meta.tick` (income, rest, practice in the yard through `Champs.trainAlone` and lessons in the arena through `Champs.trainArena`, breaches, expeditions) and `Story.tick` (letters). Nothing pops up: what Ledger has to say goes to `story.waiting` and shows as a number on the Notes button (`ui.js:hud`). `UI.read` opens the notes and `Story.heard` crosses them off. After a gap (the tab slept) `second` calls `welcome(now, null, true)`, which leaves the summary through `UI.note` (kept in memory only, gone after a reload). At start-up the same summary opens as a box.
4. Every 30 seconds outside a fight, and whenever the page is hidden, `save` writes `Sim.S`.

## A click
A button carries `data-do` and `data-id`. `ui.js` finds the handler of the open screen, which calls the rules, then the screen draws itself again. Rules never touch the page. They report with `Meta.emit`, and `UI`, `Story` and the quest counters listen.

## Going somewhere and back
`UI.go(name, args, how)` closes open sheets, puts the place you leave on `trail` (name, args, `state()`, scroll) and mounts the new one. The nav bar passes 'top', which empties the trail. Going to a place that is already on the trail goes back to it. The Back button is `UI.back` → last entry of `trail` → `UI.go` with its scroll position. `UI.behind()` gives the name Back would lead to. A Sanctum sheet opened through `args.sheet` shows it on a Back button of its own, because it covers the top bar.

## Who is where
`Champs.where(c, now)` turns post, errand, arena, party, bed, wound and time of day into `{at, text}`. `scr-sanctum:gather` places people by `at` on the spots of `Art.sanctumSpots`; the People sheet, the building sheets and the champion page use the same text. At most two people are drawn per building (one on phones and tablets when there are more than two), and nobody where a neighbour already stands; the rest are the "+N" badge.

## Giving somebody a job
Champion page `ch-post` → `postPicker` → `Meta.appoint` → the page draws itself again. Or a building's sheet / the Staff sheet → `appoint` with the post fixed.

## Calling someone
`scr-summon` → `Champs.call` → `pay` → who comes: `Life.heir` (a child of the fallen) or else `Champs.caller`, which passes over two of three people with nobody at home → `rollStar` (odds and guarantees) → `enlist` takes them out of `Sim` and settles whether they have nowhere else to be (`from.stays`) → event `call` → cards.

## Climbing a floor
1. `scr-stair` picks floor and party → `UI.go('battle')` → `arena-view` → `Arena.make`. Foe strength comes from `Balance.foe`: eased (`EASE`) on the Stair only (`b.stair`); Titans and the Undercroft keep the full numbers. The floor page warns when nobody who goes is a mender (`scr-stair:noHealer`) and names the one `Champs.bestParty` would take.
2. Each frame `Arena.step` runs in fixed tenths of a second. On lantern and cart floors every second enemy goes for `b.prop` (`act`, numbers in `Balance.prop`). The view draws units (`apart` eases bodies off each other on screen only) and plays `b.events`. God powers go through `Arena.cast`.
   What experience does here: `Champs.fighter` passes `rank` and `knows` to `Arena.unit`. Rank gives stronger own moves (`runFx`), steps off marked ground (`clear`), better targets (`pickTarget`) and softer blows (`hurt`); `knows` adds damage in `hurt`. Too little experience is already in the stats (`Champs.green` in `Champs.stats`).
3. From its first moment the view notes a fight on the Stair in localStorage (`tts-battle`); the next start settles it as a retreat (`ArenaView.recover`). A fall starts the 12 second bleed and goes into the note too.
4. During the fight `hurt` and `heal` in `arena.js` count what each unit dealt, took, healed and killed. At the end `Arena.settle` pays, gives XP and bonds, turns those counts into shares of the party's total and hands them to `Champs.practise` (stat training, battle experience, the kinds of enemy they met, wins, maybe a new skill or rank; shown on the result page from `out.grown`). On a win `pays` gives the average reward (the floor page shows the same), and `settle` moves it a little up or down and asks `Meta.fortune` whether the secret heart adds something. `Arena.make` asked `Meta.grudge` whether the boss is stronger. It calls `Champs.kill` for the dead. `Sim` updates the family. The game saves at once and the note is removed.
5. The result page, then `Story.onFloor` may leave notes: the act's scenes, the next act's arrival after its boss, and the lessons on god powers after floors 1 and 5. The fight itself never opens a scene. Once a second `main.js:second` asks `Story.lesson` whether a rule has just happened to somebody; it leaves at most one unread lesson among the notes. `UI.tell` shows any scene and calls `Story.heard` when it is closed, which is what marks a lesson as told. A dead champion's family may write later: `Champs.kill` emits `death` → `Story.on` queues it → `Story.tick` → `send`, which also stores the `about` line that `scr-letters` shows.

## Feelings and sickness (`feel.js`)
1. `Meta.rest` (each minute of open play, and once after a break) calls `Feel.tick`: it ends what is over and, every 15 minutes, starts a new day with `dawn`, where each person may wake up sick, eager, unwilling and so on. `weights` makes that depend on traits, morale, loyalty, friends and family.
2. Events cause feelings directly: `Champs.kill` → `Feel.mourn`, `Champs.offer` → `Feel.witness`.
3. `Champs.stats` multiplies health, attack and defence by `Feel.force`, so the fight, the shown power and the risk label all agree. `Champs.bestParty` (which `autoParty` then sends) leaves sick and unwilling people out unless they are clearly the better choice; the healer's place goes to a well and willing mender if there is one.
4. `Arena.settle` calls `Feel.floor` last: unwilling fighters may cost the party morale, eager people left out are counted, `spread` passes sickness on. Its sentences, one for each kind of event, go to the result page as `out.feels`. From there `climb` (arena-view) goes straight into the next fight only if `Feel.today` has nobody to report.
5. The floor page (`scr-stair:people`), the infirmary sheet and the champion page call `Feel.toBed`, which marks them busy (`bed`) until `Feel.tick` finds them well. `Champs.ready` and `Meta.appoint` say so.

## What stays with people (`life.js`, words in `data-life.js`, numbers in `Balance.life`)
1. In numbers: `Champs.stats` multiplies by `Life.force` (scars, a rival in the party, promises kept or broken) beside `Feel.force`. Fear of one enemy, or having got over it, goes `Champs.fighter` → `Arena.make` → `Arena.hurt`, because it only counts against that enemy.
2. In a fight: `Arena.hurt` asks `guard` before a blow that would bring somebody down. A very close friend may take it instead, once a fight. `Arena.fall` writes down which enemy did it (`felled`).
3. After a fight: `Arena.settle` calls `Life.remember` for the dead before `Champs.kill` removes them, and `Life.floor` last. It settles promises, gives out last words, starts feuds, scars whoever was saved, counts beaten fears and changes characters. Its sentences join `out.feels`; the last words go to the memorial card as `out.words` and stay with the name in `g.dead`.
4. Feuds: a bond below zero, listed in `g.feuds`. `Life.feud` starts one, `Champs.bond` raises it with every floor won together, `Life.dawn` a little each day, `peace` ends it at zero. `Champs.autoParty` counts it against them.
5. Home: `Feel.tick` calls `Life.tick` each minute, which compares every champion's family with a minute ago and brings home whoever was on a visit. `Life.dawn`, once a day, may end a waiting partner's patience (`Sim.part`) or let a hidden letter come out. A birth is a real new person (`Sim.newborn`).
6. That news goes `Meta.emit('home')` → `Story.on` → a letter → `Life.arrived` (you know, they do not) → your answer, `Story.choose` → `Life.answer`: tell, hide, or a visit home (`busy: 'visit'`). No room in the queue: `Life.direct`, they hear it themselves.
7. The child of a fallen champion: `Champs.call` asks `Life.heir` first; `enlist` calls `Life.arrive`, which gives them their reason, and the parent's weapon if it is still there and nobody wears it.

## Staff
1. `scr-sanctum` (Staff button) lists `Meta.posts()`. Appoint shows everyone free, best first by `Meta.postPower`.
2. `Meta.appoint(post, id)` takes the person out of the party, marks them busy and stores them in `S.g.staff`.
3. `Meta.effect` adds each holder's bonus next to the buildings, so every rule that reads an effect gets it.
4. `Champs.remove` (death, release, offering) empties the post and the place in the arena.

## The arena
1. The Training Yard's sheet (`scr-sanctum:arena`) shows each place, the lesson and how far they are (`Champs.lesson`). "Send somebody in" and "Find a partner" open `arenaPicker` → `Champs.enterArena` or `Champs.spar`.
2. `Meta.rest` (every second, and once for the time away) gives everybody inside the yard's XP and calls `Champs.trainArena`, which raises the one lesson up to its limit.
3. "Take out", a bed in the infirmary, a visit home, a post or leaving the Sanctum all go through `Champs.leaveArena`, which frees the partner too.

## Sending people home
1. Champions page → `scr-champs:homeward` ticks people, shows who waits for them and what they wear, asks again if somebody does not want to go → `Champs.releaseAll`. Two steps: "Next: check these N" only opens the preview, "Send N home" there sends them. Closing the preview sends nobody and says so. The champion page and letters send one → `Champs.release`.
2. Both end in `Champs.sendHome`: everybody is removed (gear stays), goes back to Earth (`Sim.comeHome`), and the first five of the day bring Grace and loyalty. One `release` event for all of them → `Story.on` → one letter, and `Meta` counts them for goals.

## Undercroft
`scr-under` → `Under.start` builds the map → `Under.enter` gives an event or a battle (its smite and hazards scale off `Balance.underBlow`, not the Stair's foes) → `UI.go('battle', {battle, done})` → `Under.settleFight` → `Under.pick` a boon → next room → `Under.finish` pays. The party may climb the Stair in between: `Under.ended` ends the descent when nobody who could go on is left, and `finish` pays nothing when all of them are dead. `Champs.kill` takes a fallen legend out of the run.

## Earth
`Sim.step` runs daily life through the `due` list (who needs a decision now), then `social`, `charLife` and `battleStep`. `earth.js` handles the camera, taps and miracles, and `draw.js` paints. `Meta.breachClock` warns, then calls `Sim.breach`.

## Starting over
From floor 30, `scr-goals` → `Meta.genesis` returns a new world that keeps echoes and perks → `UI.adopt` saves it and reloads the page.

## Checks
- Rules: `node tests/<name>.test.js` for `sim`, `story`, `champs`, `feel`, `life`, `arena`, `meta`, `under`.
- Screens: `node tools/play.js tools/<driver>.js [WxH]` runs the page in a hidden browser. Pictures go to `tools/out/`.
- Floors: `node tools/playtest.js [quick | floors] [WxH]` starts up to 4 `play.js` browsers, each with a share of the floors. Per floor: `rig` (world and party) → floor page → Climb → `WATCH` checks every `Arena.step` and `Arena.settle` → result → next floor. It ends with a list of bugs. `--selftest` proves it notices faults.
- Balance: `node tools/balance.js` plays from a new game and prints a table per floor.
