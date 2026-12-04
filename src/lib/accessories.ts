/** Accessory catalog: signature skin accessories, shop hats and event rewards. */
import { SKINS, SkinPalette } from './skins';

export type AccessoryId =
  | 'crown'
  | 'scarf'
  | 'shades'
  | 'flower'
  | 'bow'
  | 'santa'
  | 'beanie'
  | 'headphones'
  | 'tophat'
  | 'partyhat';

export interface AccessoryDef {
  id: AccessoryId;
  /** Coin price; null when not sold (comes with a skin or is an event reward) */
  price: number | null;
  source: 'skin' | 'shop' | 'event';
}

export const ACCESSORIES: readonly AccessoryDef[] = [
  { id: 'crown', price: null, source: 'skin' },
  { id: 'scarf', price: null, source: 'skin' },
  { id: 'shades', price: null, source: 'skin' },
  { id: 'flower', price: null, source: 'skin' },
  { id: 'bow', price: null, source: 'skin' },
  { id: 'beanie', price: 250, source: 'shop' },
  { id: 'partyhat', price: 300, source: 'shop' },
  { id: 'headphones', price: 350, source: 'shop' },
  { id: 'tophat', price: 500, source: 'shop' },
  { id: 'santa', price: null, source: 'event' },
];

/** What the player has chosen to wear: the skin's own accessory, nothing, or a specific one. */
export type WornAccessory = 'signature' | 'none' | AccessoryId;

/** Signature accessories of the owned skins, without duplicates. */
export function accessoriesFromSkins(ownedSkins: string[]): AccessoryId[] {
  const out: AccessoryId[] = [];
  for (const skin of SKINS) {
    if (skin.accessory && ownedSkins.includes(skin.id) && !out.includes(skin.accessory)) out.push(skin.accessory);
  }
  return out;
}

/** The accessory to draw: an owned pick, otherwise the skin's signature. */
export function resolveAccessory(worn: WornAccessory, skin: SkinPalette, owned: string[]): AccessoryId | null {
  if (worn === 'none') return null;
  if (worn !== 'signature' && owned.includes(worn)) return worn;
  return skin.accessory ?? null;
}

/** Skins that ship with the accessory (for the "Comes with ..." hint). */
export function skinsWithAccessory(id: AccessoryId): string[] {
  return SKINS.filter((s) => s.accessory === id).map((s) => s.id);
}

/** Validates a stored worn choice; anything unknown falls back to the skin's signature. */
export function parseWorn(raw: unknown): WornAccessory {
  if (raw === 'signature' || raw === 'none') return raw;
  const def = ACCESSORIES.find((a) => a.id === raw);
  return def ? def.id : 'signature';
}
