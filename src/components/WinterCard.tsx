import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GameButton } from '../ui/GameButton';
import { FONT_DISPLAY, UI } from '../ui/theme';
import { t } from '../i18n';
import type { winterStatus } from '../lib/season';

type Status = ReturnType<typeof winterStatus>;

interface WinterCardProps {
  status: Status;
  onClaim: () => void;
  /** Collapse to a small chip that opens a popover (narrow phones) */
  compact?: boolean;
}

function rewardView(next: NonNullable<Status['next']>): { icon: string; label: string } {
  const { reward } = next;
  if (reward.kind === 'coins') return { icon: '🪙', label: t('winter.reward.coins', { n: reward.amount }) };
  if (reward.kind === 'accessory') return { icon: '🎅', label: t('winter.reward.santa') };
  return { icon: '🧊', label: t('winter.reward.frost') };
}

const Body: React.FC<{ status: Status; onClaim: () => void }> = ({ status, onClaim }) => {
  const { next } = status;
  const reward = next ? rewardView(next) : null;
  const need = next?.need ?? 0;
  const ratio = next ? Math.min(1, status.flakes / need) : 1;
  return (
    <>
      <View style={styles.header}>
        <Text style={styles.title}>❄️ {t('winter.title')}</Text>
        {next && <Text style={styles.count}>{t('winter.progress', { n: Math.min(status.flakes, need), need })}</Text>}
      </View>
      {next && reward ? (
        <>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round(ratio * 100)}%` }]} />
          </View>
          <View style={styles.rewardRow}>
            <Text style={styles.rewardIcon}>{reward.icon}</Text>
            <Text style={styles.rewardLabel} numberOfLines={1}>
              {reward.label}
            </Text>
            {status.claimable && <GameButton label={t('winter.claim')} size="sm" color={UI.gold} shade={UI.goldDark} onPress={onClaim} style={styles.claim} />}
          </View>
        </>
      ) : (
        <Text style={styles.done}>{t('winter.done')}</Text>
      )}
    </>
  );
};

export const WinterCard: React.FC<WinterCardProps> = ({ status, onClaim, compact }) => {
  const [open, setOpen] = useState(false);
  if (!status.active && !status.claimable) return null;

  if (!compact) {
    return (
      <View style={styles.card}>
        <Body status={status} onClaim={onClaim} />
      </View>
    );
  }
  return (
    <View style={styles.chipWrap} pointerEvents="box-none">
      {open && (
        <View style={[styles.card, styles.popover]}>
          <Body status={status} onClaim={onClaim} />
        </View>
      )}
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={t('winter.title')}
        accessibilityState={{ expanded: open }}
        hitSlop={6}
        style={({ pressed }) => [styles.chip, pressed && { opacity: 0.6 }]}
      >
        <Text style={styles.chipText}>❄️ {status.next ? t('winter.progress', { n: Math.min(status.flakes, status.next.need), need: status.next.need }) : '✓'}</Text>
        {status.claimable && <View style={styles.dot} />}
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  popover: {
    width: 220,
    marginTop: 0,
    marginBottom: 6,
    padding: 9,
    borderTopWidth: 0,
    borderRadius: 14,
    backgroundColor: 'rgba(35,20,48,0.92)',
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  title: { fontFamily: FONT_DISPLAY, fontSize: 13, color: '#BDEBFF', letterSpacing: 1 },
  count: { fontFamily: FONT_DISPLAY, fontSize: 13, color: UI.textDim },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: '#8FD8FF' },
  rewardRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  rewardIcon: { fontSize: 16 },
  rewardLabel: { flex: 1, fontSize: 12, color: UI.text },
  claim: { paddingHorizontal: 10 },
  done: { fontSize: 11, color: UI.textDim, textAlign: 'center' },
  chipWrap: { alignItems: 'flex-start' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(43,22,48,0.7)',
  },
  chipText: { fontFamily: FONT_DISPLAY, fontSize: 13, color: UI.text },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF3B5C', borderWidth: 1.5, borderColor: '#FFFFFF' },
});
