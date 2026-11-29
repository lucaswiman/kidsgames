// Slime Armor: the reward for beating the Dragon. It's a shiny slimy shell
// the slime wears (🛡️). It's always on: you don't have to tap anything.
//
// - With Slime Armor, the slime starts every level wearing it.
// - It BLOCKS ONE HIT: whatever hurt you doesn't, the armor breaks off, and
//   you blink for a moment while nothing can hurt you. Then the armor is gone
//   for the rest of that life.
// - It COMES BACK when you lose a life (and when you start the level again).
// - Things that hurt by touching you (fire, being eaten, lasers, axes,
//   boulders, drawbridges, portcullises, robots, eggs, enemies...) are just
//   blocked: you stay right where you are.
// - Falling into water, lava, chocolate or a snake pit (or sinking in
//   quicksand) is blocked too, but you can't stay in there: you pop back out
//   at the last safe spot you were sitting on (like Split does).
// - Falling out of the world, and chasers (a flood, the rolling snowball,
//   the firewall, the giant teddy bear, the falling ceiling) aren't blocked:
//   no armor can save you from those.
// - Split still works with it: the armor takes the first hit, and only after
//   that does getting hurt split you in two.
// - Mega Slime is already a giant nothing can hurt, so it doesn't use the
//   armor (the armor stays on for later). Slime Jet keeps flying when the
//   armor blocks a hit, unless you pop back out of water.
//
// Slime Armor is never needed to finish a level (the level checker doesn't use it).

export const ARMOR_SAFE = 1.5; // after the armor breaks, nothing can hurt you for this long

// Hits no armor can block.
const UNBLOCKABLE = new Set(['fell', 'chaser']);
// Hits where you can't stay put: the armor pops you back out at a safe spot.
const POP_BACK = new Set(['fluid', 'quicksand']);

export class SlimeArmor {
  /** `unlocked`: have you beaten the Dragon (so you start wearing it)? */
  constructor(unlocked) {
    this.unlocked = !!unlocked;
    this.worn = this.unlocked;
    this.safe = 0; // seconds left blinking (nothing can hurt you) after it broke
    this.events = [];
  }

  tick(dt) {
    this.safe = Math.max(0, this.safe - dt);
  }

  /** Blinking just after the armor broke: nothing (that it could block) can hurt you. */
  get protecting() {
    return this.safe > 0;
  }

  /** Would the armor block a hit of this kind right now? */
  blocks(kind) {
    return this.worn && !UNBLOCKABLE.has(kind);
  }

  /**
   * Does the blink just after the armor broke ignore a hit of this kind?
   * (Not ones that would pop you back out: you're still in the water.)
   */
  ignores(kind) {
    return this.protecting && !UNBLOCKABLE.has(kind) && !POP_BACK.has(kind);
  }

  /**
   * Something of this `kind` hurt you. If the armor blocks it, it breaks off.
   * Returns what to do with the slime: 'stay' (you're fine right where you
   * are), 'popBack' (back out to a safe spot), or null if it wasn't blocked.
   */
  hit(kind) {
    if (!this.blocks(kind)) {
      return null;
    }
    this.worn = false;
    this.safe = ARMOR_SAFE;
    this.events.push('break');
    return POP_BACK.has(kind) ? 'popBack' : 'stay';
  }

  /** You lost a life (or started again): the armor comes back. */
  restore() {
    this.worn = this.unlocked;
    this.safe = 0;
    if (this.worn) {
      this.events.push('restore');
    }
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
