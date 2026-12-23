import React, { useEffect, useState } from 'react';
import { Api, type Block, type BlockChoice } from '../api';
import { dateOf, shortDate, timeOf } from '../theme';
import { Btn, Card, ErrorBox, Loading, Sub, T } from '../ui';

/** 7-3 판결·비교 뒤에 제안한 작업 시간을 학생이 확인하고 캘린더에 넣는다. */
export function BlocksStep({ taskId, choice, trialId, onDone, onSkip }: { taskId: number; choice: BlockChoice; trialId?: string; onDone: () => void; onSkip: () => void }) {
  const [blocks, setBlocks] = useState<Block[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { Api.suggestBlocks(taskId, choice, trialId).then(setBlocks, (e: Error) => setError(e.message)); }, [taskId, choice, trialId]);
  const add = async () => {
    if (!blocks?.length) return;
    setBusy(true);
    try { await Api.addBlocks(taskId, blocks); onDone(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <Card>
      <T style={{ fontWeight: '800' }}>이 시간에 하면 어때요?</T>
      <ErrorBox message={error} />
      {!blocks && !error ? <Loading label="빈 시간을 찾는 중" /> : null}
      {blocks?.length === 0 ? <Sub>마감 전에 잡을 시간이 없어요.</Sub> : null}
      {blocks?.map((b) => <T key={b.start}>· {shortDate(dateOf(b.start))} {timeOf(b.start)}–{timeOf(b.end)}</T>)}
      {blocks?.length ? <Btn title="확인하고 넣기" disabled={busy} onPress={() => void add()} /> : null}
      <Btn title="넣지 않기" tone="soft" disabled={busy} onPress={onSkip} />
    </Card>
  );
}
