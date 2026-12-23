import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Api, ApiError, type Line, type Role, type TrialChange, type TrialField, type TrialProposal, type TrialSession, type Verdict } from '../api';
import { C, GLASS } from '../theme';
import { Btn, ErrorBox, Loading, Page } from '../ui';
import { BlocksStep } from './BlocksStep';
import { Planet } from './Planet';
import { Text, TextInput } from '../text';

const VERDICT: Record<Verdict, string> = { POSTPONE: '그대로 미루기', PARTIAL: '일부만 하고 미루기', DO_TODAY: '오늘 하기' };
/** Figma 미루기 재판 화면의 말풍선 색. 글자는 모두 어두운 색. */
const BUBBLE: Partial<Record<Role, { name: string; bg: string }>> = {
  DEFENSE: { name: '변호인 행성', bg: '#CBACFF' },
  PROSECUTOR: { name: '검사 행성', bg: '#FFF3BF' },
  JUDGE: { name: '판사 행성', bg: '#FF9FCE' },
};

type Item = { me: boolean; role: Role | 'USER'; text: string };
type Manual = { field: TrialField; hours: number };
type Unsent = { messageId: string; text: string; manual?: Manual };

/** 추천 답안. 빈칸의 숫자는 manual 로 보내 AI 를 거치지 않고 바로 제안을 받는다. */
type Blank = { field: TrialField; title: string; head: string; tail: string; max: number };
const TODAY: Blank = { field: 'freeTodayHours', title: '오늘 가능 시간', head: '오늘', tail: '시간 할 수 있어', max: 24 };
const LATER: Blank = { field: 'freeLaterHours', title: '마감 전 가능 시간', head: '마감 전까지', tail: '시간 낼 수 있어', max: 1000 };
const LEFT: Blank = { field: 'remainingHours', title: '남은 작업', head: '남은 작업은', tail: '시간이면 끝나', max: 1000 };
const TIRED = { title: '피곤해', text: '오늘 너무 피곤해' };
/** 변호인이 되물은 조건을 맨 앞에 둔다. 컨디션을 이미 반영했으면 "피곤해" 자리에 아직 없는 버튼을 넣는다. */
const suggest = (asked: TrialField | null, tired: boolean): (Blank | typeof TIRED)[] => {
  const three = asked === 'freeLaterHours' ? [LATER, TODAY, TIRED] : asked === 'remainingHours' ? [LEFT, TODAY, TIRED] : asked === 'freeTodayHours' ? [TODAY, TIRED, LATER] : [TIRED, TODAY, LATER];
  const spare = three.includes(LEFT) ? LATER : LEFT;
  return tired ? three.map((x) => (x === TIRED ? spare : x)) : three;
};
/** 빈칸의 숫자. 0.5 단위가 아니거나 범위를 벗어나면 null. */
const filled = (text: string, max: number) => {
  const n = /^\d+(\.\d+)?$/.test(text) ? Number(text) : NaN;
  return n >= 0 && n <= max && Number.isInteger(n * 2) ? n : null;
};

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
/** 0.5 → 30분, 1.5 → 1시간 30분 */
const span = (hours: number) => {
  const m = Math.round(hours * 60);
  return m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`;
};
/** 컨디션은 시간이 아니라 반영 여부다. */
const amount = (c: TrialChange) => (c.field === 'fatigue' ? '적용' : span(c.hours));
const named = (v: Verdict, minutes: number) => (v === 'PARTIAL' ? `오늘 ${minutes}분만 하고 미루기` : VERDICT[v]);
const said = (lines: Line[]): Item[] => lines.map((l) => ({ me: false, role: l.role, text: l.text }));

/**
 * 미루기 재판(채팅) → 판결. Figma "미루기 우주 재판"·"판결" 화면.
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
  /** 변호인이 되물은 조건. */
  const [asked, setAsked] = useState<TrialField | null>(null);
  const [blank, setBlank] = useState<Blank | null>(null);
  const [number, setNumber] = useState('');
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
      setAsked(t.pendingTarget);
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
      setAsked(t.pendingTarget);
      setItems(t.messages.map((m) => ({ me: m.role === 'USER', role: m.role, text: m.text })));
      setQueue([]);
      setBefore(null);
      setApplied([]);
      setStage('chat');
      setProposal(t.proposal && { ...t.proposal, requestId: newId() });
    } catch { /* 위의 안내를 그대로 둔다 */ }
  };

  const say = (message: Unsent) => run('say', async () => {
    if (!trial) return;
    // 실패해도 쓴 말을 잃지 않게 먼저 남겨 둔다
    setUnsent(message);
    const r = await Api.sayTrial(trial.trialId, { messageId: message.messageId, baseRevision: trial.revision, text: message.text, manual: message.manual });
    if (!alive.current) return;
    if (r.fallback) { setError(r.message); return; }
    setUnsent(null);
    setAsked(r.pendingTarget);
    setItems((x) => [...x, { me: false, role: r.speaker, text: r.message }]);
    setProposal(r.proposal && { ...r.proposal, requestId: newId() });
  });
  const speak = (text: string, manual?: Manual) => {
    if (!over || working.current) return false;
    setItems((x) => [...x, { me: true, role: 'USER', text }]);
    void say({ messageId: newId(), text, manual });
    return true;
  };
  const send = () => {
    const text = draft.trim();
    if (text && speak(text)) setDraft('');
  };
  const fill = (b: Blank | null) => { setBlank(b); setNumber(''); };
  const sendBlank = () => {
    if (blank && value !== null && speak(`${blank.head} ${value}${blank.tail}`, { field: blank.field, hours: value })) fill(null);
  };
  const confirm = () => run('confirm', async () => {
    if (!trial || !proposal) return;
    const r = await Api.confirmTrial(trial.trialId, { proposalId: proposal.proposalId, baseRevision: trial.revision, requestId: proposal.requestId });
    if (!alive.current) return;
    setTrial({ trialId: r.trialId, revision: r.revision, facts: r.facts });
    setBefore({ text: named(r.previousVerdict, r.previousMinutes), changed: r.verdictChanged });
    setApplied((x) => [...x.filter((a) => !proposal.changes.some((c) => c.field === a.field)), ...proposal.changes]);
    setProposal(null);
    setAsked(null);
    setQueue(said(r.lines));
  });
  const choose = (choice: Verdict) => run('decide', async () => {
    if (!trial) return;
    await Api.postpone(taskId, choice, trial.trialId);
    if (alive.current) setDecided(choice);
  });

  const over = !!trial && !queue.length;
  const facts = trial?.facts;
  const value = blank && filled(number, blank.max);
  const canSend = over && !busy && (blank ? value !== null : !!draft.trim());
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
      {over && !busy && !proposal && !blank ? (
        <View style={s.templates}>
          {suggest(asked, trial.facts.fatigue).map((x) => (
            <Pressable key={x.title} accessibilityRole="button" onPress={() => ('field' in x ? fill(x) : speak(x.text))} style={({ pressed }) => [s.template, pressed && { opacity: 0.7 }]}>
              <Text style={s.templateText}>{x.title}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {blank ? <Text style={s.hint}>0~{blank.max}시간, 0.5시간 단위로 써 주세요</Text> : null}
      {blank ? (
        <View style={[s.input, { gap: 6 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="직접 쓰기로 돌아가기" hitSlop={10} onPress={() => fill(null)}><Text style={s.close}>×</Text></Pressable>
          <Text style={s.sentence}>{blank.head}</Text>
          <TextInput key={blank.field} autoFocus value={number} onChangeText={(t) => setNumber(t.replace(',', '.').replace(/[^\d.]/g, ''))} onSubmitEditing={sendBlank} keyboardType="decimal-pad" inputMode="decimal"
            maxLength={6} accessibilityLabel={`${blank.title}(시간)`} returnKeyType="send" style={s.blank} />
          <Text style={[s.sentence, { flex: 1 }]}>{blank.tail}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="요청 보내기" accessibilityState={{ disabled: !canSend }} disabled={!canSend} onPress={sendBlank} style={[s.send, !canSend && { opacity: 0.4 }]}><Image source={require('../../assets/icons/send.png')} style={{ width: 20, height: 20 }} /></Pressable>
        </View>
      ) : <View style={s.input}>
        <TextInput value={draft} onChangeText={setDraft} onSubmitEditing={send} maxLength={2000} placeholder="판결에 반영할 내 요청 남기기" placeholderTextColor={C.darkSub}
          accessibilityLabel="판결에 반영할 내 요청" returnKeyType="send" style={s.field} />
        <Pressable accessibilityRole="button" accessibilityLabel="요청 보내기" disabled={!canSend} onPress={send} style={s.send}><Image source={require('../../assets/icons/send.png')} style={{ width: 20, height: 20 }} /></Pressable>
      </View>}
    </>
  ) : null;

  if (shown) {
    return (
      <Page title="판결" onBack={() => (decided ? onDecided() : setStage('chat'))} footer={footer} stars>
        <Text style={s.proposed}>{before ? '새 판결 (제안)' : '판결 (제안)'}</Text>
        <View style={s.verdict}><Text style={s.verdictText}>{VERDICT[facts.verdict]}</Text></View>
        {judge ? <Text style={s.explain}>{judge.text.replace(/^판결[^:]*:\s*/, '')}</Text> : null}
        {applied.length ? <View style={s.chip}><Text style={s.chipText}>반영한 내 요청 · {applied.map((c) => (c.field === 'fatigue' ? c.label : `${c.label} ${span(c.hours)}`)).join(', ')}</Text></View> : null}
        {before ? <Text style={s.hint}>{before.changed ? `이전 판결: ${before.text}` : '이전 판결과 같아요'}</Text> : null}
        <ErrorBox message={error} />
        {decided ? <BlocksStep taskId={taskId} choice={decided} trialId={trial?.trialId} onDone={onDecided} onSkip={onDecided} /> : null}
      </Page>
    );
  }
  return (
    <Page title="미루기 우주 재판" onBack={onClose} footer={footer} follow stars action={over && !busy && !proposal ? { title: '판결 보기', onPress: () => setStage('verdict') } : null}>
      <Text style={s.case}>사건: {title}, 미뤄도 될까?</Text>
      {!trial && !error ? <Loading label="재판을 여는 중" /> : null}
      {items.map((l, i) => {
        const b = l.me ? { name: '나', bg: C.cream } : BUBBLE[l.role as Role] ?? { name: l.role, bg: C.cream };
        return (
          <View key={i} style={{ gap: l.me ? 6 : 7, marginTop: i ? 8 : 0 }}>
            {l.me ? null : <View style={s.planet}><Planet color={b.bg} size={l.role === 'JUDGE' ? 36 : 44} ring={l.role === 'JUDGE'} /></View>}
            <Text style={[s.who, l.me && s.mine]}>{b.name}</Text>
            <View style={[s.bubble, { backgroundColor: b.bg }, l.me && s.mine]}><Text style={[s.say, l.me && { textAlign: 'right', color: C.deep, fontWeight: '600' }]}>{l.text}</Text></View>
          </View>
        );
      })}
      {busy === 'say' ? <Loading label="변호인이 듣는 중" /> : null}
      {busy === 'confirm' ? <Loading label="다시 판결하는 중" /> : null}
      <ErrorBox message={error} />
      {unsent && !busy ? (
        <View style={s.card}>
          <Btn title="의견 다시 보내기" onPress={() => void say(unsent)} />
        </View>
      ) : null}
      {proposal ? (
        <View style={s.card}>
          <Text style={s.label}>바꿀 조건 확인</Text>
          {proposal.changes.map((c) => (
            <View key={c.field} style={{ gap: 2 }}>
              <Text style={s.change}>{c.label}: {amount(c)}</Text>
              <Text style={s.label}>{c.field !== 'fatigue' ? `지금 판결은 ${span(c.before)}으로 계산했어요` : c.before ? '지금 판결에 이미 반영했어요' : '지금 판결에는 반영하지 않았어요'}{c.quote ? ` · 내 말 "${c.quote}"` : ''}</Text>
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
      <Text style={[s.bottomText, { color: strong ? C.white : C.deep }]}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  case: { color: C.gold, fontSize: 15, lineHeight: 19, fontWeight: '700', textAlign: 'center', marginTop: 3, marginBottom: 19 },
  planet: { width: 58, height: 44, alignItems: 'center', justifyContent: 'center' },
  who: { color: C.faint, fontSize: 12, lineHeight: 15, fontWeight: '700', marginLeft: 1 },
  bubble: { alignSelf: 'flex-start', maxWidth: '74%', borderRadius: 20, borderTopLeftRadius: 5, paddingVertical: 12, paddingHorizontal: 17 },
  say: { color: C.text, fontSize: 12, lineHeight: 18, fontWeight: '500' },
  card: { backgroundColor: C.card, borderRadius: 32, borderWidth: 1, borderColor: C.edge, padding: 20, gap: 8, marginTop: 6 },
  label: { color: C.sub, fontSize: 13 },
  proposed: { color: C.gold, fontSize: 13, lineHeight: 16, fontWeight: '700', marginLeft: 17, marginBottom: -1 },
  verdict: { minHeight: 64, borderRadius: 32, marginLeft: 6, marginRight: 3, ...GLASS, backgroundColor: C.pink, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  verdictText: { color: C.white, fontSize: 28, lineHeight: 35, fontWeight: '800', textAlign: 'center' },
  explain: { color: C.ink, fontSize: 12, lineHeight: 18, fontWeight: '500', textAlign: 'center', paddingHorizontal: 40, marginTop: 7 },
  hint: { color: C.faint, fontSize: 12, lineHeight: 15, textAlign: 'center' },
  chip: { alignSelf: 'center', backgroundColor: C.badge, ...GLASS, borderRadius: 15, paddingHorizontal: 18, paddingVertical: 7 },
  chipText: { color: C.ink, fontSize: 12, lineHeight: 16, fontWeight: '700', textAlign: 'center' },
  mine: { alignSelf: 'flex-end', marginRight: 4, borderTopLeftRadius: 20, borderBottomRightRadius: 5 },
  change: { color: C.ink, fontSize: 17, fontWeight: '700' },
  input: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.cream, borderRadius: 23, paddingLeft: 19, paddingRight: 17, minHeight: 45 },
  templates: { flexDirection: 'row', gap: 8 },
  template: { flex: 1, minHeight: 40, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.edge, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  templateText: { color: C.ink, fontSize: 12, lineHeight: 16, fontWeight: '700', textAlign: 'center' },
  close: { color: C.darkSub, fontSize: 20, lineHeight: 24, fontWeight: '700' },
  sentence: { color: C.dark, fontSize: 13, lineHeight: 17, fontWeight: '600' },
  blank: { width: 54, height: 30, borderRadius: 10, backgroundColor: C.white, borderWidth: 1, borderColor: C.main, color: C.dark, fontSize: 14, fontWeight: '700', textAlign: 'center', paddingVertical: 0, paddingHorizontal: 4 },
  field: { flex: 1, color: C.dark, fontSize: 12, fontWeight: '500', paddingVertical: 12 },
  send: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.main, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 17, marginHorizontal: 1 },
  bottom: { flex: 1, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  bottomText: { fontSize: 15, lineHeight: 19, fontWeight: '700' },
});
