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
  const FOE_HP = [[1, 163], [4, 185], [7, 300], [10, 440], [12, 1400], [15, 1800], [20, 1850], [25, 1880], [30, 2050], [45, 2250], [60, 2800], [100, 7000]];
  const FOE_ATK = [[1, 15], [4, 19], [7, 34], [10, 52], [12, 108], [15, 127], [20, 128], [25, 130], [30, 145], [45, 154], [60, 185], [100, 420]];
  // the Undercroft keeps its own middle floors, so that making the Stair harder does not reach down there
  const UNDER_HP = FOE_HP.map(([n, v]) => [n, { 12: 1000, 15: 1420, 20: 1500, 25: 1530, 30: 1950, 45: 2200 }[n] || v]);
  const UNDER_ATK = FOE_ATK.map(([n, v]) => [n, { 12: 88, 15: 112, 20: 112, 25: 113, 30: 142, 45: 152 }[n] || v]);
  const grow = (lvl, star) => (1 + 0.09 * (lvl - 1)) * Math.pow(1.28, star - 1);
  return {
    // champions: multiply by the class factors (around 1.0) in HeroData.CLASSES
    champ: (lvl, star) => ({ hp: 110 * grow(lvl, star), atk: 12 * grow(lvl, star), def: 10 * (1 + 0.05 * (lvl - 1)) * Math.pow(1.15, star - 1), spd: 60, crit: 0.06, critDmg: 1.6 }),
    damage: (atk, def) => atk * 100 / (100 + Math.max(0, def)),
    power: s => Math.round((s.hp * 0.12 + s.atk * 1.6 * s.haste * (1 + s.crit * (s.critDmg - 1)) + s.def * 0.6)),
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
    partyMax: best => best >= 10 ? 5 : best >= 5 ? 4 : 3,
    // enemies: one ordinary foe on floor n; elites x3 hp x1.4 atk, bosses x11 hp x1.9 atk
    foe: n => ({ hp: along(FOE_HP, n), atk: along(FOE_ATK, n), def: 4 + n * 1.1 }),
    elite: { hp: 3, atk: 1.4 }, boss: { hp: 11, atk: 1.9 },
    advise: n => n > 30 ? 1.3 : n > 10 ? (n % 5 ? 1.4 : 1.6) : n % 5 === 0 ? 1.3 : n < 5 ? 0.7 : 1, // advised power over the typical party: what bot fights needed for even odds (tools/balance.js prints them)
    foeCount: n => Math.min(16, 5 + Math.floor(n / 4)), // whole floor, spread over its waves
    floorTime: 75, // seconds before a floor is lost
    // rewards for a first clear; later clears give `repeat` of it and no stardust
    reward: n => ({ faith: 60 + 14 * n, essence: 14 + 5 * n, ore: n < 3 ? 0 : 6 + 2 * n, dust: n % 10 === 0 ? 300 : n % 5 === 0 ? 100 : 20 }),
    repeat: 0.6, floorXp: n => 34 + 13 * n, gearChance: (n, first = true) => first && n % 10 === 0 ? 1 : first && n % 5 === 0 ? 0.7 : 0.28, // only a first boss clear promises gear
    // faith from Earth for each real minute of play; belief is the average over cities, 0-100
    faithRate: belief => 3 + belief * 0.35, offlineShare: 0.6, startBelief: 12, start: { faith: 250, essence: 40, ore: 20, sigil: 1, echo: 0 },
    call: { one: 120, ten: 1080, odds: [0.62, 0.28, 0.085, 0.015], extra: [0.35, 0.35, 0.2, 0.08, 0.02], /* stars of potential on top of the ones they arrive with */ pityThree: 10, pityFour: 50 },
    building: (k, lvl) => ({ faith: Math.round(180 * Math.pow(1.75, lvl)), ore: Math.round(12 * Math.pow(1.7, lvl)) }), // price of going from lvl to lvl + 1
    miracle: { heal: 20, gift: 15, match: 40, job: 10, move: 25, power: 150, festival: 120 }, // faith price of kind acts; cruel ones are free but cost Grace
    miracleBelief: { perAct: 1.5, perCityPerHour: 6 }, // real hours; stops belief being farmed by clicking
    breachMinutes: 25, // real minutes of open play between breaches, longer after floors are cleared
    legendFloor: 10, // legends join the Stair party once this floor is cleared
    loseMorale: 15, // most morale one floor can take from a champion who survives it
    woundMinutes: 5, legendAwayHours: 6, bleedTicks: 120,
    // tools/balance.js aims (bot minutes, about half a person's): floor 5 first try 85%, floor 10 about half, 11-19 65-90%, elites and bosses 40-70%.
    // a typical party on floor n as the balance bot plays it (never past what can be owned)
    target: n => { const star = Math.min(5, 1.8 + n / 14); return { lvl: Math.min(Math.floor(star) * 10, Math.round(4 + n * 0.65)), star, party: n > 10 ? 5 : n > 5 ? 4 : 3 }; },
  };
})();
globalThis.Balance = Balance;
if (typeof module !== 'undefined') module.exports = Balance;
