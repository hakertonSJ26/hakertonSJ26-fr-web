import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Api, ApiError, type Mode, type Onboarding, type PendingCall } from './src/api';
import { CallScreen } from './src/components/CallScreen';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { PlanScreen } from './src/screens/PlanScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { TabIcon } from './src/components/TabIcon';
import { C, GLASS, NIGHT, PLAN_BG, SKY, dateOf, timeOf, toDate } from './src/theme';
import { Loading } from './src/ui';
import { useCollect } from './src/collect';
import { session } from './src/session';
import { FONTS, Text } from './src/text';

const TABS = [['today', '오늘'], ['calendar', '캘린더'], ['plan', '수강 계획'], ['settings', '설정']] as const;
type Tab = (typeof TABS)[number][0];
/** Figma 네비게이션바는 이름 길이에 따라 칸 너비가 다르다. */
const TAB_WIDTH: Record<Tab, number> = { today: 50, calendar: 57, plan: 62, settings: 55 };

const LOGGED_OUT: Onboarding = { connected: false, connectedAt: null, sources: [], student: null };

function Main() {
  const inset = useSafeAreaInsets();
  // 앱을 열면 캘린더가 먼저 나온다 (기획서 v2).
  const [tab, setTab] = useState<Tab>('calendar');
  const [onboarding, setOnboarding] = useState<Onboarding | null>(null);
  const [welcome, setWelcome] = useState<Onboarding | null>(null);
  const [pending, setPending] = useState<PendingCall | null>(null);
  const [version, setVersion] = useState(0);
  const [planKey, setPlanKey] = useState(0); // 처음 상태로 되돌리면 수강 계획 화면도 새로 만든다
  const [today, setToday] = useState(toDate(new Date()));
  const [call, setCall] = useState<'ring' | 'listen' | null>(null);
  const lastCall = useRef('');
  const [mode, setMode] = useState<Mode | null>(null);
  const lastSync = useRef<string | null | undefined>(undefined);
  const changed = useCallback(() => setVersion((v) => v + 1), []);
  const [planFull, setPlanFull] = useState(false); // 바쁜 주 화면은 하단 탭 없이 전체를 쓴다
  /** 로그인한 뒤 서버가 집현캠과 도서관을 읽는 동안의 안내. */
  const collect = useCollect({
    onSynced: (m) => { lastSync.current = m.lastSyncAt; setMode(m); changed(); },
    // 처음 로그인했을 때만 모은 일정 수를 알린다.
    onFirst: (o) => { setOnboarding(o); setWelcome(o); },
  });
  const { start: startCollect, resume: resumeCollect, stop: stopCollect } = collect;
  const closeCall = useCallback(() => setCall(null), []);

  // 로그아웃하거나 토큰이 끝나면 앞사람의 화면을 모두 치우고 로그인 화면을 연다.
  useEffect(() => {
    session.onEnd(() => {
      setPlanKey((k) => k + 1);
      setOnboarding(LOGGED_OUT);
      setWelcome(null);
      setPending(null);
      setCall(null);
      setPlanFull(false);
      stopCollect();
      lastSync.current = undefined;
    });
    return () => session.onEnd(() => undefined);
  }, [stopCollect]);

  // 정한 시각이 되면 전화를 띄운다. 날짜가 넘어가면 오늘 목록도 새로 부른다.
  useEffect(() => {
    let live = true;
    const tick = async () => {
      try {
        // 서버가 새로 동기화했으면 화면들도 다시 불러온다.
        const m = await Api.mode();
        if (!live) return;
        setMode(m);
        if (m.loginRequired && !session.token()) return; // 로그인하기 전
        const before = lastSync.current;
        lastSync.current = m.lastSyncAt;
        if (before !== undefined && before !== m.lastSyncAt) changed();
        const [{ now }, p] = await Promise.all([Api.clock(), Api.pendingCall()]);
        if (!live) return;
        setToday(dateOf(now));
        // 놓치면 안 되는 일이 있을 때만 서버가 ring 을 준다. 같은 일로는 한 번만 울린다.
        if (p.ring && p.key && lastCall.current !== p.key) {
          lastCall.current = p.key;
          setPending(p);
          setCall((c) => c ?? 'ring');
          Api.callMade(p.key).catch(() => undefined);
        }
      } catch { /* 연결 오류는 각 화면이 알린다 */ }
    };
    void tick();
    const timer = setInterval(() => void tick(), 15_000);
    return () => { live = false; clearInterval(timer); };
  }, [version, changed]);

  useEffect(() => { Api.onboarding().then((o) => { setOnboarding(o); if (o.connected && session.token()) resumeCollect(); }, (e) => setOnboarding({ ...LOGGED_OUT, connected: !(e instanceof ApiError && e.code === 'LOGIN_REQUIRED') })); }, [planKey, resumeCollect]);

  if (!onboarding) return <View style={[{ flex: 1, paddingTop: inset.top }, SKY]}><Loading label="불러오는 중" /></View>;
  if (!onboarding.connected) {
    return (
      <ScrollView style={[{ flex: 1 }, SKY]} contentContainerStyle={[s.page, { paddingTop: Math.max(100, inset.top + 40) }]}>
        <StatusBar style="light" />
        <OnboardingScreen mode={mode} onDone={(o, collecting) => { setOnboarding(o); if (collecting) startCollect(); else setWelcome(o); setTab('calendar'); changed(); }} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[{ flex: 1, paddingTop: inset.top }, tab !== 'plan' ? SKY : planFull ? NIGHT : PLAN_BG]}>
      <StatusBar style="light" />
      {/* 평소에는 띠가 없다. 실제 모드에서 동기화에 실패했을 때만 알린다. 마지막 동기화 시각은 설정에 있다. */}
      {mode?.mode === 'REAL' && mode.syncError ? <ModeBar mode={mode} today={today} /> : null}
      {collect.note ? <CollectBar note={collect.note} onClose={collect.stop} /> : null}
      {TABS.map(([key]) => (
        // 수강 계획은 다른 탭에 다녀와도 토론 결과가 남도록 화면만 숨긴다.
        tab === key || key === 'plan' ? (
          <ScrollView key={key} style={tab === key ? { flex: 1 } : { display: 'none' }} contentContainerStyle={[s.page, { paddingTop: Math.max(12, (key === 'plan' ? 57 : key === 'calendar' ? 71 : 76) - inset.top), paddingBottom: (key === 'plan' && planFull ? 34 : 130) + inset.bottom }]} keyboardShouldPersistTaps="handled">
            {key === 'today' ? <TodayScreen version={version} today={today} mode={mode} onChanged={changed} onListen={() => { setPending(null); setCall('listen'); }} /> : null}
            {key === 'calendar' ? <CalendarScreen version={version} today={today} onChanged={changed} welcome={welcome} onWelcomeDone={() => setWelcome(null)} /> : null}
            {key === 'plan' ? <PlanScreen key={planKey} version={version} mode={mode} collecting={!!collect.note?.busy} onChanged={changed} onConfirmed={() => setTab('calendar')} onSettings={() => setTab('settings')} onFull={setPlanFull} /> : null}
            {key === 'settings' ? <SettingsScreen version={version} today={today} mode={mode} onChanged={changed} onReset={() => { setPlanKey((k) => k + 1); setOnboarding(null); }} onCall={() => { setPending(null); setCall('ring'); }} /> : null}
          </ScrollView>
        ) : null
      ))}
      {tab === 'plan' && planFull ? null : <View pointerEvents="box-none" style={[s.dock, { bottom: Math.max(43, inset.bottom + 9) }]}><View accessibilityRole="tablist" style={s.tabs}>
        {TABS.map(([key, name]) => (
          <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} onPress={() => setTab(key)} style={[s.tab, { flex: TAB_WIDTH[key] }]}>
            <TabIcon name={key} color={tab === key ? C.gold : C.faint} />
            <Text style={[s.tabText, tab === key && { color: C.gold, fontSize: 11, fontWeight: '700' }]}>{name}</Text>
          </Pressable>
        ))}
      </View></View>}
      {call ? <CallScreen ring={call === 'ring'} pending={pending} onClose={closeCall} onEdit={() => { setCall(null); changed(); setTab('calendar'); }} /> : null}
    </KeyboardAvoidingView>
  );
}

function CollectBar({ note, onClose }: { note: { text: string; busy: boolean }; onClose: () => void }) {
  return (
    <View accessibilityRole={note.busy ? undefined : 'alert'} accessibilityLiveRegion="polite" style={[s.modeBar, s.collect, { backgroundColor: note.busy ? C.main : C.dangerSoft }]}>
      {note.busy ? <ActivityIndicator size="small" color={C.white} /> : null}
      <Text style={[s.modeText, { flexShrink: 1, color: note.busy ? C.white : C.danger }]}>{note.text}</Text>
      {note.busy ? null : <Pressable accessibilityRole="button" hitSlop={12} onPress={onClose}><Text style={[s.modeText, { color: C.danger, textDecorationLine: 'underline' }]}>닫기</Text></Pressable>}
    </View>
  );
}

function ModeBar({ mode, today }: { mode: Mode; today: string }) {
  const at = mode.lastSyncAt;
  const when = at ? `${dateOf(at) === today ? '' : `${Number(at.slice(5, 7))}월 ${Number(at.slice(8, 10))}일 `}${timeOf(at)}` : null;
  return (
    <View accessibilityRole="alert" style={[s.modeBar, { backgroundColor: C.dangerSoft }]}>
      <Text style={[s.modeText, { color: C.danger }]}>동기화 실패 · {when ? `${when}에 가져온 데이터예요` : '아직 가져온 데이터가 없어요'}</Text>
    </View>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => { void session.load().then(() => setReady(true)); }, []);
  // 글꼴을 못 불러와도 기본 글꼴로 앱은 연다.
  const [loaded, failed] = useFonts(FONTS);
  if ((!loaded && !failed) || !ready) return <View style={[{ flex: 1 }, SKY]} />;
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}

const s = StyleSheet.create({
  modeBar: { paddingVertical: 4, paddingHorizontal: 12, alignItems: 'center' },
  collect: { flexDirection: 'row', justifyContent: 'center', gap: 8, paddingVertical: 7 },
  modeText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  page: { padding: 16, paddingBottom: 32, width: '100%', maxWidth: 760, alignSelf: 'center' },
  dock: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  tabs: { flexDirection: 'row', width: 260, height: 56, borderRadius: 29, ...GLASS, backgroundColor: C.bar, paddingHorizontal: 18 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabText: { fontSize: 10, lineHeight: 14, color: C.faint, fontWeight: '500' },
});
