import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AccessoryId } from './accessories';

export interface SkinPalette {
  id: string;
  name: string;
  body: string;
  bodyLight: string;
  legs: string;
  legsDark: string;
  wing: string;
  neck: string;
  cheek: string;
  /** Signature accessory drawn on the character */
  accessory?: SkinAccessory;
}

export type SkinAccessory = AccessoryId;

export const SKINS: SkinPalette[] = [
  { id: 'default',  name: 'Pink',     body: '#FF7A9A', bodyLight: '#FFA0B8', legs: '#E86A6A', legsDark: '#D05A5A', wing: '#E8658A', neck: '#FF7A9A', cheek: '#FF5070' },
  { id: 'golden',   name: 'Golden',   body: '#FFD700', bodyLight: '#FFE44D', legs: '#DAA520', legsDark: '#B8860B', wing: '#FFC107', neck: '#FFD700', cheek: '#FFB300', accessory: 'crown' },
  { id: 'arctic',   name: 'Arctic',   body: '#B3E5FC', bodyLight: '#E1F5FE', legs: '#81D4FA', legsDark: '#4FC3F7', wing: '#4FC3F7', neck: '#B3E5FC', cheek: '#29B6F6', accessory: 'scarf' },
  { id: 'midnight', name: 'Midnight', body: '#7C4DFF', bodyLight: '#B388FF', legs: '#6200EA', legsDark: '#4A148C', wing: '#B388FF', neck: '#7C4DFF', cheek: '#651FFF', accessory: 'shades' },
  { id: 'sunset',   name: 'Sunset',   body: '#FF6D00', bodyLight: '#FF9E40', legs: '#E65100', legsDark: '#BF360C', wing: '#FF9E40', neck: '#FF6D00', cheek: '#FF3D00', accessory: 'flower' },
  { id: 'cherry',   name: 'Cherry',   body: '#FF1744', bodyLight: '#FF5252', legs: '#D50000', legsDark: '#B71C1C', wing: '#FF5252', neck: '#FF1744', cheek: '#FF0000', accessory: 'bow' },
  // Achievement rewards (not for sale, see ACHIEVEMENT_SKINS)
  { id: 'neon',     name: 'Neon',     body: '#3DF5D0', bodyLight: '#A6FFF0', legs: '#1FC9A8', legsDark: '#139C82', wing: '#00D9FF', neck: '#3DF5D0', cheek: '#FF4FD8', accessory: 'shades' },
  { id: 'shadow',   name: 'Shadow',   body: '#4A4466', bodyLight: '#6E6690', legs: '#2E2945', legsDark: '#1C182C', wing: '#8A78C8', neck: '#4A4466', cheek: '#FF4D7A', accessory: 'crown' },
  { id: 'frost',    name: 'Frost',    body: '#EAF6FF', bodyLight: '#FFFFFF', legs: '#8EC9F0', legsDark: '#5BA8DB', wing: '#9AD3F5', neck: '#EAF6FF', cheek: '#7FB8FF' },
];

export const DEFAULT_SKIN = SKINS[0];

const STORAGE_KEY = '@flamingo_walk_active_skin';

interface StoredSkin {
  id: string;
  expiresAt: number;
}

export async function loadActiveSkin(): Promise<SkinPalette> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SKIN;

    const stored: StoredSkin = JSON.parse(raw);

    if (Date.now() > stored.expiresAt) {
      await AsyncStorage.removeItem(STORAGE_KEY);
      return DEFAULT_SKIN;
    }

    const found = SKINS.find((s) => s.id === stored.id);
    return found ?? DEFAULT_SKIN;
  } catch {
    return DEFAULT_SKIN;
  }
}

/** Coin price to own a skin forever (the default skin is free) */
export const SKIN_PRICES: Record<string, number> = {
  default: 0,
  arctic: 300,
  sunset: 350,
  cherry: 400,
  midnight: 450,
  golden: 600,
};

/** Skins only available through an event (not sold, not rentable) */
export const EVENT_SKINS: Record<string, 'winter'> = { frost: 'winter' };

/** Skins sold in the shop that the player doesn't own yet (candidates for a wheel rental). */
export function rentableSkins(owned: string[]): string[] {
  return Object.keys(SKIN_PRICES).filter((id) => id !== 'default' && !owned.includes(id));
}

/** Wear a skin: rented for 24 hours (ad), or permanently when owned. */
export async function unlockSkin(skinId: string, permanent = false): Promise<SkinPalette> {
  const found = SKINS.find((s) => s.id === skinId) ?? DEFAULT_SKIN;

  const stored: StoredSkin = {
    id: found.id,
    expiresAt: permanent ? Number.MAX_SAFE_INTEGER : Date.now() + 24 * 60 * 60 * 1000,
  };

  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  return found;
}
