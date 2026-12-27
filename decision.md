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
Closing the page while someone is bleeding must not save them. A small note in localStorage remembers who was down, and the next start settles it like a normal retreat. The Undercroft and the Titan are exempt because nobody dies there.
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
