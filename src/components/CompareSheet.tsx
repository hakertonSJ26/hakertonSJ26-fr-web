import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { Api, type Compare, type Task } from '../api';
import { C } from '../theme';
import { Btn, ErrorBox, Loading, Sheet, Sub, T } from '../ui';

/** 6-1 나는 얼마나 걸릴까. 내 결과만 보여 준다. 숫자는 모두 서버가 계산한다. */
export function CompareSheet({ task, onClose, onStart }: { task: Task; onClose: () => void; onStart: () => void }) {
  const [c, setC] = useState<Compare | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { Api.compare(task.id).then(setC, (e: Error) => setError(e.message)); }, [task.id]);
  return (
    <Sheet title={task.title} onClose={onClose}>
      <ErrorBox message={error} />
      {!c && !error ? <Loading label="계산하는 중" /> : null}
      {c ? (
        <>
          <View style={{ gap: 4 }}>
            <T style={{ fontSize: 22, lineHeight: 28, fontWeight: '800' }}>나는 {c.myHours}시간 정도 걸려요</T>
            {c.myRatio !== null ? <Sub>내가 끝낸 과제 기록으로 계산했어요</Sub> : null}
          </View>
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
