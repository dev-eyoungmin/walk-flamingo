import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { GameButton } from '../ui/GameButton';
import { FONT_DISPLAY, UI } from '../ui/theme';
import { useIosSideInsets } from '../hooks/useScreenDimensions';

interface ReplayOverlayProps {
  /** The replay holds on its freeze frame: show SHARE and BACK */
  frozen: boolean;
  onShare: () => void;
  onBack: () => void;
}

const BAR_H = 34;

/** Cinematic frame over the fall replay: letterbox bars, a pulsing REPLAY tag, then SHARE / BACK. */
export const ReplayOverlay: React.FC<ReplayOverlayProps> = ({ frozen, onShare, onBack }) => {
  const bars = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;
  const buttons = useRef(new Animated.Value(0)).current;
  const side = useIosSideInsets();

  useEffect(() => {
    Animated.timing(bars, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.35, duration: 550, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 550, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [bars, pulse]);

  useEffect(() => {
    if (frozen) Animated.timing(buttons, { toValue: 1, duration: 220, useNativeDriver: true }).start();
  }, [frozen, buttons]);

  const slide = (from: number) => ({ transform: [{ translateY: bars.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[styles.bar, styles.top, slide(-BAR_H)]} pointerEvents="none" />
      <Animated.View style={[styles.bar, styles.bottom, slide(BAR_H)]} pointerEvents="none" />

      <Animated.View style={[styles.tag, { left: 16 + side.left, opacity: pulse }]} pointerEvents="none">
        <View style={styles.dot} />
        <Text style={styles.tagText}>{t('replay.tag')}</Text>
      </Animated.View>

      {frozen && (
        <Animated.View style={[styles.actions, { opacity: buttons }]} pointerEvents="box-none">
          <GameButton label={t('replay.share')} size="md" color={UI.sky} shade={UI.skyDark} onPress={onShare} style={styles.action} />
          <GameButton label={t('replay.back')} size="md" color={UI.slate} shade={UI.slateDark} onPress={onBack} style={styles.action} />
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: BAR_H,
    backgroundColor: '#000',
  },
  top: {
    top: 0,
  },
  bottom: {
    bottom: 0,
  },
  tag: {
    position: 'absolute',
    top: BAR_H + 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(20,10,30,0.6)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FF3B55',
    marginRight: 6,
  },
  tagText: {
    fontFamily: FONT_DISPLAY,
    fontSize: 16,
    color: UI.text,
    letterSpacing: 2,
  },
  actions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: BAR_H + 14,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 14,
  },
  action: {
    minWidth: 140,
  },
});
