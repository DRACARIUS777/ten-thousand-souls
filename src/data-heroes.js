// Champion tables: classes, skills, traits, gear and the things people say on the Stair.
// Skill/unique `fx` is read by the arena. Conventions: `mult` is in multiples of the user's atk (dot: total over `ticks`,
// revive `hp`: share of max hp). atk/def/spd/haste/hp values are fractions (0.2 = 20%), crit/critDmg are flat additions,
// debuff `v` is the positive amount taken away. 10 ticks = 1 second.
const HeroData = (() => {
  const CLASSES = Object.fromEntries(Object.entries({
    warden: ['Warden', 'Stands in the doorway so nobody else has to.', 1.5, 0.8, 1.5, 0.9, 45, 0.9, '#2f5d86', 0],
    blade: ['Blade', 'Close work, quickly done.', 1.1, 1.15, 1.0, 1.05, 45, 1.05, '#b8392b', 0],
    lancer: ['Lancer', 'Hits the one in front and the one behind him.', 1.15, 1.05, 1.1, 1.0, 90, 0.95, '#2a7f86', 1],
    hunter: ['Hunter', 'Prefers to have this conversation from over there.', 0.8, 1.15, 0.75, 1.0, 340, 1.05, '#5aa845', 2],
    ember: ['Ember', 'Fire in wide portions. Stand back.', 0.75, 1.3, 0.7, 0.95, 300, 0.85, '#cf6d2e', 2],
    shade: ['Shade', 'Finds whoever is already bleeding.', 0.85, 1.25, 0.8, 1.25, 45, 1.1, '#5b3a6b', 1],
    mender: ['Mender', 'Keeps everyone on their feet and complains about it.', 0.9, 0.8, 0.9, 1.0, 280, 0.95, '#f3b51b', 2],
    oracle: ['Oracle', 'Knows what happens next and tries to argue with it.', 0.85, 0.95, 0.85, 1.0, 260, 1.0, '#b84a6e', 2],
    brawler: ['Brawler', 'Learned to fight in queues. Every punch does them good.', 1.15, 1.0, 1.05, 1.05, 45, 1.1, '#b5533c', 0],
    digger: ['Gravedigger', 'Swings a shovel. Armour does not stay on for long.', 1.2, 1.1, 1.05, 0.9, 70, 0.85, '#6b7a5a', 0],
    trapper: ['Trapper', 'Was here an hour before you, with string.', 0.85, 1.0, 0.85, 1.05, 210, 1.0, '#8a6a2f', 1],
    piper: ['Piper', 'Nobody has ever marched backwards to this tune.', 0.9, 0.9, 0.9, 1.05, 250, 1.0, '#3b8f8a', 2],
  }).map(([k, [name, blurb, hp, atk, def, spd, range, haste, color, row]]) => [k, { name, blurb, hp, atk, def, spd, range, haste, color, row }])); // row: where they stand, 0 front to 2 back

  // skill: id: [name, cls, kind, energy, text, fx]
  const hit = (mult, target = 'enemy') => ({ type: 'hit', mult, target });
  const aoe = (mult, r) => ({ type: 'aoe', mult, r });
  const buff = (stat, v, ticks, target = 'self') => ({ type: 'buff', stat, v, ticks, target });
  const debuff = (stat, v, ticks, r) => ({ type: 'debuff', stat, v, ticks, ...(r && { r }) });
  const heal = (mult, target) => ({ type: 'heal', mult, target });
  const shield = (mult, target) => ({ type: 'shield', mult, target });
  const dot = (mult, ticks, r) => ({ type: 'dot', mult, ticks, ...(r && { r }) });
  const stun = (ticks, r) => ({ type: 'stun', ticks, ...(r && { r }) });
  const passive = (stat, v) => ({ type: 'passive', stat, v });
  const also = (fx, ...more) => ({ ...fx, also: more });

  const skillRows = {
    // class skills
    hold: ['Hold the Line', 'warden', 'class', 40, 'Draws nearby enemies and braces behind a shield.', also({ type: 'taunt', ticks: 40, r: 160 }, shield(2.2, 'self'))],
    cleave: ['Wide Swing', 'blade', 'class', 40, 'Cuts everyone within reach.', aoe(1.6, 70)],
    skewer: ['Skewer', 'lancer', 'class', 45, 'A thrust that goes through the whole line.', { type: 'line', mult: 1.9, w: 40 }],
    volley: ['Three Arrows', 'hunter', 'class', 40, 'Three quick shots.', { type: 'multi', mult: 0.85, n: 3 }],
    fireball: ['Stove Fire', 'ember', 'class', 45, 'A burst of flame that keeps burning.', also(aoe(1.5, 90), dot(0.6, 30, 90))],
    ambush: ['Behind You', 'shade', 'class', 40, 'Appears beside the weakest enemy.', { type: 'blink', mult: 2.4 }],
    patch: ['Patch Up', 'mender', 'class', 35, 'Heals the most hurt ally.', heal(2.6, 'low')],
    omen: ['Bad Omen', 'oracle', 'class', 45, 'Enemies nearby slow and soften.', also(debuff('spd', 0.35, 50, 120), debuff('def', 0.25, 50, 120))],
    haymaker: ['Haymaker', 'brawler', 'class', 40, 'One big punch that leaves them seeing double.', also(hit(1.9), stun(7))],
    sixfeet: ['Six Feet', 'digger', 'class', 45, 'Digs the ground out from under a group.', also(aoe(1.4, 85), debuff('spd', 0.35, 40, 85))],
    snare: ['Snare', 'trapper', 'class', 45, 'Everyone in the net takes a hit and stays there.', also(aoe(1, 95), stun(4, 95))],
    march: ['Marching Tune', 'piper', 'class', 45, 'The party strikes harder and faster.', also(buff('atk', 0.14, 60, 'all'), buff('haste', 0.16, 60, 'all'))],
    // ultimates
    bulwark: ['Nobody Past Me', 'warden', 'ult', 90, 'Shields the whole party and takes the blame.', also(shield(2.4, 'all'), { type: 'taunt', ticks: 60, r: 400 }, buff('def', 0.4, 60))],
    whirl: ['Last Orders', 'blade', 'ult', 95, 'A spinning cut, then a faster arm.', also(aoe(3.2, 110), buff('haste', 0.35, 60))],
    impale: ['Through and Through', 'lancer', 'ult', 100, 'One enormous thrust that staggers.', also({ type: 'line', mult: 4, w: 70 }, stun(12, 70))],
    rain: ['Arrow Weather', 'hunter', 'ult', 100, 'Seven arrows, none of them wasted.', { type: 'multi', mult: 1, n: 7 }],
    inferno: ['Everything Is Kindling', 'ember', 'ult', 100, 'The whole field, briefly, is an oven.', also(aoe(2.8, 220), dot(1.5, 50, 220))],
    lastword: ['The Quiet Part', 'shade', 'ult', 90, 'Finishes the weakest with one blow.', also({ type: 'blink', mult: 5 }, buff('crit', 0.3, 50))],
    miracle: ['Get Up', 'mender', 'ult', 100, 'Raises the fallen and heals the rest.', also({ type: 'revive', hp: 0.4 }, heal(2, 'all'))],
    foretell: ['Already Happened', 'oracle', 'ult', 100, 'Stops the enemy mid-thought and hurries your own.', also(stun(25, 260), buff('atk', 0.25, 70, 'all'))],
    lastround: ['Last One Standing', 'brawler', 'ult', 95, 'Hits everybody at once and feels better for it.', also(aoe(2.7, 110), stun(14, 110), heal(2.2, 'self'))],
    gravecall: ['Old Customers', 'digger', 'ult', 100, 'The ground opens, and three of them get up to help.', also(aoe(2.2, 130), { type: 'summon', n: 3 })],
    minefield: ['Mind the Step', 'trapper', 'ult', 100, 'It was all traps. It was always all traps.', also(aoe(2.3, 180), dot(1.2, 50, 180), stun(14, 180))],
    encore: ['Encore', 'piper', 'ult', 100, 'The tune everybody knows. Shields the party and lifts every arm.', also(shield(1.6, 'all'), buff('atk', 0.28, 80, 'all'), buff('haste', 0.25, 80, 'all'))],
    // only one class can learn these: two each
    doorstop: ['Doorstop', 'warden', 'any', 40, 'Pulls them in and takes the strength out of their arms.', also({ type: 'taunt', ticks: 30, r: 160 }, debuff('atk', 0.25, 50, 120))],
    behindme: ['Stay Behind Me', 'warden', 'any', 50, 'A shield for the whole party.', shield(1.4, 'all')],
    bothhands: ['Both Hands', 'blade', 'any', 35, 'Three cuts, wherever there is room.', { type: 'multi', mult: 0.95, n: 3 }],
    seam: ['Find the Seam', 'blade', 'any', 35, 'A cut that opens their guard.', also(hit(1.5), debuff('def', 0.3, 50))],
    pinned: ['Pinned', 'lancer', 'any', 40, 'Holds one of them in place at the end of a spear.', also(hit(1.4), stun(14))],
    longreach: ['Long Reach', 'lancer', 'any', 45, 'A wide sweep, well out of theirs.', aoe(1.4, 100)],
    onearrow: ['One Careful Arrow', 'hunter', 'any', 45, 'Takes a breath. Hits the furthest one very hard.', hit(2.7, 'far')],
    headsdown: ['Keep Their Heads Down', 'hunter', 'any', 45, 'Arrows over a group, who strike slower for it.', also(aoe(1, 100), debuff('haste', 0.3, 50, 100))],
    slowburn: ['Slow Burn', 'ember', 'any', 40, 'One of them will not go out for some time.', dot(3, 60)],
    smoke: ['Kitchen Smoke', 'ember', 'any', 45, 'Stings, and nobody can hit straight in it.', also(dot(0.9, 40, 110), debuff('atk', 0.25, 50, 110))],
    nerve: ['Lift Their Nerve', 'shade', 'any', 35, 'Cuts the weakest, and takes the fight out of them.', also(hit(1.5, 'low'), debuff('atk', 0.3, 50))],
    nothere: ['Not Here', 'shade', 'any', 40, 'Strikes, and is somewhere else when the answer comes.', also({ type: 'blink', mult: 1.6 }, shield(1.6, 'self'))],
    bandage: ['Clean Bandages', 'mender', 'any', 45, 'Heals the most hurt ally and pads the place.', also(heal(1.6, 'low'), shield(1.4, 'low'))],
    tea: ['Strong Tea', 'mender', 'any', 55, 'A little healing for all, and quicker hands.', also(heal(0.9, 'all'), buff('haste', 0.12, 60, 'all'))],
    warning: ['Fair Warning', 'oracle', 'any', 50, 'Tells everyone what is about to hit them.', also(shield(0.9, 'all'), buff('def', 0.2, 60, 'all'))],
    doubt: ['Second Thoughts', 'oracle', 'any', 45, 'A group of them stop to reconsider.', also(debuff('atk', 0.3, 60, 120), stun(6, 120))],
    headbutt: ['Headbutt', 'brawler', 'any', 30, 'Not elegant. Works.', also(hit(1.5), stun(9))],
    secondwind: ['Second Wind', 'brawler', 'any', 45, 'Shakes it off and swings harder.', also(heal(2, 'self'), buff('atk', 0.25, 60))],
    mud: ['Fresh Earth', 'digger', 'any', 45, 'Everyone in it slows down and swallows some.', also(debuff('spd', 0.45, 60, 110), dot(1.1, 60, 110))],
    flatside: ['Flat of the Shovel', 'digger', 'any', 40, 'A blow that dents whatever it lands on.', also(hit(1.9), debuff('def', 0.3, 50))],
    tacks: ['Tacks', 'trapper', 'any', 40, 'Small, sharp, and everywhere they put their feet.', dot(1.8, 50, 100)],
    tripwire: ['Trip Wire', 'trapper', 'any', 35, 'One of them goes down, guard and all.', also(hit(1.2), stun(12), debuff('def', 0.25, 50))],
    lullaby: ['Lullaby', 'piper', 'any', 50, 'A group of them nod off for a moment.', stun(14, 110)],
    drums: ['Faster, Faster', 'piper', 'any', 45, 'Everybody strikes faster.', buff('haste', 0.24, 60, 'all')],
    // anyone can learn these
    shove: ['Shove', null, 'any', 30, 'A rude push that stuns.', also(hit(0.8), stun(10))],
    deepbreath: ['Deep Breath', null, 'any', 40, 'Recover a fair amount of health.', heal(2.2, 'self')],
    shout: ['Loud Voice', null, 'any', 50, 'The party hits harder for a while.', buff('atk', 0.2, 60, 'all')],
    hustle: ['Running Late', null, 'any', 35, 'Move and strike faster.', also(buff('spd', 0.4, 60), buff('haste', 0.4, 60))],
    brickbat: ['Thrown Brick', null, 'any', 30, 'Something heavy, at the furthest one.', hit(1.8, 'far')],
    finisher: ['Put It Down', null, 'any', 35, 'A hard blow to the weakest.', hit(2.2, 'low')],
    potlid: ['Pot Lid', null, 'any', 35, 'A quick shield for yourself.', shield(2.5, 'self')],
    lendcoat: ['Lend a Coat', null, 'any', 40, 'Shields whoever is hurt worst.', shield(2.6, 'low')],
    soup: ['Shared Lunch', null, 'any', 60, 'A little healing for everyone.', heal(1, 'all')],
    salt: ['Salt in the Eyes', null, 'any', 40, 'The target hits much softer.', also(hit(0.6), debuff('atk', 0.35, 50))],
    nettles: ['Nettles', null, 'any', 40, 'Stings for a long time.', dot(2.4, 60)],
    mop: ['Wet Floor', null, 'any', 45, 'Slows everyone standing in it, and nobody guards well while slipping.', also(debuff('spd', 0.45, 60, 110), debuff('def', 0.25, 60, 110))],
    stomp: ['Stamp', null, 'any', 55, 'Shakes the ground around you.', also(aoe(1, 80), stun(8, 80))],
    bite: ['Bite Back', null, 'any', 45, 'Hurts them, heals you.', { type: 'drain', mult: 1.7 }],
    charge: ['Head First', null, 'any', 40, 'Cross the field and hit on arrival.', { type: 'blink', mult: 1.8 }],
    twice: ['Twice for Luck', null, 'any', 30, 'Two quick blows.', { type: 'multi', mult: 0.9, n: 2 }],
    pigeons: ['Whistle for Help', null, 'any', 70, 'Two friends of a sort turn up.', { type: 'summon', n: 2 }],
    smelling: ['Smelling Salts', null, 'any', 80, 'Brings one ally back, barely.', { type: 'revive', hp: 0.2 }],
    thickskin: ['Thick Skin', null, 'any', 0, 'Always a little harder to hurt.', passive('def', 0.15)],
    earlybird: ['Early Riser', null, 'any', 0, 'Always a step quicker.', also(passive('spd', 0.15), passive('haste', 0.06))],
    goodarm: ['Good Arm', null, 'any', 0, 'Always hits a bit harder.', passive('atk', 0.1)],
    keeneye: ['Keen Eye', null, 'any', 0, 'Finds the soft spot more often.', passive('crit', 0.08)],
    steady: ['Steady Hands', null, 'any', 0, 'Works faster without fuss.', passive('haste', 0.1)],
    stubborn: ['Stubborn', null, 'any', 0, 'Simply has more in the tank.', passive('hp', 0.12)],
  };

  const TRAITS = Object.fromEntries(Object.entries({
    // stats: always on. When: 'bonded' (a close friend in the party), 'back' (back row), 'partner' (someone waiting at home).
    cheerful: ['Cheerful', 'Hums on the stairs. It is mostly welcome.', 'Morale falls 30% less.', { moraleLoss: 0.7 }],
    grumpy: ['Grumpy', 'Has notes about the tower, the weather and you.', '+10% defence; harder to cheer up.', { stats: { def: 0.1 }, moraleGain: 0.8 }],
    brave: ['Brave', 'Goes first and thinks about it on the way.', '+10% attack, -5% defence.', { stats: { atk: 0.1, def: -0.05 } }],
    anxious: ['Anxious', 'Has already imagined this going wrong.', '+10% speed, +6% crit, -5% health.', { stats: { spd: 0.1, crit: 0.06, hp: -0.05 } }],
    generous: ['Generous', 'Brought enough sandwiches for everyone.', '+4% health; friendships form faster.', { stats: { hp: 0.04 }, bond: 1.35 }],
    ambitious: ['Ambitious', 'Counts floors. Intends to be on a high one.', '+4% attack, +15% experience.', { stats: { atk: 0.04 }, xp: 1.15 }],
    lazy: ['Lazy', 'Saves energy, and therefore has some.', '+12% health, -6% attack speed.', { stats: { hp: 0.12, haste: -0.06 } }],
    curious: ['Curious', 'Pokes things. Learns where they are soft.', '+5% crit, +8% experience.', { stats: { crit: 0.05 }, xp: 1.08 }],
    romantic: ['Romantic', 'Fights like someone is going to hear about it.', '+10% health while a partner waits at home.', { when: 'partner', stats: { hp: 0.1 } }],
    loyal: ['Loyal', 'Will not leave. Stop asking.', '+10% attack and defence beside a close friend.', { when: 'bonded', stats: { atk: 0.1, def: 0.1 } }],
    shy: ['Shy', 'Would rather not be looked at while doing this.', '+10% crit from the back row.', { when: 'back', stats: { crit: 0.1 } }],
    chatty: ['Chatty', 'Narrates. The enemy finds it off-putting too.', '+5% attack speed; friendships form faster.', { stats: { haste: 0.05 }, bond: 1.2 }],
  }).map(([k, [name, text, effect, o]]) => [k, { name, text, effect, stats: {}, ...o }]));

  // how they are today (src/feel.js). fx multiplies health, attack and defence together (all) or one of them; the higher rank wins when two compete
  const FEELINGS = Object.fromEntries(Object.entries({
    sick: ['Sick', '20% weaker. May make others sick until they are in the infirmary.', { all: -0.2 }, 9, 1],
    grieving: ['Grieving', '12% less attack.', { atk: -0.12 }, 8, 1],
    angry: ['Angry with you', '12% less defence. Not listening to anybody.', { def: -0.12 }, 7, 1],
    letdown: ['Demoralised', '10% weaker.', { all: -0.1 }, 6, 1],
    afraid: ['Afraid', '8% less attack.', { atk: -0.08 }, 5, 1],
    proud: ['Proud', '5% more attack.', { atk: 0.05 }, 4, 0],
    tired: ['Tired', '6% weaker.', { all: -0.06 }, 3, 1],
    unwilling: ['Unwilling to fight', 'May drag the party down with them. Better left at home today.', {}, 2, 1],
    eager: ['Eager to fight', '10% stronger. Leave them out three floors in a row and they lose heart.', { all: 0.1 }, 2, 0],
    merry: ['In good spirits', 'Lifts the party. Morale rises for whoever climbs with them.', {}, 1, 0],
    homesick: ['Homesick', '4% less attack.', { atk: -0.04 }, 1, 1],
    lonely: ['Lonely', '4% less defence. A friend would help.', { def: -0.04 }, 1, 1],
  }).map(([k, [name, text, fx, rank, bad]]) => [k, { name, text, fx, rank, bad: !!bad }]));

  // about one in three is born adept at something: that stat trains faster and much further (Balance.train), or skills come sooner
  // battle experience: [name, what it adds to how they fight]. Numbers in Balance.exp
  const RANKS = [['Untried', 'Knows the drill, not the fight.'], ['Blooded', 'Has been in enough fights to stop thinking about it. Their moves land harder.'], ['Seasoned', 'Steps clear when the ground is marked.'],
    ['Veteran', 'Finishes off whoever is nearly down before turning to the next.'], ['Master', 'Rolls with the blows and takes less from every one an enemy lands.']];
  // Some are simply good in a fight, whatever they did for a living: [what they are, what it does, stats]. About three in eight, from the seed (Champs.gift)
  const GIFTS = {
    born: ['a born fighter', 'Attack, health and defence +6%.', { atk: 0.06, hp: 0.06, def: 0.06 }],
    heavy: ['a heavy hitter', 'Attack +10%.', { atk: 0.1 }],
    tough: ['hard to knock down', 'Health +12%.', { hp: 0.12 }],
    quick: ['quick with their hands', 'Attack speed +8%.', { haste: 0.08 }],
    sharp: ['a sharp eye', 'Critical chance +6 points.', { crit: 0.06 }],
    light: ['light on their feet', 'Speed +15%, defence +6%.', { spd: 0.15, def: 0.06 }],
  };
  const ADEPT = {
    atk: ['striking', 'Attack trains faster and goes much further.'],
    def: ['guarding', 'Defence trains faster and goes much further.'],
    hp: ['enduring', 'Health trains faster and goes much further.'],
    crit: ['aiming', 'Critical hits train faster and go much further.'],
    skill: ['learning', 'Picks up new skills in half the wins.'],
  };

  // what the arena teaches, one at a time: [name, what it does]
  const LESSONS = { hp: ['Health', 'more health'], atk: ['Attack', 'more attack'], def: ['Defence', 'more defence'], crit: ['Critical hits', 'more critical hits'], sense: ['Battle sense', 'battle experience'] };

  // why somebody does not want to go home: what they say about it. Only `nowhere` is still given out; the others belong to people Called before 2027
  const STAYS = {
    nowhere: ['They have nobody left down there.', 'There is no door down there with a light on for me. There is one up here. I would like to keep it.'],
    work: ['There was no work for them there.', 'Back to what? I sent out ninety applications. You are the only one who called.'],
    alone: ['They lived alone, and it did not suit them.', 'Nobody has asked where I am. I checked. I would like to stay where people ask.'],
    fear: ['They no longer felt safe there.', 'At least up here the monsters are on a numbered floor. I am staying.'],
    low: ['They were not happy there.', 'I was not happy down there. I am not sure I am happy here, but I am good at it. I will stay.'],
  };

  const JOB_CLASS = Object.fromEntries(Object.entries({
    'Teacher': 'oracle5 mender2 warden2 ember1 piper1', 'Nurse': 'mender6 shade1 warden2 oracle1', 'Doctor': 'mender6 oracle2 shade2 digger1',
    'Shopkeeper': 'warden3 oracle2 hunter2 blade2 lancer1 brawler2 trapper1', 'Barista': 'shade3 ember3 mender2 blade2 piper1', 'Chef': 'ember4 blade5 mender1 brawler2',
    'Gardener': 'lancer4 mender3 hunter3 digger5 trapper1', 'Engineer': 'warden3 lancer3 ember2 hunter2 trapper3', 'Programmer': 'oracle4 ember3 shade2 hunter1 trapper2',
    'Electrician': 'ember5 lancer2 warden2 blade1 trapper2', 'Journalist': 'shade4 oracle3 hunter3 piper1', 'Architect': 'warden4 oracle3 lancer3 digger2',
    'Tailor': 'blade4 shade3 mender2 hunter1 trapper2', 'Courier': 'shade4 hunter3 lancer2 blade1 brawler1 piper1', 'Police officer': 'warden5 lancer2 hunter2 blade1 brawler3',
    'Scientist': 'ember5 oracle3 mender2 trapper1', 'Musician': 'oracle6 shade2 ember2 piper7', 'Accountant': 'oracle3 warden3 shade2 hunter2 digger2',
    'Painter': 'ember3 shade3 oracle3 hunter1 piper2', 'Mechanic': 'warden4 blade4 lancer2 brawler3 digger1',
  }).map(([job, s]) => [job, Object.fromEntries(s.split(' ').map(t => [t.slice(0, -1), +t.slice(-1)]))]));

  const LEGEND_CLASS = { lamp: 'oracle', kettle: 'blade', umbrella: 'warden', dandelion: 'mender', saltwing: 'hunter', auntie: 'warden', echo: 'shade', harvest: 'mender',
    monsoon: 'ember', paper: 'lancer', granite: 'warden', daybreak: 'ember', rust: 'shade', mildew: 'oracle', jill: 'shade', boiler: 'blade', landlord: 'lancer',
    widow: 'hunter', compost: 'mender', needle: 'blade', tide: 'hunter', hollow: 'oracle', magpie: 'lancer', winter: 'ember' };

  // Base stats are percentages of the wearer's own, so old gear never becomes a flat rounding error.
  const bases = s => s.split(';').map(t => { const [id, name, ...kv] = t.split(','); return { id, name, stats: Object.fromEntries(kv.map(x => { const [k, v] = x.split(':'); return [k, +v]; })) }; });
  const GEAR = {
    weapon: bases('bread_knife,Bread Knife,atk:0.1,haste:0.05;rolling_pin,Rolling Pin,atk:0.12,def:0.03;garden_fork,Garden Fork,atk:0.14;pipe_wrench,Pipe Wrench,atk:0.17,haste:-0.04;cricket_bat,Cricket Bat,atk:0.12,hp:0.04;nail_gun,Nail Gun,atk:0.09,crit:0.05;umbrella_stick,Stout Umbrella,atk:0.08,def:0.08'),
    armor: bases('apron,Waxed Apron,def:0.12,hp:0.06;raincoat,Yellow Raincoat,def:0.1,spd:0.06;bike_helmet,Bicycle Helmet,hp:0.14;padded_vest,Padded Vest,def:0.18,spd:-0.03;wool_jumper,Hand-knit Jumper,hp:0.1,def:0.07;work_boots,Steel-toed Boots,def:0.09,hp:0.08;dressing_gown,Dressing Gown,hp:0.08,haste:0.05'),
    charm: bases('house_key,House Key,hp:0.06,def:0.05;bus_pass,Bus Pass,spd:0.1;lucky_coin,Lucky Coin,crit:0.05;wrist_watch,Wrist Watch,haste:0.07;photo,Folded Photograph,hp:0.1;whistle,Referee Whistle,atk:0.05,haste:0.04;reading_glasses,Reading Glasses,crit:0.03,critDmg:0.15'),
    maxLevel: 15,
    cost: (lvl, rar) => ({ ore: Math.round(8 * Math.pow(1.3, lvl) * (1 + rar * 0.4)), faith: Math.round(20 * Math.pow(1.28, lvl) * (1 + rar * 0.4)) }),
    salvage: (rar, lvl) => Math.round(4 * Math.pow(2.2, rar) + lvl * 3 * (1 + rar * 0.4)),
    adjectives: [['Plain', 'Borrowed', 'Dented', 'Secondhand'], ['Sturdy', 'Mended', 'Decent', 'Well-kept'], ['Favourite', 'Blessed', 'Stubborn', 'Bright'], ['Heirloom', 'Unreasonable', 'Sainted', 'Thunderous'], ['Impossible', 'Last', 'Sunlit', 'Unrepeatable']],
    suffixes: ['of the Fourth Floor', 'of Sunday Mornings', 'of Small Mercies', 'of the Night Shift', 'of Unpaid Overtime', 'of the Back Garden', 'of Someone Who Waited', 'of the Long Way Home'],
  };
  const gearName = (rand, base, rar) => {
    const pick = a => a[Math.floor(rand() * a.length)];
    return pick(GEAR.adjectives[rar]) + ' ' + base + (rar >= 3 ? ' ' + pick(GEAR.suffixes) : '');
  };

  const AFFIX = Object.fromEntries(Object.entries({
    atk: ['Sharpened', 0.03, 0.08], hp: ['Hearty', 0.04, 0.1], def: ['Lined', 0.04, 0.1], spd: ['Light', 0.03, 0.08],
    haste: ['Restless', 0.03, 0.07], crit: ['Lucky', 0.02, 0.05], critDmg: ['Spiteful', 0.08, 0.2],
  }).map(([k, [name, min, max]]) => [k, { name, min, max }]));

  // unique: id: [name, slot, base, lore, text, energy, fx]
  const UNIQUES = Object.fromEntries(Object.entries({
    last_shift: ['The Last Shift', 'weapon', 'pipe_wrench', 'Clocked out at floor twelve and never clocked back in.', 'Attack +18%.', 0, passive('atk', 0.18)],
    nans_pin: ["Nan's Rolling Pin", 'weapon', 'rolling_pin', 'Has ended more arguments than any god.', 'Knocks the target senseless.', 45, also(hit(1.4), stun(18))],
    ledger_pen: ["Ledger's Spare Pen", 'weapon', 'bread_knife', 'He wants it back. He has filed a form.', 'Strikes the furthest enemy and marks it soft.', 40, also(hit(2, 'far'), debuff('def', 0.3, 60))],
    first_match: ['The First Match', 'weapon', 'garden_fork', 'Struck to find a fuse box. Still lit.', 'Sets a wide patch burning.', 55, dot(2.6, 50, 120)],
    orchard_saw: ['Drowned Orchard Saw', 'weapon', 'bread_knife', 'Prunes what should not be growing.', 'Takes health back from what it cuts.', 50, { type: 'drain', mult: 2.4 }],
    market_spring: ['Overwound Spring', 'weapon', 'nail_gun', 'Sold as broken. It disagrees.', 'Five rapid shots.', 60, { type: 'multi', mult: 0.75, n: 5 }],
    mother_tongue: ['Full Name Voice', 'weapon', 'umbrella_stick', 'All three names, said slowly.', 'Everyone nearby freezes.', 70, stun(20, 150)],
    door_coat: ['The Coat by the Door', 'armor', 'raincoat', 'Left out every night, just in case.', 'Health +20%.', 0, passive('hp', 0.2)],
    salt_apron: ['Salt Cathedral Apron', 'armor', 'apron', 'Stiff as a board. Nothing gets through.', 'Raises a thick shield.', 50, shield(3.5, 'self')],
    hive_vest: ['Lantern-Keeper Vest', 'armor', 'padded_vest', 'The bees made it, for reasons.', 'Calls two helpers out of the light.', 75, { type: 'summon', n: 2 }],
    glass_boots: ['Desert Glass Boots', 'armor', 'work_boots', 'They squeak. Everything else is perfect.', 'Speed +25%.', 0, passive('spd', 0.25)],
    teeth_jumper: ['Library Cardigan', 'armor', 'wool_jumper', 'Overdue by four hundred years.', 'Defence +25%.', 0, passive('def', 0.25)],
    winter_gown: ['Winter That Stayed Gown', 'armor', 'dressing_gown', 'Warm, and resents being taken outdoors.', 'Chills everyone close by.', 55, also(debuff('spd', 0.4, 60, 140), debuff('atk', 0.25, 60, 140))],
    spare_key: ['Spare Key', 'charm', 'house_key', 'Someone kept the lock the same.', 'Shields the whole party.', 70, shield(1.6, 'all')],
    school_photo: ['School Photograph', 'charm', 'photo', 'Second row, third from left, the one blinking.', 'Heals the whole party.', 70, heal(1.5, 'all')],
    two_heads: ['Two-headed Coin', 'charm', 'lucky_coin', 'Technically cheating. Nobody has complained.', 'Crit chance +14%.', 0, passive('crit', 0.14)],
    stopped_watch: ['Stopped Watch', 'charm', 'wrist_watch', 'It is still a quarter to dinner.', 'Attack speed +18%.', 0, passive('haste', 0.18)],
    night_bus: ['Night Bus Ticket', 'charm', 'bus_pass', 'Valid anywhere, apparently including here.', 'Steps behind the weakest enemy.', 40, { type: 'blink', mult: 2.6 }],
    final_whistle: ['Full Time Whistle', 'charm', 'whistle', 'Blown once, by someone very tired.', 'The party hits harder and faster.', 75, also(buff('atk', 0.2, 60, 'all'), buff('haste', 0.2, 60, 'all'))],
    wake_call: ['Alarm Clock', 'charm', 'wrist_watch', 'No snooze button.', 'Gets one fallen ally up.', 90, { type: 'revive', hp: 0.35 }],
  }).map(([id, [name, slot, base, lore, text, energy, fx]]) => [id, { name, slot, base, lore, text, energy, fx }]));
  // active uniques are ordinary skills to the arena; champs adds them to the wearer's list
  for (const [id, u] of Object.entries(UNIQUES)) if (u.fx.type !== 'passive') skillRows['u_' + id] = [u.name, null, 'any', u.energy, u.text, u.fx];
  const SKILLS = Object.fromEntries(Object.entries(skillRows).map(([id, [name, cls, kind, energy, text, fx]]) => [id, { name, cls, kind, energy, text, fx, ...(id.startsWith('u_') && { gear: true }) }]));

  // ---- what they say ----
  // keys: any, low (little faith in you), high, kid, spouse, or a trait. Placeholders: {kid} {spouse} {home} {job} {ally}
  const L = (any, o = {}) => ({ any, ...o });
  const LINES = {
    idle: L(["I had a whole week planned.", "Is there a kettle anywhere in this tower?", "My feet were not designed for this many stairs.", "Somebody in {home} has definitely taken my parking space.", "I keep reaching for my phone. There is no signal up here. There is no phone.", "I was a {job}. I suppose I still am, on paper.", "The clerk says there is a form for complaints. There is not.", "If I fold these socks nicely, maybe this counts as normal."], {
      low: ["I am not speaking to you. This is not speaking, this is muttering.", "Did you pick me on purpose, or was it a lottery?", "Some god you are."], high: ["Whenever you're ready. I mean that.", "I used to talk to the ceiling. Nice to know someone's up there.", "Funny. I feel looked after."],
      kid: ["{kid} will have lost a shoe by now.", "I wonder who is doing {kid}'s lunch."], spouse: ["{spouse} never remembers the bins.", "{spouse} will be pretending not to wait up."],
      cheerful: ["Lovely view, if you don't look down or up."], grumpy: ["Draughty. Who designed this place?"], brave: ["Sitting around is the hard part."], anxious: ["What was that noise? Was that the floor? Floors shouldn't do that."], generous: ["I've put half my dinner aside for whoever comes back late."], ambitious: ["There are a hundred floors and I have seen very few of them."], lazy: ["Wake me if the tower falls over."], curious: ["Who mops these stairs? Somebody must."], romantic: ["The clouds from here would make someone very soppy. Me, for instance."], loyal: ["Where you put me, I stay."], shy: ["Oh. Are you looking? I'll just sit."], chatty: ["So I said to the clerk, I said, how is this a stair if it goes sideways, and he left."],
    }),
    tap: L(["Yes? I'm here. Obviously.", "Was that you, or a draught?", "Poke me again and I'll poke back, somehow.", "Do you need something, or are you just checking I'm real?", "Still in one piece. Counted this morning.", "Hello, Sky.", "You know I can't see you, right?", "Careful. I'm ticklish on the soul."], {
      low: ["What now.", "Haven't you done enough?"], high: ["There you are.", "Good. I was hoping you'd look in."], kid: ["Can you check on {kid}? You can do that, can't you?"], spouse: ["If you see {spouse}, say I said something romantic."],
      cheerful: ["Hiya! Good morning! Is it morning?"], grumpy: ["Hands off. Or whatever those are."], brave: ["Point me at it."], anxious: ["Is it bad? You'd tell me if it was bad."], generous: ["Want a biscuit? Do gods get biscuits?"], ambitious: ["Choose me for the next one."], lazy: ["Mm. Five more minutes."], curious: ["What are you, exactly? Roughly. A diagram would do."], romantic: ["Is this a sign? It feels like a sign."], loyal: ["Right here."], shy: ["Um. Hi."], chatty: ["Oh good, someone to talk to, sit down, can you sit?"],
    }),
    sortie: L(["Right. Shoes on.", "Nobody told me there'd be a next floor.", "Back by tea, probably.", "I've done worse shifts. Not much worse.", "Let's get it over with.", "In {home} they'd call this trespassing.", "Stay close, {ally}. I mean it.", "Qualified {job}, going in."], {
      low: ["If I die up there I'm blaming you specifically.", "Fine. Since you insist."], high: ["You watch, I'll climb.", "If you think I can, I'll try."], kid: ["For {kid}. Whatever this has to do with {kid}."], spouse: ["If I'm late, someone tell {spouse} why."],
      cheerful: ["Up we go! Who's got snacks?"], grumpy: ["Stairs. Again."], brave: ["I'll go first."], anxious: ["I checked my laces four times. Let me check them again."], generous: ["Take the good boots, {ally}. Go on."], ambitious: ["Another floor with my name on it."], lazy: ["Could we not take the lift? No? Never a lift."], curious: ["I hope it's something we haven't seen."], romantic: ["Onward, into the dramatic weather."], loyal: ["Wherever, {ally}. You know that."], shy: ["I'll just go behind {ally}."], chatty: ["Okay so while we walk, my neighbour, you'll love this."],
    }),
    win: L(["Did that just work?", "Nobody clap. Well, clap a bit.", "I'm going to need a sit down.", "Is that all of them? Count them again.", "We won. I'd like that written down somewhere.", "{ally}, you've got something on your face. It's fine, it's theirs.", "I have never once been this pleased about anything at work.", "Good. Now where's the toilet."], {
      low: ["Don't take credit for that.", "You're welcome."], high: ["Did you see? Tell me you saw.", "That one was for upstairs."], kid: ["{kid} would not believe a word of this."], spouse: ["{spouse} thinks I can't even open jars."],
      cheerful: ["Best day since the other best day!"], grumpy: ["Took long enough."], brave: ["Next."], anxious: ["It's over? It's properly over? I'll keep worrying just in case."], generous: ["Share of the loot for everyone, and a bit extra for {ally}."], ambitious: ["Cleanly done. Higher."], lazy: ["Superb. Nap."], curious: ["Did anyone see what it was made of?"], romantic: ["And the sun came out, or something like it."], loyal: ["Everyone still here? Then good."], shy: ["I did quite well, I think. Don't look."], chatty: ["And THEN, did you see, I did the thing with my elbow."],
    }),
    lowhp: L(["That's a lot of red for one person.", "I'm fine. I'm lying.", "Anyone got a plaster? A big one?", "My knees have resigned.", "Now would be a lovely time for a miracle.", "{ally}, stand in front of me for a bit.", "A {job} does not get trained for this.", "Ow. Properly ow."], {
      low: ["Are you even watching? Do something.", "You're going to let this happen, aren't you."], high: ["I know you've got me.", "Any time you like. No rush. Some rush."], kid: ["Not yet. {kid} still needs a ride on Thursday."], spouse: ["{spouse} is going to be so annoyed."],
      cheerful: ["Still smiling! Mostly teeth, some blood."], grumpy: ["Oh, marvellous."], brave: ["Still standing. Come on."], anxious: ["I knew it. I said. I literally said."], generous: ["Don't waste it on me if {ally} needs it."], ambitious: ["Not on a floor this low."], lazy: ["Lying down is looking very attractive."], curious: ["Huh. So that's what that's like."], romantic: ["If this is it, I'd have liked better lighting."], loyal: ["Not leaving {ally} up here alone."], shy: ["Sorry. Sorry. I think I need help."], chatty: ["Right, I'm going to keep talking so you know I'm conscious."],
    }),
    down: L(["Just resting my eyes.", "Floor's cold.", "I can see my own feet and they look far away.", "{ally}, take my keys. I don't know why. Just take them.", "I don't want to be a sad story in {home}.", "Is someone going to help, or", "Tell the clerk I want a refund.", "It's quieter than I expected."], {
      low: ["This is your doing.", "Knew you'd look away."], high: ["It's all right. I know you're trying.", "I'll wait. You've never been late yet."], kid: ["{kid}. Somebody tell {kid} I didn't just leave."], spouse: ["{spouse}, I left the back door unlocked. Sorry."],
      cheerful: ["Good innings. Lot of laughs."], grumpy: ["Typical."], brave: ["Don't stop for me. Finish it."], anxious: ["I'm scared. I'm allowed to say that."], generous: ["My share goes to {ally}."], ambitious: ["No. I had plans."], lazy: ["Finally, lying down, and it's awful."], curious: ["I suppose I'm about to find out."], romantic: ["Say something nice about me. Exaggerate."], loyal: ["Stayed till the end. Did I do that right?"], shy: ["Please don't make a fuss."], chatty: ["I had more to say. I had so much more."],
    }),
    saved: L(["Oh. I'm back. That's new.", "I was halfway to somewhere with very good carpet.", "Thank you. No, really.", "That felt like being yanked by the collar.", "I owe you one. What do you owe a god?", "Let's never discuss what I said down there.", "{ally}, did you see that? Somebody actually reached down.", "Lungs. Lovely things."], {
      low: ["So you do care. Huh.", "That doesn't make us square. It helps."], high: ["I knew it.", "You came. You always come."], kid: ["{kid} gets to keep a parent. Thank you."], spouse: ["I'm going to tell {spouse} I was very calm."],
      cheerful: ["Ta-da!"], grumpy: ["About time."], brave: ["Where were we?"], anxious: ["I'm alive. I'm going to be so careful forever."], generous: ["Whatever you spent on that, I'll make it up."], ambitious: ["Second wind. Don't waste it."], lazy: ["I was almost comfortable."], curious: ["There was a queue. Did you know there's a queue?"], romantic: ["Snatched from the jaws! I've always wanted that."], loyal: ["I'm yours. You know that now."], shy: ["Oh, you didn't have to. But thank you."], chatty: ["You will NOT believe what I just saw, give me a second to breathe first."],
    }),
    allydeath: L(["{ally}? {ally}, get up.", "No. We were going to get lunch.", "Someone has to tell their family. It can't be a letter.", "{ally} owed me money. Keep it. Just come back.", "They were standing right there.", "I'm not moving until somebody says their name.", "{ally} was a person. Write that down, clerk.", "It's very quiet where {ally} was."], {
      low: ["You had power to spare. I saw you.", "How many of us is it going to take?"], high: ["Look after {ally}, wherever they've gone. Please.", "I know you couldn't hold everything."], kid: ["{ally}'s gone and I keep thinking about {kid}. That could be {kid} asking where I am."], spouse: ["I want to go home to {spouse}. Right now."],
      cheerful: ["I haven't got a joke for this one."], grumpy: ["Stupid tower. Stupid, stupid tower."], brave: ["That thing does not leave this floor."], anxious: ["I can't stop shaking. Is that normal? {ally} would know."], generous: ["I'd have traded."], ambitious: ["No floor was worth that one."], lazy: ["I'll stand watch. Me. All night."], curious: ["Where do they go? Tell me. You of all people."], romantic: ["I hope somebody was in love with {ally}. Properly."], loyal: ["I said I'd stay with you, {ally}. I'm staying."], shy: ["I never told {ally} they were my friend."], chatty: ["I can't think of anything to say."],
    }),
    promote: L(["Oh, that's tingly.", "Do I get a pay rise with this?", "My back stopped hurting. Suspicious.", "I feel about ten percent more legendary.", "Is that glow coming from me?", "Employee of the eternity.", "I can lift a sofa. On my own. Watch.", "Not bad for a {job}."], {
      low: ["Buying me off with sparkles won't work. Much.", "Better tools for your errands, then."], high: ["You believe in me. Right. Okay. Don't get misty.", "I'll make it worth it."], kid: ["{kid} is going to think this is so cool."], spouse: ["{spouse} always said I had potential. In the garden."],
      cheerful: ["I'm sparkling! Look!"], grumpy: ["It itches."], brave: ["Now give me something bigger."], anxious: ["More power means more responsibility, doesn't it. Oh no."], generous: ["Can you do {ally} next?"], ambitious: ["About time. Keep them coming."], lazy: ["Does it mean I have to do more?"], curious: ["What changed, exactly? Can I see the paperwork?"], romantic: ["A star. Like in the songs."], loyal: ["All of it's for you and {ally}."], shy: ["Please stop everyone looking."], chatty: ["Right, so it starts in your toes."],
    }),
    call: L(["I was in the middle of something.", "Is this a dream? My dreams don't usually smell of stone.", "I'm a {job}. I think you've got the wrong person.", "I left the oven on.", "Why me? Actually, don't answer that.", "Is there a way back down? Asking early.", "Right. Which way is {home}?", "Someone could have knocked."], {
      low: ["Send me back.", "You can't just take people."], high: ["I prayed for something to happen. Not this exactly.", "All right. If it's you asking."], kid: ["I have to pick up {kid} at four. You understand that?"], spouse: ["{spouse} was mid-sentence."],
      cheerful: ["Ooh, a tower! Never been up one."], grumpy: ["No."], brave: ["Fine. What needs hitting?"], anxious: ["I didn't sign anything. Did I sign something?"], generous: ["If it helps people back home, I'll do it."], ambitious: ["Chosen. I always suspected."], lazy: ["Couldn't you have picked someone already standing up?"], curious: ["How did you do that? Do it again."], romantic: ["Plucked from ordinary life. I've read about this."], loyal: ["If I'm yours now, you're mine too."], shy: ["Are you sure you meant me?"], chatty: ["Wait wait wait, I was telling a story, they'll never hear the end."],
    }),
    refuse: L(["No. Not today.", "I can't get my hands to work.", "Send somebody who still believes in this.", "I'm sitting this one out. Sue me.", "I hear them when I close my eyes. Give me a day.", "I'm a {job}, not a sacrifice.", "You go.", "My legs have voted."], {
      low: ["You spend us like coins. I'm not going.", "Ask nicely. Then ask again tomorrow."], high: ["I'm sorry. I want to. I just can't yet.", "Don't give up on me. I need a little while."], kid: ["I want to be alive for {kid}. That's all."], spouse: ["I keep writing to {spouse} and tearing it up. Let me finish one."],
      cheerful: ["I seem to have run out of cheerful."], grumpy: ["Absolutely not."], brave: ["I'm not frightened. I'm finished. It's different."], anxious: ["I can't. Please. I can't."], generous: ["I've nothing left to give today."], ambitious: ["Going up broken gets me nowhere."], lazy: ["For once it isn't laziness."], curious: ["I've seen enough to be going on with."], romantic: ["My heart is not in it."], loyal: ["I've never said no to you. Hear it."], shy: ["Please don't make me say why."], chatty: ["Not talking about it."],
    }),
    offerwitness: L(["Did you just do that?", "That was a person. That was a person I knew.", "I saw. We all saw.", "So that's what we are to you.", "I'm not going to stand near you for a while. However that works.", "{ally} had a bus pass. A library card. A life.", "I'll remember that one.", "Is there a list? Am I on it?"], {
      low: ["I knew it. I knew what you were.", "Come on then. Am I next?"], high: ["I have to believe you had a reason. Please have had a reason.", "I still trust you. I don't like that I do."], kid: ["If you ever do that to me, you explain it to {kid}."], spouse: ["{spouse} can't know what you're capable of."],
      cheerful: ["I don't feel like smiling at you."], grumpy: ["Disgraceful."], brave: ["Try that with me and see."], anxious: ["I'll be so useful. I'll be so useful, I promise."], generous: ["If someone had to go, you should have asked."], ambitious: ["Note to self. Be worth keeping."], lazy: ["Suddenly I'm very keen to look busy."], curious: ["Where did they go? Are they in there, inside the other one?"], romantic: ["There was no music. It should have had music."], loyal: ["They would have followed you anyway."], shy: ["..."], chatty: ["No. I've got nothing."],
    }),
  };

  LINES.stepin = L(["Not {ally}. Me.", "Get behind me!", "Oh no you don't.", "I've got you, {ally}.", "Hit me instead, you great lump."], { brave: ["Over here! Pick on me!"], anxious: ["Why am I doing this? Why am I doing this?"], grumpy: ["Move, {ally}. Honestly."], loyal: ["Never. Not {ally}."], lazy: ["The one time I get up."] });

  // one set for each feeling, said when you talk to them
  Object.assign(LINES, {
    sick: L(["Don't come any closer. Can you even catch things?", "Everything aches. Even my hair.", "It's only a cold. It's a cold with ambitions.", "I sneezed and the lantern went out."], { kid: ["I caught this from {kid} every winter. At least that was a fair trade."], brave: ["I can still fight. Give me a minute. Give me an hour."], anxious: ["What if it's a tower disease? Is there a tower disease?"], lazy: ["Finally, a proper excuse, and I can't enjoy it."] }),
    grieving: L(["I laid out two cups this morning.", "Everyone keeps being kind to me. I wish they'd stop.", "I keep turning round to tell them something.", "Not today. I'll fight, but don't ask me to talk."], { cheerful: ["I'll be funny again. Not this week."], low: ["You could have stopped it. I'll always think that."], spouse: ["I need to hear {spouse}'s voice. Just for a minute."] }),
    angry: L(["Don't.", "I know what you did. We all know.", "I'll climb your stairs. I won't do it for you.", "You want something? Say please to the one you gave away."], { loyal: ["I stood up for you. I feel stupid."], high: ["I believed in you. That's what makes it worse."] }),
    letdown: L(["No, it's fine. Take somebody else. You always do.", "I had my boots on. Three times.", "I asked. You heard me. I know you heard me.", "Maybe I'm not as good as I thought."], { ambitious: ["I didn't come up here to watch doors."], shy: ["It took me all morning to ask."] }),
    afraid: L(["I counted the exits. There aren't any.", "I keep hearing it. Whatever it was.", "My hands won't stay still.", "Tell me it's going to be all right. Lie, if you like."], { brave: ["Don't tell the others. I'm frightened."], kid: ["{kid} thinks I'm not scared of anything."], anxious: ["This is worse than usual, and usual is bad."] }),
    proud: L(["Did you see that? I was there. That was us.", "I'm going to be unbearable about this for days.", "Somebody should put up a plaque.", "A {job} did that. Remember it."], { kid: ["I can't wait to tell {kid}."], grumpy: ["It was adequate. All right. It was very good."] }),
    tired: L(["How many was that today? I lost count at the stairs.", "I sat down and my legs filed a complaint.", "One more and I'm sleeping where I stand.", "Is there a floor with beds on it?"], { lazy: ["I'd like it noted that I'm tired for a reason this time."], ambitious: ["I'm not tired. Who said tired?"] }),
    unwilling: L(["Not today. Please.", "I'll go if you make me. I just won't be good company.", "I've got a bad feeling, and it's about going.", "Couldn't somebody else have a turn?"], { lazy: ["My heart's not in it. Nor is the rest of me."], low: ["You'll send me anyway. You always do."], kid: ["I dreamed about {kid}. I don't want to go up after that."] }),
    eager: L(["Pick me. I mean it. Today's the day.", "I've been up since before the light. Let's go.", "Put me at the front.", "I've got a good one in me. Don't waste it."], { ambitious: ["Next floor. Me. Say yes."], brave: ["Open the door and stand back."], anxious: ["I feel brave. It won't last. Quick, before it goes."] }),
    merry: L(["I woke up singing. Nobody threw anything.", "It's a good day. I've decided.", "Somebody made pancakes. In a tower.", "Tell me a joke. No, I'll tell you one."], { cheerful: ["Everyone's smiling. I may have caused that."], grumpy: ["I'm in a good mood. Don't make a thing of it."] }),
    homesick: L(["What time is it in {home}?", "I could draw you my street from memory. Every bin.", "They'll be sitting down to eat about now.", "The air smells wrong up here."], { kid: ["{kid} will be taller. They do that when you're not looking."], spouse: ["{spouse} hums when washing up. It's very quiet here."] }),
    lonely: L(["Everybody up here seems to know somebody.", "I ate facing the wall today. Nice wall.", "You're the only one who talks to me, and you're the sky.", "I'm good company, you know. I think. It's been a while."], { shy: ["I nearly said hello to somebody. Nearly."], chatty: ["I've been talking to the kettle. It listens."] }),
  });

  return { CLASSES, SKILLS, TRAITS, RANKS, ADEPT, GIFTS, LESSONS, STAYS, JOB_CLASS, LEGEND_CLASS, GEAR, gearName, AFFIX, UNIQUES, LINES, FEELINGS };
})();
globalThis.HeroData = HeroData;
if (typeof module !== 'undefined') module.exports = HeroData;
