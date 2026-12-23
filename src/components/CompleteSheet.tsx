import React, { useEffect, useState } from 'react';
import { Api, type Task } from '../api';
import { Btn, ErrorBox, Field, Loading, Row, Sheet, Sub, T } from '../ui';

/**
 * 6-2 걸린 시간 자동 기록. 완료하면 서버가 지나간 작업 시간으로 걸린 시간을 남기고, 틀렸을 때만 고친다.
 * 작업 시간이 없으면 직접 적을 수 있다(비워 두면 기록하지 않는다). 걸린 시간은 과제에만 묻는다.
 */
export function CompleteSheet({ task, onClose, onDone }: { task: Task; onClose: () => void; onDone: () => void }) {
  const [done, setDone] = useState<Task | null>(task.status === 'DONE' ? task : null);
  const [hours, setHours] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const timed = task.type === 'ASSIGNMENT';
  useEffect(() => {
    if (done) return;
    Api.complete(task.id, null).then((t) => { setDone(t); setHours(t.actualHours ? String(t.actualHours) : ''); }, (e: Error) => setError(e.message));
  }, [task.id, done]);

  const fix = async () => {
    const h = Number(hours);
    if (!(h > 0 && h <= 200)) return setError('걸린 시간을 숫자로 입력해 주세요.');
    setBusy(true);
    try { await Api.correctActual(task.id, h); onDone(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <Sheet title="끝났어요!" onClose={onDone}>
      <T>{task.title}</T>
      <ErrorBox message={error} />
      {!done && !error ? <Loading label={timed ? '걸린 시간을 계산하는 중' : '완료하는 중'} /> : null}
      {done ? (
        <>
          {timed && done.actualHours ? <T style={{ fontSize: 22, fontWeight: '800' }}>{done.actualHours}시간 걸렸어요</T> : null}
          {timed ? (
            <Row style={{ alignItems: 'flex-end' }}>
              <Field label={done.actualHours ? '다르면 고치기' : '걸린 시간 (선택)'} value={hours} onChangeText={setHours} keyboardType="decimal-pad" placeholder="예: 3.5" style={{ flex: 1 }} />
              <Btn title="저장" tone="soft" disabled={busy || !hours.trim() || Number(hours) === done.actualHours} onPress={() => void fix()} />
            </Row>
          ) : null}
          <Btn title="다음 항목" onPress={onDone} />
        </>
      ) : null}
    </Sheet>
  );
}
