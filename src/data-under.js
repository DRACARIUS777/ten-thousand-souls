// The Undercroft: five gods who fell off the Stair, what they offer, what it costs, and who you meet down there.
// A boon's `fx(v)` returns entries for the battle: {stat,v} always on | {rule:'dmg'|'taken',v,if} | {on,fx,chance,every,if,each}
const UnderData = (() => {
  const pc = v => v / 100;
  const st = (stat, v) => ({ stat, v });
  const on = (ev, fx, o) => ({ on: ev, fx, ...o });
  const rule = (kind, v, when) => ({ rule: kind, v, if: when });
  const dot = (mult, ticks, r) => ({ type: 'dot', mult, ticks, ...(r && { r }) });
  const energy = (v, who = 'self') => ({ type: 'energy', v, who });
  const buff = (stat, v, ticks, target = 'self') => ({ type: 'buff', stat, v, ticks, target });

  const GODS = {
    oru: { name: 'Oru', title: 'who ran the ovens', theme: 'fire and haste', color: '#e8622c', offers: ['Hurry. It is hot.', 'Take it. Take it now.', 'You were slow. Here.'] },
    mell: { name: 'Mell', title: 'who kept the spare blankets', theme: 'mercy, healing and shields', color: '#3f9d8f', offers: ['Sit a moment. There, love.', 'Nobody is leaving here cold.', 'I kept this for someone. It can be you.'] },
    vint: { name: 'Vint', title: 'who ran the book', theme: 'gold, luck and gambles', color: '#d9a21b', offers: ['Small stakes. Enormous ones also available.', 'I never lost. I was merely collected.', 'Sign nowhere. Trust me.'] },
    quiet: { name: 'The Quiet One', title: 'whose name was not kept', theme: 'crits, shadows and the edge of death', color: '#5b4a7a', offers: ['...here.', 'Closer.', 'No one will know.'] },
    hask: { name: 'Hask', title: 'who would not move', theme: 'thorns and stubborn defence', color: '#5d7a35', offers: ['Stand. That is the whole lesson.', 'Let them come to you.', 'I am still here. Somehow.'] },
  };

  const BOONS = {}, DUOS = {};
  // [id, name, [tier1, tier2, tier3], text with {v}, fx]
  function god(g, list) { for (const [id, name, v, text, fx] of list) BOONS[id] = { god: g, name, v, text, fx }; }

  god('oru', [
    ['kindling', 'Kindling', [40, 70, 110], 'Your hits set the target alight for {v}% of attack over 3 seconds.', v => [on('hit', dot(pc(v), 30))]],
    ['powderkeg', 'Powder Keg', [90, 150, 230], 'A burning foe explodes when it dies: {v}% of attack to everything near it.', v => [on('kill', { type: 'burst', mult: pc(v), r: 90 }, { if: 'burning' })]],
    ['bellows', 'Bellows', [15, 25, 40], 'Everyone attacks {v}% faster.', v => [st('haste', pc(v))]],
    ['hotfeet', 'Hot Feet', [25, 40, 60], 'Everyone moves {v}% faster and hits 10% harder.', v => [st('spd', pc(v)), st('atk', 0.1)]],
    ['stokehold', 'Stoke', [20, 35, 55], 'Burning foes take {v}% more damage.', v => [rule('dmg', pc(v), 'burning')]],
    ['backdraft', 'Backdraft', [80, 130, 200], 'Every god power you use bursts the nearest foe for {v}% of attack.', v => [on('power', { type: 'aoe', mult: pc(v), r: 120 })]],
    ['flashover', 'Flashover', [50, 90, 140], 'Critical hits spread fire to foes within 90: {v}% of attack over 3 seconds.', v => [on('crit', dot(pc(v), 30, 90))]],
    ['quickmatch', 'Quick Match', [8, 12, 18], 'Every hit gives {v} extra skill energy.', v => [on('hit', energy(v))]],
    ['firstlight', 'First Light', [40, 70, 100], 'Start each fight {v}% faster to strike for 8 seconds.', v => [on('start', buff('haste', pc(v), 80), { each: true })]],
    ['smoulder', 'Smoulder', [30, 50, 80], 'Every 3 seconds all foes near the front burn for {v}% of attack.', v => [on('tick', dot(pc(v), 30, 200), { every: 30 })]],
    ['cinderstep', 'Cinder Step', [25, 40, 60], 'When a champion uses a skill, they gain {v}% attack speed for 4 seconds.', v => [on('cast', buff('haste', pc(v), 40))]],
    ['wildfire', 'Wildfire', [15, 25, 40], 'Each kill gives the killer {v}% attack for 5 seconds.', v => [on('kill', buff('atk', pc(v), 50))]],
  ]);
  god('mell', [
    ['blanket', 'Spare Blanket', [15, 25, 40], 'Everyone starts each fight with a shield worth {v}% of their health.', v => [on('start', { type: 'ward', v: pc(v) }, { each: true })]],
    ['broth', 'Broth', [3, 5, 8], 'Everyone heals {v}% of their health every 2 seconds.', v => [on('tick', { type: 'mendself', v: pc(v) }, { every: 20, each: true })]],
    ['twice_kind', 'Twice Kind', [30, 50, 80], 'Every shield you give also heals for {v}% of its size.', v => [on('shield', { type: 'echoheal', v: pc(v) })]],
    ['overflow', 'Overflow', [60, 100, 150], '{v}% of healing past full health becomes a shield.', v => [st('overheal', pc(v))]],
    ['soft_hands', 'Soft Hands', [25, 45, 70], 'All healing on your side is {v}% stronger.', v => [st('healed', pc(v))]],
    ['second_helping', 'Second Helping', [25, 40, 60], 'Healing someone also gives them {v}% attack for 4 seconds.', v => [on('heal', buff('atk', pc(v), 40))]],
    ['hearth', 'Hearth', [20, 30, 45], 'Shielded champions deal {v}% more damage.', v => [rule('dmg', pc(v), 'shielded')]],
    ['lamp_on', 'Lamp Left On', [20, 35, 55], 'When someone falls, everyone else gets a shield of {v}% of their health.', v => [on('down', { type: 'ward', v: pc(v) }, { each: true })]],
    ['patient', 'Patient Love', [5, 8, 12], 'Your hits have a 15% chance to heal the most hurt ally for {v}0% of attack.', v => [on('hit', { type: 'heal', mult: v / 10, target: 'low' }, { chance: 0.15 })]],
    ['wrapped', 'Wrapped Up', [10, 16, 25], 'Everyone takes {v}% less damage.', v => [rule('taken', pc(v))]],
    ['sunday', 'Sunday Table', [12, 20, 32], 'Everyone has {v}% more health.', v => [st('hp', pc(v))]],
    ['chapel', 'Little Chapel', [6, 10, 16], 'Each god power heals everyone for {v}% of their health.', v => [on('power', { type: 'mendself', v: pc(v) }, { each: true })]],
  ]);
  god('vint', [
    ['loose_change', 'Loose Change', [3, 6, 10], 'Each kill pays {v} faith.', v => [on('kill', { type: 'loot', key: 'faith', n: v })]],
    ['magpie_eye', 'Magpie Eye', [2, 3, 5], 'Each kill pays {v} essence.', v => [on('kill', { type: 'loot', key: 'essence', n: v })]],
    ['ore_nose', 'Nose for Ore', [1, 2, 4], 'Each kill pays {v} ore.', v => [on('kill', { type: 'loot', key: 'ore', n: v })]],
    ['loaded_dice', 'Loaded Dice', [12, 20, 30], '{v}% chance on every hit to strike again for 100% of attack.', v => [on('hit', { type: 'hit', mult: 1, target: 'enemy' }, { chance: pc(v) })]],
    ['double_down', 'Double or Nothing', [35, 60, 90], 'You deal {v}% more damage and take 15% more.', v => [rule('dmg', pc(v)), rule('taken', -0.15)]],
    ['jackpot', 'Jackpot', [300, 500, 800], '5% chance on hit to hit every nearby foe for {v}% of attack.', v => [on('hit', { type: 'aoe', mult: pc(v), r: 130 }, { chance: 0.05 })]],
    ['high_roller', 'High Roller', [50, 80, 120], 'Critical hits deal {v}% more.', v => [st('critDmg', pc(v))]],
    ['rabbit_foot', 'Rabbit Foot', [10, 16, 25], 'Everyone gains {v}% critical chance.', v => [st('crit', pc(v))]],
    ['house_edge', 'House Edge', [25, 40, 65], 'Deal {v}% more damage to bosses.', v => [rule('dmg', pc(v), 'boss')]],
    ['tip_jar', 'Tip Jar', [8, 14, 22], 'Each god power refunds {v} god energy.', v => [on('power', energy(v, 'god'))]],
    ['all_in', 'All In', [60, 100, 160], 'Champions below 40% health deal {v}% more damage.', v => [rule('dmg', pc(v), 'low')]],
    ['lucky_break', 'Lucky Break', [20, 30, 45], '{v}% chance when hurt to gain a shield of 20% of health.', v => [on('hurt', { type: 'ward', v: 0.2 }, { chance: pc(v) })]],
  ]);
  god('quiet', [
    ['edge', 'The Edge', [12, 20, 30], '+{v}% critical chance.', v => [st('crit', pc(v))]],
    ['refund', 'Second Breath', [12, 20, 30], 'Critical hits refund {v} skill energy.', v => [on('crit', energy(v))]],
    ['last_one', 'Last One Standing', [200, 300, 450], 'The last champion standing deals {v}% more damage.', v => [rule('dmg', pc(v), 'alone')]],
    ['finish', 'Unfinished Business', [12, 18, 25], 'Hits execute ordinary foes below {v}% health.', v => [on('hit', { type: 'execute', v: pc(v) })]],
    ['shade_drink', 'Drink Deep', [8, 14, 22], 'Heal {v}% of the damage you deal.', v => [st('lifesteal', pc(v))]],
    ['cold_blood', 'Cold Blood', [30, 50, 80], 'Deal {v}% more damage to foes below 35% health.', v => [rule('dmg', pc(v), 'foelow')]],
    ['open_vein', 'Open Vein', [60, 100, 160], 'Critical hits make the target bleed {v}% of attack over 4 seconds.', v => [on('crit', dot(pc(v), 40))]],
    ['vanish', 'Not There', [30, 45, 65], 'Champions below 40% health take {v}% less damage.', v => [rule('taken', pc(v), 'low')]],
    ['knife_out', 'Knife Out', [150, 240, 360], 'Each fight opens with a strike at the weakest foe for {v}% of attack, from everyone.', v => [on('start', { type: 'hit', mult: pc(v), target: 'low' }, { each: true })]],
    ['deathmark', 'Death Mark', [15, 25, 40], 'Critical hits strip {v}% defence for 5 seconds.', v => [on('crit', { type: 'debuff', stat: 'def', v: pc(v), ticks: 50 })]],
    ['grim_calm', 'Grim Calm', [30, 50, 75], 'When someone falls, the rest gain {v}% attack for 10 seconds.', v => [on('down', buff('atk', pc(v), 100), { each: true })]],
    ['murmur', 'Murmur', [40, 70, 110], 'Critical damage +{v}%, health -10%.', v => [st('critDmg', pc(v)), st('hp', -0.1)]],
  ]);
  god('hask', [
    ['bramble', 'Bramble Coat', [40, 70, 110], 'Attackers take {v}% of the damage they deal back.', v => [st('thorns', pc(v))]],
    ['barbs', 'Barbed', [15, 25, 40], 'Thorns can crit, and you gain {v}% critical chance.', v => [st('thornCrit', 1), st('crit', pc(v))]],
    ['bedrock', 'Bedrock', [30, 50, 80], 'Everyone has {v}% more defence.', v => [st('def', pc(v))]],
    ['roots', 'Roots', [10, 16, 25], 'Everyone has {v}% more health.', v => [st('hp', pc(v))]],
    ['grudge', 'Grudge', [10, 16, 25], 'Being hurt gives {v}% attack for 3 seconds.', v => [on('hurt', buff('atk', pc(v), 30))]],
    ['quake', 'Stamp Back', [60, 100, 160], '12% chance when hurt to quake for {v}% of attack around the attacker, stunning 1 second.', v => [on('hurt', { type: 'aoe', mult: pc(v), r: 90, also: [{ type: 'stun', ticks: 10, r: 90 }] }, { chance: 0.12 })]],
    ['doorstop', 'Doorstop', [20, 35, 55], 'Deal {v}% more damage to stunned foes.', v => [rule('dmg', pc(v), 'stunned')]],
    ['bell', 'Heavy Bell', [8, 12, 18], 'Hits have a {v}% chance to stun for 1 second.', v => [on('hit', { type: 'stun', ticks: 10 }, { chance: pc(v) })]],
    ['oldwall', 'Old Wall', [15, 25, 40], 'Champions above 90% health take {v}% less damage.', v => [rule('taken', pc(v), 'full')]],
    ['shoulder', 'Shoulder to Shoulder', [20, 30, 45], 'Start each fight drawing nearby foes, with a shield of {v}% of health.', v => [on('start', { type: 'taunt', ticks: 50, r: 260 }), on('start', { type: 'ward', v: pc(v) }, { each: true })]],
    ['spite', 'Spite', [80, 140, 220], 'When a champion falls, all foes take {v}% of attack.', v => [on('down', { type: 'aoe', mult: pc(v), r: 900 })]],
    ['stubborn_heart', 'Stubborn Heart', [8, 12, 18], 'Every 4 seconds everyone gains a shield of {v}% of health.', v => [on('tick', { type: 'ward', v: pc(v) }, { every: 40, each: true })]],
  ]);

  // [id, name, godA, godB, text, fx]: offered once you hold something from both
  for (const [id, name, a, b, text, fx] of [
    ['kiln', 'Kiln Blankets', 'oru', 'mell', 'Every shield also sets the nearest foe alight for 120% of attack.', [on('shield', dot(1.2, 30))]],
    ['hotstreak', 'Hot Streak', 'oru', 'vint', 'Burning foes pay 4 faith when they die and explode for 120% of attack.', [on('kill', { type: 'loot', key: 'faith', n: 4 }, { if: 'burning' }), on('kill', { type: 'burst', mult: 1.2, r: 100 }, { if: 'burning' })]],
    ['ember_dark', 'Embers in the Dark', 'oru', 'quiet', 'Critical hits on burning foes burst for 100% of attack.', [on('crit', { type: 'burst', mult: 1, r: 80 }, { if: 'burning' })]],
    ['forge_skin', 'Forge Skin', 'oru', 'hask', 'Anyone who hurts you catches fire for 90% of attack, and thorns rise 30%.', [on('hurt', dot(0.9, 30)), st('thorns', 0.3)]],
    ['insurance', 'Insurance', 'mell', 'vint', 'Each kill shields everyone for 5% of health and pays 2 faith.', [on('kill', { type: 'ward', v: 0.05, stack: true }, { each: true }), on('kill', { type: 'loot', key: 'faith', n: 2 })]],
    ['last_rites', 'Last Rites', 'mell', 'quiet', 'Once per fight, the first champion to fall gets straight back up at half health.', [on('down', { type: 'rise', v: 0.5 }, { once: true })]],
    ['nettle_bed', 'Nettle Bed', 'mell', 'hask', 'All healing also adds a shield of 50% of the amount.', [on('heal', { type: 'echoshield', v: 0.5 })]],
    ['marked_cards', 'Marked Cards', 'vint', 'quiet', 'Critical chance +15%, and every critical hit pays 1 essence.', [st('crit', 0.15), on('crit', { type: 'loot', key: 'essence', n: 1 })]],
    ['toll', 'Toll Gate', 'vint', 'hask', 'Thorns +50%. Being hurt has a 10% chance to pay 3 ore.', [st('thorns', 0.5), on('hurt', { type: 'loot', key: 'ore', n: 3 }, { chance: 0.1 })]],
    ['graveyard', 'Graveyard Hedge', 'quiet', 'hask', 'Thorns +60% and they can crit; heal 10% of damage dealt.', [st('thorns', 0.6), st('thornCrit', 1), st('lifesteal', 0.1)]],
  ]) DUOS[id] = { god: a, gods: [a, b], name, v: [0, 0, 0], text, fx: () => fx, duo: true };
  Object.assign(BOONS, DUOS);

  // foe / ally are stat multipliers and bonuses; heal, energy and bleed multiply
  const C = (name, text, o) => ({ name, text, ...o });
  const CURSES = {
    heavy: C('Heavy Boots', 'Your champions move 30% slower.', { ally: { spd: -0.3 } }),
    brittle: C('Brittle', 'Your champions take 20% more damage.', { taken: -0.2 }),
    weak: C('Weak Grip', 'Your champions deal 15% less damage.', { ally: { atk: -0.15 } }),
    thin: C('Thin Blood', 'Your champions have 20% less health.', { ally: { hp: -0.2 } }),
    slow_hands: C('Cold Hands', 'Your champions attack 20% slower.', { ally: { haste: -0.2 } }),
    silence: C('Hush', 'God energy returns 50% slower.', { energy: 0.5 }),
    famine: C('Famine', 'All healing is halved.', { heal: 0.5 }),
    hemlock: C('Short Breath', 'The fallen bleed out twice as fast.', { bleed: 0.5 }),
    bloated: C('Well Fed Foes', 'Enemies have 25% more health.', { foe: { hp: 1.25 } }),
    whetted: C('Whetted', 'Enemies hit 20% harder.', { foe: { atk: 1.2 } }),
    plated: C('Scaled', 'Enemies have double defence.', { foe: { def: 2 } }),
    frantic: C('Frantic', 'Enemies move and strike 25% faster.', { foe: { spd: 1.25, haste: 1.25 } }),
    horde: C('Company', 'Two more enemies in every wave.', { extra: 2 }),
    taxed: C('Taxman', 'You find 40% less faith, essence and ore.', { loot: 0.6 }),
  };

  const H = (name, text, o) => ({ name, text, ...o });
  const HARDSHIPS = [
    H('The Door', 'Nothing yet. It is only dark.', {}), H('Damp', 'Enemies have 8% more health.', { foe: { hp: 1.08 } }), H('Sharp Things', 'Enemies hit 8% harder.', { foe: { atk: 1.08 } }),
    H('Crowding', 'One more enemy in every wave.', { extra: 1 }), H('Stale Air', 'God energy returns 10% slower.', { energy: 0.9 }), H('Old Armour', 'Enemies have 40% more defence.', { foe: { def: 1.4 } }),
    H('Long Teeth', 'Enemies hit another 8% harder.', { foe: { atk: 1.08 } }), H('Quick Dark', 'Enemies move and strike 10% faster.', { foe: { spd: 1.1, haste: 1.1 } }), H('Poor Sleep', 'Rest rooms heal less: 25% instead of 35%.', { rest: 0.25 }),
    H('Deep Cold', 'The fallen bleed out 25% faster.', { bleed: 0.75 }), H('Something Followed', 'You start every descent with a curse.', { curse: 1 }), H('Thick Skins', 'Enemies have another 12% more health.', { foe: { hp: 1.12 } }),
    H('Sour Water', 'All healing is 20% weaker.', { heal: 0.8 }), H('Bigger Ones', 'Elite rooms bring a second wave.', { eliteWaves: 1 }), H('Grudges', 'Enemies hit another 10% harder.', { foe: { atk: 1.1 } }),
    H('Tired Gods', 'You cannot reroll.', { noReroll: true }), H('More Crowding', 'One more enemy again in every wave.', { extra: 1 }), H('Hard Stone', 'Enemies have another 15% more health.', { foe: { hp: 1.15 } }),
    H('Two Passengers', 'You start with a second curse.', { curse: 1 }), H('The Landlord', 'The boss has 30% more health.', { boss: 1.3 }), H('Bottom', 'Enemies are 10% stronger in every way.', { foe: { hp: 1.1, atk: 1.1, haste: 1.1 } }),
  ];

  // ops: hp (all, fraction) | hurtOne | healOne | boon (tier) | god | curse | cure | loot {faith,essence,ore} in shares of a floor's pay | gear (rarity) | roll [chance, winOps, loseOps] | reroll
  const E = (id, title, text, ...choices) => ({ id, title, text, choices: choices.map(([label, say, ...ops]) => ({ label, say, ops })) });
  const EVENTS = [
    E('well', 'A Well With A Voice', 'Something at the bottom asks politely for a coin, or a finger.', ['Drop in some faith', 'The voice says thank you and hands something up.', { loot: { faith: -1 } }, { boon: 2 }], ['Drink the water', 'It tastes of pennies. You feel better.', { hp: 0.25 }], ['Walk past', 'The voice sighs.']),
    E('vending', 'The Vending Machine', 'It hums in the dark. Every slot says SOON.', ['Pay it', 'It clunks. Something useful drops.', { loot: { faith: -0.5 } }, { loot: { essence: 1.5 } }], ['Kick it', 'Kicking is a gamble.', { roll: [0.5, [{ loot: { ore: 2 } }], [{ hurtOne: 0.3 }]] }]),
    E('cot', 'An Unmade Cot', 'Still warm. Nobody about.', ['Sleep a while', 'You wake rested. Something went through your pockets.', { hp: 0.3 }, { loot: { essence: -0.5 } }], ['Search under it', 'A bundle of old things.', { loot: { ore: 1, faith: 0.5 } }]),
    E('dice', 'Two Skeletons, One Die', 'They have been waiting for a third for a very long time.', ['Stake your blood', 'The die rattles.', { roll: [0.5, [{ boon: 3 }], [{ hp: -0.25 }]] }], ['Stake your purse', 'The die rattles.', { roll: [0.6, [{ loot: { faith: 3 } }], [{ loot: { faith: -2 } }]] }], ['Decline', 'They are not surprised.']),
    E('lost_child', 'A Small Lost Thing', 'It is a lantern with legs, and it is crying.', ['Carry it to the door', 'It is heavy and grateful.', { hp: -0.1 }, { god: 'mell' }], ['Borrow its light', 'It lets you, sadly.', { cure: 1 }], ['Leave it', 'The crying follows you a long way.', { curse: 1 }]),
    E('oven', 'A Lit Oven', 'No kitchen around it. Just the oven, going.', ['Warm your weapons', 'Oru approves.', { god: 'oru' }], ['Reach in', 'There is something at the back.', { hurtOne: 0.25 }, { gear: 2 }]),
    E('ledger_page', 'A Torn Page', 'It is from Ledger\'s book. Your name is on it, crossed out twice.', ['Read it aloud', 'Something reconsiders you.', { cure: 1 }, { loot: { faith: -0.5 } }], ['Sell it to the dark', 'The dark pays well and does not say why.', { loot: { essence: 2 } }, { curse: 1 }]),
    E('gambler', 'Vint\'s Folding Table', 'He is not supposed to be here either.', ['Play a hand', 'Cards down.', { roll: [0.55, [{ god: 'vint' }, { loot: { faith: 1 } }], [{ curse: 1 }]] }], ['Buy him a drink', 'He is touched.', { loot: { faith: -1 } }, { god: 'vint' }]),
    E('briar', 'A Wall Of Briars', 'The short way goes through. Hask grew this.', ['Push through', 'Scratched, but you learned something.', { hp: -0.2 }, { god: 'hask' }], ['Go round', 'The long way has a few things lying about.', { loot: { ore: 1 } }]),
    E('whisper', 'A Keyhole', 'Someone on the other side whispers your champions\' names.', ['Listen', 'You hear more than you wanted.', { god: 'quiet' }, { curse: 1 }], ['Stop it up', 'The whispering turns to a cough, then nothing.', { cure: 1 }], ['Ignore it', 'It keeps count.']),
    E('nurse', 'The Night Nurse', 'She has been on shift since the Stair was short.', ['Let her look at everyone', 'Tuts, stitches, more tuts.', { hp: 0.35 }, { loot: { faith: -1 } }], ['Ask for one patient only', 'The worst of them walks out whole.', { healOne: 1 }]),
    E('anvil', 'A Cold Anvil', 'Somebody left a hammer and most of a sword.', ['Finish the job', 'It comes out rather well.', { loot: { ore: -1 } }, { gear: 3 }], ['Take the scrap', 'Scrap is scrap.', { loot: { ore: 1.5 } }]),
    E('mushroom', 'Unlabelled Mushrooms', 'They glow. That is usually a no.', ['Eat one each', 'You wait to find out.', { roll: [0.65, [{ hp: 0.4 }], [{ hp: -0.2 }, { curse: 1 }]] }], ['Bag them for later', 'Somebody on Earth will pay for these.', { loot: { essence: 1 } }]),
    E('choir', 'Practice Night', 'A choir of nobody, one part short.', ['Sing the missing part', 'They are pleased with the effort.', { god: 'mell' }, { hp: -0.1 }], ['Applaud and go', 'A polite bow. A coin rolls your way.', { loot: { faith: 1 } }]),
    E('mirror_room', 'The Honest Mirror', 'Your champions look in it and go quiet.', ['Let them look', 'They come away sharper and a little shaken.', { boon: 2 }, { hp: -0.15 }], ['Cover it', 'Something underneath thanks you.', { loot: { faith: 1.5 } }]),
    E('pit_boss', 'A Very Small Demon', 'It wants to see your licence.', ['Bribe it', 'It suddenly loses interest.', { loot: { essence: -0.5 } }, { cure: 1 }], ['Argue', 'You argue until one of you gives up.', { roll: [0.5, [{ loot: { essence: 2 } }], [{ curse: 1 }]] }]),
    E('bones', 'Somebody\'s Last Descent', 'A pack, a note: take it, I will not be back.', ['Take the pack', 'Heavy with good things.', { loot: { ore: 1, essence: 1 } }], ['Bury them first', 'It takes a while. Hask notices.', { hp: -0.1 }, { god: 'hask' }]),
    E('clock', 'A Clock Going Backwards', 'Stand near it and yesterday creeps in.', ['Stand near', 'The bruises undo themselves. So does some of your pay.', { hp: 0.5 }, { loot: { faith: -1, essence: -0.5 } }], ['Wind it forward', 'Time hurries. So do you.', { god: 'oru' }, { curse: 1 }]),
    E('oil', 'A Jar Of Black Oil', 'It is very cold and it smells of nothing.', ['Coat the blades', 'The Quiet One was here.', { god: 'quiet' }, { hurtOne: 0.2 }], ['Pour it out', 'The floor hisses. Under it, a cache.', { loot: { ore: 1.5 } }]),
    E('kettle', 'A Kettle On', 'No stove. It whistles anyway.', ['Make tea', 'Everyone sits for ten minutes.', { hp: 0.2 }], ['Make a lot of tea', 'There is enough to bottle.', { hp: 0.1 }, { loot: { essence: 0.5 } }]),
    E('toll_troll', 'The Toll', 'A man in a high visibility vest. There is no road.', ['Pay the toll', 'He writes you a receipt and, oddly, a blessing.', { loot: { faith: -1.5 } }, { boon: 3 }], ['Refuse', 'He blows his whistle for a long time.', { curse: 1 }], ['Offer a champion\'s bruises', 'He accepts, in a way.', { hp: -0.2 }, { boon: 2 }]),
    E('garden', 'A Garden With No Sun', 'Pale fruit, heavy branches.', ['Pick some', 'Sweet, then sour.', { roll: [0.7, [{ hp: 0.3 }], [{ curse: 1 }]] }], ['Take cuttings', 'Worth something upstairs.', { loot: { essence: 1.2 } }]),
    E('wishbone', 'The Wishbone', 'It is as big as a door. Two of you take an end.', ['Pull', 'Snap.', { roll: [0.5, [{ boon: 3 }, { hp: 0.2 }], [{ hp: -0.2 }]] }], ['Let it be', 'Some wishes are better unmade.', { hp: 0.1 }]),
    E('sleeper', 'A Sleeping God\'s Foot', 'Just the foot. The rest is elsewhere.', ['Tickle it', 'A great sleepy kick, and coins everywhere.', { hurtOne: 0.3 }, { loot: { faith: 3 } }], ['Tuck it in', 'A murmur of thanks.', { cure: 1 }, { hp: 0.15 }]),
    E('notice', 'A Notice Board', 'WANTED: help. REWARD: some.', ['Do the odd job', 'Dirty work, fair pay.', { hp: -0.15 }, { loot: { faith: 1.5, essence: 1, ore: 1 } }], ['Read only', 'Nothing here for you.', { reroll: 1 }]),
    E('old_champ', 'An Old Champion', 'Somebody\'s favourite, long ago. She asks what floor you got to.', ['Sit with her', 'She shows you a trick.', { boon: 2 }], ['Ask for her gear', 'She gives it, with a look.', { gear: 2 }, { curse: 1 }], ['Walk her home', 'It is not far. It costs you nothing but breath.', { hp: -0.05 }, { god: 'mell' }]),
    E('scales', 'Brass Scales', 'One pan says HEALTH. The other says PROFIT.', ['Weigh toward profit', 'The pan drops.', { hp: -0.3 }, { loot: { faith: 3, essence: 2, ore: 2 } }], ['Weigh toward health', 'Your purse lightens, so do your wounds.', { loot: { faith: -1.5 } }, { hp: 0.4 }]),
  ];

  const ROOM_LABELS = { fight: ['A scuffle', 'Something in the dark', 'Noises'], elite: ['A big one', 'Heavy breathing'], story: ['A strange room', 'A light', 'A voice'], rest: ['A quiet corner'], forge: ['A cold forge'], shrine: ['A crooked shrine'], boss: ['The bottom step'] };

  return { GODS, BOONS, DUOS, CURSES, HARDSHIPS, EVENTS, ROOM_LABELS };
})();
globalThis.UnderData = UnderData;
if (typeof module !== 'undefined') module.exports = UnderData;
