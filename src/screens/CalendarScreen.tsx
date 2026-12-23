import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Api, type Catalog, type Forecast, type Onboarding, type Placed, type Task } from '../api';
import { CompleteSheet } from '../components/CompleteSheet';
import { TaskForm } from '../components/TaskForm';
import { WeekGrid } from '../components/WeekGrid';
import { C, DAYS, TYPE_COLOR, TYPE_NAME, addDays, dateOf, pad, shortDate, timeOf, weekday } from '../theme';
import { Btn, Card, Chip, ErrorBox, MiniBtn, Pill, Row, Sub, T, Tag } from '../ui';
import { SourceTags } from './TodayScreen';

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

  const school = welcome ? welcome.sources.filter((x) => x.key !== 'TRANSCRIPT' && x.key !== 'SYLLABUS').reduce((n, x) => n + Math.max(0, x.count), 0) : 0;
  return (
    <View style={{ gap: 14 }}>
      <ErrorBox message={error} />
      <Row style={{ flexWrap: 'wrap' }}>{(['월', '주', '일'] as View3[]).map((v) => <Chip key={v} title={v === '월' ? '월간' : v === '주' ? '주간' : '일간'} on={view === v} onPress={() => setView(v)} />)}</Row>
      {view === '주' ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text accessibilityRole="header" style={s.range}>{Number(weekStart.slice(5, 7))}월 {Math.ceil(Number(weekStart.slice(8)) / 7)}주</Text>
            <Row style={{ gap: 0 }}><Arrow label="이전 주" text="‹" onPress={() => setDay(addDays(day, -7))} /><Arrow label="다음 주" text="›" onPress={() => setDay(addDays(day, 7))} /></Row>
          </Row>
          {storms.has(weekStart) ? <Sub style={{ color: C.danger, fontWeight: '800' }}>몰리는 주 · 예상 {stormHours.get(weekStart)}시간</Sub> : null}
          <WeekGrid days={weekDays} tasks={tasks} sections={sections} catalog={catalog} onPress={(d) => { setDay(d); setView('일'); }} />
          {weekDue.length ? <T style={{ color: C.gold, fontWeight: '700' }}>이번 주 마감</T> : null}
          {weekDue.map((t) => (
            <Pressable key={t.id} accessibilityRole="button" onPress={() => { setDay(dateOf(t.dueAt!)); setView('일'); }}>
              <Sub style={t.status === 'DONE' ? { textDecorationLine: 'line-through' } : undefined}>{shortDate(dateOf(t.dueAt!))} {timeOf(t.dueAt!)} {t.title}{changed(t, today) ? ' · 변경' : ''}</Sub>
            </Pressable>
          ))}
        </Card>
      ) : null}
      {view === '월' ? <View style={{ gap: 4 }}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: 8 }}>
          <Text accessibilityRole="header" accessibilityLabel={`${month.slice(0, 4)}년 ${Number(month.slice(5))}월`} style={s.month}>{MONTHS[Number(month.slice(5)) - 1]}</Text>
          <Row style={{ gap: 0 }}><Arrow label="이전 달" text="‹" onPress={() => shift(-1)} /><Sub>{month.slice(0, 4)}</Sub><Arrow label="다음 달" text="›" onPress={() => shift(1)} /></Row>
        </Row>
        <View style={{ flexDirection: 'row' }}>{['일', ...DAYS.slice(1, 7)].map((d) => <Text key={d} style={s.head}>{d}</Text>)}</View>
        {weeks.map((w) => (
          <View key={w[0]} style={s.week}>
            {w.map((d) => {
              const items = on(d);
              return (
                <Pressable key={d} accessibilityRole="button" accessibilityLabel={`${shortDate(d)} 일정 ${items.length}개`} accessibilityState={{ selected: d === day }} onPress={() => setDay(d)} style={[s.cell, storms.has(mondayOf(d)) && { backgroundColor: C.dangerSoft }]}>
                  <Text style={[s.date, !d.startsWith(month) && { color: '#8F88AE' }, d === today && s.today, d === day && s.selected]}>{Number(d.slice(8))}</Text>
                  <View style={s.dots}>{items.slice(0, 4).map((t) => <View key={t.id} style={[s.dot, { backgroundColor: TYPE_COLOR[t.type], opacity: t.status === 'DONE' ? 0.3 : 1 }]} />)}</View>
                  {items.some((t) => changed(t, today)) ? <Text style={s.badge}>변경</Text> : null}
                </Pressable>
              );
            })}
          </View>
        ))}
        {forecast && storms.size ? <Sub><Text style={{ color: C.danger, fontWeight: '800' }}>분홍 칸은 몰리는 주</Text> · 가장 바쁜 주 {forecast.peakWeek}주차, {forecast.peakHours}시간 예상</Sub> : null}
      </View> : null}
      {welcome && view === '월' ? (
        <Card>
          <T style={{ color: C.gold, fontWeight: '800' }}>학교 일정 {school}개를 캘린더에 모았어요.</T>
          <Sub>스스로 추가할 일정만 넣으면 돼요.</Sub>
          <Btn title="시작하기" onPress={() => onWelcomeDone?.()} />
        </Card>
      ) : null}
      {welcome && view === '월' ? null : view !== '주' ? <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row style={{ gap: 0 }}>
            {view === '일' ? <Arrow label="전날" text="‹" onPress={() => setDay(addDays(day, -1))} /> : null}
            <T style={{ color: C.gold, fontWeight: '700' }}>{shortDate(day)}</T>
            {view === '일' ? <Arrow label="다음 날" text="›" onPress={() => setDay(addDays(day, 1))} /> : null}
          </Row>
          <MiniBtn title="+ 일정 추가" onPress={() => setForm({ task: null })} />
        </Row>
        {on(day).length === 0 ? <Sub>이 날은 일정이 없어요.</Sub> : null}
        {on(day).sort((a, b) => at(a).localeCompare(at(b))).map((t) => {
          const tone = t.status !== 'DONE' && (t.type === 'ASSIGNMENT' || !!t.blockFor) ? 'main' : 'cream';
          return (
            <Pill key={t.id} tone={tone} struck={t.status === 'DONE'} title={t.title}
              right={<Row>
                {changed(t, today) ? <Tag title="변경" bg={C.gold} fg={C.dark} /> : null}
                {t.source === 'MANUAL' ? <MiniBtn title="수정" on={tone} onPress={() => setForm({ task: t })} /> : null}
              </Row>}
              lines={[
                [t.courseName, t.blockFor ? '작업 시간' : TYPE_NAME[t.type], t.startAt ? `${timeOf(t.startAt)}~${timeOf(t.dueAt!)}` : timeOf(t.dueAt!)].filter(Boolean).join(' · '),
                t.autoDone && '제출 확인 · 자동 완료', t.note,
              ]}>
              <SourceTags task={t} />
              <Row>
                {t.status === 'DONE' ? <MiniBtn title="완료 취소" on={tone} onPress={() => void reopen(t)} /> : <MiniBtn title="완료" on={tone} onPress={() => setFinishing(t)} />}
              </Row>
            </Pill>
          );
        })}
      </Card> : <Btn title="+ 일정 추가" onPress={() => setForm({ task: null })} />}
      {form ? <TaskForm task={form.task} date={day} onClose={() => setForm(null)} onSaved={() => { setForm(null); onChanged(); }} /> : null}
      {finishing ? <CompleteSheet task={finishing} onClose={() => setFinishing(null)} onDone={() => { setFinishing(null); onChanged(); }} /> : null}
    </View>
  );
}

function Arrow({ label, text, onPress }: { label: string; text: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.arrow}><Text style={s.arrowText}>{text}</Text></Pressable>;
}

const s = StyleSheet.create({
  month: { color: C.cream, fontSize: 38, lineHeight: 46, fontWeight: '900', letterSpacing: -1 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrowText: { color: C.sub, fontSize: 28, lineHeight: 32 },
  range: { color: C.ink, fontSize: 24, lineHeight: 32, fontWeight: '800' },
  head: { flex: 1, textAlign: 'center', color: C.sub, fontSize: 13, fontWeight: '600' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, height: 54, alignItems: 'center', paddingTop: 4 },
  date: { fontSize: 15, lineHeight: 26, width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: 'transparent', color: C.ink, textAlign: 'center', overflow: 'hidden' },
  today: { borderColor: C.gold, color: C.gold, fontWeight: '800' },
  selected: { backgroundColor: C.cream, borderColor: C.cream, color: C.dark, fontWeight: '800' },
  dots: { flexDirection: 'row', gap: 3, marginTop: 3, height: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  badge: { fontSize: 9, fontWeight: '800', color: C.warn, backgroundColor: C.warnSoft, borderRadius: 6, paddingHorizontal: 3, overflow: 'hidden' },
});
