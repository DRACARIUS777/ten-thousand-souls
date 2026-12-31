// The Stair: acts, what lives on it, its favourites, the floor modifiers and the god powers.
const TowerData = (() => {
  const pal = (sky, far, mid, ground, accent, ink) => ({ sky, far, mid, ground, accent, ink });
  const ACTS = [], ENEMIES = {}, BOSSES = {};

  // factors are relative to Balance.foe(floor): hp, atk, def, spd, range, size
  const ROLES = {
    swarmer: [0.6, 0.7, 0.6, 1.25, 30, 0.75], brute: [1.9, 1.35, 1.3, 0.7, 40, 1.35], archer: [0.75, 0.9, 0.7, 0.85, 240, 0.95],
    caster: [0.75, 1.0, 0.7, 0.8, 220, 1], healer: [0.9, 0.55, 0.8, 0.85, 190, 1], charger: [1.0, 1.05, 0.9, 1.5, 34, 1.05],
    shielder: [1.6, 0.7, 1.8, 0.75, 36, 1.2], bomber: [0.65, 0.6, 0.6, 1.05, 30, 0.9], thief: [0.7, 0.8, 0.7, 1.45, 30, 0.85],
  };
  const sk = (energy, fx) => ({ energy, fx });
  const SKILLS = {
    brute: [sk(60, { type: 'hit', mult: 1.8, target: 'enemy', also: [{ type: 'stun', ticks: 8 }] })],
    caster: [sk(70, { type: 'aoe', mult: 1.2, r: 70 })],
    healer: [sk(50, { type: 'heal', mult: 2.2, target: 'low' })],
    shielder: [sk(60, { type: 'shield', mult: 1.6, target: 'all' })],
    charger: [sk(50, { type: 'blink', mult: 1.5 })],
    archer: [sk(80, { type: 'multi', mult: 0.7, n: 3 })],
  };

  function act(a, foes, elite, boss) {
    const n = ACTS.length + 1;
    const add = ([id, name, role, shape, color, accent, feature, text, extra]) => {
      const [hp, atk, def, spd, range, size] = ROLES[role];
      ENEMIES[id] = { name, act: n, role, hp, atk, def, spd, range, size, skills: SKILLS[role] || [], text, look: { shape, color, accent, feature }, ...extra };
      return id;
    };
    const [bid, name, title, lines, shape, color, accent, feature, mech] = boss;
    BOSSES[bid] = { name, title, lines, act: n, role: 'boss', hp: 1, atk: 1, def: 1.2, spd: 0.8, range: 60, size: 2.4, skills: [], mech, text: `${name}, ${title}.`, look: { shape, color, accent, feature } };
    ACTS.push({ ...a, enemies: foes.map(add), elite: add(elite), boss: bid });
  }

  act({ id: 'orchard', name: 'The Drowned Orchard', palette: pal('#bfe6d8', '#6fae9a', '#3f7f6b', '#2f5b4a', '#f2a03d', '#12262a'), blurb: 'Fruit trees standing in still water. The fruit is heavier than it should be.' }, [
    ['windfall', 'Windfall', 'swarmer', 'blob', '#f2a03d', '#7a3b12', 'stem', 'Fallen fruit that resents it.'],
    ['bogroot', 'Bog Root', 'brute', 'plant', '#5c7a3f', '#2b3d1f', 'knot fists', 'Slow, patient, very heavy.'],
    ['reedling', 'Reed Archer', 'archer', 'humanoid', '#7d9a52', '#4a6b2a', 'reed bow', 'Shoots from the shallows.'],
    ['mossnurse', 'Moss Nurse', 'healer', 'plant', '#7fc29b', '#f7f1d5', 'white blossoms', 'Tends the others. Deal with her first.'],
  ], ['twinpear', 'The Twin Pear', 'brute', 'blob', '#d9c23f', '#5c4a10', 'seam down middle', 'Cut it and there are two of it.', { mech: [{ type: 'split', at: 0.5, into: 'windfall', n: 4 }] }],
  ['odile', 'Odile', 'who kept the orchard watered', ['I watered every tree. Nobody came back to eat.', 'You will ask them to climb too. Then you will stop asking.', 'Mind the water. It was always rising.'],
    'plant', '#3f7f6b', '#f2a03d', 'watering crown', [{ type: 'flood', every: 90, mult: 1.1 }, { type: 'summon', every: 110, enemy: 'windfall', n: 2, max: 5 }]]);

  act({ id: 'market', name: 'The Clockwork Market', palette: pal('#ffe3a3', '#e8a94e', '#b86a2c', '#6b3f22', '#2a7f86', '#24160e'), blurb: 'Stalls that open and shut on the second. Everything is for sale, mostly teeth of gears.' }, [
    ['cogmite', 'Cog Mite', 'swarmer', 'insect', '#c9842f', '#3a2412', 'gear back', 'Winds itself and runs at you.'],
    ['pickpocket', 'Tin Pickpocket', 'thief', 'machine', '#8aa3a8', '#2a7f86', 'long fingers', 'Steals the energy right out of your hand.'],
    ['porter', 'Iron Porter', 'shielder', 'machine', '#7a7f86', '#e3a72f', 'shutter shield', 'Puts itself and its awning between you and the rest.'],
    ['crier', 'Spring Crier', 'archer', 'bird', '#d65a31', '#ffe3a3', 'brass beak', 'Calls prices and throws coins hard.'],
    ['tinker', 'Night Tinker', 'healer', 'humanoid', '#5d6b8a', '#e3a72f', 'oil can', 'Repairs what you break.'],
  ], ['appraiser', 'The Appraiser', 'shielder', 'machine', '#b88a2f', '#2a7f86', 'lens dome', 'While its glass is up, your blows come back.', { mech: [{ type: 'mirror', every: 90, dur: 30, back: 0.35 }] }],
  ['bellwether', 'Bellwether', 'the last shopkeeper', ['Closing time was a suggestion. I never took it.', 'My god liked a bargain. I was the bargain.', 'Everything must go.'],
    'machine', '#b86a2c', '#2a7f86', 'clock face', [{ type: 'summon', every: 100, enemy: 'cogmite', n: 3, max: 6 }, { type: 'enrage', at: 0.35, atk: 0.4, haste: 0.4 }]]);

  act({ id: 'cathedral', name: 'The Salt Cathedral', palette: pal('#f4eee6', '#d9c7c0', '#b79a9e', '#8a6f7a', '#2a7a8c', '#2a1c25'), blurb: 'A nave cut from white salt. Sound carries. So does sorrow.' }, [
    ['brinewisp', 'Brine Wisp', 'caster', 'ghost', '#cfe8ea', '#2a7a8c', 'halo of crystals', 'Bursts of salt over a small patch.'],
    ['chorister', 'Hollow Chorister', 'healer', 'ghost', '#e6d3da', '#8a3f55', 'open mouth', 'Sings the others whole again.'],
    ['pillar', 'Salt Penitent', 'brute', 'humanoid', '#d9c7c0', '#8a6f7a', 'crust', 'Kneels, then stands, then hits.'],
    ['censer', 'Swinging Censer', 'bomber', 'machine', '#c9a23a', '#f4eee6', 'smoke', 'Goes off when broken. Stand back.'],
    ['acolyte', 'Lost Acolyte', 'charger', 'humanoid', '#2a7a8c', '#f4eee6', 'bell rope', 'Runs straight for your healer.'],
  ], ['sexton', 'The Sexton', 'brute', 'humanoid', '#8a6f7a', '#f4eee6', 'great bell', 'The bell stops everyone where they stand.', { mech: [{ type: 'freeze', every: 100, ticks: 14 }] }],
  ['aurelie', 'Aurelie', 'first voice of the choir', ['I sang for her until she stopped listening.', 'Hold still. This part is quiet.', 'Every note I hit comes back. So will yours.'],
    'ghost', '#f4eee6', '#8a3f55', 'salt veil', [{ type: 'mirror', every: 110, dur: 35, back: 0.4 }, { type: 'summon', every: 140, enemy: 'brinewisp', n: 1, max: 3 }]]);

  // soft: this act's foes, but not its boss, ask for less power than their numbers say (only used for the advised power above floor 70)
  act({ id: 'hive', soft: 0.72, name: 'The Hive of Lanterns', palette: pal('#3b2a1a', '#7a4a16', '#c4781a', '#4a2c0e', '#e3a72f', '#1a0f05'), blurb: 'Paper combs glowing from inside. Something hums in every one.' }, [
    ['glowbee', 'Lamp Bee', 'swarmer', 'insect', '#e3a72f', '#3b2a1a', 'lit belly', 'Never alone.'],
    ['waxguard', 'Wax Guard', 'shielder', 'insect', '#e0a72e', '#7a4a16', 'wax plate', 'Holds the door.'],
    ['stinger', 'Needle Wasp', 'charger', 'insect', '#d6641a', '#1a0f05', 'long sting', 'Dives at the back line.'],
    ['fuseling', 'Fuse Moth', 'bomber', 'bird', '#f08a3c', '#e3a72f', 'sparking wings', 'Bursts into flame when it falls.'],
  ], ['drummer', 'Hive Drummer', 'brute', 'insect', '#a85f10', '#e3a72f', 'drum belly', 'Hurt it and the whole comb goes wild.', { mech: [{ type: 'enrage', at: 0.6, atk: 0.5, haste: 0.5 }] }],
  ['ysolde', 'Ysolde', 'who lit ten thousand lamps', ['A lamp for every soul he sent me. I ran out of shelves.', 'My children will see you out.', 'Burn bright. It does not last.'],
    'insect', '#e3a72f', '#d6641a', 'lantern abdomen', [{ type: 'summon', every: 80, enemy: 'glowbee', n: 3, max: 7 }, { type: 'bombs', every: 100, mult: 1.2, r: 70 }]]);

  act({ id: 'desert', name: 'The Glass Desert', palette: pal('#ffb86b', '#f2e2b8', '#79c7c5', '#d9b46a', '#e0432f', '#2b1d12'), blurb: 'Dunes fused into bright glass. Your reflection arrives a little late.' }, [
    ['shardling', 'Shardling', 'swarmer', 'beast', '#79c7c5', '#2b1d12', 'glass spines', 'Small and sharp.'],
    ['sunarcher', 'Noon Archer', 'archer', 'humanoid', '#e0432f', '#f2e2b8', 'mirror bow', 'Shoots three at once when ready.'],
    ['dunewyrm', 'Dune Wyrm', 'charger', 'fish', '#d9b46a', '#79c7c5', 'fin', 'Swims under the sand, comes up behind.'],
    ['glazier', 'Glazier', 'caster', 'humanoid', '#4f9e9c', '#ffb86b', 'blowpipe', 'Molten glass, thrown.'],
    ['magpie', 'Heat Magpie', 'thief', 'bird', '#2b1d12', '#79c7c5', 'bright trinket', 'Takes your energy, keeps it.'],
  ], ['mirage', 'The Mirage', 'caster', 'ghost', '#ffd9a0', '#e0432f', 'two faces', 'Puts your front line at the back.', { mech: [{ type: 'swap', every: 90 }] }],
  ['cassia', 'Cassia', 'the far walker', ['I walked until the sand melted behind me.', 'Which of you is in front? Are you sure?', 'He said keep going. He never said stop.'],
    'humanoid', '#e0432f', '#79c7c5', 'long glass cloak', [{ type: 'swap', every: 100 }, { type: 'bombs', every: 80, mult: 1.3, r: 75 }]]);

  act({ id: 'library', name: 'The Library of Teeth', palette: pal('#2f3d2e', '#566b45', '#8a3b2e', '#3d2a22', '#f3e9c6', '#120d0a'), blurb: 'Quiet, please. The shelves are listening and some of them bite.' }, [
    ['folio', 'Snapping Folio', 'swarmer', 'book', '#8a3b2e', '#f3e9c6', 'teeth', 'Overdue and hungry.'],
    ['librarian', 'Stern Librarian', 'caster', 'humanoid', '#566b45', '#f3e9c6', 'spectacles', 'Shushes a whole area.'],
    ['atlas', 'Heavy Atlas', 'brute', 'book', '#3f5a7a', '#c9a23a', 'brass corners', 'The biggest book there is.'],
    ['bookmark', 'Ribbon Snake', 'charger', 'beast', '#c4402f', '#f3e9c6', 'forked ribbon', 'Slides to the page at the back.'],
    ['inkpot', 'Ink Pot', 'bomber', 'blob', '#1f2440', '#8a9bd6', 'cork', 'Spills everywhere when it breaks.'],
  ], ['index', 'The Index', 'brute', 'book', '#c9a23a', '#8a3b2e', 'thousand tabs', 'Tear it and the pages come alive.', { mech: [{ type: 'split', at: 0.55, into: 'folio', n: 4 }] }],
  ['grimsby', 'Master Grimsby', 'who wrote every name down', ['Yours is here too. Page nine hundred.', 'My god stopped reading halfway. Rude.', 'I will file you under former.'],
    'book', '#8a3b2e', '#f3e9c6', 'open jaws', [{ type: 'devour', every: 70, mult: 0.04 }, { type: 'summon', every: 100, enemy: 'folio', n: 3, max: 6 }]]);

  act({ id: 'upside', soft: 0.72, name: 'The Upside-Down City', palette: pal('#7fb4e8', '#e6e1d3', '#c65b7c', '#4b5468', '#e3a72f', '#171b28'), blurb: 'Rooftops below, pavements above. Nobody will explain.' }, [
    ['pigeon', 'Roof Pigeon', 'swarmer', 'bird', '#8a8fa3', '#c65b7c', 'neck sheen', 'Flies in the wrong direction, at you.'],
    ['lamppost', 'Bent Lamppost', 'shielder', 'machine', '#4b5468', '#e3a72f', 'glass head', 'Stands where you want to stand.'],
    ['tenant', 'Falling Tenant', 'bomber', 'humanoid', '#c65b7c', '#e6e1d3', 'suitcase', 'Arrives from above, loudly.'],
    ['cabbie', 'Mad Cab', 'charger', 'machine', '#e3a72f', '#171b28', 'checker stripe', 'No fare, no brakes.'],
    ['widow', 'Window Widow', 'archer', 'ghost', '#e6e1d3', '#7fb4e8', 'flowerpot', 'Throws the geraniums.'],
  ], ['conductor', 'The Conductor', 'caster', 'humanoid', '#31385a', '#e3a72f', 'peaked cap', 'All change. Your line-up too.', { mech: [{ type: 'swap', every: 80 }] }],
  ['pennock', 'Mayor Pennock', 'elected by a single voter', ['I ran unopposed. My god was very thorough.', 'Round here, up is a matter of policy.', 'The drains are backing up. Forward.'],
    'giant', '#c65b7c', '#e3a72f', 'sash and chain', [{ type: 'flood', every: 70, mult: 1.2 }, { type: 'swap', every: 120 }]]);

  act({ id: 'winter', name: 'The Winter That Stayed', palette: pal('#cfe3f5', '#8fb0d6', '#5a7ea8', '#eef4fa', '#d94f30', '#15233a'), blurb: 'It was meant to last a season. It liked it here.' }, [
    ['snowkin', 'Snowkin', 'swarmer', 'blob', '#eef4fa', '#d94f30', 'carrot', 'Cheerful until it reaches you.'],
    ['yak', 'Frost Yak', 'charger', 'beast', '#8fb0d6', '#15233a', 'icicle horns', 'Lowers its head and goes.'],
    ['icewife', 'Ice Wife', 'healer', 'ghost', '#bfe0f5', '#5a7ea8', 'shawl', 'Keeps the others frozen whole.'],
    ['sleet', 'Sleet Crow', 'archer', 'bird', '#31476b', '#cfe3f5', 'frost feathers', 'Spits needles of ice.'],
    ['drift', 'Walking Drift', 'brute', 'giant', '#dbe9f7', '#5a7ea8', 'buried sled', 'A whole snowbank, annoyed.'],
  ], ['rimejaw', 'Rimejaw', 'brute', 'beast', '#5a7ea8', '#d94f30', 'frozen mane', 'Howls, and the field goes still.', { mech: [{ type: 'freeze', every: 90, ticks: 16 }] }],
  ['hollis', 'Old Hollis', 'who waited for spring', ['She said wait here. So I did.', 'Cold keeps things. That is all I wanted.', 'Sit down. Stay a while.'],
    'giant', '#8fb0d6', '#d94f30', 'red scarf', [{ type: 'freeze', every: 110, ticks: 15 }, { type: 'flood', every: 80, mult: 1.1 }, { type: 'enrage', at: 0.3, atk: 0.3, haste: 0.3 }]]);

  act({ id: 'garden', name: 'The Garden of Other Gods', palette: pal('#fbd3e0', '#a8d672', '#e06a8e', '#4f8a4b', '#6a3f9e', '#20121f'), blurb: 'Every bed was somebody else\'s project. The weeding was never done.' }, [
    ['cherub', 'Stray Cherub', 'archer', 'bird', '#fbd3e0', '#6a3f9e', 'tiny bow', 'Unemployed and bitter.'],
    ['idol', 'Chipped Idol', 'shielder', 'machine', '#c9b58a', '#6a3f9e', 'cracked face', 'Still expects worship.'],
    ['nectar', 'Nectar Priest', 'healer', 'plant', '#e06a8e', '#a8d672', 'cup', 'Pours life back into them.'],
    ['hound', 'Prayer Hound', 'charger', 'beast', '#6a3f9e', '#fbd3e0', 'ribbons', 'Fetches the weakest.'],
    ['oracleweed', 'Oracle Weed', 'caster', 'plant', '#4f8a4b', '#e3a72f', 'one eye', 'Knows where you will stand.'],
  ], ['gardener', 'The Under-Gardener', 'brute', 'humanoid', '#4f8a4b', '#e06a8e', 'shears', 'Plants more help as he goes.', { mech: [{ type: 'summon', every: 90, enemy: 'hound', n: 2, max: 4 }] }],
  ['seraphine', 'Seraphine', 'favourite of three gods running', ['Three gods chose me. Three gods got bored.', 'You have his eyes. All of you do.', 'Go on. Show me you will finish.'],
    'humanoid', '#6a3f9e', '#e3a72f', 'broken halos', [{ type: 'mirror', every: 120, dur: 30, back: 0.3 }, { type: 'summon', every: 130, enemy: 'cherub', n: 2, max: 4 }, { type: 'enrage', at: 0.3, atk: 0.35, haste: 0.35 }]]);

  act({ id: 'landing', name: 'The Landing', palette: pal('#fff1c9', '#e3a72f', '#e8892b', '#7a5a3a', '#2a7f86', '#2a2233'), blurb: 'The top step. A small office, a kettle, and whoever is left.' }, [
    ['stamp', 'Rubber Stamp', 'brute', 'machine', '#b8392b', '#fff1c9', 'DENIED', 'Comes down hard.'],
    ['memo', 'Paper Flock', 'swarmer', 'bird', '#fff1c9', '#2a7f86', 'folded wings', 'Endless correspondence.'],
    ['auditor', 'Auditor', 'caster', 'humanoid', '#4a5560', '#e3a72f', 'abacus', 'Adds up, then subtracts you.'],
    ['usher', 'Silent Usher', 'healer', 'ghost', '#e8892b', '#fff1c9', 'torch', 'Shows the others back in.'],
    ['doorman', 'The Doorman', 'shielder', 'humanoid', '#2a7f86', '#e3a72f', 'epaulettes', 'No appointment, no entry.'],
  ], ['registrar', 'The Registrar', 'brute', 'humanoid', '#7a5a3a', '#b8392b', 'stacked trays', 'Takes a number. Takes yours.', { mech: [{ type: 'freeze', every: 110, ticks: 12 }, { type: 'split', at: 0.5, into: 'memo', n: 4 }] }],
  ['adam', 'Adam Vell', 'the first one anybody Called', ['I climbed all of it. Nobody was up here.', 'You are about to do to them what was done to me.', 'Then do it kindly. Come on.'],
    'humanoid', '#e3a72f', '#2a2233', 'plain work coat', [{ type: 'bombs', every: 100, mult: 1.3, r: 75 }, { type: 'mirror', every: 130, dur: 30, back: 0.3 }, { type: 'swap', every: 150 }, { type: 'summon', every: 140, enemy: 'memo', n: 3, max: 6 }, { type: 'enrage', at: 0.3, atk: 0.35, haste: 0.3 }]]);

  // each boss against Balance.boss (its own character, not the floor), and the factor that evens out Titan damage
  const BOSS_HP = [0.9, 0.75, 1.0, 1, 0.9, 0.8, 0.75, 0.75, 0.75, 0.75], BOSS_ATK = [0.85, 0.7, 1.0, 0.9, 0.9, 0.75, 0.75, 0.7, 0.7, 0.6];
  const TITAN = [0.89, 0.89, 1.06, 0.88, 1.12, 0.85, 1.13, 1.27, 0.95, 1.04];
  Object.values(BOSSES).forEach((b, i) => { b.hp = BOSS_HP[i]; b.atk = BOSS_ATK[i]; b.titan = TITAN[i]; });

  const MODS = {
    stout: { name: 'Stout', text: 'Enemies have more health.', hp: 1.15 },
    keen: { name: 'Keen', text: 'Enemies hit harder.', atk: 1.1 },
    plated: { name: 'Plated', text: 'Enemies are armoured.', def: 1.6 },
    swift: { name: 'Swift', text: 'Enemies move and strike faster.', spd: 1.25, haste: 1.1 },
    crowded: { name: 'Crowded', text: 'More of them than usual.', count: 3, hp: 0.9 },
    hush: { name: 'Hush', text: 'Your energy returns slowly.', energy: 0.6 },
    cold: { name: 'Thin Air', text: 'The fallen bleed out faster.', bleed: 0.65 },
    thorns: { name: 'Thorns', text: 'Melee attackers get pricked.', thorns: 0.12 },
  };

  const POWERS = {
    smite: { name: 'Smite', cost: 25, cd: 3, floor: 1, target: 'point', text: 'Strike a spot. Damages and briefly stuns enemies there.' },
    mend: { name: 'Mend', cost: 30, cd: 5, floor: 2, target: 'point', text: 'Heal everyone of yours near a spot.' },
    ward: { name: 'Ward', cost: 25, cd: 8, floor: 4, target: 'all', text: 'A shield on each of yours.' },
    refuse: { name: 'Refuse Death', cost: 50, cd: 6, floor: 6, target: 'downed', text: 'No. Get one fallen champion back up.' },
    inspire: { name: 'Inspire', cost: 35, cd: 12, floor: 9, target: 'all', text: 'Yours strike harder and faster for a while.' },
    slow: { name: 'Slow Time', cost: 40, cd: 14, floor: 12, target: 'all', text: 'Everything on their side crawls.' },
  };

  const INTROS = [
    'The first step is wet. It usually is.', 'Something ripe drops behind you.', 'Hold the bank until the water settles.', 'The trees lean in to see who came.', 'One pear here has been arguing with itself.',
    'The path goes under for a while.', 'Somebody left a ladder. Nobody left the orchard.', 'Reeds, and eyes between the reeds.', 'The water is up to the second branch.', 'Odile still has her watering can.',
    'Every shutter rises at once.', 'Mind your pockets. Mind your miracles.', 'A clock strikes thirteen and looks pleased.', 'The price of passage has gone up.', 'Someone would like a second opinion on your worth.',
    'Gears under the cobbles, turning your way.', 'A sign reads: no refunds, no survivors.', 'The porters do not move for customers.', 'Last orders.', 'Bellwether is taking stock.',
    'The floor crunches. It is all salt.', 'A choir without a congregation.', 'Light the lantern and keep it lit.', 'The air tastes of old tears.', 'The bell rope is already moving.',
    'White pews, occupied.', 'Do not whisper. It carries.', 'A procession that never reached the altar.', 'The last candle is still warm.', 'Aurelie takes a breath.',
    'The hum gets into your teeth.', 'Paper walls, honest fire.', 'A comb splits and something yawns.', 'Follow the lamps. Do not count them.', 'Somewhere below, a drum.',
    'Wax on the stairs. Step carefully.', 'The guards have never let anyone by.', 'Too bright to see what is coming.', 'The queen knows your smell now.', 'Ysolde has one shelf left.',
    'Your reflection climbs beside you.', 'No shade. None at all.', 'The sand rings when you walk on it.', 'Something large passes underneath.', 'You see yourselves ahead, in the wrong order.',
    'Glass flowers, sharp ones.', 'A caravan, fused mid-step.', 'Noon has been here for years.', 'Footprints lead on. Only one set.', 'Cassia does not turn around.',
    'Please return your champions by closing.', 'A page turns on its own.', 'The card catalogue growls.', 'Silence, enforced.', 'Every tab is marked with a name.',
    'The ladders move when you do not look.', 'Fines are payable in blood.', 'A whole shelf has come loose.', 'You find your own biography. It is thin.', 'Master Grimsby wets his pencil.',
    'Watch the sky. You are standing on it.', 'A tram goes by overhead, or under.', 'Washing lines, pegged to nothing.', 'The pigeons have formed a committee.', 'All tickets, please.',
    'Rain falls upward from the gutters.', 'A door marked Out leads further in.', 'Every window has a face in it.', 'Vote early. Leave late.', 'Mayor Pennock cuts the ribbon.',
    'Your breath hangs where you left it.', 'A snowman wearing someone\'s hat.', 'Keep the lantern out of the wind.', 'The calendar here says February. Always.', 'Howling, close.',
    'A sled with nobody pulling it.', 'The lake is solid. Mostly.', 'Do not sit down, however nice it sounds.', 'One window lit, far off.', 'Old Hollis asks if it is spring.',
    'Statues of people nobody prays to.', 'The roses remember another owner.', 'A fountain full of unanswered wishes.', 'Something is pruning, fast.', 'The Under-Gardener waves you in.',
    'Half a temple, grown over.', 'The bees here are tiny saints.', 'A throne with moss on it. Several.', 'The gate was never locked.', 'Seraphine has seen your sort.',
    'Carpet. After all that, carpet.', 'Please take a number.', 'Filing cabinets to the horizon.', 'Somebody has left the kettle on.', 'The Registrar looks up, once.',
    'Your whole climb, in a manila folder.', 'A window shows Earth, very small.', 'The last corridor is short.', 'One more step. Truly.', 'The door says Gods. The man in it is not one.',
  ];

  return { ACTS, ENEMIES, BOSSES, MODS, POWERS, INTROS };
})();
globalThis.TowerData = TowerData;
if (typeof module !== 'undefined') module.exports = TowerData;
