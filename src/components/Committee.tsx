import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Api, type CommitteeEvent, type Decision, type GenerateResult, type Profile } from '../api';
import { C, ROLES } from '../theme';
import { Btn, ErrorBox, Row, Sub, T, Tag } from '../ui';

const POLL_MS = 1000;
/** 방금 보여 준 것을 읽고 행성이 부딪칠 시간. 긴 말일수록 오래 둔다. */
const pace = (e?: CommitteeEvent) => (!e ? 500 : e.type === 'speech' ? Math.min(3000, Math.max(1800, 900 + e.text.length * 32)) : e.type === 'place' ? 1900 : 900);

/** 서버가 토론하는 대로 1초마다 새 발언을 받아, 읽을 수 있는 속도로 하나씩 보여 준다. */
export function useCommittee(onDone: (r: GenerateResult) => void) {
  const [shown, setShown] = useState<CommitteeEvent[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ai, setAi] = useState(false);
  const [restarted, setRestarted] = useState(false);
  const [skipping, setSkipping] = useState(false);
  // 받은 발언 속 과목 수. 서버가 토론을 끝냈다고 알려 준 뒤에만 전체 과목 수로 쓴다.
  const [topics, setTopics] = useState<{ count: number; final: boolean }>({ count: 0, final: false });
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const queue = useRef<CommitteeEvent[]>([]);
  const skipped = useRef(false);
  const turn = useRef(0); // 새 토론을 시작하면 이전 조회는 멈추고 늦게 온 응답은 버린다
  const next = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const done = useRef(onDone);
  done.current = onDone;

  const flush = useCallback((count: number) => {
    const batch = queue.current.splice(0, count);
    if (!batch.length) return;
    setShown((x) => [...x, ...batch]);
    const last = batch[batch.length - 1];
    if (last.type === 'done') { setRunning(false); done.current(last.result); }
    if (last.type === 'blocked') setRunning(false);
  }, []);
  const stop = useCallback(() => { turn.current++; clearTimeout(next.current); }, []);

  useEffect(() => {
    if (!running) return;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      // 주제와 체크 표시는 앞뒤 발언과 함께 보여 준다.
      const type = queue.current[0]?.type;
      const batch = queue.current.slice(0, type === 'topic' || type === 'checks' ? 2 : 1);
      flush(batch.length);
      timer = setTimeout(step, pace(batch[batch.length - 1]));
    };
    timer = setTimeout(step, pace());
    return () => clearTimeout(timer);
  }, [running, flush]);
  useEffect(() => stop, [stop]);

  const start = useCallback(async (profile: Profile, pinned: string[], excludedCourses: string[]) => {
    stop();
    const mine = turn.current;
    queue.current = [];
    skipped.current = false;
    setSkipping(false);
    setRestarted(false);
    setAi(false);
    setShown([]);
    setTopics({ count: 0, final: false });
    setDecisions([]);
    setError(null);
    setRunning(true);
    const fail = (e: unknown) => { setRunning(false); setError(e instanceof Error ? e.message : '토론이 끊겼어요.'); };
    let id: string;
    try { id = (await Api.startCommittee(profile, pinned, excludedCourses)).id; } catch (e) { if (mine === turn.current) fail(e); return; }
    let after = 0;
    let failures = 0;
    let count = 0;
    const poll = async () => {
      if (mine !== turn.current) return;
      try {
        const run = await Api.committeeRun(id, after);
        if (mine !== turn.current) return;
        failures = 0;
        after = run.next;
        setAi(run.ai);
        const reset = run.events.map((e) => e.type).lastIndexOf('reset');
        if (reset >= 0) { queue.current = []; setShown([]); setRestarted(true); count = 0; }
        const fresh = run.events.slice(reset + 1);
        queue.current.push(...fresh);
        count += fresh.filter((e) => e.type === 'topic').length;
        setTopics({ count, final: run.finished });
        for (const e of fresh) if (e.type === 'done') setDecisions(e.result.decisions ?? []);
        if (skipped.current) flush(queue.current.length);
        if (run.finished) return;
      } catch (e) {
        if (mine !== turn.current) return;
        if (++failures >= 3) return fail(e); // 잠깐 끊긴 것은 다시 물어본다
      }
      next.current = setTimeout(() => void poll(), POLL_MS);
    };
    void poll();
  }, [flush, stop]);
  const skip = useCallback(() => { skipped.current = true; setSkipping(true); flush(queue.current.length); }, [flush]);
  return { shown, running, error, ai, restarted, skipping, topics, decisions, start, skip };
}

type LogProps = { shown: CommitteeEvent[]; running: boolean; error: string | null; ai: boolean; restarted: boolean; skipping: boolean; onSkip: () => void };

export function CommitteeLog({ shown, running, error, ai, restarted, skipping, onSkip }: LogProps) {
  // 지금 다루는 과목의 토론만 보여 준다. 끝난 과목은 시간표에 들어가 있다.
  const from = shown.reduce((at, e, i) => (e.type === 'topic' ? i : at), 0);
  const topic = shown[from];
  return (
    <View style={{ gap: 8 }}>
      <ErrorBox message={error} />
      {restarted ? <Sub style={{ color: C.warn }}>AI 토론이 중간에 멈춰서, 정해진 방식으로 처음부터 다시 진행해요.</Sub> : null}
      {running && ai && !restarted ? <Sub>AI가 토론하는 중이에요. 1분쯤 걸릴 수 있어요.</Sub> : null}
      {topic?.type === 'topic' ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Row><T style={{ fontWeight: '800' }}>{topic.name}</T>{topic.must ? <Tag title="꼭 들어야 함" bg={C.warnSoft} fg={C.warn} /> : null}</Row>
          {running ? <Btn title={skipping ? '결과를 기다리는 중' : '건너뛰기'} tone="soft" disabled={skipping} onPress={onSkip} /> : null}
        </Row>
      ) : running ? <Sub>위원회가 자리에 앉고 있어요…</Sub> : null}
      {shown.slice(from).map((e, i) => {
        if (e.type === 'speech' || e.type === 'place') {
          const r = ROLES[e.role];
          // 미루기 재판과 같은 말풍선: 이름은 위에, 말은 역할 색 풍선에 어두운 글자로.
          return <View key={i} style={{ gap: 6 }}><Sub style={{ marginLeft: 4 }}>{r.face} {r.name}</Sub><View style={[s.speech, { backgroundColor: r.color }]}><T style={{ color: C.dark, fontSize: 14, lineHeight: 20 }}>{e.text}</T></View></View>;
        }
        if (e.type === 'checks') return <Row key={i} style={{ flexWrap: 'wrap' }}>{e.items.map((x) => <Tag key={x} title={`✓ ${x}`} bg={C.callSoft} fg={C.call} />)}</Row>;
        if (e.type === 'blocked') return <ErrorBox key={i} message={`조건에 맞는 시간표가 없어요.\n${e.reasons.join('\n')}`} />;
        return null;
      })}
    </View>
  );
}

const s = StyleSheet.create({ speech: { alignSelf: 'flex-start', maxWidth: '92%', borderRadius: 26, paddingVertical: 12, paddingHorizontal: 16 } });
