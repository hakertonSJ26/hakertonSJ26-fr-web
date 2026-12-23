import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Api, type Catalog, type Forecast, type Onboarding, type Placed, type Task } from '../api';
import { CompleteSheet } from '../components/CompleteSheet';
import { RecapPage } from '../components/RecapPage';
import { Stars } from '../components/Stars';
import { TaskForm } from '../components/TaskForm';
import { WeekGrid } from '../components/WeekGrid';
import { C, DAYS, TYPE_COLOR, TYPE_NAME, addDays, dateOf, pad, shortDate, timeOf, weekday } from '../theme';
import { Btn, Card, ErrorBox, MiniBtn, Pill, Row, Sub, T, Tag } from '../ui';
import { SourceTags } from './TodayScreen';
import { Text } from '../text';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
type View3 = '월' | '주' | '일';
/** 동기화로 마감이 바뀐 지 7일이 안 됐으면 "변경"으로 표시한다. */
const changed = (t: Task, today: string) => !!t.changedAt && dateOf(t.changedAt) >= addDays(today, -7);

/** 2-1 월간 · 2-2 주간 · 2-3 일간 · 2-4 직접 입력. 첫 사용이면 달력 아래에 하루 일정 대신 1-3 안내를 띄운다. */
export function CalendarScreen({ version, today, onChanged, welcome, onWelcomeDone }: { version: number; today: string; onChanged: () => void; welcome?: Onboarding | null; onWelcomeDone?: () => void }) {
  const [view, setView] = useState<View3>('월');
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState(today);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [sections, setSections] = useState<Placed[]>([]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<{ task: Task | null } | null>(null);
  const [finishing, setFinishing] = useState<Task | null>(null);
  const [recap, setRecap] = useState(false);

  const load = useCallback(async () => {
    try {
      const [t, c] = await Promise.all([Api.tasks(), Api.current()]);
      setTasks(t);
      setForecast(c.forecast);
      setSections(c.sections);
      setError(null);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load, version]);
  // 주간 시간표에 수업을 그릴 때만 쓴다. 못 받아도 일정은 보인다.
  useEffect(() => { Api.catalog().then(setCatalog, () => undefined); }, [version]);
  useEffect(() => { setMonth(today.slice(0, 7)); setDay(today); }, [today]);

  const shift = (n: number) => { const [y, m] = month.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); setMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`); };
  const first = `${month}-01`;
  const start = addDays(first, -(weekday(first) % 7)); // 달력은 일요일부터
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const weeks = Array.from({ length: 6 }, (_, i) => cells.slice(i * 7, i * 7 + 7)).filter((w) => w.some((d) => d.startsWith(month)));
  const mondayOf = (d: string) => addDays(d, 1 - weekday(d));
  const storms = new Set(forecast?.weeks.filter((w) => w.storm).map((w) => w.start));
  const stormHours = new Map(forecast?.weeks.filter((w) => w.storm).map((w) => [w.start, w.hours]) ?? []);
  const weekStart = mondayOf(day);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const at = (t: Task) => (t.startAt ?? t.dueAt)!;
  const on = (d: string) => tasks.filter((t) => t.dueAt && dateOf(t.dueAt) === d);
  const weekDue = tasks.filter((t) => t.dueAt && !t.startAt && weekDays.includes(dateOf(t.dueAt))).sort((a, b) => a.dueAt!.localeCompare(b.dueAt!));
  const reopen = async (t: Task) => { try { await Api.reopen(t.id); onChanged(); } catch (e) { setError((e as Error).message); } };

  const add = <Btn title="일정 추가" style={s.wide} onPress={() => setForm({ task: null })} />;
  // Figma 월간 화면: 일정 추가 아래 크림색 "학기 결산" 버튼.
  const recapBtn = (
    <Pressable accessibilityRole="button" onPress={() => setRecap(true)} style={({ pressed }) => [s.wide, s.recap, { opacity: pressed ? 0.75 : 1 }]}>
      <Text style={s.recapText}>학기 결산</Text>
    </Pressable>
  );
  const school = welcome ? welcome.sources.filter((x) => x.key !== 'TRANSCRIPT' && x.key !== 'SYLLABUS').reduce((n, x) => n + Math.max(0, x.count), 0) : 0;
  /** Figma 에는 없는 보기 전환·이전/다음. 제목 오른쪽 빈자리에 작게 둔다. */
  const nav = (label: string, move: (n: number) => void) => (
    <View style={s.nav}>
      <Arrow label={`이전 ${label}`} text="‹" onPress={() => move(-1)} />
      {(['월', '주', '일'] as View3[]).map((v) => (
        <Pressable key={v} accessibilityRole="button" accessibilityLabel={v === '월' ? '월간' : v === '주' ? '주간' : '일간'} accessibilityState={{ selected: view === v }} hitSlop={{ top: 12, bottom: 12 }} onPress={() => setView(v)} style={s.view}>
          <Text style={[s.viewText, view === v && { color: C.gold }]}>{v}</Text>
        </Pressable>
      ))}
      <Arrow label={`다음 ${label}`} text="›" onPress={() => move(1)} />
    </View>
  );
  return (
    <View style={view === '주' ? { gap: 18, paddingTop: 5 } : { gap: 20 }}>
      {view === '주' ? <View style={s.sky}><Stars count={45} /></View> : null}
      <ErrorBox message={error} />
      {view === '주' ? (
        <Card style={s.weekCard}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text accessibilityRole="header" style={s.range}>{Number(weekStart.slice(5, 7))}월 {Math.ceil(Number(weekStart.slice(8)) / 7)}주</Text>
            {nav('주', (n) => setDay(addDays(day, n * 7)))}
          </Row>
          {storms.has(weekStart) ? <Sub style={{ color: C.danger, fontWeight: '800' }}>몰리는 주 · 예상 {stormHours.get(weekStart)}시간</Sub> : null}
          <WeekGrid days={weekDays} tasks={tasks} sections={sections} catalog={catalog} onPress={(d) => { setDay(d); setView('일'); }} />
        </Card>
      ) : null}
      {view === '주' ? add : null}
      {view === '주' && weekDue.length ? (
        <Card style={s.wide}>
          <T style={s.day}>이번 주 마감</T>
          {weekDue.map((t) => (
            <Pressable key={t.id} accessibilityRole="button" onPress={() => { setDay(dateOf(t.dueAt!)); setView('일'); }}>
              <Sub style={t.status === 'DONE' ? { textDecorationLine: 'line-through' } : undefined}>{shortDate(dateOf(t.dueAt!))} {timeOf(t.dueAt!)} {t.title}{changed(t, today) ? ' · 변경' : ''}</Sub>
            </Pressable>
          ))}
        </Card>
      ) : null}
      {view === '월' ? <View style={{ marginHorizontal: 4 }}>
        <Row style={{ justifyContent: 'space-between', paddingLeft: 16, marginBottom: 27 }}>
          <Text accessibilityRole="header" accessibilityLabel={`${month.slice(0, 4)}년 ${Number(month.slice(5))}월`} style={s.month}>{MONTHS[Number(month.slice(5)) - 1]}</Text>
          {nav('달', shift)}
        </Row>
        <View style={{ flexDirection: 'row', marginBottom: 8 }}>{['일', ...DAYS.slice(1, 7)].map((d) => <Text key={d} style={s.head}>{d}</Text>)}</View>
        {weeks.map((w) => (
          <View key={w[0]} style={s.week}>
            {w.map((d) => {
              const items = on(d);
              return (
                <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${shortDate(d)} 일정 ${items.length}개`} accessibilityState={{ selected: d === day }} onPress={() => setDay(d)} style={s.cell}>
                  <Text style={[s.date, !d.startsWith(month) && { color: 'transparent' }, d === today && s.today, d === day && s.selected]}>{Number(d.slice(8))}</Text>
                  <View style={s.dots}>{(d.startsWith(month) ? items : []).slice(0, 3).map((t) => <View key={t.id} style={[s.dot, { backgroundColor: TYPE_COLOR[t.type], opacity: t.status === 'DONE' ? 0.3 : 1 }]} />)}</View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View> : null}
      {welcome && view === '월' ? (
        <Card style={s.welcome}>
          <T style={{ color: C.gold, lineHeight: 20, fontWeight: '700', paddingHorizontal: 5 }}>학교 일정 {school}개를 캘린더에 모았어요.</T>
          <Sub style={{ color: C.ink, fontSize: 12, lineHeight: 15, paddingHorizontal: 5, marginTop: 5, marginBottom: 20 }}>스스로 추가할 일정만 넣으면 돼요.{welcome.student && welcome.sources.some((x) => x.key === 'TRANSCRIPT' && x.count === 0) ? '\n들은 과목은 자동으로 받지 못해요. 수강 계획에서 이수 내역을 올리면 남은 학점을 계산해 드려요.' : ''}</Sub>
          <Btn title="시작하기" onPress={() => onWelcomeDone?.()} />
        </Card>
      ) : null}
      {welcome && view === '월' ? null : view !== '주' ? <Card style={s.dayCard}>
        <Row style={{ justifyContent: 'space-between', paddingLeft: 6, minHeight: 15 }}>
          <T style={s.day}>{shortDate(day)}</T>
          {view === '일' ? nav('날', (n) => setDay(addDays(day, n))) : null}
        </Row>
        {on(day).length === 0 ? <Sub style={{ paddingLeft: 6 }}>이 날은 일정이 없어요.</Sub> : null}
        {on(day).sort((a, b) => at(a).localeCompare(at(b))).map((t) => {
          const tone = t.status !== 'DONE' && (t.type === 'ASSIGNMENT' || !!t.blockFor) ? 'main' : 'cream';
          return (
            <Pill key={t.id} tone={tone} struck={t.status === 'DONE'} title={t.title}
              label={`${t.title} 완료`} onPress={t.status === 'DONE' ? undefined : () => setFinishing(t)}
              right={<Row>
                {changed(t, today) ? <Tag title="변경" bg={C.gold} fg={C.dark} /> : null}
                {t.source === 'MANUAL' ? <MiniBtn title="수정" on={tone} onPress={() => setForm({ task: t })} /> : null}
                {t.status === 'DONE' ? <MiniBtn title="완료 취소" on={tone} onPress={() => void reopen(t)} /> : null}
              </Row>}
              lines={[
                [t.courseName, t.blockFor ? '작업 시간' : TYPE_NAME[t.type], t.startAt ? `${timeOf(t.startAt)}~${timeOf(t.dueAt!)}` : timeOf(t.dueAt!)].filter(Boolean).join(' · '),
                t.autoDone && '제출 확인 · 자동 완료', t.note,
              ]}>
              <SourceTags task={t} />
            </Pill>
          );
        })}
      </Card> : null}
      {view !== '주' && !(welcome && view === '월') ? <View style={{ gap: 14 }}>{add}{recapBtn}</View> : null}
      {form ? <TaskForm task={form.task} date={day} onClose={() => setForm(null)} onSaved={() => { setForm(null); onChanged(); }} /> : null}
      {recap ? <RecapPage onClose={() => setRecap(false)} /> : null}
      {finishing ? <CompleteSheet task={finishing} onClose={() => setFinishing(null)} onDone={() => { setFinishing(null); onChanged(); }} /> : null}
    </View>
  );
}

function Arrow({ label, text, onPress }: { label: string; text: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.arrow}><Text style={s.arrowText}>{text}</Text></Pressable>;
}

const s = StyleSheet.create({
  sky: { position: 'absolute', left: -16, right: -16, top: -60, height: 760 },
  wide: { marginHorizontal: 10 },
  recap: { minHeight: 45, borderRadius: 23, backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  recapText: { color: C.dark, fontSize: 15, lineHeight: 19, fontWeight: '700' },
  month: { color: C.cream, fontFamily: 'Dimbo', fontSize: 42, lineHeight: 41 },
  nav: { flexDirection: 'row', alignItems: 'center', marginVertical: -8 },
  view: { width: 24, alignItems: 'center' },
  viewText: { color: C.faint, fontSize: 12, lineHeight: 15, fontWeight: '700' },
  weekCard: { marginHorizontal: 10, paddingLeft: 18, paddingRight: 23, paddingTop: 21, paddingBottom: 0, gap: 10 },
  welcome: { marginHorizontal: 12, paddingHorizontal: 18, paddingTop: 23, paddingBottom: 22, gap: 0 },
  dayCard: { marginHorizontal: 12, paddingHorizontal: 15, paddingTop: 22, paddingBottom: 19, gap: 10 },
  day: { color: C.gold, fontSize: 13, lineHeight: 15, fontWeight: '800' },
  arrow: { width: 32, height: 40, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: C.faint, fontSize: 22, lineHeight: 26 },
  range: { color: C.ink, fontSize: 24, lineHeight: 30, fontWeight: '800' },
  head: { flex: 1, textAlign: 'center', color: C.done, fontSize: 11, lineHeight: 14, fontWeight: '700' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, height: 46.4, alignItems: 'center' },
  date: { fontSize: 12, lineHeight: 24, width: 24, height: 24, borderRadius: 12, fontWeight: '500', color: C.ink, textAlign: 'center', overflow: 'hidden' },
  today: { color: C.gold, fontWeight: '800' },
  selected: { backgroundColor: C.cream, color: C.bg, fontWeight: '900' },
  dots: { flexDirection: 'row', gap: 3, marginTop: 4, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
