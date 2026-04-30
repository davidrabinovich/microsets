import { ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Image, Pressable, Text, TextInput, View } from 'react-native';
import { COLORS, styles } from '../styles';
import { AppTab, hourLabel } from '../lib/profileDraft';
import { ReminderCount } from '../types';
export function AnimatedReveal({
  children,
  delay = 0,
}: {
  children: ReactNode;
  delay?: number;
}) {
  const opacity = useState(() => new Animated.Value(0))[0];
  const translateY = useState(() => new Animated.Value(10))[0];

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 320,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 320,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [delay, opacity, translateY]);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

export function BrandMark() {
  return (
    <View style={styles.brandMark}>
      <Image source={require('../../assets/brand-logo-ai.png')} style={styles.brandLogoImage} />
    </View>
  );
}

export function BrandGallery({ compact = false }: { compact?: boolean }) {
  return (
    <View style={[styles.brandGallery, compact ? styles.brandGalleryCompact : null]}>
      <View style={[styles.brandSticker, styles.brandStickerCoral, styles.brandStickerWithImage]}>
        <Image source={require('../../assets/brand-sticker-1.png')} style={styles.brandStickerImage} />
        <Text style={styles.brandStickerTitle}>Consistency</Text>
        <Text style={styles.brandStickerCopy}>Small reps. Daily wins.</Text>
      </View>
      <View style={[styles.brandSticker, styles.brandStickerOlive, styles.brandStickerWithImage]}>
        <Image source={require('../../assets/brand-sticker-2.png')} style={styles.brandStickerImage} />
        <Text style={styles.brandStickerTitle}>Momentum</Text>
        <Text style={styles.brandStickerCopy}>Streaks over intensity.</Text>
      </View>
      <View style={[styles.brandSticker, styles.brandStickerGold, styles.brandStickerWithImage]}>
        <Image source={require('../../assets/brand-sticker-3.png')} style={styles.brandStickerImage} />
        <Text style={styles.brandStickerTitle}>Progress</Text>
        <Text style={styles.brandStickerCopy}>Track what improved.</Text>
      </View>
    </View>
  );
}

export function SectionTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionCopy}>{subtitle}</Text>
    </View>
  );
}

export function Pill({ label, accent = false }: { label: string; accent?: boolean }) {
  return (
    <View style={[styles.pill, accent ? styles.pillAccent : null]}>
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

export function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={[styles.choice, selected ? styles.choiceSelected : null]} onPress={onPress}>
      <Text style={[styles.choiceText, selected ? styles.choiceTextSelected : null]}>
        {label}
      </Text>
    </Pressable>
  );
}

const REMINDER_COUNT_OPTIONS: ReminderCount[] = [2, 3, 4, 5, 6, 7, 8];

export function ReminderCountDropdown({
  value,
  onChange,
}: {
  value: ReminderCount;
  onChange: (nextCount: ReminderCount) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <View>
      <Pressable style={styles.dropdownButton} onPress={() => setOpen((current) => !current)}>
        <Text style={styles.dropdownValue}>{value} reminders/day</Text>
        <Text style={styles.dropdownCaret}>{open ? '^' : 'v'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.dropdownMenu}>
          {REMINDER_COUNT_OPTIONS.map((option) => (
            <Pressable
              key={option}
              style={[styles.dropdownItem, option === value ? styles.dropdownItemSelected : null]}
              onPress={() => {
                onChange(option);
                setOpen(false);
              }}
            >
              <Text
                style={[
                  styles.dropdownItemText,
                  option === value ? styles.dropdownItemTextSelected : null,
                ]}
              >
                {option} reminders/day
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function HourDropdown({
  value,
  min,
  max,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (hour: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const options = Array.from({ length: max - min + 1 }, (_, index) => min + index);

  return (
    <View>
      <Pressable style={styles.dropdownButton} onPress={() => setOpen((current) => !current)}>
        <Text style={styles.dropdownValue}>{hourLabel(value)}</Text>
        <Text style={styles.dropdownCaret}>{open ? '^' : 'v'}</Text>
      </Pressable>
      {open ? (
        <View style={styles.dropdownMenu}>
          {options.map((option) => (
            <Pressable
              key={option}
              style={[styles.dropdownItem, option === value ? styles.dropdownItemSelected : null]}
              onPress={() => {
                onChange(option);
                setOpen(false);
              }}
            >
              <Text
                style={[
                  styles.dropdownItemText,
                  option === value ? styles.dropdownItemTextSelected : null,
                ]}
              >
                {hourLabel(option)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function ExerciseRow({
  category,
  label,
  color,
  value,
  onChange,
}: {
  category: string;
  label: string;
  color: string;
  value: number;
  onChange: (value: number) => void;
}) {
  const repPulse = useState(() => new Animated.Value(1))[0];

  useEffect(() => {
    Animated.sequence([
      Animated.spring(repPulse, {
        toValue: 1.06,
        friction: 7,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.spring(repPulse, {
        toValue: 1,
        friction: 7,
        tension: 90,
        useNativeDriver: true,
      }),
    ]).start();
  }, [value, repPulse]);

  return (
    <View style={styles.exercise}>
      <View style={styles.exerciseLabelWrap}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <View style={styles.exerciseTitleBlock}>
          <Text style={styles.exerciseCategory}>{category}</Text>
          <Text style={styles.exerciseLabel}>{label}</Text>
        </View>
      </View>
      <View style={styles.exerciseControls}>
        <Pressable style={({ pressed }) => [styles.repButton, pressed ? styles.pressedControl : null]} onPress={() => onChange(value - 5)}>
          <Text style={styles.softButtonText}>-5</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.repButton, pressed ? styles.pressedControl : null]} onPress={() => onChange(value - 1)}>
          <Text style={styles.softButtonText}>-1</Text>
        </Pressable>
        <Animated.View style={{ flex: 1, transform: [{ scale: repPulse }] }}>
          <TextInput
            value={String(value)}
            onChangeText={(text) => onChange(Number(text.replace(/[^0-9]/g, '')))}
            keyboardType="number-pad"
            style={styles.repInput}
          />
        </Animated.View>
        <Pressable style={({ pressed }) => [styles.repButton, pressed ? styles.pressedControl : null]} onPress={() => onChange(value + 1)}>
          <Text style={styles.softButtonText}>+1</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.repButton, pressed ? styles.pressedControl : null]} onPress={() => onChange(value + 5)}>
          <Text style={styles.softButtonText}>+5</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function SmallStat({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <View style={[styles.stat, accent ? styles.statAccent : null]}>
      <Text style={styles.mutedLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

export function MetricTile({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'up' | 'down';
}) {
  return (
    <View style={[styles.metricTile, tone === 'up' ? styles.metricTileUp : styles.metricTileDown]}>
      <Text style={styles.metricTileLabel}>{label}</Text>
      <Text style={styles.metricTileValue}>{value}</Text>
    </View>
  );
}

export function ProgressCard({
  title,
  primaryLabel,
  secondaryLabel,
  primaryHint,
  secondaryHint,
  primaryProgress,
  secondaryProgress,
  accentColor,
}: {
  title: string;
  primaryLabel: string;
  secondaryLabel: string;
  primaryHint: string;
  secondaryHint: string;
  primaryProgress: number;
  secondaryProgress: number;
  accentColor: string;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.compareTitle}>{title}</Text>
      <View style={styles.progressBlock}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressValue}>{primaryLabel}</Text>
          <Text style={styles.mutedLabel}>{primaryHint}</Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.round(primaryProgress * 100)}%`, backgroundColor: accentColor },
            ]}
          />
        </View>
      </View>
      <View style={styles.progressBlock}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressValue}>{secondaryLabel}</Text>
          <Text style={styles.mutedLabel}>{secondaryHint}</Text>
        </View>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(secondaryProgress * 100)}%`,
                backgroundColor: COLORS.gold,
              },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

export function BackgroundDecor() {
  const drift = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(drift, {
          toValue: 1,
          duration: 6000,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(drift, {
          toValue: 0,
          duration: 6000,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();
    return () => animation.stop();
  }, [drift]);

  const topShift = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });
  const bottomShift = drift.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 10],
  });

  return (
    <>
      <Animated.View style={[styles.blobTop, { transform: [{ translateY: topShift }] }]} />
      <Animated.View style={[styles.blobBottom, { transform: [{ translateY: bottomShift }] }]} />
      <View style={styles.blobStripe} />
    </>
  );
}

export function BottomTabBar({
  activeTab,
  onChange,
  onLogPress,
  logFabScale,
}: {
  activeTab: AppTab;
  onChange: (tab: AppTab) => void;
  onLogPress: () => void;
  logFabScale: Animated.Value;
}) {
  return (
    <View style={styles.tabBar}>
      <View style={styles.tabSide}>
        <TabItem
          label="Home"
          active={activeTab === 'home'}
          onPress={() => onChange('home')}
        />
        <TabItem
          label="Stats"
          active={activeTab === 'stats'}
          onPress={() => onChange('stats')}
        />
      </View>
      <View style={styles.tabSide}>
        <TabItem
          label="Workouts"
          active={activeTab === 'workouts'}
          onPress={() => onChange('workouts')}
        />
        <TabItem
          label="Settings"
          active={activeTab === 'settings'}
          onPress={() => onChange('settings')}
        />
      </View>
      <Animated.View
        pointerEvents="box-none"
        style={[styles.logFabWrap, { transform: [{ scale: logFabScale }] }]}
      >
        <Pressable style={({ pressed }) => [styles.logFab, pressed ? styles.logFabPressed : null]} onPress={onLogPress}>
          <Text style={styles.logFabPlus}>+</Text>
          <Text style={styles.logFabLabel}>Log</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

function TabItem({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={({ pressed }) => [styles.tabItem, pressed ? styles.tabItemPressed : null]} onPress={onPress}>
      <Text style={[styles.tabText, active ? styles.tabTextActive : null]}>{label}</Text>
      {active ? <View style={styles.tabUnderline} /> : null}
    </Pressable>
  );
}

