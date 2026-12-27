# Ten Thousand Souls

A god game that runs in the browser. Ten thousand people live out their days on a small Earth: they work, marry, argue, have children and die. You are the god in charge, and there is a tower through the sky that somebody has to climb. It cannot be you.

You call ordinary people out of their lives to climb it. Those who fall stay dead, and their families notice.

- **Earth:** follow anyone, help or hurt them, and watch heroes and villains fight over the cities.
- **The Call:** a luck-based draw of real residents. Everyone has a class, stars and a potential from F to S.
- **The Stair:** 100 floors of real-time auto-battles, with a few god powers to use at the right moment.
- **The Sanctum:** buildings, errands, and staff posts such as cook, blacksmith and manager.
- **The Undercroft:** short runs with 70 boons, where nobody dies.

There are no mercy systems. Losing means losing your people.

## Play

Open `index.html` in a modern browser. There is nothing to install or build. The world is saved in that browser only.

## Develop

Plain scripts, no dependencies. The tests need a recent Node:

```
node tests/sim.test.js
node tests/champs.test.js
node tests/arena.test.js
node tests/meta.test.js
node tests/story.test.js
node tests/under.test.js
```

- `node tools/balance.js` plays the real rules many times and prints how hard each floor is.
- `node tools/play.js tools/natural.js 375x812` plays a new game by taps in a headless Edge or Chrome (Windows paths).

`docs/design.md` describes the design, `flow.md` how the code runs, `decision.md` why it is the way it is, and `docs/progress.md` what comes next.
