// Tables for Meta: effects, buildings, quests, decrees, achievements, expeditions, gifts, titan, laws, perks, alignment.
const MetaData = (() => {
  const F = (faith, essence, ore, sigil, dust, echo) => {
    const r = {}; for (const [k, v] of Object.entries({ faith, essence, ore, sigil, dust, echo })) if (v) r[k] = v; return r;
  };
  const pct = v => Math.round(v * 100) + '%', pct1 = v => (v * 100).toFixed(1) + '%';

  // Every name Meta.effect() answers. 'mul' is 1 when nothing feeds it, 'add' is 0. Sources are stored as deltas:
  // a mul source of 0.1 means x1.1 (sources multiply), an add source is simply summed.
  const E = (kind, text, from) => ({ kind, text, from });
  const EFFECTS = {
    callDiscount: E('add', 'fraction off the price of a Call (0.1 = 10% cheaper)', 'circle, perks, laws, alignment'),
    callOdds: E('mul', 'multiplies the odds of 3 stars and up', 'perks, laws (the circle 5 and 10 bump is built into Champs)'),
    rosterCap: E('add', 'roster places on top of the base 12', 'barracks, houses, perks, laws'),
    yardXp: E('add', 'XP per real minute for each resting champion (Meta pays it)', 'yard, perks, laws'),
    arena: E('add', 'places in the arena', 'yard'),
    woundTime: E('mul', 'multiplies how long a wound lasts (lower is better, never under 0.25)', 'infirmary, perks, laws, alignment'),
    forgeMax: E('add', 'highest gear level the forge allows (total, 0 with no forge, at most 15)', 'forge, perks'),
    moraleRest: E('mul', 'multiplies every morale gain (Meta pays the resting trickle)', 'tavern, kitchen, perks, laws, alignment'),
    bondGain: E('mul', 'multiplies bond gains', 'tavern, perks, laws, alignment'),
    echoGain: E('mul', 'multiplies echo', 'memorial, perks, laws, alignment'),
    offlineHours: E('add', 'offline cap hours on top of the base 8', 'altar, perks'),
    faithMul: E('mul', 'multiplies faith income', 'altar, perks, laws, alignment'),
    xpMul: E('mul', 'multiplies XP', 'library, perks, laws'),
    atkMul: E('mul', 'multiplies champion attack', 'perks, laws, alignment'),
    hpMul: E('mul', 'multiplies champion health', 'perks, laws, alignment'),
    defMul: E('mul', 'multiplies champion defence', 'perks, laws, alignment'),
    critAdd: E('add', 'added critical chance (0.05 = 5 points)', 'perks, laws, alignment'),
    energyRate: E('mul', 'multiplies god energy gain in battle', 'perks, laws, alignment'),
    bleedTicks: E('add', 'ticks added to the bleeding window (Balance.bleedTicks is the base)', 'infirmary, perks, alignment'),
    essenceMul: E('mul', 'multiplies essence rewards', 'storehouse, perks, laws'),
    oreMul: E('mul', 'multiplies ore rewards', 'storehouse, perks, laws'),
    gearLuck: E('mul', 'multiplies gear drop chance and rarity luck', 'forge, perks, laws'),
    loyaltyGain: E('mul', 'multiplies loyalty gains', 'memorial, perks, laws, alignment'),
    breachDelay: E('add', 'real minutes added between breaches', 'perks, laws, alignment'),
    expedMul: E('mul', 'multiplies expedition hauls (used by Meta)', 'perks, laws'),
    startFaith: E('add', 'faith a new world starts with, on top (used by Meta)', 'perks'),
    startStores: E('add', 'essence and ore a new world starts with, on top (used by Meta)', 'perks'),
  };

  // ---- Sanctum ----
  const B = (name, blurb, fx, say) => ({ name, blurb, fx, levels: Array.from({ length: 10 }, (_, i) => say(i + 1, fx(i + 1))) });
  const BUILDINGS = {
    circle: B('Calling Circle', 'Where the Call goes out. The chalk has to be redrawn more often than you would think.',
      l => ({ callDiscount: 0.02 * (l - 1) }),
      (l, f) => (l === 1 ? 'Calls at full price.' : 'Calls ' + pct(f.callDiscount) + ' cheaper.') + (l >= 10 ? ' Far better odds.' : l >= 5 ? ' Better odds.' : '')),
    barracks: B('Barracks', 'Bunks, pegs for coats, and one shared kettle that causes most of the arguments. The errand board hangs by the door.',
      l => ({ rosterCap: 4 * l }), (l, f) => f.rosterCap + ' beds.'),
    houses: B('Houses', 'Small houses with real doors. People argue about who gets the one with the chimney. Every level builds another.',
      l => ({ rosterCap: 6 * l }), (l, f) => f.rosterCap + ' beds.'),
    kitchen: B('Kitchen', 'One long table, one pot, forty opinions about salt.',
      l => ({ moraleRest: 0.05 * l }), (l, f) => 'Morale recovers ' + pct(f.moraleRest) + ' better.'),
    storehouse: B('Storehouse', 'Shelves, labels, and a smell of rope. Less of what comes home goes missing.',
      l => ({ oreMul: 0.02 * l, essenceMul: 0.01 * l }), (l, f) => 'Ore +' + pct(f.oreMul) + ', essence +' + pct(f.essenceMul) + '.'),
    yard: B('Training Yard', 'Straw dummies who have never once fought back. Champions not on an errand practise here.',
      l => ({ yardXp: 3 * l, arena: 1 + [4, 7, 10].filter(n => l >= n).length }), (l, f) => 'Resting champions earn ' + f.yardXp + ' XP a minute. The arena has ' + (f.arena > 1 ? f.arena + ' places.' : 'one place.')),
    infirmary: B('Infirmary', 'Clean sheets, strong tea, and a nurse who is not impressed by the Stair. One more sick bed with every level.',
      l => ({ woundTime: -0.06 * l, bleedTicks: 8 * (l - 1) }),
      (l, f) => 'Wounds heal ' + pct(-f.woundTime) + ' faster.' + (f.bleedTicks ? ' The fallen last ' + (f.bleedTicks / 10).toFixed(1) + 's longer.' : '')),
    forge: B('Forge', 'Turns ore into things with an edge. The smith talks to the metal and the metal mostly listens.',
      l => ({ forgeMax: Math.round(1.5 * l), gearLuck: 0.04 * l }), (l, f) => 'Gear up to level ' + f.forgeMax + '. Gear luck +' + pct(f.gearLuck) + '.'),
    tavern: B('Tavern', 'Morale is mostly soup and being listened to. Both are served here.',
      l => ({ moraleRest: 0.12 * l, bondGain: 0.08 * l }), (l, f) => 'Morale recovers ' + pct(f.moraleRest) + ' better. Bonds grow ' + pct(f.bondGain) + ' faster.'),
    library: B('Library', 'Manuals left behind by people who climbed before. Some have notes in the margins. Some notes say run.',
      l => ({ xpMul: 0.03 * l }), (l, f) => 'All XP +' + pct(f.xpMul) + '.'),
    memorial: B('Memorial', 'Names cut into warm stone. People touch them on the way out. It helps.',
      l => ({ echoGain: 0.1 * (l - 1), loyaltyGain: 0.03 * (l - 1) }),
      (l, f) => l === 1 ? 'The dead are remembered.' : 'Echo +' + pct(f.echoGain) + '. Loyalty grows ' + pct(f.loyaltyGain) + ' faster.'),
    altar: B('Altar', 'Keeps the prayers coming in while you are elsewhere. Gods are allowed to be elsewhere.',
      l => ({ offlineHours: l, faithMul: 0.02 * (l - 1) }),
      (l, f) => 'Gathers faith for ' + (8 + l) + ' hours away.' + (f.faithMul ? ' Faith +' + pct(f.faithMul) + '.' : '')),
  };

  // ---- the secret heart: what somebody's acts have made them. It only tilts chances, and only from floor `from` up.
  // The player is never told, not even at the end: no screen, message or save field may show it. (Grace and Dread are the public side.)
  const HEART = {
    from: 20,
    cruel: { offered: 3, unwilling: 1 }, atone: { released: 1 }, full: 30, // counts in G.stats; `full` points of cruelty is as dark as it gets
    kind: [ // each deed that holds adds its weight; all together make 1. lost: somebody died in the fight being paid for
      { w: 0.3, held: G => !G.stats.offered }, // nobody was ever offered up
      { w: 0.2, held: (G, lost) => !G.stats.deaths && !lost }, // nobody has ever died
      { w: 0.15, held: G => !G.stats.unwilling && souls(G).some(c => globalThis.Champs.stays(c)) }, // somebody who has nowhere else to be, and none of them ever sent away
      { w: 0.15, held: G => souls(G).length >= 5 && souls(G).reduce((s, c) => s + c.morale, 0) >= 70 * souls(G).length }, // they are happy here
      { w: 0.1, held: G => G.stats.released >= 5 }, // let people go home
      { w: 0.1, held: G => G.stats.saved >= 20 }, // pulled people back from the brink
    ],
    // Rare and small on purpose: nobody should be able to feel a pattern.
    gift: h => 0.02 + 0.1 * h, giftSize: r => 1.15 + 0.45 * r * r, // chance that a win pays more, and how much (r is 0..1)
    foe: h => 0.03 + 0.15 * h, foeSize: r => 1.05 + 0.15 * r, foePay: 2, // chance of a stronger boss, how strong, and how much more it pays for each extra bit of strength
    sway: 0.15, // any reward lands within this much of what the floor page says, for everybody, so a gift does not stand out
  };
  const souls = G => Object.values(G.champs).filter(c => c.kind === 'soul');

  // ---- staff. One post per building and one person per post; the order is fixed, because a talent is a place in this list; `v` is what an unsuited one-star brings, Meta.postPower scales it ----
  const Post = (id, name, at, fx, v, jobs, blurb, say) => ({ id, name, at, fx, v, jobs, blurb, say });
  const POSTS = [
    Post('cook', 'Cook', 'kitchen', 'moraleRest', 0.12, ['Chef', 'Barista'], 'One kettle, one pot, forty opinions.', v => `Morale recovers ${pct(v)} better.`),
    Post('cleaner', 'Housekeeper', 'houses', 'loyaltyGain', 0.09, ['Gardener', 'Tailor'], 'Somebody has to get the Stair out of the carpets.', v => `Loyalty grows ${pct(v)} faster.`),
    Post('storekeeper', 'Storekeeper', 'storehouse', 'essenceMul', 0.04, ['Shopkeeper', 'Courier'], 'Knows where everything is. Will not tell you without a form.', v => `Essence from floors and errands +${pct1(v)}.`),
    Post('manager', 'Manager', 'barracks', 'expedMul', 0.07, ['Accountant', 'Police officer', 'Architect'], 'Runs the errand board. Owns the only working pen.', v => `Errands bring back ${pct(v)} more.`),
    Post('trainer', 'Trainer', 'yard', 'yardXp', 1.2, ['Police officer', 'Teacher'], 'Shouts encouragement. Mostly shouts.', v => `Resting champions earn ${v.toFixed(1)} more XP a minute.`),
    Post('nurse', 'Nurse', 'infirmary', 'woundTime', -0.05, ['Nurse', 'Doctor'], 'Not impressed by the Stair, or by you.', v => `Wounds heal ${pct(-v)} faster.`),
    Post('blacksmith', 'Blacksmith', 'forge', 'gearLuck', 0.06, ['Mechanic', 'Engineer', 'Electrician'], 'Can tell good metal by the sound it makes when dropped on a foot.', v => `Gear luck +${pct(v)}.`),
    Post('barkeep', 'Barkeep', 'tavern', 'bondGain', 0.09, ['Barista', 'Musician'], 'Listens. Remembers. Waters it down.', v => `Bonds grow ${pct(v)} faster.`),
    Post('librarian', 'Librarian', 'library', 'xpMul', 0.025, ['Teacher', 'Scientist', 'Journalist'], 'Reads the margins, where the useful parts are.', v => `All XP +${pct1(v)}.`),
    Post('chaplain', 'Chaplain', 'altar', 'faithMul', 0.035, ['Musician', 'Gardener'], 'Explains you to people. Kindly, on the whole.', v => `Faith +${pct1(v)}.`),
    Post('mason', 'Mason', 'memorial', 'echoGain', 0.06, ['Architect', 'Painter'], 'Cuts the names. Checks the spelling twice.', v => `Echo +${pct(v)}.`),
    Post('herald', 'Herald', 'circle', 'callDiscount', 0.015, ['Journalist', 'Programmer', 'Courier'], 'Reads the Call aloud, so it sounds like an offer.', v => `Calls ${pct1(v)} cheaper.`),
  ];

  // ---- main quests. `stat` is a measure name Meta understands ----
  const M = (id, title, text, stat, need, go, reward) => ({ id, title, text, stat, need, go, reward });
  const MAIN = [
    M('first_call', 'Three strangers', 'Call three people up from Earth. Look at who they are leaving behind.', 'stat:calls', 3, 'summon', F(60, 10)),
    M('floor1', 'The first step', 'Take your three up the Stair and clear floor 1. Nobody said it had to be elegant.', 'best', 1, 'stair', F(80, 30, 5)),
    M('level', 'A little stronger', 'Feed essence to a champion until they level up.', 'topLvl', 2, 'champs', F(80, 20)),
    M('floor2', 'Second landing', 'Clear floor 2. Somebody at home will want to hear about it.', 'best', 2, 'stair', F(100, 20, 10)),
    M('letter', 'Post for you', 'A family has written. Open the letter and answer it.', 'read', 1, 'letters', F(100, 20)),
    M('forge', 'Something sharper', 'Build the Forge. Kitchen knives only go so far.', 'build:forge', 1, 'sanctum:forge', F(120, 20, 25)),
    M('floor3', 'Getting the hang of it', 'Clear floor 3.', 'best', 3, 'stair', F(120, 25, 10)),
    M('floor5', 'The one with teeth', 'Floor 5 holds an elite. Beat it and Ledger owes you a favour.', 'best', 5, 'stair', F(150, 50, 20, 1)),
    M('beds', 'Room for ten more', 'Raise the Houses to level 3, so there is somewhere to put the next ten.', 'build:houses', 3, 'sanctum:houses', F(500, 40, 20)),
    M('equip', 'Dressed for it', 'Put a piece of gear on a champion.', 'worn', 1, 'champs', F(100, 20, 30)),
    M('decree', 'Office hours', 'Finish one daily decree and claim it. Even gods have a to-do list.', 'stat:decrees', 1, 'goals', F(150, 40, 10)),
    M('miracle', 'Small mercies', 'Visit Earth and do something for somebody. Or to somebody. Your call.', 'stat:miracles', 1, 'earth', F(150, 20)),
    M('floor7', 'Above the clouds', 'Clear floor 7.', 'best', 7, 'stair', F(180, 60, 25)),
    M('yard', 'Homework', 'Raise the Training Yard to level 2 so the resting ones keep busy.', 'build:yard', 2, 'sanctum:yard', F(150, 80)),
    M('lvl10', 'What are they made of', 'Raise a champion to level 10 and see how far they are from what they could be.', 'topLvl', 10, 'champs', F(200, 100, 20)),
    M('floor10', 'The first gate', 'Floor 10 is a boss. Losing is normal the first time. Bring a mender.', 'best', 10, 'stair', F(400, 150, 50, 1, 200)),
    M('exped', 'Errands', 'Send a spare champion on an expedition. They bring things back, and stories.', 'stat:expeds', 1, 'sanctum:errands', F(150, 60, 30)),
    M('upgrade', 'Hammer time', 'Upgrade a piece of gear at the forge.', 'stat:forges', 1, 'sanctum:forge', F(150, 40, 40)),
    M('floor12', 'Full hands', 'Clear floor 12 and your god powers are complete.', 'best', 12, 'stair', F(220, 80, 30)),
    M('law', 'Because I said so', 'Declare a commandment. Every one of them costs something.', 'stat:laws', 1, 'earth', F(200, 60)),
    M('floor15', 'Salt and echoes', 'Clear floor 15.', 'best', 15, 'stair', F(300, 120, 50, 1)),
    M('tavern', 'Last orders', 'Build the Tavern. Frightened people fight badly.', 'build:tavern', 1, 'sanctum:tavern', F(200, 80, 30)),
    M('promote', 'Moved up in the world', 'Promote a champion at their level cap to another star.', 'stat:promotes', 1, 'champs', F(300, 150, 40)),
    M('floor20', 'Second gate', 'Clear floor 20. The clockwork will not wind itself down.', 'best', 20, 'stair', F(600, 250, 80, 1, 300)),
    M('bond', 'Thick as thieves', 'Keep champions fighting together until two of them reach a bond of 30.', 'topBond', 30, 'stair', F(300, 120)),
    M('titan', 'Something enormous', 'Take a swing at this week’s Titan. Nobody dies. It just hurts your pride.', 'stat:titans', 1, 'goals', F(300, 150, 60)),
    M('library', 'Read the manual', 'Build the Library.', 'build:library', 1, 'sanctum:library', F(300, 150, 40)),
    M('floor25', 'Quarter of the way', 'Clear floor 25.', 'best', 25, 'stair', F(500, 250, 100, 1)),
    M('circle3', 'Better chalk', 'Raise the Calling Circle to level 3.', 'build:circle', 3, 'sanctum:circle', F(500, 100)),
    M('floor30', 'Third gate', 'Clear floor 30. Beyond it, a new world becomes possible.', 'best', 30, 'stair', F(900, 400, 120, 2, 300)),
    M('party', 'A full table', 'Have twenty champions at once. Learn their names. Some of them.', 'champs', 20, 'summon', F(600, 300, 60)),
    M('floor35', 'Lantern light', 'Clear floor 35.', 'best', 35, 'stair', F(800, 400, 120, 1)),
    M('star4', 'Remarkable people', 'Have a champion of 4 stars or more, by luck or by work.', 'topStar', 4, 'champs', F(700, 400)),
    M('floor40', 'Fourth gate', 'Clear floor 40.', 'best', 40, 'stair', F(1200, 600, 180, 2, 300)),
    M('lvl30', 'Old hands', 'Raise a champion to level 30.', 'topLvl', 30, 'champs', F(900, 600)),
    M('floor50', 'Halfway to the landing', 'Clear floor 50. Ledger has started using your name with respect.', 'best', 50, 'stair', F(1800, 900, 250, 3, 500)),
    M('altar5', 'Keep the light on', 'Raise the Altar to level 5.', 'build:altar', 5, 'sanctum:altar', F(1500, 500)),
    M('floor60', 'Sixth gate', 'Clear floor 60.', 'best', 60, 'stair', F(2500, 1300, 350, 2, 400)),
    M('star5', 'Stuff of songs', 'Have a champion of 5 stars.', 'topStar', 5, 'champs', F(2000, 1200, 200)),
    M('floor70', 'Upside down, right way up', 'Clear floor 70.', 'best', 70, 'stair', F(3500, 1800, 450, 2, 500)),
    M('floor80', 'The long winter', 'Clear floor 80.', 'best', 80, 'stair', F(5000, 2600, 600, 3, 600)),
    M('barracks8', 'Room for everyone', 'Raise the Houses to level 8.', 'build:houses', 8, 'sanctum:houses', F(4000, 2000, 300)),
    M('floor90', 'Among other gods', 'Clear floor 90.', 'best', 90, 'stair', F(7000, 3600, 800, 3, 800)),
    M('star6', 'Past the rulebook', 'Have a champion of 6 stars.', 'topStar', 6, 'champs', F(6000, 4000, 500)),
    M('floor100', 'The Landing', 'Clear floor 100 and see who has been waiting there.', 'best', 100, 'stair', F(12000, 6000, 1500, 5, 1500)),
    M('genesis', 'Begin again', 'Perform Genesis. Your finest champion becomes a legend of the next world.', 'genesis', 1, 'goals', F(3000, 1000, 200, 3, 1000, 50)),
  ];

  // ---- daily decrees: ev is the event that counts, need(best) scales, when is a condition Meta checks ----
  const D = (id, title, text, ev, need, go, when, weight) => ({ id, title, text, ev, need: typeof need === 'function' ? need : () => need, go, when, weight: weight || 1 });
  const DAILY = [
    D('win1', 'Go up', 'Clear any floor. Old ones count.', 'win', 1, 'stair'),
    D('win3', 'Keep climbing', 'Win 3 floors.', 'win', 3, 'stair'),
    D('win5', 'Stair master', 'Win 5 floors. Old ones count.', 'win', 5, 'stair', 'deep'),
    D('new1', 'Somewhere new', 'Clear a floor for the first time.', 'first', 1, 'stair', 'early'),
    D('clean', 'Not a scratch', 'Win a floor with three stars. A lower one is allowed.', 'perfect', 1, 'stair'),
    D('kills', 'Pest control', 'Defeat enemies on the Stair.', 'kill', b => 12 + Math.min(48, b), 'stair'),
    D('kills2', 'Spring cleaning', 'Defeat a great many enemies.', 'kill', b => 30 + Math.min(90, b * 2), 'stair', 'deep'),
    D('saved', 'Not today', 'Pull a fallen champion back before the end.', 'saved', 1, 'stair', 'deep'),
    D('call1', 'A new face', 'Call somebody up from Earth.', 'call', 1, 'summon', 'room'),
    D('call3', 'Recruiting drive', 'Call 3 people.', 'call', 3, 'summon', 'room'),
    D('lvl1', 'Growth', 'Level up a champion.', 'levelup', 1, 'champs', 'levels'),
    D('lvl5', 'Growth spurt', 'Gain 5 champion levels.', 'levelup', 5, 'champs', 'levels'),
    D('promote', 'Ceremony', 'Promote a champion.', 'promote', 1, 'champs', 'promotable'),
    D('mira1', 'Look down', 'Do one thing on Earth.', 'miracle', 1, 'earth'),
    D('mira3', 'Meddling', 'Do 3 things on Earth.', 'miracle', 3, 'earth'),
    D('mira6', 'Busy afternoon', 'Do 6 things on Earth.', 'miracle', 6, 'earth', 'deep'),
    D('event', 'Make some news', 'Give a city something to talk about: a festival, or something worse.', 'event', 1, 'earth'),
    D('exped1', 'Send word', 'Send an expedition.', 'exped', 1, 'sanctum:errands', 'spare'),
    D('exped2', 'Two errands', 'Send 2 expeditions.', 'exped', 2, 'sanctum:errands', 'spare2'),
    D('home', 'Welcome back', 'Collect a returning expedition. One hour is enough.', 'claim', 1, 'sanctum:errands', 'spare'),
    D('forge1', 'Sparks', 'Upgrade any gear once.', 'forge', 1, 'sanctum:forge', 'forge'),
    D('forge3', 'Smithing day', 'Upgrade gear 3 times.', 'forge', 3, 'sanctum:forge', 'forge'),
    D('gear', 'Finders keepers', 'Find a new piece of gear.', 'gear', 1, 'stair', 'early'),
    D('build', 'Renovations', 'Raise any Sanctum building.', 'build', 1, 'sanctum', 'buildable'),
    D('titan', 'Poke the giant', 'Attempt the Titan.', 'titan', 1, 'goals', 'titan'),
    D('bond', 'Company', 'Win floors with friends at your side.', 'win', 4, 'stair', 'deep'),
    D('offer', 'Homeward', 'Send one champion home to their family.', 'release', 1, 'champs', 'crowded'),
  ];
  // the reward of one decree at a given best floor, and of the chest for finishing all three
  const decreeReward = (b, i) => [F(80 + 9 * b, 0, 4 + b), F(60 + 6 * b, 25 + 4 * b), F(110 + 11 * b, 10 + 2 * b)][i % 3];
  const chestReward = b => F(200 + 20 * b, 60 + 8 * b, 20 + 2 * b, b >= 10 ? 1 : 0, 100);

  // ---- achievements ----
  const TIER = [null, F(120, 20), F(300, 100, 30, 0, 50), F(900, 400, 100, 1, 150), F(3000, 1500, 400, 3, 500, 10)];
  const ACH = [];
  const A = (group, rows) => rows.forEach(([id, title, text, stat, need, tier, secret]) => ACH.push({ id, group, title, text, stat, need, reward: TIER[tier], secret: !!secret }));
  A('climb', [
    ['c1', 'One small step', 'Clear floor 1.', 'best', 1, 1], ['c5', 'Head for heights', 'Clear floor 5.', 'best', 5, 1],
    ['c10', 'Gatecrasher', 'Clear floor 10.', 'best', 10, 2], ['c25', 'Thin air', 'Clear floor 25.', 'best', 25, 2],
    ['c50', 'Halfway house', 'Clear floor 50.', 'best', 50, 3], ['c75', 'Nosebleed seats', 'Clear floor 75.', 'best', 75, 3],
    ['c100', 'The Landing', 'Clear floor 100.', 'best', 100, 4], ['c120', 'There was more', 'Clear floor 120.', 'best', 120, 4, 1],
    ['cs30', 'Tidy work', 'Earn 30 floor stars.', 'stars', 30, 2], ['cs150', 'Immaculate', 'Earn 150 floor stars.', 'stars', 150, 3],
    ['ct1', 'David', 'Attempt a Titan.', 'stat:titans', 1, 1], ['ct10', 'Regular customer', 'Attempt Titans 10 times.', 'stat:titans', 10, 2],
    ['cb1', 'Neighbourhood watch', 'Win a breach on Earth.', 'stat:breachWins', 1, 1], ['cb10', 'The rift closes here', 'Win 10 breaches.', 'stat:breachWins', 10, 3],
  ]);
  A('souls', [
    ['s1', 'Somebody', 'Call your first person.', 'stat:calls', 1, 1], ['s25', 'A small village', 'Call 25 people.', 'stat:calls', 25, 2],
    ['s100', 'A real town', 'Call 100 people.', 'stat:calls', 100, 3], ['s500', 'Depopulation', 'Call 500 people.', 'stat:calls', 500, 4],
    ['sl10', 'Seasoned', 'Raise a champion to level 10.', 'topLvl', 10, 1], ['sl30', 'Veteran', 'Raise a champion to level 30.', 'topLvl', 30, 2],
    ['sl60', 'Force of nature', 'Raise a champion to level 60.', 'topLvl', 60, 4], ['st3', 'Talent', 'Have a 3 star champion.', 'topStar', 3, 1],
    ['st4', 'Prodigy', 'Have a 4 star champion.', 'topStar', 4, 2], ['st5', 'Once a generation', 'Have a 5 star champion.', 'topStar', 5, 3],
    ['st7', 'Golden', 'Have a 7 star champion.', 'topStar', 7, 4], ['sp10', 'Honours list', 'Promote 10 times.', 'stat:promotes', 10, 3],
    ['sb30', 'Friendly', 'Two champions reach a bond of 30.', 'topBond', 30, 1], ['sb100', 'Inseparable', 'A bond reaches 100.', 'topBond', 100, 3],
  ]);
  A('earth', [
    ['e1', 'Hello down there', 'Perform a miracle.', 'stat:miracles', 1, 1], ['e50', 'Hands on', 'Perform 50 miracles.', 'stat:miracles', 50, 2],
    ['e500', 'Cannot leave it alone', 'Perform 500 miracles.', 'stat:miracles', 500, 3], ['eb25', 'Word gets around', 'Average belief reaches 25.', 'belief', 25, 1],
    ['eb50', 'Household name', 'Average belief reaches 50.', 'belief', 50, 2], ['eb90', 'Practically weather', 'Average belief reaches 90.', 'belief', 90, 4],
    ['ef1', 'Party planner', 'Throw a festival.', 'stat:ev_festival', 1, 1], ['ef10', 'Social calendar', 'Throw 10 festivals.', 'stat:ev_festival', 10, 2],
    ['el1', 'Legislator', 'Declare a commandment.', 'stat:laws', 1, 1], ['el20', 'Changeable', 'Declare 20 commandments, not all at once.', 'stat:laws', 20, 2],
    ['ex1', 'Out and about', 'Collect an expedition.', 'stat:claims', 1, 1], ['ex50', 'Travel agent', 'Collect 50 expeditions.', 'stat:claims', 50, 3],
  ]);
  A('collection', [
    ['k10', 'Field notes', 'Meet 10 kinds of enemy.', 'codexEnemies', 10, 1], ['k30', 'Naturalist', 'Meet 30 kinds of enemy.', 'codexEnemies', 30, 2],
    ['k50', 'Complete bestiary', 'Meet 50 kinds of enemy.', 'codexEnemies', 50, 4], ['kp3', 'Sightseer', 'See 3 acts of the Stair.', 'codexPlaces', 3, 1],
    ['kp10', 'Full tour', 'See all 10 acts.', 'codexPlaces', 10, 3], ['kl1', 'Old friends', 'Gain a Legend.', 'codexLegends', 1, 1],
    ['kl8', 'League', 'Gather 8 Legends.', 'codexLegends', 8, 2], ['kl24', 'Everyone came', 'Gather all 24 Legends.', 'codexLegends', 24, 4],
    ['kc15', 'Full house', 'Have 15 champions at once.', 'champs', 15, 2], ['kc40', 'Fire regulations', 'Have 40 champions at once.', 'champs', 40, 3],
  ]);
  A('mercy', [
    ['m1', 'Catch', 'Save a fallen champion.', 'stat:saved', 1, 1], ['m25', 'Safety net', 'Save 25.', 'stat:saved', 25, 2],
    ['m100', 'Nobody left behind', 'Save 100.', 'stat:saved', 100, 3], ['mr1', 'Go on home', 'Release a champion to their family.', 'stat:released', 1, 1],
    ['mr10', 'Let them go', 'Release 10.', 'stat:released', 10, 2], ['mg25', 'Kindly', 'Reach 25 Grace.', 'grace', 25, 1],
    ['mg85', 'Insufferably good', 'Reach 85 Grace.', 'grace', 85, 3], ['mm', 'Flowers, anyway', 'Lose 10 souls and keep their names.', 'stat:deaths', 10, 2],
  ]);
  A('dread', [
    ['d1', 'Zap', 'Smite somebody on Earth.', 'stat:smites', 1, 1], ['d25', 'Short temper', 'Smite 25 times.', 'stat:smites', 25, 2],
    ['dp', 'Something going round', 'Release a plague.', 'stat:ev_plague', 1, 1], ['dm', 'Look up', 'Drop a meteor.', 'stat:ev_meteor', 1, 1],
    ['dm10', 'Geologist', 'Drop 10 meteors.', 'stat:ev_meteor', 10, 3], ['do1', 'Nothing wasted', 'Offer a champion to another.', 'stat:offered', 1, 1],
    ['do20', 'They have noticed', 'Offer 20 champions.', 'stat:offered', 20, 3], ['dd25', 'Feared', 'Reach 25 Dread.', 'dread', 25, 1],
    ['dd85', 'The reason for locks', 'Reach 85 Dread.', 'dread', 85, 3],
  ]);
  A('craft', [
    ['f1', 'Some assembly', 'Raise a building.', 'stat:builds', 1, 1], ['f20', 'Contractor', 'Raise buildings 20 times.', 'stat:builds', 20, 2],
    ['f10', 'Topped out', 'Take a building to level 10.', 'maxBuild', 10, 3], ['fa', 'Grand designs', 'Have 90 building levels.', 'buildSum', 90, 4],
    ['fu1', 'Clang', 'Upgrade gear.', 'stat:forges', 1, 1], ['fu100', 'Ringing ears', 'Upgrade gear 100 times.', 'stat:forges', 100, 3],
    ['fg1', 'Heirloom', 'Find gear of the highest rarity.', 'stat:topRar', 4, 3], ['fg100', 'Hoarder', 'Find 100 pieces of gear.', 'stat:gear', 100, 2],
    ['fx1', 'New management', 'Perform Genesis.', 'genesis', 1, 4], ['fx5', 'Serial creator', 'Perform Genesis 5 times.', 'genesis', 5, 4],
  ]);
  A('oddities', [
    ['o_loss', 'Tactical retreat', 'Lose a floor. It happens to the best gods.', 'stat:losses', 1, 1, 1],
    ['o_stub', 'Stubborn', 'Try the same floor 10 times.', 'maxTries', 10, 2, 1],
    ['o_rich', 'Sitting on it', 'Hold 10,000 faith without spending it.', 'faith', 10000, 2, 1],
    ['o_sig', 'Saving it for best', 'Hold 10 sigils.', 'sigil', 10, 2, 1],
    ['o_owl', 'Gods do not sleep', 'Win a floor between two and four in the morning.', 'stat:owl', 1, 1, 1],
    ['o_week', 'Creature of habit', 'Collect 7 welcome gifts.', 'days', 7, 2, 1],
    ['o_month', 'Part of the furniture', 'Collect 28 welcome gifts.', 'days', 28, 3, 1],
    ['o_both', 'Mixed messages', 'Throw a festival and drop a meteor.', 'mixed', 2, 2, 1],
    ['o_pen', 'Pen pal', 'Receive 50 letters.', 'stat:letters', 50, 3, 1],
    ['o_chest', 'Teacher’s favourite', 'Open 10 decree chests.', 'stat:chests', 10, 3, 1],
    ['o_hammer', 'Percussive maintenance', 'Upgrade gear 25 times. It was not all necessary.', 'stat:forges', 25, 2, 1],
  ]);

  // ---- expeditions. stories are picked when claimed; {name} is one of the party ----
  const X = (id, name, hours, floor, classes, traits, text, pay, stories) => ({ id, name, hours, floor, classes, traits, text, pay, stories });
  // pay: share of an ordinary haul for each resource
  const EXPEDS = [
    X('orchard', 'Windfall gathering', 1, 0, ['warden', 'mender'], ['cheerful', 'generous'], 'Fruit fell through from the first act. Somebody should pick it up.', { faith: 2, essence: 0.6 },
      ['{name} came back sticky and delighted.', '{name} ate the first six. Quality control.', 'A tree asked {name} for directions. They gave them.', '{name} brought a basket to the neighbours on the way home.']),
    X('scrap', 'Scrapyard round', 1, 0, ['warden', 'blade', 'digger'], ['ambitious', 'curious'], 'Bits of clockwork keep landing in car parks.', { ore: 1.5, faith: 0.5 },
      ['{name} found a gear the size of a table and insisted on carrying it.', 'A dog followed {name} home and has not been discussed since.', '{name} haggled with a magpie and lost gracefully.', '{name} took apart a clock to see why it was still ticking. It stopped.']),
    X('errand', 'Door to door', 1, 0, ['oracle', 'mender', 'piper'], ['chatty', 'shy'], 'Tell people about you, politely. No leaflets.', { faith: 3 },
      ['{name} was invited in for tea at nine separate houses.', '{name} got one door slammed and counted it as engagement.', 'An old man told {name} he had always suspected.', '{name} ran out of answers and started making up good ones.']),
    X('notes', 'Night class', 1, 3, ['oracle', 'ember'], ['curious', 'lazy'], 'Sit with the old climbing manuals.', { essence: 1.4 },
      ['{name} fell asleep on page four and learned it anyway.', '{name} found a note in the margin in their own handwriting. Unsettling.', '{name} argued with a footnote and won.', '{name} now says "technically" a great deal.']),
    X('hunt', 'Rooftop hunt', 4, 0, ['hunter', 'shade', 'trapper'], ['brave', 'grumpy'], 'Small things escaped the Stair and live in the gutters.', { essence: 1, faith: 1, ore: 0.3 },
      ['{name} chased something across eleven roofs. It was a plastic bag. The twelfth was not.', '{name} came back with a scratch and a very detailed account of it.', 'A baker paid {name} in bread for clearing the chimney.', '{name} let the smallest one go and will not say why.']),
    X('mine', 'The old quarry', 4, 4, ['warden', 'lancer', 'digger', 'brawler'], ['loyal', 'brave'], 'There is ore under the hill where the first act dripped through.', { ore: 2.5 },
      ['{name} struck something that rang like a bell for an hour.', '{name} sang down the shaft to keep spirits up. Mixed results.', 'The foreman offered {name} a real job. They considered it.', '{name} emerged grey from head to toe and pleased about it.']),
    X('pilgrim', 'Pilgrims’ road', 4, 6, ['mender', 'oracle', 'piper'], ['generous', 'romantic'], 'Walk with the people who walk for you.', { faith: 4, essence: 0.3 },
      ['{name} carried a stranger’s bag for thirty miles.', '{name} attended an unplanned wedding and caught the flowers.', 'Somebody asked {name} what you are like. They were kind about it.', '{name} got blisters and a following.']),
    X('salvage', 'Fallen lanterns', 4, 8, ['ember', 'shade', 'trapper'], ['anxious', 'curious'], 'Lights drift down from above. Some are still warm.', { essence: 1.8, ore: 0.8 },
      ['{name} caught a lantern and it thanked them.', '{name} insisted on gloves, and was right to.', 'One lantern followed {name} to bed. It is still there.', '{name} found a tiny letter inside one and posted it on.']),
    X('deep', 'Under the roots', 8, 10, ['blade', 'shade', 'warden', 'digger'], ['brave', 'loyal'], 'The Stair goes down a little way too. Nobody mentions it.', { ore: 2, essence: 2, faith: 0.5 },
      ['{name} counted the steps down, then counted fewer on the way up.', '{name} shared their last biscuit with something polite in the dark.', 'A door said no. {name} knocked anyway.', '{name} came back quiet and unusually fond of daylight.']),
    X('vigil', 'Long vigil', 8, 5, ['mender', 'oracle', 'warden'], ['shy', 'loyal'], 'Keep watch over the sleeping city until morning.', { faith: 5, essence: 0.5 },
      ['{name} saw the sunrise and reported it as though it were news.', '{name} talked a man out of a bad haircut at four in the morning.', 'Nothing happened. {name} says that is the point.', '{name} and a night baker are now firm friends.']),
    X('market', 'Trading run', 8, 15, ['hunter', 'lancer', 'brawler'], ['ambitious', 'chatty'], 'The Clockwork Market accepts almost anything as payment.', { ore: 3, faith: 2 },
      ['{name} traded a button for a crate and still feels guilty.', '{name} was offered a year of their life back and took the cash.', 'A stallholder remembered {name} from next week.', '{name} bought one thing they did not need. It hums.']),
    X('garden', 'Cuttings from the Garden', 8, 30, ['ember', 'oracle', 'piper'], ['curious', 'romantic'], 'Other gods planted things and left. Take a few cuttings.', { essence: 3.5, sigil: 1 },
      ['{name} pruned a god’s roses and was not struck down.', 'A flower asked {name} to stay. They had a shift in the morning.', '{name} found an abandoned throne and tried it. Too hard.', '{name} brought home a seedling and has named it after you.']),
    X('family', 'Sunday visit', 4, 2, [], ['romantic', 'generous', 'cheerful'], 'Go and see their people. They come back steadier.', { faith: 2 },
      ['{name} was fed until they could not stand.', '{name} mended a shelf that had waited since spring.', 'The smallest one would not let go of {name}’s sleeve.', '{name} told them about the Stair, the funny parts only.']),
  ];

  // ---- welcome gifts: one per day you turn up, waiting as long as needed; the list repeats after 28 ----
  const G = (name, reward) => ({ name, reward });
  const GIFTS = [
    G('A warm bun', F(150)), G('A bag of glow', F(0, 80)), G('Honest ore', F(0, 0, 40)), G('A spare sigil', F(0, 0, 0, 1)), G('Collection plate', F(300)), G('Star crumbs', F(0, 0, 0, 0, 150)), G('Week one hamper', F(600, 200, 80, 1, 200)),
    G('Candles, assorted', F(350)), G('Essence in a jar', F(0, 180)), G('A sack of nails', F(0, 0, 90)), G('Fan mail', F(450, 60)), G('Star dust, swept', F(0, 0, 0, 0, 200)), G('Another sigil', F(0, 0, 0, 1)), G('Week two hamper', F(1000, 400, 150, 1, 300)),
    G('Tithe', F(600)), G('Bottled thunder', F(0, 300)), G('Good steel', F(0, 0, 150)), G('Two sigils', F(0, 0, 0, 2)), G('Choir practice', F(800)), G('A pocket of stars', F(0, 0, 0, 0, 300)), G('Week three hamper', F(1500, 700, 250, 2, 300)),
    G('Harvest tribute', F(1000)), G('Deep essence', F(0, 500)), G('Skyfall iron', F(0, 0, 250)), G('Sigil and ribbon', F(0, 0, 0, 2)), G('Echo in a shell', F(0, 0, 0, 0, 0, 10)), G('A very large pie', F(1500, 300)), G('The month’s crown', F(3000, 1500, 500, 5, 900, 20)),
  ];

  // ---- weekly Titan ----
  const TITANS = ['The Unfinished Colossus', 'Grandmother Avalanche', 'The Ferry That Walks', 'Old Nine Ovens', 'The Census Taker', 'A Very Large Heron', 'The Sleeper’s Fist', 'Mount Regret'];
  const TITAN_TIERS = [[500, 'Noticed', F(200, 60)], [2000, 'A nuisance', F(400, 150, 50)], [6000, 'It flinched', F(800, 300, 100, 1)], [15000, 'Limping', F(1200, 600, 180, 1, 100)],
    [40000, 'On one knee', F(2000, 1000, 300, 1, 200)], [100000, 'Timber', F(3500, 1800, 500, 2, 300)], [300000, 'Folklore', F(6000, 3000, 900, 3, 500, 10)]].map(([score, name, reward]) => ({ score, name, reward }));

  // ---- commandments: lean is the pull on alignment while in force (+Grace, -Dread) ----
  const L = (id, name, lean, gain, price, fx) => ({ id, name, lean, gain, price, fx });
  const LAWS = [
    L('rest', 'Thou shalt take weekends', 2, 'Morale recovers much faster and wounds mend sooner.', 'Resting champions earn less XP.', { moraleRest: 0.8, woundTime: -0.15, yardXp: -3 }),
    L('tithe', 'Thou shalt tithe', -2, 'Faith income up a quarter.', 'Champions warm to you more slowly.', { faithMul: 0.25, loyaltyGain: -0.3 }),
    L('drill', 'Rise before dawn and drill', -1, 'All XP up, and more in the yard.', 'Morale recovers slowly.', { xpMul: 0.2, yardXp: 3, moraleRest: -0.4 }),
    L('neighbour', 'Look after thy neighbour', 3, 'Bonds and loyalty grow faster.', 'Less essence: nobody wants to take.', { bondGain: 0.4, loyaltyGain: 0.25, essenceMul: -0.15 }),
    L('steel', 'Every hand shall hold steel', -2, 'Champions hit harder.', 'And are less careful about being hit.', { atkMul: 0.12, defMul: -0.15 }),
    L('helmet', 'Wear a sensible hat', 1, 'Champions are much sturdier.', 'They hit a little softer.', { defMul: 0.2, hpMul: 0.06, atkMul: -0.08 }),
    L('door', 'Bar the doors at dusk', 0, 'Breaches come much less often.', 'People pray less behind locked doors.', { breachDelay: 10, faithMul: -0.15 }),
    L('open', 'Turn nobody away', 2, 'Room for more, and cheaper Calls.', 'The good ones are harder to spot.', { rosterCap: 6, callDiscount: 0.08, callOdds: -0.15 }),
    L('chosen', 'Only the worthy may answer', -1, 'Far better odds on the Call.', 'Fewer beds: the unworthy are not housed.', { callOdds: 0.3, rosterCap: -4 }),
    L('dig', 'Dig where you stand', 0, 'Much more ore.', 'Faith suffers for all the holes.', { oreMul: 0.3, faithMul: -0.1 }),
    L('festival', 'There shall be dancing', 1, 'Energy flows faster in battle and morale lifts.', 'Hangovers: defence down.', { energyRate: 0.15, moraleRest: 0.4, defMul: -0.1 }),
    L('blood', 'The fallen feed the living', -3, 'Echo and essence surge.', 'Nobody quite trusts you.', { echoGain: 0.4, essenceMul: 0.15, loyaltyGain: -0.4, bondGain: -0.2 }),
    L('lottery', 'Let chance decide', 0, 'Gear luck and critical hits up.', 'Expeditions wander off and bring less.', { gearLuck: 0.35, critAdd: 0.05, expedMul: -0.2 }),
    L('roam', 'Go and see the world', 1, 'Expeditions haul far more.', 'The yard stands half empty.', { expedMul: 0.35, yardXp: -3, xpMul: -0.05 }),
  ];
  const MAX_LAWS = 3;

  // ---- Genesis perks, bought with echo. Level n costs cost * grow^(n-1); fx is per level ----
  const P = (id, name, text, max, cost, grow, fx) => ({ id, name, text, max, cost, grow, fx });
  const PERKS = [
    P('faith', 'Remembered Prayers', '+8% faith income per level.', 10, 6, 1.5, { faithMul: 0.08 }),
    P('might', 'Old Strength', '+4% champion attack per level.', 10, 8, 1.55, { atkMul: 0.04 }),
    P('vigor', 'Deep Roots', '+4% champion health per level.', 10, 8, 1.55, { hpMul: 0.04 }),
    P('hide', 'Thick Skin', '+5% champion defence per level.', 8, 6, 1.55, { defMul: 0.05 }),
    P('edge', 'Fine Aim', '+1.5 points of critical chance per level.', 6, 10, 1.6, { critAdd: 0.015 }),
    P('wisdom', 'Inherited Wisdom', '+8% XP per level.', 10, 6, 1.5, { xpMul: 0.08 }),
    P('essence', 'Residue', '+8% essence per level.', 8, 6, 1.55, { essenceMul: 0.08 }),
    P('ore', 'Rich Seams', '+8% ore per level.', 8, 5, 1.5, { oreMul: 0.08 }),
    P('luck', 'Lucky Stars', '+5% odds of 3 stars and up per level.', 5, 20, 1.8, { callOdds: 0.05 }),
    P('thrift', 'Familiar Voice', 'Calls 3% cheaper per level.', 5, 15, 1.7, { callDiscount: 0.03 }),
    P('beds', 'Spare Room', '+2 roster places per level.', 8, 8, 1.5, { rosterCap: 2 }),
    P('spark', 'Divine Spark', '+8% god energy per level.', 6, 12, 1.6, { energyRate: 0.08 }),
    P('grip', 'Long Grip', 'The fallen bleed 1.5s longer per level.', 6, 12, 1.6, { bleedTicks: 15 }),
    P('mend', 'Quick Healing', 'Wounds 6% shorter per level.', 6, 8, 1.55, { woundTime: -0.06 }),
    P('cheer', 'Good Company', 'Morale recovers faster.', 5, 10, 1.5, { moraleRest: 0.2 }),
    P('kin', 'Kindred', 'Bonds and loyalty grow 10% faster per level.', 5, 10, 1.6, { bondGain: 0.1, loyaltyGain: 0.1 }),
    P('echo', 'Louder Echo', '+10% echo per level.', 8, 15, 1.7, { echoGain: 0.1 }),
    P('night', 'Patient God', '+1 offline hour per level.', 6, 10, 1.6, { offlineHours: 1 }),
    P('wall', 'Old Wards', 'Breaches 2 minutes further apart per level.', 5, 10, 1.6, { breachDelay: 2 }),
    P('loot', 'Magpie Blessing', '+10% gear luck per level.', 6, 10, 1.6, { gearLuck: 0.1 }),
    P('roads', 'Known Roads', 'Expeditions haul 10% more per level.', 6, 8, 1.55, { expedMul: 0.1 }),
    P('dowry', 'Dowry', 'New worlds begin with 400 more faith per level.', 8, 6, 1.5, { startFaith: 400 }),
    P('pantry', 'Stocked Pantry', 'New worlds begin with 150 more essence and ore per level.', 8, 6, 1.5, { startStores: 150 }),
  ];
  const echoFor = best => Math.round(best * best / 20);

  // ---- alignment tiers: `at` is the |alignment| needed; only the highest reached applies ----
  const T = (at, name, text, fx) => ({ at, name, text, fx });
  const ALIGN = {
    neutral: T(0, 'Unremarkable', 'People have not made up their minds about you.', {}),
    grace: [
      T(10, 'Well-meaning', 'Loyalty grows a little faster.', { loyaltyGain: 0.1 }),
      T(25, 'Kindly', 'Loyalty grows faster and wounds mend sooner.', { loyaltyGain: 0.2, woundTime: -0.1 }),
      T(45, 'Beloved', 'Loyalty, healing and a sturdier flock.', { loyaltyGain: 0.3, woundTime: -0.15, hpMul: 0.06 }),
      T(65, 'Radiant', 'Champions endure, and hold on longer when they fall.', { loyaltyGain: 0.4, woundTime: -0.2, hpMul: 0.1, bleedTicks: 20 }),
      T(85, 'Saint of Saints', 'They would follow you anywhere, and do.', { loyaltyGain: 0.5, woundTime: -0.25, hpMul: 0.14, bleedTicks: 40, bondGain: 0.25, moraleRest: 0.4 }),
    ],
    dread: [
      T(10, 'Unsettling', 'Fear pays a little. Faith up.', { faithMul: 0.05 }),
      T(25, 'Stern', 'More faith, harder blows.', { faithMul: 0.1, atkMul: 0.04 }),
      T(45, 'Feared', 'Faith, attack and echo.', { faithMul: 0.15, atkMul: 0.08, echoGain: 0.15 }),
      T(65, 'Terrible', 'They fight as if you are watching. You are.', { faithMul: 0.2, atkMul: 0.12, echoGain: 0.3, critAdd: 0.04 }),
      T(85, 'The Thing Above', 'Nobody sleeps well. Everybody pays.', { faithMul: 0.3, atkMul: 0.16, echoGain: 0.5, critAdd: 0.07, energyRate: 0.15, breachDelay: 5 }),
    ],
  };

  return { EFFECTS, BUILDINGS, HEART, POSTS, MAIN, DAILY, decreeReward, chestReward, ACH, EXPEDS, GIFTS, TITANS, TITAN_TIERS, LAWS, MAX_LAWS, PERKS, echoFor, ALIGN };
})();
globalThis.MetaData = MetaData;
if (typeof module !== 'undefined') module.exports = MetaData;
