import { accessoriesFromSkins, parseWorn, resolveAccessory, skinsWithAccessory } from './accessories';
import { SKINS } from './skins';

const skin = (id: string) => SKINS.find((s) => s.id === id)!;

describe('accessories', () => {
  it('derives signature accessories from owned skins', () => {
    expect(accessoriesFromSkins(['default', 'golden', 'arctic'])).toEqual(['crown', 'scarf']);
  });

  it('resolves the worn accessory', () => {
    expect(resolveAccessory('signature', skin('golden'), [])).toBe('crown');
    expect(resolveAccessory('signature', skin('default'), [])).toBeNull();
    expect(resolveAccessory('none', skin('golden'), [])).toBeNull();
    expect(resolveAccessory('beanie', skin('golden'), ['beanie'])).toBe('beanie');
    expect(resolveAccessory('beanie', skin('golden'), [])).toBe('crown');
  });

  it('lists skins that come with an accessory', () => {
    expect(skinsWithAccessory('shades')).toEqual(['midnight', 'neon']);
  });

  it('validates the stored worn choice', () => {
    expect(parseWorn('none')).toBe('none');
    expect(parseWorn('signature')).toBe('signature');
    expect(parseWorn('tophat')).toBe('tophat');
    expect(parseWorn('jetpack')).toBe('signature');
    expect(parseWorn(null)).toBe('signature');
    expect(parseWorn(42)).toBe('signature');
  });
});
