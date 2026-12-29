// Words for what stays with people (life.js): scars, last words, changed characters, home news and returning children.
// Tokens in braces are filled by life.js; a line whose token has no value is never used.
const LifeData = (() => {
  // the body keeps these for good; fx are shares of a stat
  const SCARS = {
    knee: { name: 'Bad knee', text: '8% slower, walking and striking.', got: '{name} will limp from now on.', fx: { spd: -0.08, haste: -0.08 } },
    shoulder: { name: 'Bad shoulder', text: '8% less attack.', got: '{name}\'s shoulder will never be right again.', fx: { atk: -0.08 } },
    ribs: { name: 'Ribs that never healed', text: '8% less health.', got: '{name}\'s ribs have set badly.', fx: { hp: -0.08 } },
    hand: { name: 'Shaking hand', text: '8% less defence.', got: '{name}\'s hand has not stopped shaking.', fx: { def: -0.08 } },
  };

  // two people who cannot live with each other. A trait on each side, or what happened
  const CLASH = [['cheerful', 'grumpy'], ['brave', 'anxious'], ['chatty', 'shy'], ['ambitious', 'lazy']];
  const FEUDS = {
    clash: '{a} and {b} cannot stand each other.',
    passed: '{a} blames {b} for always being picked first.',
    blame: '{a} blames {b} for what happened to {of}.',
  };

  // last words, and what was promised. promise: "Promised Nora to ..."
  const VOWS = {
    floor: { promise: 'to clear floor {n}', words: ['Get past floor {n} for me. I wanted to see it.', '{to}. Floor {n}. Tell me what is up there.', 'Do not stop here. Get to floor {n}. After that you can sit down.'] },
    avenge: { promise: 'to beat {foe}', words: ['It was {foe}. Beat it for me. Take your time, but beat it.', '{to}, promise me. {foe}. Make it regret this.'] },
    child: { promise: 'to look after {kid}', words: ['Look after {kid}. Please. {kid} still sleeps with the light on.', 'Somebody has to tell {kid}. Not a letter. You, {to}.', '{to}. {kid} likes the crusts cut off. Remember that.'] },
    friend: { promise: 'to bring {friend} through', words: ['Keep {friend} alive. Do not tell {friend} I asked.', '{to}, watch {friend} for me. {friend} never looks left.'] },
  };

  // what people live through can change them. on: the counter life.js keeps, n: how often, chance: once it is reached
  const TURNS = [
    { from: 'cheerful', to: 'grumpy', on: 'buried', n: 3, chance: 0.6, text: '{name} has buried too many friends to go on being cheerful.' },
    { from: 'anxious', to: 'brave', on: 'bosses', n: 1, chance: 0.3, text: '{name} stood in front of a boss and is still here. The fear has gone.' },
    { from: 'brave', to: 'anxious', on: 'rescues', n: 3, chance: 0.5, text: '{name} has been dying on the floor too often. The courage has worn through.' },
    { from: 'lazy', to: 'ambitious', on: 'bosses', n: 3, chance: 0.5, text: '{name} has found something worth getting up for.' },
    { from: 'shy', to: 'chatty', on: 'friends', n: 2, chance: 0.2, text: '{name} has real friends now, and has started talking.' },
    { from: 'grumpy', to: 'generous', on: 'kept', n: 1, chance: 0.7, text: '{name} kept a promise to the dead, and has gone soft at the edges.' },
    { from: 'romantic', to: 'grumpy', on: 'left', n: 1, chance: 0.6, text: '{name} does not believe in that sort of thing any more.' },
    { from: 'loyal', to: 'grumpy', on: 'lied', n: 1, chance: 0.5, text: '{name} found out what you kept quiet, and is not loyal to anybody now.' },
  ];

  // why: finish what they started, or ask you about it
  const HEIRS = {
    finish: ['You knew my {parent}, {of}. Floor {floor}, they told me. I have come to finish it.', '{of} was my {parent}. I know how far it was. I am going further.', 'There is an empty chair at home. {of}\'s chair. Which way is up?'],
    ask: ['You Called my {parent}. {of}. Then you sent a letter. I would like to hear it from you.', '{of} fell on floor {floor}. A letter told me. Were you watching?', 'I am {of}\'s child. I am not here for you. I want to see where it happened.'],
    offered: ['{of} was my {parent}. Nobody at home could tell me what an offering is. I know now.', 'You gave my {parent} away. {of}. Say the name.'],
  };

  return { SCARS, CLASH, FEUDS, VOWS, TURNS, HEIRS };
})();
globalThis.LifeData = LifeData;
if (typeof module !== 'undefined') module.exports = LifeData;
