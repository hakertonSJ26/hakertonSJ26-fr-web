import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Api, type Mode, type Onboarding, type PendingCall } from './src/api';
import { CallScreen } from './src/components/CallScreen';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { PlanScreen } from './src/screens/PlanScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { TabIcon } from './src/components/TabIcon';
import { C, SKY, dateOf, timeOf, toDate } from './src/theme';
import { Loading } from './src/ui';

const TABS = [['today', '오늘'], ['calendar', '캘린더'], ['plan', '수강 계획'], ['settings', '설정']] as const;
type Tab = (typeof TABS)[number][0];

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
  const closeCall = useCallback(() => setCall(null), []);

  // 정한 시각이 되면 전화를 띄운다. 날짜가 넘어가면 오늘 목록도 새로 부른다.
  useEffect(() => {
    let live = true;
    const tick = async () => {
      // 서버가 새로 동기화했으면 화면들도 다시 불러온다.
      Api.mode().then((m) => {
        if (!live) return;
        setMode(m);
        const before = lastSync.current;
        lastSync.current = m.lastSyncAt;
        if (before !== undefined && before !== m.lastSyncAt) changed();
      }, () => undefined);
      try {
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

  useEffect(() => { Api.onboarding().then(setOnboarding, () => setOnboarding({ connected: true, connectedAt: null, sources: [] })); }, [planKey]);

  if (!onboarding) return <View style={[{ flex: 1, paddingTop: inset.top }, SKY]}><Loading label="불러오는 중" /></View>;
  if (!onboarding.connected) {
    return (
      <ScrollView style={[{ flex: 1 }, SKY]} contentContainerStyle={[s.page, { paddingTop: inset.top + 16 }]}>
        <StatusBar style="light" />
        <OnboardingScreen mode={mode} onDone={(o) => { setOnboarding(o); setWelcome(o); setTab('calendar'); changed(); }} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={[{ flex: 1, paddingTop: inset.top }, SKY]}>
      <StatusBar style="light" />
      {/* 시연 모드에선 띠를 숨긴다(시연 영상용). 실제 모드의 동기화 상태 띠는 그대로 둔다. */}
      {mode && mode.mode !== 'DEMO' ? <ModeBar mode={mode} today={today} /> : null}
      {TABS.map(([key]) => (
        // 수강 계획은 다른 탭에 다녀와도 토론 결과가 남도록 화면만 숨긴다.
        tab === key || key === 'plan' ? (
          <ScrollView key={key} style={tab === key ? { flex: 1 } : { display: 'none' }} contentContainerStyle={[s.page, { paddingBottom: 110 + inset.bottom }]} keyboardShouldPersistTaps="handled">
            {key === 'today' ? <TodayScreen version={version} today={today} mode={mode} onChanged={changed} onListen={() => { setPending(null); setCall('listen'); }} /> : null}
            {key === 'calendar' ? <CalendarScreen version={version} today={today} onChanged={changed} welcome={welcome} onWelcomeDone={() => setWelcome(null)} /> : null}
            {key === 'plan' ? <PlanScreen key={planKey} version={version} mode={mode} onChanged={changed} onConfirmed={() => setTab('calendar')} /> : null}
            {key === 'settings' ? <SettingsScreen version={version} today={today} mode={mode} onChanged={changed} onReset={() => { setPlanKey((k) => k + 1); setOnboarding(null); }} onCall={() => { setPending(null); setCall('ring'); }} /> : null}
          </ScrollView>
        ) : null
      ))}
      <View pointerEvents="box-none" style={[s.dock, { bottom: Math.max(16, inset.bottom) }]}><View accessibilityRole="tablist" style={s.tabs}>
        {TABS.map(([key, name]) => (
          <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: tab === key }} onPress={() => setTab(key)} style={s.tab}>
            <TabIcon name={key} color={tab === key ? C.gold : C.sub} />
            <Text style={[s.tabText, tab === key && { color: C.gold, fontWeight: '800' }]}>{name}</Text>
          </Pressable>
        ))}
      </View></View>
      {call ? <CallScreen ring={call === 'ring'} pending={pending} onClose={closeCall} onEdit={() => { setCall(null); changed(); setTab('calendar'); }} /> : null}
    </KeyboardAvoidingView>
  );
}

function ModeBar({ mode, today }: { mode: Mode; today: string }) {
  const at = mode.lastSyncAt;
  const when = at ? `${dateOf(at) === today ? '' : `${Number(at.slice(5, 7))}월 ${Number(at.slice(8, 10))}일 `}${timeOf(at)}` : null;
  const failed = mode.mode === 'REAL' && !!mode.syncError;
  const text = mode.mode === 'DEMO' ? '시연용 예시 데이터'
    : failed ? `동기화 실패 · ${when ? `${when}에 가져온 데이터예요` : '아직 가져온 데이터가 없어요'}`
    : `실제 데이터 · ${when ? `${when} 동기화` : '아직 동기화 전'}`;
  const [bg, fg] = mode.mode === 'DEMO' ? [C.warnSoft, C.warn] : failed ? [C.dangerSoft, C.danger] : [C.callSoft, C.call];
  return <View accessibilityRole={failed ? 'alert' : undefined} style={[s.modeBar, { backgroundColor: bg }]}><Text style={[s.modeText, { color: fg }]}>{text}</Text></View>;
}

export default function App() {
  return <SafeAreaProvider><Main /></SafeAreaProvider>;
}

const s = StyleSheet.create({
  modeBar: { paddingVertical: 4, paddingHorizontal: 12, alignItems: 'center' },
  modeText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  page: { padding: 16, paddingBottom: 32, width: '100%', maxWidth: 760, alignSelf: 'center' },
  dock: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  tabs: { flexDirection: 'row', width: '86%', maxWidth: 340, backgroundColor: C.bar, borderRadius: 32, borderWidth: 1, borderColor: C.edge, paddingHorizontal: 10 },
  tab: { flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabText: { fontSize: 12, color: C.sub, fontWeight: '600' },
});
