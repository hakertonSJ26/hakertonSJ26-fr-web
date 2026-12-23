import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Api, ApiError, type Line, type Role, type TrialChange, type TrialProposal, type TrialSession, type Verdict } from '../api';
import { C } from '../theme';
import { Btn, ErrorBox, Loading, MiniBtn, Page, Stepper } from '../ui';
import { BlocksStep } from './BlocksStep';

const VERDICT: Record<Verdict, string> = { POSTPONE: '그대로 미루기', PARTIAL: '일부만 하고 미루기', DO_TODAY: '오늘 하기' };
/** Figma 미루기 재판 화면의 말풍선 색. 글자는 모두 어두운 색. */
const BUBBLE: Partial<Record<Role, { name: string; bg: string }>> = {
  DEFENSE: { name: '변호인 AI', bg: '#CBACFF' },
  PROSECUTOR: { name: '검사 AI', bg: '#FFF0BE' },
  JUDGE: { name: '판사 AI', bg: '#FF9FCE' },
};

type Item = { me: boolean; role: Role | 'USER'; text: string };
type Unsent = { messageId: string; text: string };

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
/** 0.5 → 30분, 1.5 → 1시간 30분 */
const span = (hours: number) => {
  const m = Math.round(hours * 60);
  return m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`;
};
const named = (v: Verdict, minutes: number) => (v === 'PARTIAL' ? `오늘 ${minutes}분만 하고 미루기` : VERDICT[v]);
const said = (lines: Line[]): Item[] => lines.map((l) => ({ me: false, role: l.role, text: l.text }));

/**
 * 미루기 재판(채팅) → 판결. Figma "미루기 재판"·"판결" 화면.
 * 채팅에 의견을 남기면 변호인이 되묻거나 바꿀 조건을 제안하고, 학생이 확인해야 서버가 다시 판결한다.
 */
export function TrialModal({ taskId, title, onClose, onDecided }: { taskId: number; title: string; onClose: () => void; onDecided: () => void }) {
  const [trial, setTrial] = useState<Pick<TrialSession, 'trialId' | 'revision' | 'facts'> | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [queue, setQueue] = useState<Item[]>([]);
  const [before, setBefore] = useState<{ text: string; changed: boolean } | null>(null);
  const [applied, setApplied] = useState<TrialChange[]>([]);
  const [stage, setStage] = useState<'chat' | 'verdict'>('chat');
  const [draft, setDraft] = useState('');
  const [unsent, setUnsent] = useState<Unsent | null>(null);
  const [proposal, setProposal] = useState<(TrialProposal & { requestId: string }) | null>(null);
  const [hours, setHours] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'say' | 'confirm' | 'decide' | null>(null);
  const [decided, setDecided] = useState<Verdict | null>(null);
  /** 연타와, 화면을 닫은 뒤 늦게 온 응답을 막는다. */
  const working = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => {
    let on = true;
    Api.openTrial(taskId).then((t) => {
      if (!on) return;
      setTrial(t);
      setItems(said(t.lines.slice(0, 1)));
      setQueue(said(t.lines.slice(1)));
    }, (e: Error) => { if (on) setError(e.message); });
    return () => { on = false; };
  }, [taskId]);
  useEffect(() => {
    if (!queue.length) return;
    const t = setTimeout(() => { setItems((x) => [...x, queue[0]]); setQueue((q) => q.slice(1)); }, 1500);
    return () => clearTimeout(t);
  }, [queue]);

  const run = async (kind: 'say' | 'confirm' | 'decide', work: () => Promise<void>) => {
    if (working.current) return;
    working.current = true;
    setBusy(kind);
    setError(null);
    try { await work(); } catch (e) { if (alive.current) await failed(e as Error); }
    working.current = false;
    if (alive.current) setBusy(null);
  };
  /** 다른 곳에서 먼저 바뀌었으면 최신 판결을 다시 불러온다. */
  const failed = async (e: Error) => {
    setError(e.message);
    if (!(e instanceof ApiError) || e.code !== 'TRIAL_STALE' || !trial) return;
    try {
      const t = await Api.getTrial(trial.trialId);
      if (!alive.current) return;
      setTrial(t);
      setItems(t.messages.map((m) => ({ me: m.role === 'USER', role: m.role, text: m.text })));
      setQueue([]);
      setBefore(null);
      setApplied([]);
      setStage('chat');
      setProposal(t.proposal && { ...t.proposal, requestId: newId() });
    } catch { /* 위의 안내를 그대로 둔다 */ }
  };

  const say = (message: Unsent, manual?: number) => run('say', async () => {
    if (!trial) return;
    // 실패해도 쓴 말을 잃지 않게 먼저 남겨 둔다
    if (manual === undefined) setUnsent(message);
    const r = await Api.sayTrial(trial.trialId, { messageId: message.messageId, baseRevision: trial.revision,
      ...(manual === undefined ? { text: message.text } : { manual: { field: 'freeTodayHours' as const, hours: manual } }) });
    if (!alive.current) return;
    if (r.fallback) { setError(r.message); return; }
    setUnsent(null);
    setItems((x) => [...x, { me: false, role: r.speaker, text: r.message }]);
    setProposal(r.proposal && { ...r.proposal, requestId: newId() });
  });
  const send = () => {
    const text = draft.trim();
    if (!text || !over || working.current) return;
    setDraft('');
    setItems((x) => [...x, { me: true, role: 'USER', text }]);
    void say({ messageId: newId(), text });
  };
  const pick = () => {
    if (working.current) return;
    const text = `오늘 가능 시간 ${span(hours)}`;
    setItems((x) => [...x, { me: true, role: 'USER', text }]);
    void say({ messageId: newId(), text }, hours);
  };
  const confirm = () => run('confirm', async () => {
    if (!trial || !proposal) return;
    const r = await Api.confirmTrial(trial.trialId, { proposalId: proposal.proposalId, baseRevision: trial.revision, requestId: proposal.requestId });
    if (!alive.current) return;
    setTrial({ trialId: r.trialId, revision: r.revision, facts: r.facts });
    setBefore({ text: named(r.previousVerdict, r.previousMinutes), changed: r.verdictChanged });
    setApplied((x) => [...x.filter((a) => !proposal.changes.some((c) => c.field === a.field)), ...proposal.changes]);
    setProposal(null);
    setQueue(said(r.lines));
  });
  const choose = (choice: Verdict) => run('decide', async () => {
    if (!trial) return;
    await Api.postpone(taskId, choice, trial.trialId);
    if (alive.current) setDecided(choice);
  });

  const over = !!trial && !queue.length;
  const facts = trial?.facts;
  const canSend = over && !busy && !!draft.trim();
  const judge = [...items].reverse().find((l) => l.role === 'JUDGE');
  const other: Verdict = facts?.verdict === 'DO_TODAY' ? 'POSTPONE' : 'DO_TODAY';
  const shown = stage === 'verdict' && facts;
  const footer = decided ? null : shown ? (
    <>
      <Text style={s.hint}>거절하면 {other === 'DO_TODAY' ? '미루지 않고 오늘 해요' : '내일로 미뤄요'}</Text>
      <View style={s.actions}>
        <Bottom title="거절" disabled={!!busy} onPress={() => void choose(other)} />
        <Bottom title="받아들이기" strong disabled={!!busy} onPress={() => void choose(facts.verdict)} />
      </View>
    </>
  ) : trial ? (
    <>
      {over && !busy && !proposal ? <Btn title="판결 보기" onPress={() => setStage('verdict')} /> : null}
      <View style={s.input}>
        <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={send} maxLength={2000} placeholder="판결에 반영할 내 요청 남기기" placeholderTextColor={C.darkSub}
          accessibilityLabel="판결에 반영할 내 요청" returnKeyType="send" style={s.field} />
        <Pressable accessibilityRole="button" accessibilityLabel="요청 보내기" disabled={!canSend} onPress={send} style={[s.send, { opacity: canSend ? 1 : 0.5 }]}><Text style={s.sendText}>↑</Text></Pressable>
      </View>
    </>
  ) : null;

  if (shown) {
    return (
      <Page title="판결" onBack={() => (decided ? onDecided() : setStage('chat'))} footer={footer}>
        <Text style={s.proposed}>{before ? '새 판결 (제안)' : '판결 (제안)'}</Text>
        <View style={s.verdict}><Text style={s.verdictText}>{VERDICT[facts.verdict]}</Text></View>
        {judge ? <Text style={s.explain}>{judge.text.replace(/^판결[^:]*:\s*/, '')}</Text> : null}
        <Text style={s.explain}>남은 작업 {span(facts.remainingHours)} · 오늘 빈 시간 {span(facts.freeToday)}</Text>
        {applied.length ? <View style={s.chip}><Text style={s.chipText}>반영한 내 요청 · {applied.map((c) => `${c.label} ${span(c.hours)}`).join(', ')}</Text></View> : null}
        {before ? <Text style={s.hint}>{before.changed ? `이전 판결: ${before.text}` : '이전 판결과 같아요'}</Text> : null}
        {!decided ? <View style={{ alignSelf: 'center' }}><MiniBtn title="의견 말하기" on="cream" onPress={() => setStage('chat')} /></View> : null}
        <ErrorBox message={error} />
        {decided ? <BlocksStep taskId={taskId} choice={decided} trialId={trial?.trialId} onDone={onDecided} onSkip={onDecided} /> : null}
      </Page>
    );
  }
  return (
    <Page title="미루기 재판" onBack={onClose} footer={footer} follow>
      <Text style={s.case}>사건: {title}, 미뤄도 될까?</Text>
      {!trial && !error ? <Loading label="재판을 여는 중" /> : null}
      {items.map((l, i) => {
        const b = l.me ? { name: '나', bg: C.cream } : BUBBLE[l.role as Role] ?? { name: l.role, bg: C.cream };
        return (
          <View key={i} style={{ gap: 6 }}>
            <Text style={[s.who, l.me && s.mine]}>{b.name}</Text>
            <View style={[s.bubble, { backgroundColor: b.bg }, l.me && s.mine]}><Text style={[s.say, l.me && { textAlign: 'right' }]}>{l.text}</Text></View>
          </View>
        );
      })}
      {busy === 'say' ? <Loading label="변호인이 듣는 중" /> : null}
      {busy === 'confirm' ? <Loading label="다시 판결하는 중" /> : null}
      <ErrorBox message={error} />
      {unsent && !busy ? (
        <View style={s.card}>
          <Btn title="의견 다시 보내기" onPress={() => void say(unsent)} />
          <Stepper label="오늘 가능 시간" value={hours} onChange={setHours} min={0} max={12} step={0.5} unit="시간" />
          <Btn title={`${span(hours)}으로 직접 정하기`} tone="soft" onPress={pick} />
        </View>
      ) : null}
      {proposal ? (
        <View style={s.card}>
          <Text style={s.label}>바꿀 조건 확인</Text>
          {proposal.changes.map((c) => (
            <View key={c.field} style={{ gap: 2 }}>
              <Text style={s.change}>{c.label}: {span(c.hours)}</Text>
              <Text style={s.label}>지금 판결은 {span(c.before)}으로 계산했어요{c.quote ? ` · 내 말 "${c.quote}"` : ''}</Text>
            </View>
          ))}
          <Btn title="이 조건으로 다시 판단" disabled={!!busy} onPress={() => void confirm()} />
          <Btn title="다시 말하기" tone="soft" disabled={!!busy} onPress={() => setProposal(null)} />
        </View>
      ) : null}
    </Page>
  );
}

function Bottom({ title, onPress, disabled, strong }: { title: string; onPress: () => void; disabled?: boolean; strong?: boolean }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={({ pressed }) => [s.bottom, { backgroundColor: strong ? C.main : C.cream }, { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}>
      <Text style={[s.bottomText, { color: strong ? C.white : '#443A7E' }]}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  case: { color: C.gold, fontSize: 16, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  who: { color: C.sub, fontSize: 13, marginLeft: 4 },
  bubble: { alignSelf: 'flex-start', maxWidth: '86%', borderRadius: 30, paddingVertical: 13, paddingHorizontal: 18 },
  say: { color: C.dark, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: C.card, borderRadius: 32, borderWidth: 1, borderColor: C.edge, padding: 20, gap: 8, marginTop: 6 },
  label: { color: C.sub, fontSize: 13 },
  proposed: { color: C.gold, fontSize: 14, fontWeight: '700', marginLeft: 12, marginBottom: -4 },
  verdict: { minHeight: 64, borderRadius: 32, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  verdictText: { color: C.white, fontSize: 28, lineHeight: 36, fontWeight: '900', textAlign: 'center' },
  explain: { color: C.ink, fontSize: 14, lineHeight: 20, textAlign: 'center', paddingHorizontal: 16 },
  hint: { color: C.sub, fontSize: 13, textAlign: 'center' },
  chip: { alignSelf: 'center', backgroundColor: 'rgba(119,96,163,0.35)', borderWidth: 1, borderColor: C.edge, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 7 },
  chipText: { color: C.ink, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  mine: { alignSelf: 'flex-end', marginRight: 4 },
  change: { color: C.ink, fontSize: 17, fontWeight: '700' },
  input: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.cream, borderRadius: 26, paddingLeft: 18, paddingRight: 6, minHeight: 52 },
  field: { flex: 1, color: C.dark, fontSize: 15, paddingVertical: 12 },
  send: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.main, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: C.white, fontSize: 20, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 16 },
  bottom: { flex: 1, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  bottomText: { fontSize: 16, fontWeight: '700' },
});
