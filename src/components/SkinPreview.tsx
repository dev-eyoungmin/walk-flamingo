import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Canvas } from '@shopify/react-native-skia';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { DEFAULT_SKIN, EVENT_SKINS, SKIN_PRICES, SKINS, SkinPalette } from '../lib/skins';
import { ACCESSORIES, AccessoryId, skinsWithAccessory, WornAccessory } from '../lib/accessories';
import { StorkPose, StorkRenderer } from '../game/render/StorkRenderer';
import { GameButton } from '../ui/GameButton';
import { WalletChip } from '../ui/WalletChip';
import { FONT_DISPLAY, titleShadow, UI } from '../ui/theme';
import { formatNum, t, TKey } from '../i18n';
import { ACHIEVEMENT_SKINS, achievementName } from '../lib/achievements';

interface SkinPreviewProps {
  activeSkinId: string;
  ownedSkins: string[];
  wallet: number;
  /** Buy a skin forever with coins */
  onBuy: (skinId: string) => void;
  /** Wear an owned skin */
  onEquip: (skinId: string) => void;
  /** Wear a skin for 24 hours (rewarded ad) */
  onRent: (skinId: string) => void;
  /** Accessory choice applied to every skin */
  worn: WornAccessory;
  ownedAccessories: string[];
  /** Buy an accessory with coins (and wear it) */
  onBuyAccessory: (id: AccessoryId) => void;
  onWearAccessory: (w: WornAccessory) => void;
  /** Tapping the wallet opens the coin shop */
  onOpenShop?: () => void;
  onClose: () => void;
}

const CARD_W = 112;
const STORK_CANVAS_H = 92;

type Tab = 'skins' | 'accessories';

/**
 * Small idle-walking stork for the skin cards. `closeUp` frames the head and upper body with room
 * above for tall hats (accessory cards).
 */
const MiniStork: React.FC<{ skin: SkinPalette; active: boolean; closeUp?: boolean }> = ({ skin, active, closeUp = false }) => {
  const unit = closeUp ? 3.0 : 2.6;
  const pose = useSharedValue<StorkPose>({
    mode: 1,
    // Start past the first blink so idle previews have open eyes
    t: 1,
    angle: 0,
    omega: 0,
    walkPhase: 0,
    danger: 0,
    fallT: 0,
    feetY: closeUp ? STORK_CANVAS_H + 28 : STORK_CANVAS_H - 6,
    camY: 0,
    slope: 0,
    invulnT: 0,
    happyT: 0,
    hurtT: 0,
    cheerT: 0,
    lookX: 0.4,
    lookY: 0,
  });
  const frame = useFrameCallback((info) => {
    'worklet';
    const dt = (info.timeSincePreviousFrame ?? 16) / 1000;
    pose.modify((p) => {
      'worklet';
      const beat = Math.floor((p.t + dt) / 2.6) > Math.floor(p.t / 2.6);
      p.t += dt;
      p.walkPhase += dt * 1.1;
      p.angle = Math.sin(p.t * 1.7) * 0.08;
      // Show off the skin with a happy wing wave now and then
      if (beat) {
        p.happyT = 1.0;
        p.cheerT = 0.7;
      }
      p.happyT = Math.max(0, p.happyT - dt);
      p.cheerT = Math.max(0, p.cheerT - dt);
      p.lookX = Math.sin(p.t * 0.9) * 0.6;
      return p;
    }, true);
  }, false);
  useEffect(() => {
    frame.setActive(active);
  }, [active, frame]);

  return (
    <Canvas style={{ width: CARD_W - 12, height: STORK_CANVAS_H }} pointerEvents="none">
      <StorkRenderer pose={pose} unit={unit} x={(CARD_W - 12) / 2 - unit * (closeUp ? 3 : 1.5)} skin={skin} />
    </Canvas>
  );
};

export const SkinPreview: React.FC<SkinPreviewProps> = ({
  activeSkinId,
  ownedSkins,
  wallet,
  onBuy,
  onEquip,
  onRent,
  worn,
  ownedAccessories,
  onBuyAccessory,
  onWearAccessory,
  onOpenShop,
  onClose,
}) => {
  const { height } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('skins');
  const activeSkin = SKINS.find((s) => s.id === activeSkinId) ?? DEFAULT_SKIN;
  // A stored pick that isn't owned resolves to the signature, so show that card as worn
  const wornKey: WornAccessory = worn === 'signature' || worn === 'none' || ownedAccessories.includes(worn) ? worn : 'signature';

  const tabButton = (id: Tab, label: string) => {
    const selected = tab === id;
    return (
      <Pressable
        onPress={() => setTab(id)}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        hitSlop={6}
        style={styles.tab}
      >
        <Text style={[styles.tabText, selected && styles.tabTextSelected]} numberOfLines={1}>
          {label}
        </Text>
        <View style={[styles.tabBar, selected && styles.tabBarSelected]} />
      </Pressable>
    );
  };

  const wearingBadge = (color: string) => (
    <View style={[styles.badge, { backgroundColor: color }]}>
      <Text style={styles.badgeText}>{t('skins.wearing')}</Text>
    </View>
  );

  const lockHint = (text: string) => (
    <View style={styles.lock}>
      <Text style={styles.lockText} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
        {text}
      </Text>
    </View>
  );

  const accessoryCard = (key: WornAccessory, skin: SkinPalette, name: string, action: React.ReactNode) => {
    const isWorn = key === wornKey;
    return (
      <View key={key} style={[styles.card, isWorn && { borderColor: activeSkin.body, backgroundColor: 'rgba(255,255,255,0.12)' }]}>
        <MiniStork skin={skin} active={isWorn} closeUp />
        <Text style={[styles.name, { color: UI.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {name.toUpperCase()}
        </Text>
        {isWorn ? wearingBadge(activeSkin.body) : action}
      </View>
    );
  };

  const wearButton = (w: WornAccessory) => (
    <GameButton label={t('skins.wear')} size="sm" color={UI.mint} shade={UI.mintDark} onPress={() => onWearAccessory(w)} style={styles.cardButton} />
  );

  return (
    <View style={styles.scrim}>
      <View style={[styles.modal, { maxHeight: height - 16 }]}>
        <View style={styles.headerRow}>
          <View style={styles.tabs} accessibilityRole="tablist">
            {tabButton('skins', t('skins.tabSkins'))}
            {tabButton('accessories', t('skins.tabAccessories'))}
          </View>
          <WalletChip wallet={wallet} onPress={onOpenShop} />
        </View>
        {tab === 'skins' && <Text style={styles.subtitle}>{t('skins.subtitle')}</Text>}

        <ScrollView
          key={tab}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[styles.scroller, tab === 'accessories' && styles.scrollerNoSubtitle]}
          contentContainerStyle={styles.cards}
        >
          {tab === 'accessories' && (
            <>
              {accessoryCard('signature', activeSkin, t('skins.signature'), wearButton('signature'))}
              {accessoryCard('none', { ...activeSkin, accessory: undefined }, t('skins.none'), wearButton('none'))}
              {ACCESSORIES.map((acc) => {
                const owned = ownedAccessories.includes(acc.id);
                let action: React.ReactNode;
                if (owned) action = wearButton(acc.id);
                else if (acc.price != null)
                  action = (
                    <GameButton
                      label={formatNum(acc.price)}
                      coin
                      size="sm"
                      color={UI.gold}
                      shade={UI.goldDark}
                      onPress={() => onBuyAccessory(acc.id)}
                      disabled={wallet < acc.price}
                      style={styles.cardButton}
                    />
                  );
                else if (acc.source === 'event') action = lockHint(`❄️ ${t('skins.winterOnly')}`);
                else {
                  const skinId = skinsWithAccessory(acc.id)[0];
                  action = lockHint(skinId ? t('skins.comesWith', { skin: t(`skin.${skinId}` as TKey) }) : '');
                }
                return accessoryCard(acc.id, { ...activeSkin, accessory: acc.id }, t(`acc.${acc.id}` as TKey), action);
              })}
            </>
          )}
          {tab === 'skins' && SKINS.map((skin) => {
            const isActive = skin.id === activeSkinId;
            const owned = ownedSkins.includes(skin.id) || skin.id === 'default';
            const price = SKIN_PRICES[skin.id] ?? 0;
            const affordable = wallet >= price;
            const achievement = ACHIEVEMENT_SKINS[skin.id];
            const event = EVENT_SKINS[skin.id];
            return (
              <View key={skin.id} style={[styles.card, isActive && { borderColor: skin.body, backgroundColor: 'rgba(255,255,255,0.12)' }]}>
                <MiniStork skin={skin} active={isActive} />
                <Text style={[styles.name, { color: skin.bodyLight }]} numberOfLines={1}>
                  {t(`skin.${skin.id}` as TKey).toUpperCase()}
                </Text>
                {isActive ? (
                  wearingBadge(skin.body)
                ) : owned ? (
                  <GameButton label={t('skins.wear')} size="sm" color={UI.mint} shade={UI.mintDark} onPress={() => onEquip(skin.id)} style={styles.cardButton} />
                ) : achievement ? (
                  lockHint(`🏆 ${t(achievementName(achievement))}`)
                ) : event ? (
                  lockHint(`❄️ ${t('skins.winterOnly')}`)
                ) : (
                  <View style={styles.buyOptions}>
                    <GameButton
                      label={formatNum(price)}
                      coin
                      size="sm"
                      color={UI.gold}
                      shade={UI.goldDark}
                      onPress={() => onBuy(skin.id)}
                      disabled={!affordable}
                      style={styles.cardButton}
                    />
                    <GameButton label={t('skins.rent')} ad size="sm" color={UI.slate} shade={UI.slateDark} onPress={() => onRent(skin.id)} style={styles.cardButton} />
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>

        <GameButton label={t('common.close')} size="sm" color={UI.slate} shade={UI.slateDark} onPress={onClose} style={styles.close} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20,10,30,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  modal: {
    backgroundColor: UI.panel,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: UI.purple,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignItems: 'center',
    maxWidth: '96%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tabs: {
    flexDirection: 'row',
    gap: 14,
  },
  tab: {
    alignItems: 'center',
  },
  tabText: {
    fontFamily: FONT_DISPLAY,
    fontSize: 22,
    color: UI.textDim,
    opacity: 0.6,
  },
  tabTextSelected: {
    color: UI.text,
    opacity: 1,
    ...titleShadow,
  },
  tabBar: {
    alignSelf: 'stretch',
    height: 3,
    borderRadius: 2,
    marginTop: 1,
    backgroundColor: 'transparent',
  },
  tabBarSelected: {
    backgroundColor: UI.purple,
  },
  subtitle: {
    fontSize: 11,
    color: UI.textDim,
    marginBottom: 8,
  },
  lock: {
    alignSelf: 'stretch',
    minHeight: 36,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255,201,60,0.6)',
    backgroundColor: 'rgba(255,201,60,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    marginTop: 4,
  },
  lockText: {
    fontSize: 10,
    fontWeight: '800',
    color: UI.gold,
    textAlign: 'center',
  },
  scroller: {
    alignSelf: 'stretch',
    flexGrow: 0,
  },
  scrollerNoSubtitle: {
    marginTop: 8,
  },
  cards: {
    gap: 8,
    paddingHorizontal: 2,
  },
  card: {
    width: CARD_W,
    borderRadius: 14,
    borderWidth: 2.5,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    paddingTop: 2,
    paddingBottom: 8,
    paddingHorizontal: 6,
  },
  name: {
    fontFamily: FONT_DISPLAY,
    fontSize: 14,
  },
  badge: {
    marginTop: 6,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeText: {
    fontFamily: FONT_DISPLAY,
    fontSize: 12,
    color: UI.text,
  },
  buyOptions: {
    gap: 4,
    marginTop: 4,
    alignSelf: 'stretch',
  },
  cardButton: {
    alignSelf: 'stretch',
    marginTop: 4,
    paddingHorizontal: 6,
  },
  close: {
    marginTop: 8,
    minWidth: 120,
  },
});
