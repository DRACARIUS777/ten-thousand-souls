# Ten Thousand Souls: design and contracts

An indie browser game. You are the god of a small Earth with 10,000 real, simulated people. A tower, **the Stair**, has grown through the sky. To climb it you **Call** ordinary people out of their lives. They have names, jobs, spouses and children. When they fall on the Stair they are gone for good, and their family on Earth mourns them. The hook: *every card you pull is somebody.*

Tone: warm, dry, a little cruel, never edgy. Everything is original: no names, characters or text from existing works.

## 1. The loop
- **Moment (1-3 min):** climb a floor. Auto-battle you steer with god powers. Someone goes down; do you spend your last energy to save them?
- **Session (15-30 min):** spend rewards on calls, levels, gear and Sanctum buildings; answer a letter; look in on Earth; reach the next boss.
- **Day:** idle rewards, expeditions, three daily decrees, a Titan attempt.
- **Weeks:** 100 floors in 10 acts, then endless; Genesis (prestige) turns your finest champion into a Legend of the next world.

**Retention rules.** Pull people back with curiosity, attachment and visible next goals. Never punish absence: no streak loss, no expiring rewards, nobody dies while the player is away, no real money, no pretend scarcity. Odds and pity are always shown.

## 2. Systems and numbers
**Currencies** (`S.g.res`): `faith` (main; from believers, floors), `essence` (levels, promotion), `ore` (forge), `sigil` (rare; calls one chosen person by name), `echo` (from the dead and Genesis; permanent perks). Stardust stays `S.dust` (Legend pulls).

**The Call** (faith, 100 each, 900 for ten): takes a random living adult aged 18-55 from Earth. Stars: 1★ 62%, 2★ 28%, 3★ 8.5%, 4★ 1.5%. 3★ or better within 10, 4★ within 50. **Legends** banner (stardust, 100 each): the existing `Sim.pull` roster of 24.

**Staff.** Twelve posts in the Sanctum (`MetaData.POSTS`), one person each. `S.g.staff = { post: championId }`, and the holder has `busy: 'post'`, so they cannot climb, train or run errands. Whoever is in the arena has `busy: 'arena'` and cannot do any of it either. Effect = `v` x (1 + 0.2 per extra star) x 1.5 if the post suits them (old job, or the talent in their seed). A post needs its building. Every building has exactly one post, and the building's sheet can fill it.

**Champions.** Stars 1-7. Level cap = star x 10. Potential (max star, shown as a grade F to S with the most power they can reach) is known from the pull. Promotion at level cap: essence + faith, needs potential > star; costs in `Champs.promoteCost`. A Named Trial (win any floor within 2 of your best with them in the party) raises potential by 1, once each.
- 12 classes: `warden` (tank), `blade` (melee), `lancer` (reach, pierces), `hunter` (ranged), `ember` (area magic), `shade` (assassin), `mender` (healer), `oracle` (buffs, slows), `brawler` (fists, heals from own blows), `digger` (tough, softens armour), `trapper` (nets, slows), `piper` (ranged, feeds energy to whoever has least). `row` in `CLASSES` says where each stands. A person's Earth job weights their class (doctor → mender, police officer → warden...).
- One soul in about three has a **gift** for fighting (`HeroData.GIFTS`, from the seed, `Champs.gift`): born fighter, heavy hands, thick skin, quick, sharp eyes or light feet, whatever their job was. Shown on their page.
- Two of the learnable skills of each class are only for that class (`cls` on an `any` skill); the rest anyone can learn.
- Each has 1 class skill, 1 ultimate at 5★ and up to 3 others: one on reaching 3★, one after 10 wins, one after 30 (only wins within 5 floors of the best count). Each extra active skill brings 60% more energy, or it would only crowd out the class skill.
- **Training.** Every floor raises hp/atk/def/crit by what they did there, up to a limit per level (`Balance.train`). One in three is **adept** (`HeroData.ADEPT`, from the seed): that stat trains faster and further, or skills come in half the wins. `Balance.champ` means somebody with half the training for their level.
- **Practice in the yard.** `Champs.drives(c)` (ambitious or brave, not lazy; or staying) train by themselves in `Meta.rest` through `Champs.trainAlone`, online and offline, up to half the training limit.
- **The arena.** Part of the Training Yard; `Champs.places()` of them (effect `arena`: 1, and one more at levels 4, 7 and 10). `enterArena(id, lesson?)` takes them off their post and out of the party. `c.lesson` is a key of `HeroData.LESSONS` (hp, atk, def, crit, sense). `Meta.rest` calls `trainArena`: `train.arena.pace` times as fast as practice alone, to the same limit. `sense` is battle experience, up to half of `Balance.exp.need`, or 0.8 with a partner (`spar(id, veteran)`, who has `c.spar` = the pupil's id and takes no place), who also passes on part of `knows`. Nobody becomes a Veteran there. They still get the yard's XP. `leaveArena` at any time; anything else that takes a person away calls it too.
- **Battle experience.** `Champs.fought(c)` grows only by floors on the Stair (`Champs.practise`). Below what the level asks (`Balance.exp.need`) they are weaker (`Champs.green`, inside `Champs.stats`). Ranks (`HeroData.RANKS`: Untried, Blooded, Seasoned, Veteran, Master) make their own moves stronger and teach tactics in `arena.js`; `Champs.known(c, enemy)` is the extra damage against enemies they have met.
- **Nowhere else to be.** `c.from.stays` is '' or a key of `HeroData.STAYS`, fixed at the Call: `nowhere` for everybody with no partner, no living child and no living parent, and only for them. `Champs.call` passes over `Balance.call.passes` of them, never over a child of the fallen, so about 1 in 20 arrive like that. The other keys belong to people Called before 2027 and still count. From floor 10 (`Balance.train.stayFloor`) their training limit doubles and they practise `stayPace` times as fast. `Champs.release` still works on them, at a price; screens ask first.
- **The secret heart.** `Meta.heart()` (-1 cruel to 1 kind) comes from `G.stats` and the roster through `MetaData.HEART`; from floor 20 it tilts `Meta.fortune` (a win sometimes pays more) and `Meta.grudge` (a boss is sometimes stronger, and pays more). Never show, name or hint at it in the game, not even at the end.
- 12 Earth traits matter in battle (brave, anxious, loyal...).
- **Morale** 0-100: falls with deaths, wounds, overuse; rises with rest, tavern, victories, letters answered. Under 25 they may refuse to go. **Loyalty** 0-100: how they feel about you. Low loyalty can mean panic in battle.
- **Bonds**: champions who fight together grow close (0-100): stat bonus when together, rage and grief when one dies.
- **Offering**: dissolve a champion into another for XP and a chance at a skill. Powerful, and everybody remembers: loyalty drops, Dread rises. **Release**: send them home to their family instead: Grace rises, a letter arrives later. Several at once with `Champs.releaseAll(ids)`, which skips the party, legends, whoever is away and whoever is marked `keep`. Only the first `Balance.homeDay` people a day count for Grace and loyalty (`g.homes = {day, n}`); the price for sending somebody who does not want to go is always paid.
- **Death is permanent** for souls. They go to the Memorial with their story. Legends never die; they are away for 6 hours.

**Combat.** Real time, field 1000 x 420 units, 10 ticks per second, fully deterministic from a seed. Party of 3 (4 from floor 5, 5 from floor 10). At 0 HP a soul is **down** and bleeding for 12 s: a mender's touch, or the god power Refuse Death, saves them; victory saves everyone still bleeding (wounded for a time); defeat or time running out kills. Withdrawing saves everyone standing and every downed champion with a 60% chance each. Objectives: `slay`, `hold` (survive), `guard` (protect a lantern), `escort` (a cart), `boss`.

**God powers in battle** (energy 0-100, +2/s, more from kills): Smite 25, Mend 30, Ward 25, Slow Time 40, Inspire 35, Refuse Death 50. Unlock over the first 12 floors.

**The Stair.** 10 acts of 10 floors: 1 Drowned Orchard, 2 Clockwork Market, 3 Salt Cathedral, 4 Hive of Lanterns, 5 Glass Desert, 6 Library of Teeth, 7 Upside-Down City, 8 Winter That Stayed, 9 Garden of Other Gods, 10 The Landing. Every 5th floor is an elite, every 10th a boss with its own mechanic. Floors 101+ repeat acts with rising modifiers. Truth of the story: each boss was the favourite champion of a god who gave up. Ledger, a tired celestial clerk, is your guide.

**Earth connection.** Belief 0-100 per city makes faith. Miracles and Grace raise it with love; disasters raise it with fear (Dread). **Alignment** -100 Dread to +100 Grace unlocks different perks, letters and looks; both are playable. **Breaches**: every 25 real minutes of open play a rift opens over a city; Legends on Earth and powered citizens fight it. Clearing floors delays breaches. **Commandments**: up to 3 active world laws with a gain and a price.

**Sanctum** (levels 1-10): `circle` (call discounts, better odds at 5 and 10), `barracks` (4 beds/level), `houses` (6 beds/level; everybody starts with 12 beds on top), `kitchen` (morale), `storehouse` (ore and essence), `yard` (idle XP), `infirmary` (wound time), `forge`, `tavern` (morale, bonds), `library` (skills, reroll), `memorial` (echo), `altar` (offline faith cap 8 h + 1 h/level). Upgrades cost faith + ore and finish at once. `Champs.where(c, now)` says at which building somebody is and what they do there; the island draws up to three people at each, the rest as a number, and the People sheet lists everybody.

**Gear**: weapon, armor, charm. Rarity 0-4, level 0-15, 1-4 affixes, named uniques from bosses. **Expeditions**: 1-3 champions for 1/4/8 real hours, safe, bring materials and little stories.

**Goals**: guided main quests (always one visible "Next" goal), 3 daily decrees + chest, 60+ achievements, codex, weekly **Titan** (score by damage; no deaths), 28 welcome gifts that wait for you.

**Genesis** (from floor 30): new Earth; keep echo perks, codex, achievements, relics, and choose one champion to become a Legend of the next world.

## 3. Architecture
Plain scripts, no build, no dependencies, no network except Google Fonts. Works from `file://` and under a strict sandbox: **no alert/confirm/prompt, no downloads, no external media** (all art is canvas/SVG/CSS code, all sound WebAudio synthesis).

Every file defines one global const with an IIFE and ends with `globalThis.X = X; if (typeof module !== 'undefined') module.exports = X;`. **Never resolve another module at load time.** Reach others inside functions, at call time (`const M = () => globalThis.Meta;`), because load order varies and `require` does not exist in the browser. Only tests use `require`, loading files in index.html order. Every `scr-*.js` is wrapped in a block `{ ... }`: duplicate top-level names kill a whole file.

| File | Global | Layer | Owner |
|---|---|---|---|
| src/sim.js, src/land.js | Sim, LAND | Earth engine (exists) | G |
| src/balance.js (all numbers and curves: use it, never invent your own; suggest changes in your report) | Balance | engine | lead |
| src/data-heroes.js, src/champs.js | HeroData, Champs | engine | A |
| src/feel.js (feelings, sickness, the infirmary's beds) | Feel | engine | A |
| src/life.js, src/data-life.js (scars, feuds, promises, changed characters, news from home, children of the fallen) | Life, LifeData | engine | A |
| src/data-tower.js, src/arena.js | TowerData, Arena | engine | B |
| src/data-meta.js, src/meta.js | MetaData, Meta | engine | C |
| src/data-story.js, src/story.js | StoryData, Story | engine | G |
| src/art.js, src/audio.js | Art, Sound | view | D |
| src/ui.js, css/base.css, index.html, src/main.js (main loop, clock, saving, start-up) | UI | view | E |
| src/scr-sanctum.js, src/scr-champs.js, src/scr-summon.js, css/screens.css | - | view | E |
| src/scr-stair.js, src/arena-view.js | ArenaView | view | F |
| src/scr-goals.js (decrees, achievements, codex, titan, genesis), css/stair.css | - | view | F |
| src/draw.js, src/earth.js, src/scr-letters.js, css/earth.css | Draw | view | G |

**Only edit files you own.** If you need something from another module, code to this contract and note any gap in your report. Each stylesheet prefixes its own class names (`st-` stair, `ea-` earth, `sc-` screens). Only the lead edits decision.md, flow.md and docs/. Load order in index.html: balance, land, sim, data-*, champs, arena, story, meta, art, audio, ui, draw, earth, arena-view, scr-*, main (data-under after data-story, under after meta).

### Two clocks
Earth time (`S.t`, minutes) runs at the speed the player picks: Pause, 1 min/s, 10 min/s, 1 h/s. The 6 h/s and 1 day/s buttons are gone, and `Sim.step` no longer pays stardust. **Anything that pays, costs or threatens uses real play time, floors or battles, never `S.t`**: faith, breaches, letters, expeditions, wounds. Kind miracles cost faith (`Balance.miracle`); belief gained by miracles is capped per city per real hour.

### Away from Earth
A Called person has `p.away = 1`. They are still alive and count in `S.alive`, and they keep ageing, but cannot die of age, illness or accident. They are skipped by `decide`, `daily`, `social`, `canPair`, `someone`, `scare`, adoption, city events, drawing, tapping, and "find" buttons (search shows them as "Called to the Stair"). Births, weddings and break-ups skip couples where one is away. If a child has no parent left on Earth, reuse the take-in code from `die`. A Legend is either on Earth or in the Stair party, never both: deploying removes them from the party, and joining the party recalls them.

### Saving
`UI.save()` runs every 30 s, when the page is hidden, after every call or purchase, and **immediately after `Arena.settle`**, so a reload cannot undo a death. A battle in progress is not saved; reloading mid-battle counts as a withdrawal with nobody lost.

### The first ten minutes (E owns the flow, G the words)
Ledger's opening scene (about 6 lines, skippable) → a free call of three people who have families, shown one by one with who they leave behind → floor 1 → level up → floor 2 → first letter, from a spouse or child → build the forge → a free ten-call when floor 5 is cleared. New screens unlock as they become useful: Stair and Champions at once, Sanctum after floor 1, Letters after floor 2, Goals after floor 3, Summon after floor 1. Old saves get the same opening on their existing Earth.

### State
Everything saved lives in `Sim.S` (JSON-safe, saved to IndexedDB). The new game state is `S.g`, created by `Meta.fresh(now)`; `Meta.attach(S, now)` adds it to an old save that lacks it. Real time always enters as a `now` (ms) argument; engine code never calls Date.now() or Math.random(). Randomness: `Sim.rand()` (0-1, saved seed) outside battle; Arena has its own seeded generator.

```
S.g = {
  v:1, born:now, seen:now,              // seen = last time the game was open
  res:{faith,essence,ore,sigil,echo},
  align:0, belief:[24 numbers 0-100], laws:[lawId], breach:{left:<real ms of play until the next>, count:0},
  champs:{ [id]:Champion }, order:[ids], nextId:1, dead:[Champion (trimmed)...],
  party:[ids], formation:{[id]:0|1|2}, // 0 front, 1 middle, 2 back
  gear:{ [gid]:Gear }, nextGear:1,
  floor:{best:0, stars:{[n]:0-3}, tries:{[n]:k}}, 
  build:{circle:1,barracks:1,houses:1,kitchen:1,storehouse:1,yard:1,infirmary:1,forge:0,tavern:0,library:0,memorial:1,altar:1},
  pity:{three:0,four:0}, calls:0,
  exped:[{id,kind,champs:[ids],start,end}],
  quests:{main:0, daily:{day:'YYYY-MM-DD', list:[{id,have,need,done,claimed}], chest:false}, ach:{[id]:{have,claimed}}, gifts:{last:'YYYY-MM-DD',n:0}},
  titan:{week:'YYYY-Www', best:0, tries:0, claimed:[]},
  letters:[Letter], story:{flags:{}, seen:{}}, codex:{enemies:{},legends:{},places:{}},
  perks:{[perkId]:level}, relics:[relicId], genesis:0, ascended:[LegendRecord],
  stats:{floors:0,kills:0,deaths:0,saved:0,calls:0,offered:0,released:0,damage:0,playMs:0},
  tick:now, set:{sfx:0.7,music:0.4,shake:true,speed:1,auto:false}
}
Champion = { id, kind:'soul'|'legend', pid, key, name, cls, star, pot, lvl, xp, seed, traits:[2], skills:[skillId], train:{hp,atk,def,crit} (% gained; missing in old saves, use `Champs.trained(c)`), wins, taught (skills learned in battle),
  fought (battle experience; missing in old saves, use `Champs.fought(c)`), knows:{[enemyId]: fights against that kind},
  morale, loyalty, bonds:{[id]:0-100}, gear:{weapon:gid|null,armor,charm}, wound:0|ts, away:0|ts, busy:null|'exped'|'post'|'bed'|'visit'|'arena', lesson, spar (arena only), keep:true|missing,
  feel:null|{k,until,why,missed}, sick:0|ts (well again at), immune:ts, bed (infirmary speed), climbed (floors today): all of src/feel.js, missing in old saves,
  scars:[{k,vs,wins,floor}], vow:null|{k,of,left,n|vs|pid|cid}, kept:0-2, guilt:null|{of}, did:{counters}, turned:[{from,to}], news:[hidden from them], fam, baby, mourned, heir, back (from a visit): all of src/life.js, missing in old saves,
  trial:false, kills:0, climbs:0, joined:now, look:{skin,hair,sex}, from:{city,job,age,stays}, log:[[now,text]], died:null|{now,floor,how} }
Gear = { id, slot:'weapon'|'armor'|'charm', base, name, rar:0-4, lvl:0, affix:[{k,v}], unique:null|id, who:null|champId, lock:false }
Letter = { id, from:{name,pid,cid}, title, body, choices:[{label,fx}], at:now, read:false, chosen:null }
```

### Event bus (in ui.js for the page, and a plain list for engines)
Engine modules push facts with `Meta.emit(type, data)`; Meta updates quests, achievements, codex and stats, then calls every function in `Meta.listeners`. Types: `call {ids}`, `levelup {id,lvl}`, `promote {id,star}`, `death {id,name,floor}`, `saved {id}`, `floor {n,win,first,stars}`, `kill {enemy,n}`, `offer`, `release {id,n,unwilling}` (n people at once, id is the one who writes), `gear {gid,rar}`, `forge`, `build {k,lvl}`, `exped`, `legend {key}`, `miracle {act}`, `event {kind,city}`, `breach {city,win}`, `letter {id}`, `bond {a,b}`, `titan {score}`, `law`, `genesis`. A, B, G call `emit` through `globalThis.Meta?.emit(...)`.

### Champs (A)
`call(n, now)` → null if poor/full, else `[{id, star, isNew}]` (marks the person away with `Sim.leave(pid)`); `callNamed(pid, now)` (1 sigil); `addLegend(key, now)` (idempotent; legends owned in `S.roster` become champions with star from rarity: 3,4,5,6); `get(id)`, `list(filter?)`, `cap()`; `stats(id)` → `{hp,atk,def,spd,crit,critDmg,range,haste,power}` including level, star, gear, bonds with current party, morale, facilities, perks; `power(id)`, `partyPower()`; `xpNeed(lvl)`, `giveXp(id, n)`, `feed(id, essence)`; `promoteCost(id)`, `canPromote(id)` → `''` or reason, `promote(id)`; `offer(targetId, foodIds, now)` → `{xp, skill}`; `release(id, now)`, `releaseAll(ids, now)` → how many went; `kill(id, floor, how, now)` (→ dead list, `Sim.fallen(pid, how)`, morale/bond effects, echo); `wound(id, ms, now)`; `morale(id, d)`, `loyal(id, d)`, `bond(a, b, d)`; `equip(id, gid)`, `unequip(id, slot)`, `makeGear(slot, rar, floor, unique?)` → gid, `upgradeGear(gid)` → `{ok, cost}`, `salvage(gids)`, `gearStats(it)` → every bonus of a piece as fights count it (the screens show these); `setParty(ids)`, `partyMax()`, `autoParty()`, `ready(id, now)` → `''` or reason; `fighter(id)` → Arena unit input; `line(id, moment)` → a short spoken line (moments: idle, tap, sortie, win, lowhp, down, saved, allydeath, promote, call, refuse, offerwitness). `HeroData = {CLASSES, SKILLS, TRAITS, JOB_CLASS, GEAR, AFFIX, UNIQUES, LINES}`; CLASSES[c] = `{name, blurb, hp, atk, def, spd, range, haste, color}`; SKILLS[id] = `{name, cls|null, kind:'class'|'any'|'ult', energy, text, fx:{type,...}}`.

### Arena (B)
`floorInfo(n)` → `{n, act, name, kind, objective, waves, power, enemies:[ids], boss|null, mods:[...], rewards:{faith,essence,ore,dust,gear}, intro}` deterministic per n. `make({floor|titan, party:[fighter], seed, powers:[ids], perks})` → battle `b`; `step(b)` one 0.1 s tick; `cast(b, power, x, y)` → bool; `withdraw(b)`; `auto(b, on)` simple AI that uses powers; `done(b)` → null or `{win, stars, time, downed:[ids], dead:[ids], saved:[ids], kills:{enemy:n}, damage, withdrew}`; `settle(b, now)` applies the result once to S.g (rewards ×perks, XP, bonds, wounds, `Champs.kill`, floor progress, emits) → `{rewards, levels:[{id,from,to}], loot:[gid], first, lines:[]}`.
```
b = { t, tick, seed, floor, info, energy, powers:[{id,cd}], units:[Unit], shots:[{x,y,tx,ty,kind,side,life,max}], zones:[{x,y,r,kind,life,max}], wave, waves, timeLeft|null, prop:null|{kind:'lantern'|'cart',x,y,hp,max}, ev:[Event], over }
Unit = { uid, side:'us'|'them', id, name, cls|enemy, legend:key|null, look, star, x, y, face:1|-1, hp, max, shield, energy, state:'idle'|'walk'|'attack'|'cast'|'down'|'dead'|'gone', st (ticks in state), bleed (ticks left), buffs:[{k,left}], boss:bool, scale, stats } Boosts with the same `k` from the same person do not add up: the strongest counts and a weaker one waits behind it (`addBuff`, `buff`). Boosts from different people add up.
Event (cleared each step) = { k:'hit'|'crit'|'heal'|'down'|'rise'|'dead'|'cast'|'power'|'wave'|'boss'|'say'|'miss'|'shield'|'burst'|'end', uid, by, n, x, y, id, text, who }
```
Fighter input = `{id,name,cls,legend,look,star,lvl,stats,skills,traits,row,morale,loyalty,bonds}`. TowerData = `{ACTS:[{id,name,palette:{sky,far,mid,ground,accent,ink},blurb,enemies,elite,boss}], ENEMIES:{id:{name,act,role,hp,atk,def,spd,range,size,skills,text}}, BOSSES, MODS, POWERS:{id:{name,cost,cd,floor,text,target:'point'|'all'|'downed'}}}`.

### Meta (C)
`fresh, attach, emit, listeners, can(cost), pay(cost), gain(res)` (cost = `{faith,essence,ore,sigil,echo,dust}`), `belief(city,d)`, `align(d)`, `faithRate()` per real minute, `tick(now, minutes)` (called about once a second while open), `offline(now)` → `{ms, faith, xp:[...], exped:[...], news:[...]}` applied once; `buildCost(k)`, `canBuild(k)`, `build(k)`, `effect(name)` (one lookup for every bonus: `callDiscount, rosterCap, yardXp, arena, woundTime, forgeMax, moraleRest, echoGain, offlineHours, faithMul, xpMul, atkMul, hpMul, ...` from buildings, perks, laws, alignment, relics); `expedKinds()`, `sendExped(kind, ids, now)`, `claimExped(i, now)`; quests: `nextGoal()` → `{title, text, have, need, reward, go:<screen>}`, `claimMain()`, `daily(now)`, `claimDaily(i)`, `claimChest()`, `achievements()`, `claimAch(id)`, `gift(now)`, `claimGift(now)`; `titan(now)`, `titanScore(score, now)`, `claimTitan(i)`; `laws()`, `setLaw(id,on)`; `perkList()`, `buyPerk(id)`; `canGenesis()`, `genesis(championId, now, seed)`; `badges(now)` → `{sanctum:n, champs:n, summon:n, stair:n, goals:n, letters:n}` counts of things worth attention. MetaData holds the tables.

### Sim additions (G)
`Sim.rand()`; `Sim.leave(pid)` / `Sim.comeHome(pid)` (see Away from Earth; family notes it in their diaries); `Sim.fallen(pid, how)` (dies away from Earth; family mourns with specific diary lines); `Sim.candidates()` random eligible adult; breach battles with 6 beast types; `p.away` flag in state. `Story.tick(now)`, `Story.choose(letterId, i, now)`, `Story.scene(id)` → `[{who, text, mood}]`, `Story.onFloor(n, win)` → scene id or null.

### Art and Sound (D)
`Art.soul(g, look, cls, star, x, y, size, pose)` feet at x,y; pose `{state:'idle'|'walk'|'attack'|'cast'|'down', t, face, hurt}`; `Art.legend(...)` wraps `Draw.hero` style with the same poses; `Art.enemy(g, enemyId, x, y, size, pose)`; `Art.portrait(canvas, champ)` bust with class outfit, star frame, expression by morale; `Art.backdrop(g, act, W, H, t)` layered parallax scene; `Art.building(g, key, lvl, x, y, size, t)`; `Art.sanctum(g, S.g.build, W, H, t)` plus `Art.sanctumSpots(W,H)` → `{key:{x,y,w,h}}`; `Art.fx(g, kind, x, y, k)` (k 0-1) kinds: slash, arrow, fire, ice, heal, smite, ward, burst, blood, levelup, soul; `Art.icon(name)` → inline SVG string (currencies, slots, classes, stats, nav); `Art.gear(canvas, gear)`; `Art.ledger(canvas, mood)`. `Sound.init()` on first gesture, `Sound.play(name, {pitch,vol})`, `Sound.music(track)` tracks: earth, sanctum, battle, boss, summon, memorial; `Sound.volume(sfx, music)`.

### UI kit (E)
`UI.screen(name, {title, icon, mount(el, args), tick(dt, now), refresh(), leave(), state()})` (`state` = args that bring the same view back); `UI.go(name, args, how)` (`how`: 'top' forgets the way here, 'swap' replaces the current place); `UI.back()`; `UI.on(action, fn(el, ev))` for `data-do="action"` buttons with `data-*`; `UI.modal({title, html, cls, onClose, wide})` → `{el, close}`; `UI.toast(text, {label, act, icon})`; `UI.confirm({title, text, yes, danger})` → Promise<bool>; `UI.esc(s)`; `UI.num(n)` (1.2k); `UI.stars(n, max)`; `UI.champCard(champ, {do, sel, small})` html; `UI.paint(root)` draws every `canvas[data-art]` (values `champ:<id>`, `legend:<key>`, `enemy:<id>`, `gear:<gid>`, `ledger:<mood>`, `building:<key>`); `UI.scene(lines)` → Promise (visual-novel dialogue box, tap to advance, skip button); `UI.reward(res, title)` celebratory popup; `UI.fly(fromEl, res)` coins flying to the HUD; `UI.save()`; `UI.earthOn` (the main loop steps Earth when true; Earth pauses during battle). Screens: `earth, sanctum, stair, battle, champs, champ, summon, goals, letters`.
CSS classes everybody uses: `.btn .btn.go .btn.ghost .btn.sm .panel .row .col .grid .card .r0-.r4 .tag .bar>i .num .dim .h1 .h2 .h3 .badge .tabs .list .item .empty`. Tokens: `--bg --ink --soft --line --dim --red --sun --sea --leaf --plum --r0..--r4 --star`. Star colours: 1 grey, 2 green, 3 blue, 4 violet, 5 orange, 6 red, 7 gold.

### Look
A paper theatre: everything is cut from paper and lies on something else. A piece is told from the next by its soft shadow and a light cut edge, **never by an outline**. People are puppets pinned at the shoulder and hip with brass. Edges are cut by hand: circles have a few straight snips, boxes are a little crooked, always in the same way so nothing shivers. Primitives in `art.js` (`paint`, `disc`, `box`, `line`, `poly`) do this by themselves; `grain` puts the fibres in. A shape without a fill is the only drawn line.
The page is the stage: dark teal (`--stage`) with pale words, sheets of pale sage paper on it with dark plum words (`#2a2233`). A surface sets `--ink`, `--dim`, `--soft`, `--bad`, `--good` for all that lies on it (`base.css`, first rules), so never write a text colour by hand; a new sheet joins that list. Madder red `#b8392b` is the curtain (top bar) and the main action, mustard `#e3a72f` is what is chosen or waiting for you. Buttons take their paper from `--f`. Londrina Solid for titles, Alegreya Sans for text. One theme, no dark/light pair. Not dark navy with neon, no gradients on text, no emoji, no tracked-out capitals. Nothing under 14px, 44px touch targets, works at 375x812, 720x800 and 1280x800, keyboard reachable, `prefers-reduced-motion` respected.

### Getting around
- Every place has **Back** in the top bar with the name of where it leads. It restores the tab, the open sheet and the scroll position. The nav bar is a fresh start and empties that trail. Back never leads to the place you are in. A Sanctum sheet reached from another place has the same button inside it.
- Nothing opens by itself except the opening, a result and what you tapped. That includes the scenes and lessons of the Stair. What Ledger has to say waits under **Notes**; goals and errands are paid with coins and a line of text, not a box to close. "While you were away" opens when the game is opened; after a tab that slept it is a note.
- What you do to a person is done on that person's page (join, leave, job, talk) and leaves you there.

### Working rules for every module
- Dense but readable code in the existing style (see src/sim.js). Comment only what is not obvious. No comment or text may mention who or what wrote the code.
- Panels re-render only when their data changes; never rebuild buttons on a timer (it eats clicks and focus). Update text nodes instead.
- Names and text shown as HTML go through `UI.esc`.
- Each engine file gets `tests/<name>.test.js` (assert, no framework, under 30 s, exits non-zero on failure). Stub missing modules inside the test. View files get a `tools/try-<name>.js` driver for `node tools/play.js`, which takes screenshots you then look at.

## 4. Conventions settled while building
**Shell.** `mount(el,args)` gets a fresh `div.screen.s-<name>` (fills the area, scrolls, no padding). `tick(dt seconds, Date.now())` runs every frame. `refresh()` runs at most 4/s after Meta events (never on `battle`) or on `UI.refresh()`. `UI.earthOn` returns to true on every `UI.go`; battle sets it false in mount. `UI.frac` is the fraction of the current Earth minute (`S.t + UI.frac`). Earth speed is `S.g.set.speed` (0, 1, 10, 60). `UI.on(action,(button,event))`; ids starting `ui-` are taken. `UI.modal` returns `{el:<dialog>, close}`, content in `.body`. `UI.scene([{who,text,mood,art}])`. `UI.reward` and `UI.fly` only animate: the engine grants. Extra classes: `.btn.big .btn.danger .card.champ .s1-.s7 .sr .field .check`, `--on` = ink on bright fills. Unlocks by best floor: sanctum, summon 1; letters 2; goals 3. `Opening.start()` is called once for a new game.
**Meta.** `Meta.tick(now, real minutes since the last tick)`; gaps over 5 minutes go to `Meta.offline`.
**Champions.** fx: mult = x atk, dot = total; atk/def/spd/haste v = fraction, crit flat. Trait stats and passive uniques are inside `stats()`. `Champs.trial(ids, floor)` on a win before `floor.best` changes. `Champs.kill(id,floor,how,now,tried)`. `Champs.feed` → `{spent,levels}`. `from.city` is a city index. Top gear level `Meta.effect('forgeMax')`, 0 means 15.

## 5. The Undercroft (roguelike side mode; opens at floor 8)
Under the Stair is what fell off it. A **descent** is a run of 9 rooms, 10-15 minutes, different every time. Party health carries over between rooms. Champions who fall down here wake at the door, wounded: **nobody dies in the Undercroft**. Whoever dies on the Stair during a descent, or is a legend and falls there, is gone from it; if all of them are, it ends and its loot is lost. It costs nothing to enter; full rewards for the first 3 finished descents a day, 40% after that (shown plainly).
- Map: a small branching graph, 2-3 choices per step. Room kinds: `fight`, `elite` (better boon), `story` (text event with choices and consequences), `rest` (heal 35% or remove a curse), `forge` (gear), `shrine` (a curse for a strong boon), `boss` last.
- After each fight pick 1 of 3 **boons** from 5 dead gods, each with a theme and a voice: Oru (fire and haste), Mell (mercy, healing, shields), Vint (gold, luck, gambles), The Quiet One (crits, shadows, low hp), Hask (thorns, stubborn defence). 12 boons each, 3 tiers, plus 10 duo boons that need two gods. They must combine into obviously broken builds: that is the fun.
- Depth: finishing raises the player's depth (0-20), each adding one named hardship and better rewards. First clear of each depth pays stardust.

Files: `src/data-under.js` (UnderData), `src/under.js` (Under), test (owner B); `src/scr-under.js` screen 'under', css/under.css prefix `un-` (owner G).
```
S.g.under = { depth:0, best:0, day:'YYYY-MM-DD', done:0, met:{[boonId]:1}, run:null|Run }
Run = { seed, depth, step, map:[[Node]], at:nodeId|null, party:[champIds], hp:{[id]:0-1}, boons:[{id,tier}], curses:[id], loot:{faith,essence,ore}, offer:null|[{id,tier}], event:null|{id}, fights:n, over:null|'win'|'loss' }
Node = { id, step, kind, links:[nodeId], label }
```
`Under.open()` '' or reason; `start(ids, now)`; `choices()` → nodes reachable; `enter(nodeId, now)` → `{kind, battle?, event?, text?}`; `fight()` → an Arena battle with boons applied through `make({custom:{enemies, level, objective, act}, ...})`; `settleFight(b, now)`; `pick(i)`, `reroll()` (once a run); `choose(i)` for events, rest, forge, shrine → `{text, gained}`; `leave(now)` keeps the loot found so far; `finish(now)` → reward; `boonText(boon)`. Boons are data in the skill fx vocabulary plus triggers: `{on:'start'|'hit'|'crit'|'kill'|'hurt'|'down'|'tick'|'power'|'cast', chance?, every?, fx}`; Arena gains a small generic trigger list on the battle (`b.triggers`). The screen 'battle' accepts `UI.go('battle', {battle, done(result)})` for such fights: it plays the battle and calls `done(b)` instead of settling it.
