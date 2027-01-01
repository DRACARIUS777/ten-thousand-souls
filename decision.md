# Decisions

## 2026-12-27: Plain browser page, no framework or build step
Open `index.html` and it runs. Plain scripts also work straight from disk.
Rejected: a game engine or React. Neither helps with drawing 10,000 dots, and both add setup.

## 2026-12-27: Flat map with oversized cities
At true scale a person would be far smaller than a pixel. 24 real cities are drawn much larger than life, with about 417 people each.
Rejected: a 3D globe. It hides half the world and makes people harder to tap.

## 2026-12-27: The engine is separate from the screen
`sim.js` never touches the page, so `test.js` can run months of world time in seconds. All changing data is in one plain object, `S`, which makes saving simple.

## 2026-12-27: Trips are stored as start, end and times
A walk is worked out from the clock when it is drawn, instead of moving everyone every tick. This keeps 10,000 people cheap and smooth at any speed.
Rejected: updating every position each tick, which is slower and jumpy when time runs fast.

## 2026-12-27: One year of age every 10 days
With real ageing nobody would marry, have children or grow old while you watch. Births slow down or speed up to keep the population near 10,000.

## 2026-12-27: Relationship rules live in the engine
Only unrelated adults can become partners. `canPair` checks this for chance meetings and for the player's matchmaking, so no button can skip it.

## 2026-12-27: Pull odds 60 / 28 / 10 / 2 with guarantees
**Superseded by 2026-12-27 "Summoning calls real citizens" (these odds now apply only to the Legends banner).**
Epic or better within 15 pulls, Mythic within 60, and both sides in every ten-pull so a battle is always possible. Stardust is only earned by playing. All characters are original.
Rejected: pure chance, because long unlucky streaks feel broken.

## 2026-12-27: Losing a battle never deletes a character
**Superseded in part by 2026-12-27 "Champions die for good". Still true for the 24 legends.**
The loser is away for one to two days. Rampages nobody stops end after 150 minutes, so one villain cannot empty the planet.

## 2026-12-27: Saves go in IndexedDB
10,000 people are too big for localStorage. The save stays in one browser and does not sync between devices.

## 2026-12-27: Left out on purpose
**Superseded in part by 2026-12-27 "Sound and pictures are made in code". Multiplayer and free-text chat are still left out.**
Sound, multiplayer, a detailed economy and free-text chat. Replies are built from each person's real situation and diary.

## 2026-12-27: A separate list of who is due next
`due` holds one number per person: the minute they next need a decision. Checking it is much faster than opening 2,000 full person records every minute. It is rebuilt from `S` on load, and `wake` is the only function that may change a person's `until`, so the two always agree.
Rejected: checking every person directly, which took about twice as long.

## 2026-12-27: From a toy world to a game, "Ten Thousand Souls"
The living Earth stays, and becomes the place your champions come from. You are its god: you call ordinary people to climb a tower called the Stair, and you live with what happens to them.
Rejected: a separate tower game next to the simulation. The two only matter if they feed each other.

## 2026-12-27: Summoning calls real citizens
A one-star champion is a real person taken out of their city, with a job, a partner and children who write to you. That gives a common pull a story. Odds are 62 / 28 / 8.5 / 1.5 percent for one to four stars, three stars at least once in 10 calls and four in 50. The odds are shown in the game.
Rejected: a fixed cast of designed characters as the main pool. They are easier to draw, but losing one means nothing.

## 2026-12-27: Champions die for good
Someone who falls bleeds for 12 seconds and can be rescued. After that they are gone, their family finds out, and they stay in the memorial. Legends only go away for 6 hours.
Rejected: paid or free revival. It would remove the tension the game is built on.

## 2026-12-27: No real money, no punishment for staying away
Nothing can be bought with money, there is no energy bar and nobody dies while you are out. People come back for goals, letters and curiosity.
Rejected: login streaks that break, and timers that make you wait before you can play.

## 2026-12-27: Two clocks
Earth runs in its own minutes, which the player can speed up. Everything that pays, costs or threatens runs on real play time. Otherwise the fastest speed button would also be a money button.

## 2026-12-27: Each module fills one global and looks others up when called
Files stay plain scripts, still work straight from disk, and can be loaded one by one in Node for tests. Looking others up at call time means load order rarely matters.
Rejected: ES modules, because browsers block them on pages opened from disk.

## 2026-12-27: Battles run in fixed steps with their own random numbers
Ten steps a second, with the random state stored in the battle. The same battle always plays out the same, so tests and the balance bot can run thousands of them without a screen.

## 2026-12-27: All numbers live in balance.js, tuned by a bot
`tools/balance.js` plays the real rules from a new game. One foe curve covers all floors. A second, hidden multiplier per floor was removed because the two fought each other.

## 2026-12-27: Losing must not snowball
**Superseded in part by 2026-12-27 "The game stays harsh". Only the cap on morale lost per floor remains.**
Losing people made the rest too sad to climb, which lost more people. So morale lost per floor is capped, foes weaken after repeated failures on a floor, and a player who runs out of champions gets a free call of three.
Rejected: easier floors for everyone, which made the early game a walkover.

## 2026-12-27: Legends wait until floor 10
A new world starts with 300 stardust and the Legends banner opens after the first big boss. With 1,500 stardust the bot reached floor 30 in 18 minutes and never lost anyone.

## 2026-12-27: Leaving a fight counts as a retreat
(Extended by 2026-12-30, "Eight known problems fixed": the note is now written in every fight.) Closing the page while someone is bleeding must not save them. A small note in localStorage remembers who was down, and the next start settles it like a normal retreat. The Undercroft and the Titan are exempt because nobody dies there.
Rejected: saving the whole battle to resume it. Much more to store, and a reload could still be used to retry a bad moment.

## 2026-12-27: The Undercroft is a separate run with no deaths
A nine-room descent where 70 boons stack into silly builds. People need a place to experiment without risking those they care about.

## 2026-12-27: Sound and pictures are made in code
Everything is drawn on canvas and every sound is synthesised, so there are no files to license or load. Drawn characters are kept as small bitmaps and reused, which made a 20-fighter battle over ten times cheaper to draw.

## 2026-12-27: The game stays harsh
Losing means losing your people. The free call after losses, the weakening of foes after defeats and the essence refund on death are gone. You can always earn faith from Earth and call someone new, but nothing gives back what you lost.
Rejected: softening floor 5 after a new party was wiped out there. That is the point of the game.

## 2026-12-27: Advised power and risk labels come from measured fights
`tools/balance.js` now prints how often a party wins and loses somebody at each strength. "A fair fight" was losing most elite, boss and later floors, so the advised power there is 30% higher (`Balance.advise`). At the advised power a party wins about 80% of ordinary fights and about half of elite and boss fights, and the label says "Could go either way". Nothing about the fights changed; the game is as harsh as before, it just says so first.
Rejected: a separate label table per kind of floor, because the advised number next to it would still have been wrong.

## 2026-12-27: Fights slow to normal speed while somebody is bleeding
At x3 the twelve seconds to save a life were four. The chosen speed comes back once nobody is down.

## 2026-12-27: The free first Call waits until it is used
Saying "Not now" used to leave only paid calls on the Call screen, and paying for one lost the free three for good. Now the Call screen offers nothing else until they are taken.
Rejected: asking again at every start, which nags.

## 2026-12-27: People can hold a post instead of climbing
Twelve posts in the Sanctum (cook, cleaner, manager, blacksmith and so on) give people who are not fighters a use. Their old job on Earth and one born talent decide what suits them. A holder cannot climb, train or run errands, so every post costs you a reserve.
Rejected: letting one person fight and hold a post, because then there is nothing to choose. New combat classes, because eight already need balancing.

## 2026-12-27: Potential is shown on the pull
It used to stay hidden until level 10. A grade from F to S and the most power they can reach makes a weak one-star with a rare gift worth keeping. The odds did not change and are now listed on the Call screen.

## 2026-12-27: Foes on floors 7 to 14 are tougher
Two careful games played by taps alone reached floor 10 without losing a fight or a person, and posts made the climb easier still. At full strength posts cut simulated deaths from 434 to 22 over 16 worlds. So posts were set to 60% of the first numbers and the foe curve rises faster from floor 7 to 12. Floor 10 is now won first try about 45% of the time, close to the planned half.
Rejected: tougher foes everywhere, which would also have moved floor 5.

## 2026-12-27: Letters say whose they are
Many letters never named the champion ("my {parent}", "the chair"), so you could not tell who had died. Each letter from a relative now carries one line such as "Wife of Jonas Weber, who fell on floor 7". It is stored on the letter as text, because released people leave the roster and a new world reuses the numbers. Old letters simply lack the line.
At most 5 unread letters wait now, not 8, and the Goals badge is a single "!" like the Sanctum's, because "9+" and "8" within minutes read as nagging.
Rejected: rewriting the letters to include the name, which would spoil how a child or a widower writes.

## 2026-12-27: Cities are plain markers when seen from far away
At world zoom each city was thousands of specks that looked like a printing fault. Until buildings appear (zoom 1.2) a city is one dot, red when it is afraid. Closer in, nothing changed.

## 2026-12-27: Fighters are eased apart on screen only
In a melee everybody stood on the same spot. `arena-view.js` now draws them a little apart, at most two thirds of a body. On the same frames the share of each body hidden behind another fell from about 25% to 15%. The rules in `arena.js` do not know, so balance is untouched. A tap on a body is moved back by the same amount before a power is cast; without that, taps in a crowd missed, and Refuse Death could save the wrong person.
Rejected: pushing them apart in the rules, which would change reach, area damage and every balance number.

## 2026-12-27: Floors 12 to 30 are tougher, and floor modifiers start at 15
With legends and a fifth fighter arriving after floor 10, floors 11 to 15 were won first try 88-100% of the time. Over 32 simulated worlds, first tries now go: floor 12 94%, 13 88%, 14 75%, 15 84%, 20 72%, 25 62%. Floors 1 to 10 did not move. Floors 11 and 12 stay easy on purpose, as the reward for the floor 10 boss.
Floor 14 was both a Hold floor and the first with a modifier, which made it a wall for a party without legends. Modifiers now start at 15.
A player who never calls a single legend is held up far more (the bot stops around floor 16 in six hours). That is accepted, since floor 10 alone pays for several calls.
Advised power rose with it on floors 11 to 30 (`Balance.advise`): over all fights the four labels now win about 8%, 40%, 81% and 97%. Above 30 it was left as it was; those floors are still too easy for what the label says.
Rejected: raising floor 11 until legends feel ordinary, because everybody without them would be stuck.

## 2026-12-27: The Undercroft keeps its own foe curve
It took its foes from the Stair's curve, so tougher floors made descents much harder. `Balance.underFoe` now holds the earlier middle floors for it, and its multipliers were trimmed from 1.15 and 1.12 to 1.12 and 1.10, because boss hazards still follow the Stair. A first descent is won 45% of the time, as before. Depth 20 was checked and left alone: a typical party never wins there, one three stars above par wins about 30%. A test keeps it beatable.
Rejected: only lowering the multipliers. That doubled the win rate for a party at floor 8, where the Undercroft opens, because the floors it uses there had not changed.

## 2026-12-27: Some people are born adept, and fighting trains everybody
About one champion in three is adept at one thing: striking, guarding, enduring, aiming or learning. It is worked out from the seed they already had, like the post they are good at, so old saves have it too. It shows on the pull, the roster card and their page.
Every floor raises health, attack, defence and crit chance by what the person did there: surviving, damage and healing, blows taken, last blows. The most a stat can be trained is 0.5% for each level (crit 0.15%). For what they are adept at, it trains 1.5 times as fast and goes 1.6 times as far. Easy floors teach less, a lost floor little, a retreat nothing, and the dead lose everything. Titans and the Undercroft teach nothing, because nobody dies there.
The base stats now mean "a champion with half of that training" (`Balance.train.typical`), and `Champs.stats` divides that half out. So the foe curves stayed right: somebody levelled only on essence is a little weaker than before, a veteran a little stronger. Champions from older saves start with the usual training for their level.
Rejected: points to spend by hand (it was asked that stats grow as they battle), and training on top of the old stats, which would have made every floor easier.

## 2026-12-27: Battles teach skills, and learned skills became worth having
A champion learns a skill after 10 wins and another after 30 (5 and 15 if adept at learning), counting only floors within five of the best, so floor 1 cannot be farmed. Their page says how many wins are left. Promotion to three stars now always teaches one, and a place is kept free for it, which offerings respect too; the offering dialog says when there is no room.
Measuring this showed an old fault: skills shared one pool of energy and took turns, so an extra skill mostly crowded out the class skill. A mender with "Wet Floor" won clearly fewer fights than one with nothing. Now each extra active skill brings 60% more energy (`Balance.learnt`), three weak skills were raised, and people in the back row no longer learn skills that only help themselves. With one to three extra skills every class wins more often.
A learned skill adds 8% to a champion's power number, so the risk labels stay honest.

## 2026-12-27: Foes from floor 7 up are tougher, to pay for the skills
Better skills cut the bot's deaths by floor 30 from about 5 to 2. Foes were raised until first tries were close to the old ones. First tries over 32 worlds: floor 5 59%, 10 41%, 12 75%, 14 66%, 20 61%, 25 63%, 30 70%. All told it came out harder with legends: 536 deaths over 32 worlds against 390, and 18 worlds reached floor 30 against 20. Without legends it is level (1970 against 1984). Harder suits this game, so it was left there. The four labels win 5%, 41%, 72% and 95%. Without legends about a third still stop at floor 13.
The Undercroft's own curve went up a little for the same reason; a first descent is still won about 45% of the time, though parties a star above par get further down than they did.
Titan foes were not raised. Damage in the test at floor 60 went from about 64k to 110k, partly because its sample party now knows three skills, so the 100k reward can be reached by a strong late party.

## 2026-12-27: Some people practise alone, and some do not want to go home
The ambitious and the brave (unless also lazy) go to the arena by themselves whenever they are free, about one person in three with those who stay. It costs nothing and needs no order. It gives a little XP and slowly trains all four stats, also while the game is closed. XP stops at the level usual for the highest floor and training at half the limit, so the rest still has to be fought for. Nobody practises on a post, on an errand, while wounded, or while in the party during a fight.
Somebody who was unhappy on Earth (out of work, living alone, afraid, or simply low) and has no living child would rather stay: about 15% of those Called. It is decided when they are Called and stored with a reason, so a mood changing later cannot flip it. Once floor 10 is cleared, those who stay can train twice as far as others, get all the way alone, and practise three times as fast. At the ordinary pace the higher limit hardly showed; now stayers in the party have about twice the training of the others by floor 20.
They refuse when told to go home. You can insist, but then Grace falls, the others lose loyalty, and they are unhappy on Earth. It counts towards no decree or deed, and no thank-you letter comes. Letters cannot send them home.
Rejected: deciding when the "Send home" button is pressed, because players would press it on everybody to collect the bonus; and refusing with no way to insist, because stayers would slowly fill every bed.

## 2026-12-27: Hidden perks
(How much they pay and when they are shown: superseded by "Hidden perks stay hidden for good" below.)
Three ways of playing pay more on high floors, and nothing says so before the first payment: nobody has ever died (+50% from floor 10), nobody was ever offered up (+25% from floor 15), three or more people who chose to stay and none ever sent away (+15% from floor 20). They raise faith, essence, ore and gear luck, never strength. A found perk is listed under Goals, Deeds; the page only gives the number still hidden. The counts run across worlds, because "ever" means ever. If Clean Hands or A Place to Stay was found, the game warns before the act that would end it. Before that it says nothing, so a perk can be lost without ever being known.
Rejected: a perk for offering many people. Offerings already pay for themselves.

## 2026-12-27: Floors 12 and up are tougher again
Practice, stayers and the perks cut deaths in 32 simulated worlds from 536 to 408. Foes from floor 12 up rose by 2 to 11%. Measured again with the final numbers, deaths before and after: 536 and 449 in steady play, 379 and 420 with one session a day, 1970 and 2015 without legends. Two runs with nearly the same numbers can differ by a hundred, so this is about as deadly as before, not proof of harder or easier. 21 worlds reach floor 30 (before: 18). The four labels win 5%, 37%, 70% and 96%. The Undercroft curve did not change.
The sample parties in `arena.test.js` were 15 to 20% weaker on floors 15 and 20 than the bot's real ones, because they ignored legends; corrected from the measurement.

## 2026-12-27: Hidden perks stay hidden for good
(The fixed shares are superseded by "A secret heart" below. The rule that nothing is ever shown stands.)
The three perks now pay less: +15% while nobody has ever died (from floor 10), +10% while nobody was ever offered up (from floor 15), +5% with three who chose to stay and none ever sent away (from floor 20). The player is never told about them, not even after floor 100: the result page message, the list under Goals and the warnings before losing one are gone, and the save no longer records which were found.
The floor page shows its reward before the fight, so it now shows what a win really pays, with every bonus counted. If it promised less than the win paid, the difference would give the perks away.
Known limit: the game is plain browser files, so somebody who reads the source can still find them.
Measured with the smaller rewards, deaths in 32 simulated worlds: 608 in steady play, 393 with one session a day, 2072 without legends (449, 420 and 2015 with the larger ones). 9 worlds reach floor 30 in steady play instead of 21. Foes were left as they are: the climb is meant to be harsh.
Rejected: a reveal at the end of the climb. The point is that nobody knows they were being watched.

## 2026-12-28: A secret heart, and nothing fixed
Every player is secretly somewhere between cruel and kind (`Meta.heart`, -1 to 1). It is worked out from counts the game already kept, so it works for old saves and nothing new is stored. Offering people up makes it dark, step by step (ten offerings are as dark as it gets), and so does sending away somebody who wanted to stay. Letting people go home slowly makes up for it. Otherwise it is as kind as the deeds that hold: never offered anybody, nobody ever died, a home for people who chose to stay, a happy roster, five sent home, twenty pulled back from the brink.
From floor 20 it only tilts chances. A kind god has a 2 to 12% chance that a win pays 15 to 60% more. A cruel one has a 3 to 18% chance that a boss is 5 to 20% stronger, and beating a stronger one pays more. Below floor 20 nothing happens.
Every reward of every player now lands up to 15% above or below what the floor page says ("About this much"), so a lucky win does not stand out.
Being cruel takes nothing away: offerings give what they always gave, and normal rewards stay the same.
Measured over 32 simulated worlds each: a kind player got a lucky win on 7 to 8% of wins from floor 20 (25% more on average), a cruel one met a stronger boss on 16 to 26% of boss fights (12% stronger on average). Deaths, kind: 619 in steady play, 525 with one session a day, 2051 without legends. Deaths, cruel: 537 and 423, so being cruel is no punishment. (The bot only counts as cruel there; it did not get the strength real offerings give.)
Rejected: fixed bonuses, because players would work them out; lower rewards for cruel players, because kindness should be rewarded without punishing the rest; and showing it through Grace and Dread, which are the public side and stay as they were.

## 2026-12-28: Every change is played on real floors before it counts as done
`tools/playtest.js` opens the game in hidden browsers and plays floors the way a player does: floor page, Climb, the fight on auto, memorials, result, back to the Stair. For each floor it builds a party of about 1.15 times the advised power, because a party that is too strong ends a boss before its tricks start and then nothing has been tested. If the party loses, it tries again at 1.6 and 2.2 times. One floor per act is climbed with about a third of the advised power, so deaths are tested too (floor 7 is won even by the weakest party that can be built, so the first act has no such loss).
On every tick it checks that no number is broken and nobody leaves the field, and after the fight that it was settled once, paid what the floor page said (within the known chance), removed the dead and opened the next floor. Boss floors are also saved and reloaded.
`--selftest` breaks the page on purpose in three ways and fails if that goes unnoticed. A checker that never fails proves nothing.
Alternatives: only the rule tests (they never draw anything, and past bugs were on the screen); one long natural game (`tools/natural.js` still does this, but it takes most of half an hour to reach floor 10, so high floors would never be seen); a test library such as Playwright (a dependency for what `tools/play.js` already does).
Known limits: the parties are built for the test and not grown by play, so it says little about how hard the climb feels. That stays the job of `tools/balance.js` and `tools/natural.js`. Sweeps run the clock six times faster; `REAL=1` plays at normal speed.
Pictures go to the temp folder, because hundreds of new files in a synced project folder slowed the whole computer down.
A floor up to 100 that cannot be won at 2.2 times the advised power counts as a bug, because it may be impossible. Above 100 it is only a remark under balance: the endless floors are meant to stop people somewhere.
The first full run finished all 104 floors without a malfunction. It did show that the advised power stands still from floor 75 on (`Balance.target` stops at level 50), so floor 150 called a party "Comfortable" that lost every try there. Fixed the same day, see "The advised power keeps up with the foes above floor 70".

## 2026-12-28: Floors 10 to 20 are played by taps from worlds the bot brought there
`tools/natural.js` can go on from a saved world (`START=world.json TOP=20`). A new game needs most of its time to reach floor 10, so the floors after it were never seen by taps. The worlds come from `tools/balance.js`, saved the moment floor 10 falls, so nothing in them is made up. The tapped player also does what people do after floor 10: pull legends, claim deeds, put up buildings, improve gear, call ten.
What the first play found, and what was done:
- In the Sanctum, people strolling past lay over the buildings and caught the tap. One of them kept a player from every upgrade. Whoever passes the middle of a building or its name now lets the tap through; anywhere else they can still be talked to. (Laying all buildings on top was tried first: on a phone that left one person in eight to talk to.)
- Gear rows in the forge and the gear picker had dark text on a dark row, because `.item` painted over the colour of the rarity. They have the rarity colour again.
- Gear whose special power is a plain stat named it twice. The sum already holds it, so the text is left out.
- "Best party" could choose a legend who was in a battle on Earth, and `setParty` then dropped them and left the place empty. `Champs.ready` now says they are fighting.
Rejected: making the strolling people impossible to tap. Talking to them is worth keeping.

## 2026-12-28: The advised power keeps up with the foes above floor 70
The advised power was built from what a typical party owns. That party stops growing at level 50, so every floor from 71 on advised about 4300 while the foes went on growing. On floor 150 an even fight takes about 17000, and "Comfortable" won one fight in five on floors 101 to 150 and almost none after that.
From floor 71 the advice now follows the foes: 2.7 times the square root of an ordinary foe's health times attack, a quarter more on elite and boss floors (`Balance.adviseHigh`), and never less than before. Two acts, the Hive of Lanterns and the Upside-Down City, get 0.72 of it on every floor but the boss (`soft` in `TowerData.ACTS`), because their foes proved easier than their numbers.
Measured on every floor from 71 to 200 with parties built from real champions, 12 fights at each of up to 16 strengths: the labels "They may not come back", "Risky", "Could go either way" and "Comfortable" win about 23%, 54%, 84% and 97%. Checked again with other parties, 40 fights each: on floors 75, 90, 100, 110, 125 and 150 "Comfortable" won 98 to 100%.
Only the advice changed. Foes, rewards and floors up to 70 are as they were.
The tip after a lost floor told a party at its level cap to feed essence, which does nothing. It now names what they can still do: feed, promote, or look for gear and skills.
Known limits: it is one curve, so single floors stray from it. The advice is still too low on 111, 119, 142 and 180 (there "Comfortable" won 53 to 80%) and too high on 90 and 110. On 160 "Risky" is nearer to "They may not come back". The best party the test runner can build has about 22000 power, so somewhere past floor 150 every label is a warning. That is meant: the endless floors have to stop people somewhere.
Rejected: a share for each modifier (measured, on average they hardly matter); working out each floor's line-up (it predicted worse than the plain curve); a table with a number for every floor (it would be wrong again after the next balance change).

## 2026-12-28: One person mourns, for the right person, and only after the death
When somebody went down, everybody close to them said a mourning line at once, about whoever had died last on an earlier floor, while the one on the ground could still be saved. The roster only learns of a death after the fight, so the line could not know better.
Now the closest friend alone speaks, once it is too late, and `Arena` passes on who it is about (`who` on the `say` event, third argument of `Champs.line`). The strength that grief gives stays as it was, for everybody close.
The countdown in the party row on phones reads "12s left" instead of "Bleeding 12s", which was cut off after the first digit. The row is red and the ring on the field shows the same number.
Rejected: a smaller font for the countdown, because it is the most important number on the screen.

## 2026-12-28: Floors 31 to 60 are tougher, but only a little, and their boss labels are honest
The note said these floors are nearly all won at the first try. That came from three simulated worlds. With 60 worlds the picture is different: 31 pass floor 30, 13 of those run on to floor 60, mostly in half an hour, and 18 stay stuck for the rest of their 20 hours, most of them at the floor 40 boss. So the stretch was too easy for a strong party and already a wall for a weak one.
Ordinary foes have 15% more health and attack at floor 35, 25% more at 45 and 30% more at 60, less again after that and nothing from floor 100 on. The curves got a last point at floor 200 with the old value; without it, raising floor 60 would have made the endless floors easier, because they carry on the slope from 60 to 100. The Undercroft plays exactly as before: its foes already had their own numbers, and its smite and boss hazards, which read the Stair's, now get the old ones (`Balance.underBlow`, passed to the fight as `blow`). Titan scores stay the same on average.
Elite and boss floors from 31 on now advise 15% more than ordinary ones, the same rule as on floors 11 to 20. Before, "Could go either way" won 32% there on floors 31 to 45 and "Risky" 4%.
The same 31 worlds after the change: the four labels win 4, 51, 81 and 98% on ordinary floors 31 to 45, and 0, 18, 65 and 100% on elite and boss floors. First tries won: 90% and 86% on ordinary floors (31 to 45, 46 to 60), 78% on elites and bosses. 13 worlds still reach floor 60. On floors 61 to 99 the labels were checked with stand-in parties and still fit.
Rejected: 20, 38 and 50% more. Only 2 of the 31 worlds got to floor 60 and the floor 40 boss stopped nearly everybody. A strong party still goes through this stretch quickly; that comes from the party growing with every first clear, not from the foes, and is left alone.

## 2026-12-28: The advised power on floors 12 to 44 is raised to what fights really need
60 simulated worlds, 20 hours each, showed the labels too friendly in places: "Could go either way" won 47% on floors 21 to 24, 44% on 20, 38% on 25 and 52% at the floor 40 boss, while it wins about 80% elsewhere. The advice (`Balance.advise`) is now higher on 12 to 19 (1.65 to 1.85 times the typical party), on 20 to 30 (2.05, and 2.35 on elite and boss floors), on 40 (2.2) and on 41 to 44 (2, because the tougher foes there won too many even fights when it was played). The numbers are one table, `ADVISE`. Reading the same fights again under the new advice, the label wins 73% on 12 to 19, 69% on 21 to 24, 81% on 26 to 29 and 71% on 20. Floor 25 stays harsher than its label (42%), but there were only 24 such fights.
No foe changed: the climb is as hard as before, it just says so. That fits the direction of the game.
The advice now drops from 2703 on floor 30 to 1922 on 31. That is honest: the first floors of act four are easier than the end of act three.
Rejected: a weaker floor 40 boss. After the change above only 3 of 60 worlds end there, so it is one hard fight and not a wall.

## 2026-12-28: Titan damage is evened out while it is counted
Each Titan has a factor that makes scores comparable from week to week. It was applied only when the score was saved, so the fight and the result page showed another number, and the page could call something a new best that was not. `Arena` now applies it to each hit, and every place shows the same number. Saved bests stay valid, because they always had the factor.

## 2026-12-28: The climb from floor 30 to 60 keeps its rewards, and floors 15 to 30 stay a filter
A strong party gets from floor 30 to 60 in about 45 minutes of bot time. Two smaller rewards for floors 31 to 60 were tried on the 31 worlds that pass floor 30: 60% of the XP with 70% of the essence, and 40% with 50%. Worlds that reach floor 60 fell from 13 to 6 and to 2, and the 6 that still did it took just as long (39 minutes). Less growth does not make the climb longer, it only makes more worlds stop, so both were rejected.
Half of the bot worlds end before floor 30. That stays: the game is meant to be unforgiving, and the labels now warn honestly.

## 2026-12-28: Two powers that differ are never shown as the same number
The floor page could say "2.7k / Advised 2.7k, Risky", because both were rounded. When two different numbers would round to the same text, the floor page and the defeat page now write them out in full (`UI.pair`).
Left as it is: a Titan fight that runs over the end of the week counts for the week it ends in. Scores are evened out between Titans, so this is fair, and tying it to the old week could throw the attempt away.

## 2026-12-28: Champions have good and bad days, and can get sick
Each champion has at most one feeling at a time (`feel`) and may be sick as well (`sick`). Twelve kinds in all; the words are in `HeroData.FEELINGS`, the numbers in `Balance.feel`, the rules in a file of their own, `src/feel.js`, because `champs.js` was long enough.
- A day is 15 real minutes. Tying it to the calendar would show a player one mood per visit, and tying it to Earth's clock would let the speed button skip bad days.
- Feelings have causes (a death, an offering, a defeat, many floors in one day, family at home, no friends) and traits change the odds. A stronger feeling is never replaced by a weaker one, so grief is not gone the next morning.
- They multiply health, attack and defence directly, so "10% stronger" is exactly that, and the shown power and risk label include it.
- Eager and left out of three floors in a row: demoralised. Retreats do not count, nor do people who could not have gone.
- An unwilling fighter wears the party down in 60% of cases, after the fight.
- Sick people infect one other in 15% of floors each until they are in the infirmary, which has one bed plus one per level. In bed they need half the time or less.
- Nothing starts before floor 2 is cleared, to keep the opening simple. Ledger explains it the first time somebody is sick or eager.
- "Floor N+1" opens the floor page instead of the fight when somebody is recovering, sick, eager and left out, or unwilling in the party. One more tap, but otherwise the list would hardly ever be seen.
- With more than 12 champions the share of eager people falls, because only five can go and the rest would lose heart whatever the player did.
- One floor still never costs a champion more than 15 morale, however many unwilling people were along.
- Anger after an offering lowers defence and gives nothing in return, so it cannot look like a prize for it.
120 simulated worlds with and 120 without: 69 against 67 pass floor 30, 22 against 29 reach 60, 0.44 against 0.41 deaths a fight. So the climb is about as hard as before, if anything a little harder at the top, and no foe was changed. (The first 60 worlds alone suggested it got easier; that was chance.)
Rejected: several feelings at once (hard to read on a phone), and sick people who cannot fight at all (the choice to take them is the interesting part).

## 2026-12-29: What people live through stays with them
Seven things in one file, `src/life.js` (words in `src/data-life.js`, numbers in `Balance.life`): scars, feuds, last words and promises, characters that change, stepping in front of a blow, news from home, and the children of the fallen. `feel.js` is about today, `life.js` about what is carried, so they are two files.
- Scars: one rescue in four leaves one, two at most per person. A fear counts only against the enemy that caused it, in the fight itself, so the shown power does not include it; the floor page warns instead. Three fights in which it is beaten and they stay on their feet turn it into a lasting 10% more; the fight that caused it and retreats do not count.
- Feuds are a bond below zero and not a second system. Two at most at a time, none between friends. Winning together mends them, and people who made peace end up closer than strangers.
- Promises count in floors fought and never in time, so nobody breaks one by closing the game: 25 floors, and 60 for a child of the fallen, who starts at level 1 (with 12 for everybody, the bot never once kept a promise to reach a floor). A kept one gives 3%, two at most: losing a champion always costs far more than the promise gives. Nobody makes one after an offering or when the whole party falls. A fight cut off by a reload remembers who was still standing (`up` in `tts-battle`), so closing the game cannot be used to lose or avoid last words.
- A character changes at most twice, always for a reason that is written down, and never into a contradiction (cheerful and grumpy). The person on Earth changes too, so it is still so when they go home.
- Stepping in cannot be ordered. It happens once a fight at most, needs a very close friend, and costs whoever does it at least half their health.
- News from home comes to you, not to them. Telling them hurts and builds trust; hiding it works until it comes out (8% a day), and then costs more. At most one letter of this kind in ten minutes; anything else reaches them directly, and so does news that finds twelve letters already waiting. Nothing comes out during the first day (15 minutes) after the letter arrived. Later it can, but only a letter that was opened is held against the player; about one nobody opened they simply hear by themselves. If they die while the letter is on its way, it is not sent. Nobody goes home in the middle of an Undercroft run, because they would be in two places.
- Births and partings of couples with one person on the Stair are asked for by `life.js`, because the daily checks on Earth skip people who are away.
- A child of the fallen has a 6% chance per Call, and only if there is a grown one. The parent's weapon goes to them if it still exists and nobody wears it; it is never copied.
120 simulated worlds with and 120 without: 54 against 69 pass floor 30, 15 against 22 reach floor 60, deaths per fight the same (0.45 and 0.44). The risk labels stay honest. The climb is harder, probably because veterans carry scars. This was measured with the shorter promises. That fits the game, so no foe was changed. The bot does not run Earth; with Earth at normal speed twelve champions get news about 1.4 times an hour.
Known from the same run: hardly any fear is ever overcome by the bot (28 in 120 worlds), because it keeps sending the same people at floors they cannot win and loses four fights in five. Traced in real fights: somebody who does keep winning loses the fear within a few floors.
Rejected: more than two scars (old champions would become useless), letting the player order somebody to step in (it would be used as a tool), and punishing promises that time out while the game is closed.

## 2026-12-29: Battle experience cannot be bought
Essence and offerings give levels at once, so a lost party could be replaced by people who had never fought. Now every champion has battle experience (`fought`), apart from level and from training. It comes from floors on the Stair: a win counts 1, a defeat half, a retreat nothing, and floors far below their level count little. Rules in `src/champs.js` and `src/arena.js`, numbers in `Balance.exp`.
- **Too little for the level.** Each level asks for an amount a little under what people who fought their way up have (measured: 4 at level 10, 11 at 16, 23 at 22). With less, health, attack and defence drop, by up to about a third. This is part of the shown power, so the risk labels and "Best party" know it. One more level never lowers anybody's health, attack or power, even without a single fight; defence alone can slip by up to half a percent.
- **Ranks** at 5, 15, 35 and 75: Blooded starts with energy (superseded by 2026-12-30, "No energy head start for ranks"), Seasoned steps off marked ground, Veteran finishes off whoever is nearly down, Master takes less from every blow. Each rank also makes their own moves 6% stronger, and counts as 3% more power.
- **Known enemies**: 2% more damage for each fight against that kind, 12% at most; a boss counts as three fights. Defeats count, retreats do not. Fear of an enemy still wins over knowing it; "has faced" from a beaten fear comes on top.
- The arena can give half of what a level asks for, and all of it to people who chose to stay (never the rank Veteran since 2026-12-30, "Eight known problems fixed"). Resting must not make veterans.
- People in saves from before this count as usual for their level or better, so nobody wakes up weaker. They start without known enemies.
- Legends follow the same rule. The Undercroft and the Titans teach nothing, as before.
The same party at floor 17 with the same level, stars and gear: never fought 0% wins, usual 37%, veterans 70%, masters 86%. One new face among four veterans: 32%.
It made the climb easier for parties that stay alive (43 instead of 34 of 60 worlds passed floor 30), so foes on the Stair are 8% stronger from floor 12 and half of that on 11. Now 65 against 66 of 120 worlds pass floor 30, with 0.17 against 0.18 deaths a fight. Advised power went up on the same floors. The Undercroft is unchanged: `Balance.underBlow` now has its own numbers for all floors.
This does not reverse "Losing must not snowball": in 48 worlds the whole main party was killed at floor 18, and 40 were past floor 19 again after about 16 fights, against 39 after 15 without this.
The bot in `tools/balance.js` now farms the highest floor its people would find comfortable, and not always three below the best. After a wipe it used to lose the same floor again and again. Its older results cannot be compared with new ones.
Rejected: raising the training limits instead (the arena fills them without a fight), counting only wins near the best floor (after a wipe the new people could never catch up), and a hidden penalty that the shown power leaves out.

## 2026-12-29: Three older bugs
- Closing the page after somebody had tried to save a fallen champion cost the full loyalty, a retreat only a third. The note in `tts-battle` now remembers who was being helped (`tried`).
- Pulling out while paused showed nothing until Resume was pressed. The end of a fight now ends the pause.
- People down in the Undercroft could be given a post, sent on an errand or put to bed. `Champs.descending` is now asked in all of these places, and for visits home. They may still climb the Stair in between, as before.

## 2026-12-29: Ledger explains each rule the first time it happens
The game had grown a dozen systems and explained only a few. Twelve short scenes now do it (`lesson-*` in `src/data-story.js`): god powers before floor 2 and Refuse Death before floor 6, where it unlocks, and then training, battle experience, known enemies, green champions, skills from wins, the arena, scars, feuds, promises and post about somebody's family.
- Each is told once (a new Earth after Genesis does not repeat them), when it has really happened to somebody, and names them. A rule is easier to remember with a face on it, and nobody has to read about feuds before there is one.
- One a minute at most, counted from the last time Ledger said anything, the rare and urgent ones first. They come on the result page once it has counted up, or between fights: never during a fight, on the page of a floor somebody died on, in the Undercroft, over a letter, over another dialog or while somebody is typing.
- A lesson is chosen at the moment it can be shown and counts as told when it is closed. At first it was chosen early and waited in a queue: six could then come in a row, one could be about somebody who had died since, and a reload lost it. A tap beside the box no longer closes a scene, it only moves the text on.
- They say what to do, not the exact numbers: those are on the champion page and would go stale in the text.
- Old saves hear them too, one after the other, because these players were never told either.
Rejected: a tutorial at the start (too much before the first fight), and a help page (nobody reads it when it matters; the champion page already shows the rules for each person).

## 2026-12-30: No energy head start for ranks
Blooded champions used to start a fight with 12 energy, and every higher rank with 12 more. This is gone. Blooded now only means the 6% stronger moves that every rank adds.
- The play test found that a first rank could make a party much worse. The head start moves every later special move, and on floor 12 it made the warden shout before any enemy was near. Same party, same fights, wins by starting energy: 0: 40%, 9: 20%, 12: 0%, 16: 3%, 18: 40%, 20: 45%.
- Rejected: 18 instead of 12 (it sits right beside the drop, so any later change to the enemies could bring it back), the same 18 for every rank (the first rank stays just as fragile), and making the warden wait until enemies are in reach (it cured floor 18 but moved the drop on floor 12 to another number).
Cost, 120 worlds with the same seeds: 51 instead of 65 pass floor 30, the best floor is 1.0 lower on average (give or take 0.5), deaths per fight 0.175 instead of 0.167. A little harder, at the edge of chance. The 8% tougher Stair from battle experience was set with the head start in; it was left as it is (superseded by the entry "Every floor can be won at least 40% of the time" below).

## 2026-12-30: Fixes after the battle experience play test
- A rank reached by practising alone is written in the champion's log; before, nobody was told.
- The tip after a loss judges the people who went in, by how green they were before the fight. It used to look at whoever was left, so after a wipe it talked about the bench.
- An enemy somebody fears is not listed under "Knows how to fight": the fear wins in the fight.
- The champion page keeps the id as a number. A tapped button hands it over as text, and so somebody down in the Undercroft could still be sent to the infirmary, a patient stayed in the Stair party, and "Take off the post" only opened the staff list.

## 2026-12-30: Every floor can be won at least 40% of the time
Players who lose nearly every fight stop playing. Simulated worlds showed where it happened: a first try at a new floor was mostly fair, but the walls at 20, 25, 30, 40 and 50 killed the party, and whoever was left then lost again and again. Over all tries at new floors only 26% were won, and at the advised power a party won about one fight in five on 20, 25 and 30.
- Foes on the Stair now have less health and attack from floor 10 to 80, most on the walls (`EASE` in `src/balance.js`): 5 to 17% less on ordinary floors, 7 to 32% on elite floors, up to 34% on bosses (the bosses of 40, 50 and 60 later the same day only 20%, see below). Floors 1 to 9, the bosses of 100 and up, and everything above 80 are unchanged.
- Measured afterwards on 48 worlds that were not used for the tuning, 20 hours each, up to floor 100: the lowest first try is 54% (floor 14), the lowest average share of won tries in one world is 66%. Before: 37% and 46%. 40 of 48 worlds pass floor 60, before 7 of 29. A world loses about 85 people while climbing up to 100 floors, before 127 while climbing up to 60.
- All tries of all worlds thrown together are still under 40% on 21 floors (35, 40, 50, 80 and 100 among them), because a few worlds send a beaten party up dozens of times. Such a party wins about 5 to 20%, and the floor page tells it "They may not come back". Fewer foes would not cure that, only a mercy system, and this game has none: death stays permanent.
- The advised power did not change. It was too friendly on these floors and now fits them: "Could go either way" wins 65 to 100% almost everywhere (40% at the floor 50 and 60 bosses).
- Known limit: the labels are fitted to the parties simulated worlds really have. A rested, well-chosen party does better than its label: in the play test one at 0.6 of the advised power, called "They may not come back", won 58 to 90% on the bosses of 40, 50 and 60. Lowering the advice would make the label too friendly for everybody else, so it errs on the side of warning.
- Titans and the Undercroft keep their old foes (`b.stair` in `src/arena.js`); Titan damage was the same to the point before and after.
Rejected: judging by all tries thrown together (the number falls the longer a stuck world is simulated), a smaller step (4 to 24% less: 19 floors stayed hard), and helping a party after losses.

## 2026-12-30: The bosses of 40, 50 and 60 are a little tougher again
The easing above took a third off them, and a rested, well-chosen party walked through. They now have 80% of their full health and attack instead of 66%, so about 21% more than after the easing.
- The boss's helpers, the hazards and Smite on these three floors scale with it.
- Same 48 simulated worlds (seeds 101 to 148), first tries won: floor 40 58% (67% before), 50 71% (79%), 60 82% (85%). The average world wins 66, 77 and 86% of its own tries. No floor up to 62 is under 40% by either number. 48 other worlds (seeds 1 to 48) gave 61, 74 and 89%; 36 instead of 40 of them pass floor 60.
- A well-chosen party at 0.6 of the advised power, called "They may not come back", now wins 27, 52 and 40% there instead of 57, 88 and 73%, so the label is closer to the truth. At the full advised power it still wins about 97 to 100%.
- Known limit: that needs a mender. At the full advised power two line-ups without one won 65 to 100%, and one with neither mender nor warden won none of 40 fights on 40 and 60 (about a quarter before), although the label says "Could go either way". The label counts power and does not look at who is in the party.
- Rejected: 73% (hardly to be felt), and making them hard for a well-chosen party at the advised power: the parties simulated worlds really bring to floor 40 are weaker, and it would have become the wall again.

## 2026-12-30: The floor page warns when no healer goes
The risk label compares power and does not look at who is in the party. Without a mender it promises too much (see the entry above), so the floor page now says so in one line under the label, and names the strongest mender who is free to go, neither sick nor unwilling. It points to Best party, because the row of Add buttons is hidden when the party is full and shows only the twelve strongest.
- It counts who really goes: a wounded mender stays behind, so the warning shows. Only the class counts; small heals from skills like Shared Lunch do not replace a mender.
- It shows on every floor, also the first ones, where it matters least. It says "can be harder" and never stops anybody.
Rejected: lowering the label or the shown power (the numbers would no longer add up from the people on the page), and a warning for a missing warden (not asked for; the loss page already gives that tip).

## 2026-12-30: Best party takes a well, willing mender first
It counted a sick or unwilling mender as 15% weaker, so a much stronger one still went before a healthy one, although the floor page had just named the healthy one. Now any mender who is well and willing goes first; a sick or unwilling one gets the healer's place only when there is no other, because one healer is worth more than none. When there are too few other people to fill the party, a second mender can still join, and there the stronger one goes as before, sick or not.
- The price: the healthy one can be a good deal weaker. The shown power and the label follow, and the player can still swap by hand.
- Only menders. For everybody else the 15% stays, because there the stronger person usually is the better choice.
Rejected: a bigger discount instead of a rule (a strong enough sick mender would still win), and leaving sick people at home always (small rosters would climb with empty places).

## 2026-12-30: The healer warning names the mender Best party takes
The floor page picked the strongest free mender by itself and did not know that Best party weighs a feud with somebody already chosen as 15%. So it could name one mender, and Best party took the other. Choosing is now its own function, `Champs.bestParty`, which changes nothing; `autoParty` sends whom it names, and the warning asks it too. With one place that chooses, the two cannot disagree.
- Who goes did not change, only the name in the sentence. When every free mender is sick or unwilling, still nobody is named.
Rejected: copying the feud rule into the warning (the next change to Best party would part them again).

## 2026-12-30: Eight known problems fixed
All of them were on the list in docs/progress.md.
- **A floor can only teach so much.** Twelve wins on floor 1 gave a level 1 champion enough battle experience for level 16, and essence did the rest, although experience was not meant to be bought. Now a floor lifts nobody above 5 (Blooded) plus twice what its usual level asks for (`Balance.exp.most`): 5 on floor 1, 12 on floor 10, 23 on floor 20, 44 on floor 30. Nothing is ever taken away. Rejected: making easy wins count less from the start, because new people have to begin somewhere.
- **The arena makes nobody a Veteran.** People who chose to stay could reach that rank without a fight. Practising alone now stops just below it.
- **Closing the page in a fight is always a retreat.** Before, it cost nothing as long as nobody had fallen, so a fight that looked bad could be undone. The note in `tts-battle` is now written from the first moment. It costs what a retreat costs: a little morale and one try. The price: a crash or an empty battery costs that too.
- **Nobody leaves in the middle of a descent.** People in the Undercroft can no longer be sent home or offered, on their page or by letter, just as they already could not take a post or an errand.
- **Scenes survive a reload.** A scene counted as seen when it was picked, so a reload before it was closed lost it for good. It is now kept in the save (`story.waiting`) until it has been closed, and shown at the next start.
- **Pause does nothing once a fight is decided.** It used to hold the result back until Resume.
- **After everybody has died** the result page says to call new people, with a button for it, and no longer talks about feeding champions.
- **A memorial never names a relative with the dead person's own first name**; it says "a partner" or "2 children" then, as it already did for two relatives of one name.
Two texts promised more than the rules do and now say what is true: a Master takes less from every blow an enemy lands (marked ground still hurts in full), and rank makes damage, healing and shields stronger. Tried and rejected: letting rank also lengthen stuns, slows and buffs. Strong parties then won 87% at the bottom of the Undercroft, where 80% is the most it should be.
Found in the play test of these fixes and fixed: a scene that had been closed was told again after a reload, because closing it was not saved (`UI.tell` saves now), and the first Genesis speech was told three times, because the Goals page showed it without saying so to the story.

## 2026-12-30: The lantern and the cart can be lost
"Keep the lantern lit" and "Get the cart across" stood on 30 of the first 100 floors and never decided anything: in 2,200 simulated fights not one was broken, and mostly nothing even touched them. Every third enemy walked there, died on the way, and needed 45 to 55 blows.
- Now every second enemy goes for it, one and a half times as fast as it walks, and an ordinary enemy needs 12 blows for the lantern and 15 for the cart (`Balance.prop`). Bosses do not, and a warden's taunt still draws them off. The floor page says that half of them run straight for it, and the tip after such a loss says what helps.
- Its health stands at the top of the screen during the fight, like a boss's, and its bar in the field is drawn over the crowd. On a phone the crowd used to hide both.
- Losing it loses the floor, but whoever is standing walks out.
- It is mostly a danger to parties without a warden. At the advised power, eight mixed parties without one lost it in 1% of fights on floor 43, 15% on 69 and about half on 52 with powers on Auto; with a warden in 0 to 1% there and 10% on 82.
- The climb stays as hard as it was: of 40 worlds with and 40 without, same seeds, 30 pass floor 60 and 18 reach 100 in both, with 0.21 deaths a fight. Simulated worlds nearly always bring a warden and lose the cart in 3% of fights above 60. The lowest first try on these floors is 83%, so the 40% from "easier Stair" holds.
Rejected: 5 and 7 blows. That was the first version, and in the play test parties without a warden fell from 98 to 71% on floor 43 and from 98 to 50% on 69, with less than four seconds between the first blow and the last. Also rejected: fewer blows without more runners (still never broken, nobody got there), and twice the speed.

## 2026-12-30: How much is played depends on the change
Playing everything after every change took too long: a two-line change to Best party took 27 minutes, and over two hours when several play tests ran side by side. Timing 21 of them showed that about 45% went on waiting, and that sweeps slow each other down: 17 floors take 75 seconds alone and up to four minutes in company.
- Small changes (a text, one rule, one screen) get the quick sweep, a test of the change itself and one floor at true speed. Changes to fights or numbers also get the affected floors and the phone. All floors and every angle are played before a merge into main.
- One play test at a time, no fixed waiting times, and after a fix only the part that failed is played again.
The price: rare problems, such as old saves or odd combinations, may show up only in the full test before a merge.
Tried and rejected: a clock running 12 times faster instead of 6, and 7 browsers instead of 4. Both still took 75 seconds.

## 2026-12-30: Two deaths that went partly uncounted
Both were found by the full play test and are older than the last changes.
- **The dead stay out of the Undercroft.** A party may climb the Stair during its own descent. Whoever died there was still counted as standing in the Undercroft. When all of them had died, the descent went on to its next fight, was lost at once, and said they had woken at the door, very much alive. Now the descent is over as soon as nobody is left who could go on.
- If all of them died, what they had found is lost: nobody is there to carry it up. If somebody is still alive, that person brings it up as after any lost descent. The page at the end says which it was.
- A legend who falls on the Stair does not die but is sent away to recover, so they leave the descent like the dead and carry nothing up. The play test of this fix found a legend going on alone and being paid.
- **The story hears of a death that is settled at the next start.** It only began to listen a second after the start, and a fight cut off by closing the page is settled before that. So the family never wrote, and the first death had no scene. Now it listens before that fight is settled (`Story.hook` in `main.js`).
Rejected: forbidding the Stair during a descent (it was allowed on purpose, and a rule against it would only hide the mistake), and paying the loot of a dead party (the others were never down there).
Left as it is: closing the page during a floor's opening scene is not a retreat, because the fight has not begun.

## 2026-12-31: A paper theatre instead of comic print
The player said the game looked machine-made: black outlines, bright flat colours, rounded boxes with a hard shadow, an island of nine buildings in a grid.
- Everything is now cut paper on a dark stage. Pieces have soft shadows, fibres and slightly crooked edges, and no outlines. People are jointed puppets with brass pins. The top bar is a curtain, resources hang from it on tags. The Sanctum is a village on three terraces with paths, and nothing in it lines up.
- The drawing primitives in `art.js` changed, so all 58 enemies, the bosses, the legends and the scenes changed with them, without being drawn again one by one. No picture files, so the game still starts from one HTML file.
- One theme only. A light and a dark version of the same screens meant neither was really chosen.
- Text colours come from the surface it lies on (`base.css`), so a new panel cannot end up with unreadable words.
The price: a piece with a blurred shadow takes longer to paint the first time. Pieces are painted once and kept (up to 96 MB instead of 60), after which twenty people in a fight cost about 2.8 ms a frame against 1.8 before. Figures as small as in a fight get a plain shadow without blur: with it the same fight took 8 ms, because pieces pushed out of the store had to be blurred again. Effects in flight have no shadow.
Rejected: painted pictures (hundreds of files, and new enemies would need a painter), pixel art (letters and faces get too small on a phone), keeping the outlines with calmer colours (still the same look).

## 2026-12-31: Nothing pops up, and Back goes back
Giving a champion a job led to the Sanctum, the Staff list, the job, the person again. Scenes and rewards opened by themselves and had to be closed.
- A job is chosen on the champion's own page: two taps, and you are still there. A full party asks who makes room in the same place.
- Back in the top bar says where it leads and restores tab, sheet and scroll position. The nav bar starts afresh. A sheet opened from elsewhere has its own Back button, since it covers the top bar.
- Ledger's scenes, lessons and first visits wait under Notes. Only the opening, results and what you tapped open a box.
- The scenes and lessons of the Stair wait among the notes as well. The two about god powers used to open at the start of floors 2 and 6; their notes now come after floors 1 and 5.
- "While you were away" opens when the game is opened. If the tab only slept, it waits under Notes.
- Claims pay with flying coins and a line of text. A building's sheet stays open after an upgrade, and goals lead to the sheet they are about.
Rejected: the browser's own back button (the game also runs from a file, and leaving the page in a fight is a retreat), and a queue that shows pop-ups at quiet moments (that was the old way, and quiet moments are when people tap).

## 2026-12-31: More kinds of fighter, one job per building, houses
- **Four classes**: brawler, digger, trapper, piper, each with a class skill, an ultimate and two skills of its own. The older eight got two skills of their own as well, so what somebody learns depends on what they are. Brawler and trapper first won far more on floors 12 and 15 than the classes they replace, mostly by stunning. Their stuns are shorter now and both have less health.
- **Two boosts of one kind from the same person**: the stronger one counts and the weaker one waits. Before, a weaker tune replaced a better one, and a digger's ordinary blow undid their own best skill.
- **Gifts**: about one soul in three is good at some part of fighting, whatever job they had. It comes from the seed, so people in old saves have it too.
- **One post per building.** Twelve posts shared nine buildings; the cook, the housekeeper and the storekeeper had none of their own. They got the Kitchen, the Houses and the Storehouse. Posts keep their ids and order, because a person's talent is a number into that list. Old saves get the three buildings at level 1.
- **Houses** give 6 beds a level and cost 60% of a usual building. With the Barracks that is up to 112 beds instead of 52.
- **Where people are**: they stand at the building they work, sleep, train or heal in.
Measured with 96 simulated worlds: no floor under 40%, and 8 worlds stuck below floor 30 within the time given. The old game with the same simulated player leaves 10. The simulated player had to learn one thing for that: with more people called early it kept attacking at half the advised power, and 4 to 5 worlds out of 24 got stuck. It now farms first when below 60%, which the floor page advises too ("They may not come back"). A player who ignores that can still ruin a world a little sooner than before, since more beds make it easier to spend everything on calls.
Rejected: fewer jobs (the jobs are what the idle people do), and beds only in the Barracks with bigger numbers (nothing to see, nothing to build).

## 2027-01-01: Gear screens show what a fight counts
A piece showed the numbers it was forged with, and fights count rarity and level on top: a garden fork at Heirloom +9 said +54% attack and gave +74%. One function, `Champs.gearStats`, adds a piece up now, and both the fights and the screens use it. Fights did not change.
Rejected: bringing the fights down to the number on the screen (everybody's gear would have become weaker overnight).

## 2027-01-01: Sending several people home at once
One button on the champions page, one list with filters, one preview, one yes, one letter.
- **Only the first five people a day bring Grace and loyalty.** Otherwise calling forty people and sending them home again would buy a perfect reputation. Single releases, groups and letters share the five. The price for sending back somebody who does not want to go has no such limit: it is paid for each of them, every time.
- **"Low potential" means D or lower**, the lower half of the scale.
- **Keep** protects somebody from being sent home in a group. It does not stop you from sending home that one person on their own page, because there you are looking at them.
- People who are home on a visit are not in the list either. They are away.
Rejected: ticking everybody the filter finds, also those who do not want to go (too easy to do by mistake), and one scene per person.

## 2027-01-01: Nowhere else to be
More than one in five people had the "does not want to go back" modifier, which doubles how far they can train. That was too common to be special.
- **The rule is a fact now, not a mood**: no partner, no living child, no living parent. Everybody like that has it and nobody else. Before, it also depended on how unhappy somebody was.
- **The Call passes over two of three of them**, so about 1 in 20 arrive with it. A child of the fallen is never passed over.
- **It is settled when they are Called.** A mother who dies while her son is on the Stair does not give him the modifier, and people do not lose it. It says what somebody left behind when they came.
- **People who are already in the Sanctum keep what they have**, also by the old rule. Their tag says "Here to stay".
- **One of them is enough for the secret heart.** It used to look for three such people who were never sent away. They are rare now, so one counts.
Rejected: working it out again every day (people would gain and lose their strength because of something far away that the player cannot see), and taking it from people in old saves.

## 2027-01-01: The arena
Places in the Training Yard (1, and one more at levels 4, 7 and 10) where somebody learns one thing, three times as fast as practising alone. The limit is the same as alone: half of what they can reach. The rest has to be fought for.
- **Battle sense** goes to half of what the level asks for, 80% with a Veteran as sparring partner, who also passes on part of what they know about enemies. The partner takes no place, or nobody would use one. Nobody becomes a Veteran there, because then the Stair would teach nothing of its own.
- **They still get the yard's XP.** Without it, putting somebody in the arena could be worse than leaving them idle.
- **Anything that takes a person away takes them out first** (a post, the infirmary, a visit, going home), and a partner without a pupil is free again.
- **Legends may train there too**, from floor 10, when they join the Stair, and only while they are not on Earth. On Earth they are then shown as being in the arena.
- The old "practising alone in the arena" is called "practising in the yard", because the arena is now a place you send people to.
Rejected: a separate building (the yard had room for it), a limit above half (the climb would become optional), and dying or getting hurt in the arena.

## 2027-01-01: Foes stay as strong as they are
The plan allowed easier foes if fewer people with the modifier made the climb harder. 96 simulated worlds each, same player, old game / new game / new game without using the arena:

| | old | new | new, no arena |
|---|---|---|---|
| Worlds at floor 60 in the time given | 87 | 89 | 88 |
| Floors under 40% | none | none | none |
| Won at the first try, floors 30 / 40 / 50 / 60 | 85 / 70 / 76 / 89% | 88 / 73 / 80 / 85% | 83 / 70 / 73 / 83% |
| Dead by floor 30 | 17.6 | 10.9 | 13.2 |
| Dead by floor 60 | 65 | 60 | 59 |

With 96 worlds these differences are within chance, except perhaps the fewer deaths by floor 30. So nothing was changed.
- One thing did move: on the boss floors above 30, parties at the advised power or up to 30% above it win about 6 of 10 fights instead of 8 of 10. The label there says "Could go either way", which is now closer to the truth than it was. Below the advised power nothing changed.
- The Undercroft test asked sensible play to beat random play by 12 points, measured with 60 descents each. Over 400 descents the true lead is 12 to 14 points, before and after this change, so the test passed or failed by luck. It plays 200 descents now and its bounds leave room for chance.
Rejected: easing floors to make up for it (there is nothing to make up for), and raising the advised power on boss floors (the label is honest as it is).

## 2027-01-01: Keyboard focus goes back only to the very same button
When a screen draws itself again, focus returned only to buttons with a `data-do` mark, so in the new lists every key press threw it back to the top. It returns to all kinds of buttons now, but only if every mark of the button is the same as before. Matching on some of the marks was tried first, and in the Library a second Enter then paid for restudying a skill nobody had chosen.
Rejected: moving focus to the nearest button when the old one is gone (the nearest one may cost something).

## 2027-01-01: "Send home" is only written on the button that does it
The first button of the group list said "Send 39 home" but only opened the preview, and the preview began with "39 people go home." Closing it there looked finished, and every bed was still taken. The first button says "Next: check these 39" now, the preview asks "Send these 39 people home? Nobody has left yet.", and its button says "Send 39 home". Closing the preview without sending says "Nobody was sent home." For half a second after the page in the box turns, clicks do nothing: the second half of a double click used to send a big group unread, and closed the box on a small one.
Rejected: sending people right from the list (the preview is where you see who waits for them and which jobs become empty).
