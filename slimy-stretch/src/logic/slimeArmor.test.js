import { describe, expect, it } from 'vitest';
import { ARMOR_SAFE, SlimeArmor } from './slimeArmor.js';

describe('Slime Armor', () => {
  it('is only worn once you have it', () => {
    expect(new SlimeArmor(false).worn).toBe(false);
    expect(new SlimeArmor(false).blocks('axe')).toBe(false);
    expect(new SlimeArmor(false).hit('axe')).toBe(null);
    expect(new SlimeArmor(true).worn).toBe(true);
  });

  it('blocks one hit, then blinks for a moment, then is gone for that life', () => {
    const armor = new SlimeArmor(true);
    expect(armor.blocks('fire')).toBe(true);
    expect(armor.hit('fire')).toBe('stay');
    expect(armor.takeEvents()).toEqual(['break']);
    expect(armor.worn).toBe(false);
    expect(armor.protecting).toBe(true);
    // While it blinks, nothing else (that it could block) hurts.
    expect(armor.ignores('eat')).toBe(true);
    armor.tick(ARMOR_SAFE + 0.01);
    expect(armor.protecting).toBe(false);
    expect(armor.ignores('eat')).toBe(false);
    // Gone: the next hit isn't blocked.
    expect(armor.blocks('eat')).toBe(false);
    expect(armor.hit('eat')).toBe(null);
  });

  it('pops you back out of water and quicksand', () => {
    const armor = new SlimeArmor(true);
    expect(armor.hit('fluid')).toBe('popBack');
    // (Blinking doesn't keep you safe in the water.)
    expect(armor.ignores('fluid')).toBe(false);
    const sand = new SlimeArmor(true);
    expect(sand.hit('quicksand')).toBe('popBack');
  });

  it("can't save you from falling out of the world, or from chasers", () => {
    const armor = new SlimeArmor(true);
    expect(armor.blocks('fell')).toBe(false);
    expect(armor.blocks('chaser')).toBe(false);
    expect(armor.hit('chaser')).toBe(null);
    expect(armor.worn).toBe(true);
    armor.hit('axe');
    expect(armor.ignores('fell')).toBe(false);
    expect(armor.ignores('chaser')).toBe(false);
  });

  it('comes back when you lose a life', () => {
    const armor = new SlimeArmor(true);
    armor.hit('laser');
    armor.takeEvents();
    armor.restore();
    expect(armor.worn).toBe(true);
    expect(armor.protecting).toBe(false);
    expect(armor.takeEvents()).toEqual(['restore']);
    const none = new SlimeArmor(false);
    none.restore();
    expect(none.worn).toBe(false);
    expect(none.takeEvents()).toEqual([]);
  });
});
