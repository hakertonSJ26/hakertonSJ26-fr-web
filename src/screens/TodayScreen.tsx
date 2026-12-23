import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Api, type Future, type Mode, type Task, type Todo } from '../api';
import { BlocksStep } from '../components/BlocksStep';
import { CompareSheet } from '../components/CompareSheet';
import { CompleteSheet } from '../components/CompleteSheet';
import { TrialModal } from '../components/TrialModal';
import { C, addDays, dateOf, shortDate, timeOf } from '../theme';
import { Btn, Card, ErrorBox, H, Loading, MiniBtn, Pill, Row, Sub, T, Tag } from '../ui';

/** 평소와 다른 것만 표시한다. 출처·수집 시각·예시 여부는 화면 위 띠와 설정에서 본다. */
export function SourceTags({ task }: { task: Task }) {
  if (!task.estimated && task.status !== 'UNKNOWN') return null;
  return (
    <Row style={{ flexWrap: 'wrap' }}>
      {task.estimated ? <Tag title="추정" bg={C.gold} fg={C.dark} /> : null}
      {task.status === 'UNKNOWN' ? <Tag title="확인 필요" bg={C.pink} fg={C.dark} /> : null}
    </Row>
  );
}

const dayName = (d: string, today: string) => (d === today ? '오늘' : d === addDays(today, 1) ? '내일' : shortDate(d));

export function TodayScreen({ version, today, mode, onChanged, onListen }: { version: number; today: string; mode: Mode | null; onChanged: () => void; onListen: () => void }) {
  const [todos, setTodos] = useState<Todo[] | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [future, setFuture] = useState<Future | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trial, setTrial] = useState<Task | null>(null);
  const [finishing, setFinishing] = useState<Task | null>(null);
  const [comparing, setComparing] = useState<Task | null>(null);
  const [planning, setPlanning] = useState<Task | null>(null);

  const load = useCallback(async () => {
    try {
      const [t, all] = await Promise.all([Api.today(), Api.tasks()]);
      setTodos(t);
      setTasks(all);
      setError(null);
    } catch (e) { setError((e as Error).message); }
    // 메시지를 못 받아도 할 일은 보여 준다.
    Api.futureSelf().then(setFuture, () => setFuture(null));
  }, []);
  useEffect(() => { void load(); }, [load, version, today]);

  const doneToday = tasks.filter((t) => t.status === 'DONE' && t.dueAt && dateOf(t.dueAt) === today);
  // 3-2 제출이 확인돼 자동으로 완료한 일
  const autoDone = tasks.filter((t) => t.autoDone && t.doneAt && dateOf(t.doneAt) === today);
  const finished = [...autoDone, ...doneToday.filter((t) => !t.autoDone || !autoDone.includes(t))];
  const notices = tasks.filter((t) => t.type === 'NOTICE' && t.status !== 'DONE' && t.dueAt && dateOf(t.dueAt) >= today).slice(0, 3);
  const act = async (work: Promise<unknown>) => { try { await work; onChanged(); } catch (e) { setError((e as Error).message); } };

  return (
    <View style={{ gap: 14 }}>
      <ErrorBox message={error} />
      {error ? <Btn title="다시 불러오기" tone="soft" onPress={() => void load()} /> : null}
      {future?.text && future.facts?.arrived ? (
        <View style={s.future}><Sub style={{ color: C.storm, fontWeight: '800' }}>⏳ {future.facts.week}주차의 나 {future.facts.weeksLeft > 0 ? `· ${future.facts.weeksLeft}주 뒤` : '· 이번 주'}</Sub><T>{future.text}</T></View>
      ) : null}
      {planning ? <BlocksStep taskId={planning.id} choice="TONIGHT" onDone={() => { setPlanning(null); onChanged(); }} onSkip={() => setPlanning(null)} /> : null}
      {!todos && !error ? <Loading label="할 일을 고르는 중" /> : null}
      <Card style={{ gap: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}><Text accessibilityRole="header" style={s.title}>오늘</Text><T style={s.date}>{shortDate(today)}</T></Row>
        {todos?.length ? <T>오늘은 이 {todos.length}개만 하면 돼요.{'\n'}나머지는 내일로 넘겨도 괜찮아요.</T> : null}
        {todos?.length === 0 ? (
          <>
            <T>{mode?.mode === 'REAL' && !mode.lastSyncAt ? '아직 학교 정보를 가져오지 못했어요.' : '오늘 급한 일은 없어요.'}</T>
            {mode?.mode === 'REAL' && !mode.lastSyncAt ? <Sub>설정에서 "지금 동기화"를 눌러 주세요.</Sub> : null}
          </>
        ) : null}
        {finished.map((t) => <Pill key={t.id} tone="cream" done title={t.title} left={<Check on />} lines={[t.autoDone ? '제출을 확인해서 완료로 바꿨어요' : '끝냈어요']} />)}
        {todos?.map(({ task, reason, remainingHours, partialMinutes }) => (
          <Pill key={task.id} tone="main" title={task.title} left={<Check label={`${task.title} 완료`} onPress={() => setFinishing(task)} />}
            right={task.type !== 'EVENT' && partialMinutes === 0 ? <MiniBtn title="미루기" onPress={() => setTrial(task)} /> : null}
            lines={[
              task.type === 'EVENT' && task.startAt && task.dueAt ? `${timeOf(task.startAt)}~${timeOf(task.dueAt)}` : null,
              task.type !== 'EVENT' && task.dueAt ? [task.courseName, `마감 ${dayName(dateOf(task.dueAt), today)} ${timeOf(task.dueAt)}`, `예상 ${remainingHours}시간`].filter(Boolean).join(' · ') : null,
              `고른 이유: ${reason}`, task.note,
            ]}>
            <SourceTags task={task} />
            {task.type !== 'EVENT' || partialMinutes > 0 || task.link ? (
              <Row style={{ flexWrap: 'wrap', paddingLeft: 36 }}>
                {partialMinutes > 0 ? <MiniBtn title={`오늘 할 ${partialMinutes}분 끝냈어요`} onPress={() => void act(Api.partialDone(task.id))} /> : null}
                {task.type !== 'EVENT' ? <MiniBtn title="걸릴 시간" on="cream" onPress={() => setComparing(task)} /> : null}
                {task.link ? <Text accessibilityRole="link" style={s.link} onPress={() => void Linking.openURL(task.link!)}>과제 페이지 열기</Text> : null}
              </Row>
            ) : null}
          </Pill>
        ))}
      </Card>
      {todos?.some(({ task, partialMinutes }) => task.type !== 'EVENT' && partialMinutes === 0) ? <T style={s.hint}>미루기를 누르면 미루기 재판이 열려요</T> : null}
      {notices.length ? (
        <Card><H>중요 공지</H>{notices.map((n) => <View key={n.id} style={{ gap: 4 }}><T>{n.title}</T><Sub>{shortDate(dateOf(n.dueAt!))} {timeOf(n.dueAt!)}까지</Sub><SourceTags task={n} /></View>)}</Card>
      ) : null}
      <Btn title="오늘 브리핑 듣기" tone="soft" onPress={onListen} />
      {trial ? <TrialModal taskId={trial.id} title={trial.title} onClose={() => setTrial(null)} onDecided={() => { setTrial(null); onChanged(); }} /> : null}
      {comparing ? <CompareSheet task={comparing} onClose={() => setComparing(null)} onStart={() => { setPlanning(comparing); setComparing(null); }} /> : null}
      {finishing ? <CompleteSheet task={finishing} onClose={() => setFinishing(null)} onDone={() => { setFinishing(null); onChanged(); }} /> : null}
    </View>
  );
}

/** 카드 왼쪽 동그라미. 누르면 완료한다. */
function Check({ on, label, onPress }: { on?: boolean; label?: string; onPress?: () => void }) {
  const ring = <View style={[s.check, on && { backgroundColor: C.main, borderColor: C.main }]}>{on ? <Text style={s.tick}>✓</Text> : null}</View>;
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={10} onPress={onPress}>{ring}</Pressable> : ring;
}

const s = StyleSheet.create({
  title: { color: C.ink, fontSize: 24, lineHeight: 32, fontWeight: '800' },
  date: { color: C.gold, fontWeight: '700' },
  hint: { textAlign: 'center', fontSize: 14, fontWeight: '600' },
  future: { backgroundColor: C.stormSoft, borderRadius: 28, padding: 18, gap: 4 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  tick: { color: C.ink, fontSize: 14, lineHeight: 18, fontWeight: '800' },
  link: { color: C.ink, fontSize: 13, textDecorationLine: 'underline' },
});
