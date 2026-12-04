import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SKIN, loadActiveSkin, unlockSkin, SkinPalette } from '../lib/skins';
import { parseWorn, WornAccessory } from '../lib/accessories';

const WORN_KEY = '@wobby_worn_accessory';

interface UseSkinResult {
  activeSkin: SkinPalette;
  /** Wear a skin; `permanent` for owned skins, otherwise a 24h rental */
  selectSkin: (skinId: string, permanent?: boolean) => Promise<void>;
  /** Accessory choice applied to every skin */
  worn: WornAccessory;
  setWorn: (w: WornAccessory) => Promise<void>;
  loaded: boolean;
}

export function useSkin(ownedSkins?: string[]): UseSkinResult {
  const [activeSkin, setActiveSkin] = useState<SkinPalette>(DEFAULT_SKIN);
  const [worn, setWornState] = useState<WornAccessory>('signature');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const wornLoad = AsyncStorage.getItem(WORN_KEY)
      .then(parseWorn)
      .catch(() => 'signature' as const);
    Promise.all([loadActiveSkin(), wornLoad]).then(([skin, w]) => {
      setActiveSkin(skin);
      setWornState(w);
      setLoaded(true);
    });
  }, []);

  // A skin bought after it was rented should not expire
  useEffect(() => {
    if (loaded && ownedSkins?.includes(activeSkin.id) && activeSkin.id !== DEFAULT_SKIN.id) {
      unlockSkin(activeSkin.id, true).catch(() => undefined);
    }
  }, [loaded, ownedSkins, activeSkin.id]);

  const selectSkin = useCallback(async (skinId: string, permanent = false): Promise<void> => {
    const skin = await unlockSkin(skinId, permanent);
    setActiveSkin(skin);
  }, []);

  const setWorn = useCallback(async (w: WornAccessory): Promise<void> => {
    setWornState(w);
    await AsyncStorage.setItem(WORN_KEY, w).catch(() => undefined);
  }, []);

  return { activeSkin, selectSkin, worn, setWorn, loaded };
}
