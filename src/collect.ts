import { useCallback, useEffect, useRef, useState } from 'react';
import { Api, type Mode, type Onboarding } from './api';

type Note = { text: string; busy: boolean };
const LIMIT = 180_000;
/** 받침이 있으면 '을', 없으면 '를'. */
const josa = (s: string) => s + ((s.charCodeAt(s.length - 1) - 0xac00) % 28 ? '을' : '를');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * 로그인한 뒤 서버가 집현캠, 도서관, 이수 과목을 읽는 것을 뒤에서 기다린다. 하나가 끝날 때마다 동기화해서 먼저 온 것부터 보여 준다.
 * start 는 방금 로그인했을 때, resume 은 앱을 다시 열었을 때(아직 읽는 중이면 이어서 기다린다).
 */
export function useCollect(on: { onSynced: (m: Mode) => void; onFirst: (o: Onboarding) => void }) {
  const [note, setNote] = useState<Note | null>(null);
  const run = useRef(0); // 로그아웃하거나 새로 시작하면 앞의 것은 멈춘다
  const handlers = useRef(on);
  handlers.current = on;

  const stop = useCallback(() => { run.current++; setNote(null); }, []);
  useEffect(() => () => { run.current++; }, []);

  const watch = useCallback(async (first: boolean) => {
    const id = ++run.current;
    const live = () => id === run.current;
    const until = Date.now() + LIMIT;
    let finished = 0, syncing = 0, errors = 0;
    let seen = false;
    let shown = true; // 마지막으로 부른 동기화의 결과가 화면에 나왔는지
    let stamp: string | null = null;
    if (first) setNote({ text: '과제와 강의, 대출 도서, 이수 과목을 가져오는 중이에요', busy: true });
    while (live() && Date.now() < until) {
      try {
        const p = await Api.collectProgress();
        if (!live()) return;
        const running = [p.ecampus === 'RUNNING' && '과제와 강의', p.library === 'RUNNING' && '대출 도서', p.courses === 'RUNNING' && '이수 과목'].filter(Boolean);
        // 앱을 다시 열었는데 이미 끝나 있으면 할 일이 없다.
        if (!first && !seen && !running.length) return;
        seen = true;
        if (running.length) setNote({ text: `${josa(running.join(', '))} 가져오는 중이에요`, busy: true });
        if (3 - running.length > finished) {
          finished = 3 - running.length;
          stamp = (await Api.mode()).lastSyncAt;
          shown = false;
          syncing++;
          // 실패한 이유는 위쪽 동기화 상태 띠에 나온다.
          void Api.sync().catch(() => undefined).then(() => { syncing--; });
        }
        // 공지 정리까지 기다리지 않고, 과제가 들어오면 바로 화면을 새로 부른다.
        if (!shown) {
          const done = !syncing;
          const m = await Api.mode();
          if (!live()) return;
          if (done || m.lastSyncAt !== stamp) { shown = true; handlers.current.onSynced(m); }
        }
        if (!running.length && shown) {
          const failed = [p.ecampus !== 'DONE' && '과제·강의', p.library !== 'DONE' && '대출 도서', p.courses && p.courses !== 'DONE' && '이수 과목'].filter(Boolean);
          setNote(failed.length ? { text: `${josa(failed.join(', '))} 가져오지 못했어요. 설정에서 로그아웃한 뒤 다시 로그인해 주세요.`, busy: false } : null);
          // 이수 과목만 못 읽었으면 첫 안내는 그대로 보여 준다.
          if (first && p.ecampus === 'DONE' && p.library === 'DONE') {
            const o = await Api.onboarding();
            if (live()) handlers.current.onFirst(o);
          }
          return;
        }
        errors = 0;
      } catch {
        if (++errors >= 5) break;
      }
      await wait(shown ? 1500 : 500);
    }
    if (live()) setNote({ text: '아직 다 가져오지 못했어요. 다 되면 자동으로 채워져요.', busy: false });
  }, []);

  const start = useCallback(() => { void watch(true); }, [watch]);
  const resume = useCallback(() => { void watch(false); }, [watch]);
  return { note, start, resume, stop };
}
