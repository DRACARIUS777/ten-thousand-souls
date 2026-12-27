// The first ten minutes: Ledger says hello, three people answer for free, and the Stair is waiting. Every step can be walked away from.
{
  const owed = () => Sim.S.g.calls < 3; // once a world: calls never go down, so sending them home earns nothing. One person called by name does not use it up
  async function firstThree() {
    if (!owed()) return;

    const now = Date.now(), got = Champs.callFree(3, now, { family: true }); // three with somebody at home, so the first cards already cost something
    if (!got.length) return UI.toast('Nobody answered. Try again in a moment.');
    Champs.autoParty(now); UI.save();
    await globalThis.Summon?.reveal(got, { title: 'Three answered', order: 'as-is' });
    UI.refresh();
  }
  async function start() {
    if (UI.busy) return;
    UI.busy = true; // keeps story scenes from cutting in between the steps
    try {
      const lines = globalThis.Story?.scene?.('open');
      await UI.scene(lines?.length ? lines : [{ who: 'Ledger', text: 'There is a tower through the sky and somebody has to climb it. It cannot be you. Call three people.', mood: 'plain' }]);
      if (!await UI.confirm({ title: 'Your first Call', text: 'Three people, free. Each one has a life on Earth that will notice.', yes: 'Call three' })) return;
      await firstThree();
      if (Sim.S.g.calls && await UI.confirm({ title: 'Floor one', text: 'They are standing at the foot of the Stair, mostly in their work clothes.', yes: 'To the Stair' })) UI.go('stair');
    } finally { UI.busy = false; UI.refresh(); }
  }
  window.Opening = { start, firstThree, owed };
}
