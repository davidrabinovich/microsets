import { useEffect, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, SafeAreaView, ScrollView, Text, TextInput, View } from 'react-native';
import { CONTACT_EMAIL, FITNESS_DISCLOSURE_COPY, LOCAL_PRIVACY_COPY } from '../config/app';
import { formatSessionStamp } from '../lib/date';
import { totalReps } from '../lib/fitness';
import { sessionSummary, workoutsByCategory, ProfileDraft } from '../lib/profileDraft';
import { ALL_WORKOUTS_TABLE, WORKOUT_CATEGORIES, workoutCategoryLabel } from '../lib/workouts';
import { COLORS, styles } from '../styles';
import { ExerciseCounts, ReminderCount, Session, VacationMode, WorkoutDefinition } from '../types';
import {
  BackgroundDecor,
  ExerciseRow,
  HourDropdown,
  Pill,
  ReminderCountDropdown,
  SectionTitle,
} from './primitives';
export function IntroLandingPage({ onGetStarted }: { onGetStarted: () => void }) {
  return (
    <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
      <View style={[styles.hero, styles.introHero]}>
        <View style={styles.heroRibbon} />
        <Text style={styles.eyebrow}>Move more without rearranging your day</Text>
        <Text style={styles.brand}>MicroSets</Text>
        <Text style={styles.introHeadline}>One hard-but-not-draining set, a few times a day.</Text>
        <Text style={styles.heroCopy}>
          MicroSets is built for desk workers, runners, gym regulars, and anyone who wants
          practical calisthenics without a full workout block. Set a daily window, get nudges,
          log reps, and watch your numbers climb.
        </Text>
        <View style={styles.pills}>
          <Pill label="1-5 minute sessions" accent />
          <Pill label="No-equipment friendly" />
          <Pill label="Stats over time" />
        </View>
        <Pressable style={styles.primaryButtonWide} onPress={onGetStarted}>
          <Text style={styles.primaryButtonText}>Set up MicroSets</Text>
        </Pressable>
      </View>

      <SectionTitle
        title="The Method"
        subtitle="Small sets spread through the day compound into real strength work."
      />
      <View style={styles.stack}>
        <IntroStep
          number="1"
          title="Choose your cadence"
          copy="Pick how many reminders you want each day and the time window when workouts make sense."
        />
        <IntroStep
          number="2"
          title="Move when prompted"
          copy="Notifications give you a short motivational nudge. Do one set and stop about one rep before failure."
        />
        <IntroStep
          number="3"
          title="Log reps fast"
          copy="Record push-ups, pull-ups, squats, or the workouts you choose to track. You can adjust the list later."
        />
        <IntroStep
          number="4"
          title="Raise the baseline"
          copy="MicroSets tracks daily, weekly, monthly, and long-term trends so you can keep improving each exercise."
        />
      </View>

      <View style={[styles.card, styles.greenCard]}>
        <Text style={styles.compareTitle}>Who it is for</Text>
        <Text style={styles.compareCopy}>
          Use it as a strength supplement, a desk-break routine, or a realistic starting point
          when the gym is not happening. The goal is simple: more quality reps, more often,
          without wrecking the rest of your day.
        </Text>
      </View>
    </ScrollView>
  );
}

function IntroStep({ number, title, copy }: { number: string; title: string; copy: string }) {
  return (
    <View style={styles.introStep}>
      <View style={styles.stepBadge}>
        <Text style={styles.stepBadgeText}>{number}</Text>
      </View>
      <View style={styles.stepCopy}>
        <Text style={styles.compareTitle}>{title}</Text>
        <Text style={styles.compareCopy}>{copy}</Text>
      </View>
    </View>
  );
}

export function HowItWorksModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} animationType="slide">
      <SafeAreaView style={styles.screen}>
        <BackgroundDecor />
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <View style={styles.heroRow}>
              <Text style={styles.eyebrow}>How MicroSets works</Text>
              <Pressable style={styles.softButton} onPress={onClose}>
                <Text style={styles.softButtonText}>Close</Text>
              </Pressable>
            </View>
            <Text style={styles.brand}>Short Sets. Real Trends.</Text>
            <Text style={styles.heroCopy}>
              MicroSets helps you fit 1-5 minute calisthenics sets into normal days. Set your
              reminder window, choose your workouts, move when prompted, and log reps.
            </Text>
          </View>

          <View style={styles.stack}>
            <IntroStep
              number="1"
              title="Set reminders"
              copy="Choose how many nudges you want and when they should happen. MicroSets spreads them through that window."
            />
            <IntroStep
              number="2"
              title="Train just shy of failure"
              copy="Do one clean set, stopping about one rep before failure so you can keep working, running, or living your day."
            />
            <IntroStep
              number="3"
              title="Log every set"
              copy="Use the log sheet to enter reps for your tracked exercises. Your workout list and reminder tone are adjustable in settings."
            />
            <IntroStep
              number="4"
              title="Watch progress"
              copy="Stats show streaks, totals, per-exercise momentum, and comparisons across days, weeks, months, and years."
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.compareTitle}>Privacy and fitness note</Text>
            <Text style={styles.compareCopy}>{LOCAL_PRIVACY_COPY}</Text>
            <Text style={styles.compareCopy}>{FITNESS_DISCLOSURE_COPY}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.compareTitle}>Contact</Text>
            <Text style={styles.compareCopy}>
              For issues, requests, or feedback, email {CONTACT_EMAIL}.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

export function HistoryModal({
  visible,
  sessions,
  onClose,
  onSelectSession,
}: {
  visible: boolean;
  sessions: Session[];
  onClose: () => void;
  onSelectSession: (session: Session) => void;
}) {
  return (
    <Modal visible={visible} animationType="slide">
      <SafeAreaView style={styles.screen}>
        <BackgroundDecor />
        <View style={styles.historyHeader}>
          <Pressable
            style={({ pressed }) => [
              styles.historyBackButton,
              pressed ? styles.pressedControl : null,
            ]}
            hitSlop={{ top: 12, right: 18, bottom: 12, left: 18 }}
            onPress={onClose}
          >
            <Text style={styles.historyBackIcon}>←</Text>
            <Text style={styles.historyBackText}>Back</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.historyScroll} showsVerticalScrollIndicator={false}>
          <View style={styles.stack}>
            {sessions.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.compareCopy}>
                  Your first logged set will show up here. Start small, then stack the streak.
                </Text>
              </View>
            ) : (
              sessions.map((session) => (
                <Pressable
                  key={session.id}
                  style={styles.card}
                  onPress={() => onSelectSession(session)}
                >
                  <View style={styles.compareHeader}>
                    <Text style={styles.compareTitle}>{formatSessionStamp(session.timestamp)}</Text>
                    <Text style={styles.calories}>{session.calories.toFixed(1)} cal</Text>
                  </View>
                  <Text style={styles.compareCopy}>{sessionSummary(session.counts)}</Text>
                  <Text style={styles.tapHint}>Tap for details</Text>
                </Pressable>
              ))
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

type SetupSheetProps = {
  draft: ProfileDraft;
  isSaving: boolean;
  isOnboarding?: boolean;
  onDraftChange: <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => void;
  onReminderCountChange: (nextCount: ReminderCount) => void;
  onVacationModeChange: (mode: VacationMode) => void;
  onVacationDaysChange: (days: string) => void;
  onWorkoutToggle: (key: string) => void;
  onWorkoutGroupCreate: () => void;
  onWorkoutGroupSelect: (groupId: string) => void;
  onWorkoutGroupRename: (name: string) => void;
  onWorkoutGroupDelete: () => void;
  onSave: () => void;
  onClose?: () => void;
  notificationStatus?: string;
  onEnableNotifications?: () => void;
  onResetData?: () => void;
  isResettingData?: boolean;
  showWorkoutManager?: boolean;
  onShowHowItWorks?: () => void;
};

export function SetupSheet({
  draft,
  isSaving,
  isOnboarding = false,
  onDraftChange,
  onReminderCountChange,
  onVacationModeChange,
  onVacationDaysChange,
  onWorkoutToggle,
  onWorkoutGroupCreate,
  onWorkoutGroupSelect,
  onWorkoutGroupRename,
  onWorkoutGroupDelete,
  onSave,
  onClose,
  notificationStatus = 'Not set',
  onEnableNotifications,
  onResetData,
  isResettingData = false,
  showWorkoutManager = false,
  onShowHowItWorks,
}: SetupSheetProps) {
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroRow}>
            <Text style={styles.eyebrow}>
              {isOnboarding ? 'Build the habit, not the bloat' : 'Tune the cadence'}
            </Text>
            {onClose ? (
              <Pressable style={styles.softButton} onPress={onClose}>
                <Text style={styles.softButtonText}>Close</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.brand}>MicroSets</Text>
          <Text style={styles.heroCopy}>
            Quick setups, local reminders, and tiny workout bursts you can actually keep
            doing.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.fieldLabel}>Username</Text>
          <TextInput
            value={draft.username}
            onChangeText={(value) => onDraftChange('username', value)}
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={32}
            placeholder="What should we call you?"
            placeholderTextColor="#9d8f83"
            style={styles.input}
          />

          <Text style={styles.fieldLabel}>Height (ft / in)</Text>
          <View style={styles.row}>
            <TextInput
              value={draft.heightFeet}
              onChangeText={(value) => onDraftChange('heightFeet', value)}
              keyboardType="number-pad"
              placeholder="5"
              placeholderTextColor="#9d8f83"
              style={[styles.input, styles.inlineInput]}
            />
            <TextInput
              value={draft.heightInches}
              onChangeText={(value) => onDraftChange('heightInches', value)}
              keyboardType="number-pad"
              placeholder="10"
              placeholderTextColor="#9d8f83"
              style={[styles.input, styles.inlineInput]}
            />
          </View>

          <Text style={styles.fieldLabel}>Current weight (lb)</Text>
          <TextInput
            value={draft.weightLbs}
            onChangeText={(value) => onDraftChange('weightLbs', value)}
            keyboardType="decimal-pad"
            placeholder="180"
            placeholderTextColor="#9d8f83"
            style={styles.input}
          />

          <Text style={styles.fieldLabel}>Daily reminders</Text>
          <ReminderCountDropdown value={draft.reminderCount} onChange={onReminderCountChange} />
          <Text style={styles.fieldLabel}>Reminder window</Text>
          <View style={styles.row}>
            <View style={styles.timeSelect}>
              <Text style={styles.mutedLabel}>Wake</Text>
              <HourDropdown
                value={draft.reminderStartHour}
                min={5}
                max={22}
                onChange={(hour) => onDraftChange('reminderStartHour', hour)}
              />
            </View>
            <View style={styles.timeSelect}>
              <Text style={styles.mutedLabel}>Sleep</Text>
              <HourDropdown
                value={draft.reminderEndHour}
                min={6}
                max={23}
                onChange={(hour) => onDraftChange('reminderEndHour', hour)}
              />
            </View>
          </View>
          <Text style={styles.compareCopy}>
            Reminders randomize between your wake/sleep window and spread through the day.
          </Text>

          {!isOnboarding ? (
            <View style={styles.vacationPanel}>
              <Text style={styles.fieldLabel}>Vacation mode</Text>
              <Text style={styles.compareCopy}>
                Pause workout reminders temporarily or keep them off until you reset this.
              </Text>
              <View style={styles.segmentedControl}>
                <Pressable
                  style={[
                    styles.segmentButton,
                    draft.vacationMode === 'off' ? styles.segmentButtonActive : null,
                  ]}
                  onPress={() => onVacationModeChange('off')}
                >
                  <Text
                    style={[
                      styles.segmentButtonText,
                      draft.vacationMode === 'off' ? styles.segmentButtonTextActive : null,
                    ]}
                  >
                    Off
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.segmentButton,
                    draft.vacationMode === 'until' ? styles.segmentButtonActive : null,
                  ]}
                  onPress={() => onVacationModeChange('until')}
                >
                  <Text
                    style={[
                      styles.segmentButtonText,
                      draft.vacationMode === 'until' ? styles.segmentButtonTextActive : null,
                    ]}
                  >
                    Days
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.segmentButton,
                    draft.vacationMode === 'indefinite' ? styles.segmentButtonActive : null,
                  ]}
                  onPress={() => onVacationModeChange('indefinite')}
                >
                  <Text
                    style={[
                      styles.segmentButtonText,
                      draft.vacationMode === 'indefinite' ? styles.segmentButtonTextActive : null,
                    ]}
                  >
                    Manual
                  </Text>
                </Pressable>
              </View>
              {draft.vacationMode === 'until' ? (
                <>
                  <Text style={styles.fieldLabel}>Days off</Text>
                  <View style={styles.row}>
                    <Pressable
                      style={styles.softButton}
                      onPress={() =>
                        onVacationDaysChange(
                          String(Math.max(1, Number(draft.vacationDays) - 1 || 1))
                        )
                      }
                    >
                      <Text style={styles.softButtonText}>-</Text>
                    </Pressable>
                    <TextInput
                      value={draft.vacationDays}
                      onChangeText={onVacationDaysChange}
                      keyboardType="number-pad"
                      maxLength={3}
                      placeholder="7"
                      placeholderTextColor="#9d8f83"
                      style={[styles.input, styles.vacationDaysInput]}
                    />
                    <Pressable
                      style={styles.softButton}
                      onPress={() =>
                        onVacationDaysChange(
                          String(Math.min(365, Number(draft.vacationDays) + 1 || 2))
                        )
                      }
                    >
                      <Text style={styles.softButtonText}>+</Text>
                    </Pressable>
                  </View>
                </>
              ) : null}
              <Text style={styles.compareCopy}>
                {draft.vacationMode === 'off'
                  ? 'Updates are active.'
                  : draft.vacationMode === 'until'
                    ? `Updates are paused for ${draft.vacationDays || '1'} day${
                        Number(draft.vacationDays || '1') === 1 ? '' : 's'
                      }.`
                    : 'Updates stay paused until you turn vacation mode off.'}
              </Text>
            </View>
          ) : null}

          {showWorkoutManager ? (
            <WorkoutGroupManager
              draft={draft}
              isOnboarding={isOnboarding}
              onWorkoutToggle={onWorkoutToggle}
              onWorkoutGroupCreate={onWorkoutGroupCreate}
              onWorkoutGroupSelect={onWorkoutGroupSelect}
              onWorkoutGroupRename={onWorkoutGroupRename}
              onWorkoutGroupDelete={onWorkoutGroupDelete}
              embedded
            />
          ) : null}
        </View>
        {!isOnboarding ? (
          <View style={styles.card}>
            <Text style={styles.compareTitle}>Help and contact</Text>
            <Text style={styles.compareCopy}>
              Review the method, setup flow, logging, and progress tracking anytime.
            </Text>
            <Text style={styles.compareCopy}>{LOCAL_PRIVACY_COPY}</Text>
            <Text style={styles.compareCopy}>{FITNESS_DISCLOSURE_COPY}</Text>
            <View style={styles.row}>
              {onShowHowItWorks ? (
                <Pressable style={styles.softButton} onPress={onShowHowItWorks}>
                  <Text style={styles.softButtonText}>How MicroSets works</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.compareCopy}>Email: {CONTACT_EMAIL}</Text>
          </View>
        ) : onShowHowItWorks ? (
          <Pressable style={styles.softButton} onPress={onShowHowItWorks}>
            <Text style={styles.softButtonText}>How MicroSets works</Text>
          </Pressable>
        ) : null}
        {!isOnboarding ? (
          <View style={styles.card}>
            <Text style={styles.compareTitle}>Notifications</Text>
            <Text style={styles.compareCopy}>Status: {notificationStatus}</Text>
            {onEnableNotifications ? (
              <Pressable style={styles.softButton} onPress={onEnableNotifications}>
                <Text style={styles.softButtonText}>Enable / refresh notifications</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {isOnboarding ? (
          <Pressable style={styles.primaryButtonWide} onPress={onSave} disabled={isSaving}>
            <Text style={styles.primaryButtonText}>
              {isSaving ? 'Saving...' : 'Start the app'}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.settingsSaveHint}>
            <Text style={styles.compareCopy}>
              Changes are saved automatically as you update settings.
            </Text>
          </View>
        )}
        {!isOnboarding && onResetData ? (
          <View style={styles.card}>
            <Text style={styles.compareTitle}>Danger zone</Text>
            <Text style={styles.compareCopy}>
              Permanently remove all local app data, including profile, logs, and reminder state.
            </Text>
            <Pressable
              style={styles.warningButton}
              onPress={onResetData}
              disabled={isResettingData}
            >
              <Text style={styles.warningButtonText}>
                {isResettingData ? 'Resetting...' : 'Reset all app data'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function WorkoutGroupManager({
  draft,
  isOnboarding,
  embedded = false,
  onWorkoutToggle,
  onWorkoutGroupCreate,
  onWorkoutGroupSelect,
  onWorkoutGroupRename,
  onWorkoutGroupDelete,
}: {
  draft: ProfileDraft;
  isOnboarding: boolean;
  embedded?: boolean;
  onWorkoutToggle: (key: string) => void;
  onWorkoutGroupCreate: () => void;
  onWorkoutGroupSelect: (groupId: string) => void;
  onWorkoutGroupRename: (name: string) => void;
  onWorkoutGroupDelete: () => void;
}) {
  const activeGroup =
    draft.workoutGroups.find((group) => group.id === draft.activeWorkoutGroupId) ??
    draft.workoutGroups[0];

  return (
    <View style={embedded ? styles.embeddedWorkoutManager : styles.card}>
      <Text style={styles.fieldLabel}>Workout group</Text>
      <View style={styles.groupTabs}>
        {draft.workoutGroups.map((group) => (
          <Pressable
            key={group.id}
            style={[
              styles.groupTab,
              group.id === draft.activeWorkoutGroupId ? styles.groupTabActive : null,
            ]}
            onPress={() => onWorkoutGroupSelect(group.id)}
          >
            <Text
              style={[
                styles.groupTabText,
                group.id === draft.activeWorkoutGroupId ? styles.groupTabTextActive : null,
              ]}
            >
              {group.name}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.row}>
        <TextInput
          value={activeGroup?.name ?? ''}
          onChangeText={onWorkoutGroupRename}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={32}
          placeholder="Group name"
          placeholderTextColor="#9d8f83"
          style={[styles.input, styles.groupNameInput]}
        />
        <Pressable style={styles.softButton} onPress={onWorkoutGroupCreate}>
          <Text style={styles.softButtonText}>New</Text>
        </Pressable>
        {!isOnboarding && draft.workoutGroups.length > 1 ? (
          <Pressable style={styles.softButton} onPress={onWorkoutGroupDelete}>
            <Text style={styles.softButtonText}>Delete</Text>
          </Pressable>
        ) : null}
      </View>

      <Text style={styles.fieldLabel}>Select workouts</Text>
      <View style={styles.workoutPicker}>
        {WORKOUT_CATEGORIES.map((category) => {
          const categoryWorkouts = ALL_WORKOUTS_TABLE.filter(
            (workout) => workout.category === category.key
          );

          return (
            <View key={category.key} style={styles.workoutCategoryBlock}>
              <View style={styles.compareHeader}>
                <Text style={styles.workoutCategoryTitle}>{category.label}</Text>
                <Text style={styles.workoutChoiceState}>
                  {categoryWorkouts.filter((workout) => draft.trackedExerciseKeys.includes(workout.key)).length}
                  /{categoryWorkouts.length}
                </Text>
              </View>
              <Text style={styles.categoryDescription}>{category.description}</Text>
              {categoryWorkouts.map((workout) => {
                const isSelected = draft.trackedExerciseKeys.includes(workout.key);

                return (
                  <Pressable
                    key={workout.key}
                    style={[
                      styles.workoutChoice,
                      isSelected ? styles.workoutChoiceSelected : null,
                      { borderColor: isSelected ? workout.color : COLORS.border },
                    ]}
                    onPress={() => onWorkoutToggle(workout.key)}
                  >
                    <View style={[styles.workoutDot, { backgroundColor: workout.color }]} />
                    <View style={styles.workoutChoiceBody}>
                      <Text style={styles.workoutChoiceText}>{workout.label}</Text>
                      <Text style={styles.workoutDescription}>{workout.description}</Text>
                    </View>
                    <Text style={styles.workoutChoiceState}>{isSelected ? 'On' : 'Off'}</Text>
                  </Pressable>
                );
              })}
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function LogSessionSheet({
  counts,
  calories,
  isSaving,
  onCountChange,
  onSave,
  onClose,
  workouts,
  workoutGroupName,
  showSuccess,
}: {
  counts: ExerciseCounts;
  calories: number;
  isSaving: boolean;
  onCountChange: (key: string, value: number) => void;
  onSave: () => void;
  onClose?: () => void;
  workouts: WorkoutDefinition[];
  workoutGroupName: string;
  showSuccess: boolean;
}) {
  const successScale = useState(() => new Animated.Value(0.6))[0];
  const successOpacity = useState(() => new Animated.Value(0))[0];

  useEffect(() => {
    if (!showSuccess) {
      successOpacity.setValue(0);
      successScale.setValue(0.6);
      return;
    }

    Animated.parallel([
      Animated.timing(successOpacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(successScale, {
        toValue: 1,
        friction: 6,
        tension: 75,
        useNativeDriver: true,
      }),
    ]).start();
  }, [showSuccess, successOpacity, successScale]);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={styles.heroRow}>
            <Text style={styles.eyebrow}>Session logger</Text>
            {onClose ? (
              <Pressable style={styles.softButton} onPress={onClose}>
                <Text style={styles.softButtonText}>Close</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.brand}>Log Session</Text>
          <Text style={styles.activeWorkoutGroupName}>{workoutGroupName}</Text>
          <Text style={styles.heroCopy}>
            Quick reps only. Tap increments or type manually, then save.
          </Text>
        </View>

        <View style={styles.card}>
          {workoutsByCategory(workouts).map((group) => (
            <View key={group.category.key} style={styles.logCategoryBlock}>
              <Text style={styles.workoutCategoryTitle}>{group.category.label}</Text>
              {group.workouts.map((workout) => (
                <ExerciseRow
                  key={workout.key}
                  category={workoutCategoryLabel(workout.category)}
                  label={workout.label}
                  color={workout.color}
                  value={counts[workout.key] ?? 0}
                  onChange={(value) => onCountChange(workout.key, value)}
                />
              ))}
            </View>
          ))}
          <View style={styles.logSummary}>
            <View>
              <Text style={styles.mutedLabel}>This session</Text>
              <Text style={styles.summaryValue}>
                {totalReps(counts)} reps - {calories.toFixed(1)} cal
              </Text>
            </View>
            <Pressable
              style={[styles.primaryButton, totalReps(counts) === 0 ? styles.disabledButton : null]}
              disabled={isSaving || totalReps(counts) === 0}
              onPress={onSave}
            >
              <Text style={styles.primaryButtonText}>{isSaving ? 'Saving...' : 'Log session'}</Text>
            </Pressable>
          </View>
        </View>
        {showSuccess ? (
          <Animated.View
            style={[
              styles.logSuccessChip,
              {
                opacity: successOpacity,
                transform: [{ scale: successScale }],
              },
            ]}
          >
            <Text style={styles.logSuccessText}>Logged successfully</Text>
          </Animated.View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
