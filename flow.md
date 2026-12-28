# How it runs

`index.html` loads plain scripts in order: numbers (`balance`), world (`land`, `sim`), data (`data-*`), rules (`champs`, `arena`, `story`, `meta`, `under`), picture and sound (`art`, `audio`), the shell (`ui`), screens (`earth`, `arena-view`, `scr-*`, `opening`) and last `main`.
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
4. `ArenaView.recover` settles a fight cut off by a reload.
5. After a long absence `welcome` calls `Meta.offline` and shows what happened.
6. A new game starts `Opening.start`: Ledger's scenes, then `firstThree` → `Champs.callFree(3)`. If the player says no, `Opening.owed` keeps the free three waiting on the Call and Champions screens.

## Every frame (`main.js:frame`)
1. On the Earth screen, elapsed time times the speed becomes Earth minutes: `Sim.step` once per minute.
2. `UI.tick` lets the open screen draw. Four times a second `UI.pulse` refreshes text.
3. Once a second `second` calls `Meta.tick` (income, rest and practice alone through `Champs.trainAlone`, breaches, expeditions) and `Story.tick` (letters), then plays a waiting scene.
4. Every 30 seconds outside a fight, and whenever the page is hidden, `save` writes `Sim.S`.

## A click
A button carries `data-do` and `data-id`. `ui.js` finds the handler of the open screen, which calls the rules, then the screen draws itself again. Rules never touch the page. They report with `Meta.emit`, and `UI`, `Story` and the quest counters listen.

## Calling someone
`scr-summon` → `Champs.call` → `pay` → `rollStar` (odds and guarantees) → `enlist` takes a citizen out of `Sim` → event `call` → cards.

## Climbing a floor
1. `scr-stair` picks floor and party → `UI.go('battle')` → `arena-view` → `Arena.make`.
2. Each frame `Arena.step` runs in fixed tenths of a second. The view draws units (`apart` eases bodies off each other on screen only) and plays `b.events`. God powers go through `Arena.cast`.
3. A fall starts the 12 second bleed. The view notes it in localStorage (`tts-battle`).
4. During the fight `hurt` and `heal` in `arena.js` count what each unit dealt, took, healed and killed. At the end `Arena.settle` pays, gives XP and bonds, turns those counts into shares of the party's total and hands them to `Champs.practise` (stat training, wins, maybe a new skill; shown on the result page from `out.grown`). On a win `pays` gives the average reward (the floor page shows the same), and `settle` moves it a little up or down and asks `Meta.fortune` whether the secret heart adds something. `Arena.make` asked `Meta.grudge` whether the boss is stronger. It calls `Champs.kill` for the dead. `Sim` updates the family. The game saves at once and the note is removed.
5. The result page, then `Story.onFloor` may play a scene. A dead champion's family may write later: `Champs.kill` emits `death` → `Story.on` queues it → `Story.tick` → `send`, which also stores the `about` line that `scr-letters` shows.

## Staff
1. `scr-sanctum` (Staff button) lists `Meta.posts()`. Appoint shows everyone free, best first by `Meta.postPower`.
2. `Meta.appoint(post, id)` takes the person out of the party, marks them busy and stores them in `S.g.staff`.
3. `Meta.effect` adds each holder's bonus next to the buildings, so every rule that reads an effect gets it.
4. `Champs.remove` (death, release, offering) empties the post.

## Undercroft
`scr-under` → `Under.start` builds the map → `Under.enter` gives an event or a battle (its smite and hazards scale off `Balance.underBlow`, not the Stair's foes) → `UI.go('battle', {battle, done})` → `Under.settleFight` → `Under.pick` a boon → next room → `Under.finish` pays.

## Earth
`Sim.step` runs daily life through the `due` list (who needs a decision now), then `social`, `charLife` and `battleStep`. `earth.js` handles the camera, taps and miracles, and `draw.js` paints. `Meta.breachClock` warns, then calls `Sim.breach`.

## Starting over
From floor 30, `scr-goals` → `Meta.genesis` returns a new world that keeps echoes and perks → `UI.adopt` saves it and reloads the page.

## Checks
- Rules: `node tests/<name>.test.js` for `sim`, `story`, `champs`, `arena`, `meta`, `under`.
- Screens: `node tools/play.js tools/<driver>.js [WxH]` runs the page in a hidden browser. Pictures go to `tools/out/`.
- Balance: `node tools/balance.js` plays from a new game and prints a table per floor.
