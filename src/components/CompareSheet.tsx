import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { Api, type Compare, type Task } from '../api';
import { C } from '../theme';
import { Btn, ErrorBox, Loading, Row, Sheet, Sub, T } from '../ui';

function Bar({ label, hours, max, color }: { label: string; hours: number; max: number; color: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between' }}><T>{label}</T><T style={{ fontWeight: '800' }}>{hours}시간</T></Row>
      <View style={{ height: 12, borderRadius: 6, backgroundColor: C.line, overflow: 'hidden' }}><View style={{ height: '100%', width: `${Math.min(100, (hours / Math.max(0.1, max)) * 100)}%`, backgroundColor: color }} /></View>
    </View>
  );
}

/** 6-1 전체와 비교해서 나. 숫자는 모두 서버가 계산한다. */
export function CompareSheet({ task, onClose, onStart }: { task: Task; onClose: () => void; onStart: () => void }) {
  const [c, setC] = useState<Compare | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { Api.compare(task.id).then(setC, (e: Error) => setError(e.message)); }, [task.id]);
  const max = c ? Math.max(c.classHours, c.myHours) * 1.2 : 1;
  return (
    <Sheet title={task.title} onClose={onClose}>
      <Sub>같은 과제를 끝낸 사람들은 얼마나 걸렸을까요?</Sub>
      <ErrorBox message={error} />
      {!c && !error ? <Loading label="비교하는 중" /> : null}
      {c ? (
        <>
          <Bar label="전체" hours={c.classHours} max={max} color={C.sub} />
          <Bar label="나의 예상" hours={c.myHours} max={max} color={C.main} />
          {c.myRatio !== null ? <T>나는 비슷한 과제에 {c.myRatio}배 걸려요</T> : null}
          <View style={{ backgroundColor: c.missChance >= 50 ? C.dangerSoft : C.inset, borderRadius: 12, padding: 12, gap: 2 }}>
            <T style={{ fontWeight: '800', color: c.missChance >= 50 ? C.danger : C.ink }}>마감 놓칠 확률 {c.missChance}%</T>
            <Sub>남은 작업 {c.remainingHours}시간 · 마감까지 빈 시간 {c.freeHours}시간</Sub>
          </View>
          <Btn title="오늘 저녁 작업 시간 잡기" onPress={onStart} />
        </>
      ) : null}
      {task.link ? <Btn title="과제 페이지 열기" tone="soft" onPress={() => void Linking.openURL(task.link!)} /> : null}
    </Sheet>
  );
}
