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
3. Once a second `second` calls `Meta.tick` (income, rest and practice alone through `Champs.trainAlone`, breaches, expeditions) and `Story.tick` (letters), then plays a waiting scene. A scene stays in the save (`story.waiting`) until it has been closed (`Story.heard`); the start plays what is left there.
4. Every 30 seconds outside a fight, and whenever the page is hidden, `save` writes `Sim.S`.

## A click
A button carries `data-do` and `data-id`. `ui.js` finds the handler of the open screen, which calls the rules, then the screen draws itself again. Rules never touch the page. They report with `Meta.emit`, and `UI`, `Story` and the quest counters listen.

## Calling someone
`scr-summon` → `Champs.call` → `pay` → `rollStar` (odds and guarantees) → `enlist` takes a citizen out of `Sim` → event `call` → cards.

## Climbing a floor
1. `scr-stair` picks floor and party → `UI.go('battle')` → `arena-view` → `Arena.make`. Foe strength comes from `Balance.foe`: eased (`EASE`) on the Stair only (`b.stair`); Titans and the Undercroft keep the full numbers. The floor page warns when nobody who goes is a mender (`scr-stair:noHealer`) and names the one `Champs.bestParty` would take.
2. Each frame `Arena.step` runs in fixed tenths of a second. On lantern and cart floors every second enemy goes for `b.prop` (`act`, numbers in `Balance.prop`). The view draws units (`apart` eases bodies off each other on screen only) and plays `b.events`. God powers go through `Arena.cast`.
   What experience does here: `Champs.fighter` passes `rank` and `knows` to `Arena.unit`. Rank gives stronger own moves (`runFx`), steps off marked ground (`clear`), better targets (`pickTarget`) and softer blows (`hurt`); `knows` adds damage in `hurt`. Too little experience is already in the stats (`Champs.green` in `Champs.stats`).
3. From its first moment the view notes a fight on the Stair in localStorage (`tts-battle`); the next start settles it as a retreat (`ArenaView.recover`). A fall starts the 12 second bleed and goes into the note too.
4. During the fight `hurt` and `heal` in `arena.js` count what each unit dealt, took, healed and killed. At the end `Arena.settle` pays, gives XP and bonds, turns those counts into shares of the party's total and hands them to `Champs.practise` (stat training, battle experience, the kinds of enemy they met, wins, maybe a new skill or rank; shown on the result page from `out.grown`). On a win `pays` gives the average reward (the floor page shows the same), and `settle` moves it a little up or down and asks `Meta.fortune` whether the secret heart adds something. `Arena.make` asked `Meta.grudge` whether the boss is stronger. It calls `Champs.kill` for the dead. `Sim` updates the family. The game saves at once and the note is removed.
5. The result page, then `Story.onFloor` may play a scene. Once a second `main.js:second` checks `UI.quiet` (nothing else on screen; on the result page `ArenaView.calm`) and asks `Story.lesson` whether a rule has just happened to somebody; it answers at most once a minute. `UI.tell` shows any scene and calls `Story.heard` when it is closed, which is what marks a lesson as told. The lessons before floors 2 and 6 are played by `arena-view:tale`. A dead champion's family may write later: `Champs.kill` emits `death` → `Story.on` queues it → `Story.tick` → `send`, which also stores the `about` line that `scr-letters` shows.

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
4. `Champs.remove` (death, release, offering) empties the post.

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
