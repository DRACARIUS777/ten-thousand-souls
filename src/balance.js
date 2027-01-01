// Every number that decides how hard, fast or generous the game is. Loaded first; no other file invents its own curve.
const Balance = (() => {
  // [floor, value] points joined geometrically: one unbroken curve. Past the last point the last slope carries on.
  const along = (pts, n) => {
    let i = 1; while (i < pts.length - 1 && n > pts[i][0]) i++;
    const [a, va] = pts[i - 1], [z, vz] = pts[i];
    return va * Math.pow(vz / va, (n - a) / (z - a));
  };
  // health and attack of one ordinary foe; late floors are shaped on what a party can actually own.
  // The step after 10 is the fifth place in the party and the legends, who arrive together.
  // The point at 200 only holds the slope the endless floors always had.
  const FOE_HP = [[1, 163], [4, 185], [7, 312], [10, 515], [12, 1998], [14, 2462], [15, 2776], [20, 3100], [25, 3294], [30, 3877], [35, 4590], [45, 5292], [60, 6350], [100, 10692], [200, 75913]];
  const FOE_ATK = [[1, 15], [4, 19], [7, 35], [10, 61], [12, 153], [14, 178], [15, 195], [20, 215], [25, 228], [30, 274], [35, 321], [45, 362], [60, 420], [100, 640], [200, 3548]];
  // the Undercroft keeps its own middle floors, so that making the Stair harder does not reach down there
  const UNDER_HP = [[1, 163], [4, 185], [7, 309], [10, 466], [12, 1100], [15, 1590], [20, 1710], [25, 1760], [30, 2300], [45, 2640], [60, 3360], [100, 8400]];
  const UNDER_ATK = [[1, 15], [4, 19], [7, 35], [10, 55], [12, 97], [15, 125], [20, 128], [25, 130], [30, 168], [45, 182], [60, 222], [100, 504]];
  // ... and so do its smite and boss hazards: the Stair as it was before floors 12 and up were made tougher
  const UNDER_BLOW = { hp: [[1, 163], [4, 185], [7, 312], [10, 515], [12, 1850], [14, 2280], [15, 2570], [20, 2870], [25, 3050], [30, 3590], [45, 3920], [60, 4520], [100, 9900], [200, 70290]],
    atk: [[1, 15], [4, 19], [7, 35], [10, 61], [12, 142], [14, 165], [15, 181], [20, 199], [25, 211], [30, 254], [45, 268], [60, 299], [100, 593], [200, 3285]] };
  // softer foes on the Stair, so that every new floor is won at least 40% of the time (health and attack; tools/balance.js prints it):
  // up to this floor, on ordinary floors, on elite floors, on boss floors. Titans and the Undercroft do not use it.
  const EASE = [[9, 1, 1, 1], [19, 0.92, 0.93, 0.86], [30, 0.83, 0.68, 0.7], [39, 0.95, 0.76, 1], [60, 0.83, 0.76, 0.8], [80, 0.92, 0.9, 0.85], [Infinity, 1, 1, 1]];
  // advised power over the typical party: up to this floor, on ordinary floors, on elite and boss floors.
  // It is what bot fights needed for even odds (tools/balance.js prints them)
  const ADVISE = [[4, 0.7, 0.7], [10, 1, 1.4], [11, 1.7, 1.95], [19, 1.92, 1.97], [30, 2.13, 2.44], [39, 1.84, 2.1], [44, 2.22, 2.45], [Infinity, 1.84, 2.1]];
  const grow = (lvl, star) => (1 + 0.09 * (lvl - 1)) * Math.pow(1.28, star - 1);
  return {
    // champions: multiply by the class factors (around 1.0) in HeroData.CLASSES
    champ: (lvl, star) => ({ hp: 110 * grow(lvl, star), atk: 12 * grow(lvl, star), def: 10 * (1 + 0.05 * (lvl - 1)) * Math.pow(1.15, star - 1), spd: 60, crit: 0.06, critDmg: 1.6 }),
    // what fighting itself teaches. hp/atk/def/crit: the most a stat can be trained, in % for each level. `typical` is the share
    // of that an ordinary climber has: Champs.stats divides it out, so champ() above still means a champion who fought their way up.
    train: { hp: 0.5, atk: 0.5, def: 0.5, crit: 0.15, typical: 0.5, gain: 1.5, adept: 1.6, fast: 1.5, skills: [10, 30], near: 5,
      // practice nobody ordered: XP and % of each stat's training per real minute. XP stops at Balance.target, stats at the typical share.
      // From floor `stayFloor` on, people who chose to stay have `stay` times the training limit, may fill all of it alone, and practise `stayPace` times as fast.
      aloneXp: 2, alone: 0.04, stayFloor: 10, stay: 2, stayPace: 3,
      // the arena: one lesson, `pace` times as fast as alone and no further. sense, spar: how much of the battle experience their level asks for it can give, alone and with a Veteran;
      // knows: the share of what that Veteran knows about each enemy that rubs off
      arena: { pace: 3, sense: 0.5, spar: 0.8, knows: 0.5 } },
    // battle experience: only fights on the Stair give it. need: what a level asks for, a little under what people who fought their way up have
    // (measured: 4 at level 10, 11 at 16, 23 at 22). With less they fight up to `green` below their level; `soft` keeps feeding from ever making anybody weaker.
    // ranks: experience for Blooded, Seasoned, Veteran, Master. craft: own moves stronger, power: what a rank adds to the power number, each per rank.
    // most: a floor teaches up to Blooded plus this many times what its usual level asks for.
    // calm: share of a blow a Master shrugs off; weak: health below which a Veteran finishes a foe off. known: more damage for each fight against that kind, up to `most`; a boss counts as `boss` fights.
    exp: { need: lvl => lvl <= 5 ? 0 : 0.035 * (lvl <= 25 ? lvl * lvl - 25 : 600 + 50 * (lvl - 25)), green: 0.4, soft: 6, ranks: [5, 15, 35, 75], lost: 0.5, ease: 1.5, most: 2, alone: 0.03,
      craft: 0.06, power: 0.03, calm: 0.1, weak: 0.3, known: { per: 0.02, most: 0.12, boss: 3 } },
    learnt: 0.6, // extra energy, as a share, for each active skill beyond the class ones, learned or carried on unique gear
    skillPower: 0.08, // what one learned skill adds to a champion's power number; measured in fights
    damage: (atk, def) => atk * 100 / (100 + Math.max(0, def)),
    power: s => Math.round((s.hp * 0.12 + s.atk * 1.6 * s.haste * (1 + s.crit * (s.critDmg - 1)) + s.def * 0.6)),
    // the lantern and the cart: blows of an ordinary foe they stand; every `one`th foe goes for them, `rush` times as fast as it walks
    prop: { lantern: 12, cart: 15, one: 2, rush: 1.5 },
    cap: star => star * 10,
    xpNeed: lvl => Math.round(16 * Math.pow(lvl, 1.2) * Math.pow(Math.max(1, lvl / 15), 1.3)), // steeper from 15 on
    essenceXp: 4, // XP for each essence fed
    // dearer from 4 stars up
    promote: star => { const dear = Math.pow(1.8, Math.max(0, star - 3)); return { essence: Math.round(60 * Math.pow(2.3, star - 1) * dear), faith: Math.round(150 * Math.pow(2.1, star - 1) * dear) }; },
    gear: { perRarity: 0.6, perLevel: 0.1 },
    // the Undercroft: foes are floor (best + offset + perStep * room), times hp and atk
    under: { offset: -2, perStep: 0.4, hp: 1.12, atk: 1.1, bossHp: 1, bossAtk: 1, foes: 6, time: 90, breather: 0.12, rest: 0.35,
      pay: 0.12, eventPay: 0.15, winPay: 1, depthPay: 0.1, dust: 40, fullRuns: 3, repeat: 0.4 },
    underFoe: n => ({ hp: along(UNDER_HP, n) / along(FOE_HP, n), atk: along(UNDER_ATK, n) / along(FOE_ATK, n) }), // times a Stair foe of the same floor
    underBlow: n => ({ hp: along(UNDER_BLOW.hp, n), atk: along(UNDER_BLOW.atk, n) }),
    partyMax: best => best >= 10 ? 5 : best >= 5 ? 4 : 3,
    // enemies: one ordinary foe on floor n; elites x3 hp x1.4 atk, bosses x11 hp x1.9 atk
    foe: (n, ease = true) => { const k = ease ? EASE.find(r => n <= r[0])[n % 10 === 0 ? 3 : n % 5 === 0 ? 2 : 1] : 1; return { hp: along(FOE_HP, n) * k, atk: along(FOE_ATK, n) * k, def: 4 + n * 1.1 }; },
    elite: { hp: 3, atk: 1.4 }, boss: { hp: 11, atk: 1.9 },
    advise: n => ADVISE.find(r => n <= r[0])[n % 5 ? 1 : 2],
    // from 71 on the typical party has stopped growing and the foes have not, so there the advice follows the foes. Measured on floors 71 to 200: the four labels win about 23, 54, 84 and 97%
    adviseHigh: n => n > 70 ? 2.7 * Math.sqrt(along(FOE_HP, n) * along(FOE_ATK, n)) * (n % 5 ? 1 : 1.25) : 0,
    foeCount: n => Math.min(16, 5 + Math.floor(n / 4)), // whole floor, spread over its waves
    floorTime: 75, // seconds before a floor is lost
    // rewards for a first clear; later clears give `repeat` of it and no stardust
    reward: n => ({ faith: 60 + 14 * n, essence: 14 + 5 * n, ore: n < 3 ? 0 : 6 + 2 * n, dust: n % 10 === 0 ? 300 : n % 5 === 0 ? 100 : 20 }),
    repeat: 0.6, floorXp: n => 34 + 13 * n, gearChance: (n, first = true) => first && n % 10 === 0 ? 1 : first && n % 5 === 0 ? 0.7 : 0.28, // only a first boss clear promises gear
    // faith from Earth for each real minute of play; belief is the average over cities, 0-100
    faithRate: belief => 3 + belief * 0.35, offlineShare: 0.6, startBelief: 12, start: { faith: 250, essence: 40, ore: 20, sigil: 1, echo: 0 },
    call: { one: 120, ten: 1080, odds: [0.62, 0.28, 0.085, 0.015], extra: [0.35, 0.35, 0.2, 0.08, 0.02], /* stars of potential on top of the ones they arrive with */ pityThree: 10, pityFour: 50,
      passes: 2 / 3 }, // how often the Call passes over somebody who has nobody at home: about 13 in 100 people, so about 1 in 20 of those who come
    building: (k, lvl) => { const part = k === 'houses' ? 0.6 : 1; return { faith: Math.round(180 * Math.pow(1.75, lvl) * part), ore: Math.round(12 * Math.pow(1.7, lvl) * part) }; }, // price of going from lvl to lvl + 1; beds come cheaper
    miracle: { heal: 20, gift: 15, match: 40, job: 10, move: 25, power: 150, festival: 120 }, // faith price of kind acts; cruel ones are free but cost Grace
    miracleBelief: { perAct: 1.5, perCityPerHour: 6 }, // real hours; stops belief being farmed by clicking
    breachMinutes: 25, // real minutes of open play between breaches, longer after floors are cleared
    legendFloor: 10, // legends join the Stair party once this floor is cleared
    // feelings and sickness (src/feel.js). A day is real minutes. The three numbers of `eager`: a missed floor counts, and at `floors` in a row the wish turns
    feel: { from: 2, day: 15, tired: 6, cheer: 2, eager: { floors: 3, morale: -15, crowd: 12 }, drag: { chance: 0.6, morale: -8 }, // from: floor to clear first; drag: an unwilling fighter on the party
      sick: { chance: 0.04, minutes: 30, bed: 0.5, spread: 0.15, immune: 30 } }, // spread: per sick champion outside the infirmary, each floor
    // what stays with people (src/life.js). Chances are per event, floor or day; shares of strength otherwise
    life: { scar: { chance: 0.25, fear: 0.4, most: 2, cure: 3, weak: 0.15, strong: 0.1 },
      feud: { most: 2, from: -30, after: 30, friends: 40, cost: 0.05, thaw: 2, clash: 0.08, passed: 0.35, blame: 0.35 }, // from/after: the bond it starts at and the one peace leaves
      vow: { chance: 0.6, hears: 20, floors: 25, child: 60, kept: 0.03, most: 2, guilt: 0.04, ward: 60 }, // hears: bond needed to be told; floors: fought before it counts as broken, child: the same for a child of the fallen, who starts at level 1
      guard: { bond: 75, chance: 0.25, least: 0.5 }, // least: share of their own health the blow costs whoever steps in
      turns: 2, baby: 0.2, wait: 2, leaves: 0.04, found: 0.08, visit: 30, mail: 10, heir: 0.06 }, // wait: years on Earth before a partner may leave; visit and mail: real minutes
    homeDay: 5, // people sent home who count for Grace and loyalty, each real day
    loseMorale: 15, // most morale one floor can take from a champion who survives it
    woundMinutes: 5, legendAwayHours: 6, bleedTicks: 120,
    // tools/balance.js aims (bot minutes, about half a person's): no new floor under 40%, neither first tries nor a world's own share of won tries; most first tries 65-95%.
    // a typical party on floor n as the balance bot plays it (never past what can be owned)
    target: n => { const star = Math.min(5, 1.8 + n / 14); return { lvl: Math.min(Math.floor(star) * 10, Math.round(4 + n * 0.65)), star, party: n > 10 ? 5 : n > 5 ? 4 : 3 }; },
  };
})();
globalThis.Balance = Balance;
if (typeof module !== 'undefined') module.exports = Balance;
