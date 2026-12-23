import React, { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import { Api, type SemesterRecap, type YearRecap } from '../api';
import { C } from '../theme';
import { Btn, Card, Chip, ErrorBox, Loading, Row, Sheet, Sub, T } from '../ui';

function Line({ label, value }: { label: string; value: string }) {
  return <View style={{ gap: 2 }}><Sub style={{ fontWeight: '700' }}>{label}</Sub><T>{value}</T></View>;
}

/** 9-1 학기 결산 → 9-2 연말 결산 → 9-3 공유. 숫자는 서버가 기록으로 계산한다. */
export function RecapSheet({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'학기' | '연말'>('학기');
  const [sem, setSem] = useState<SemesterRecap | null>(null);
  const [year, setYear] = useState<YearRecap | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    Api.semesterRecap().then(setSem, (e: Error) => setError(e.message));
    Api.yearRecap().then(setYear, (e: Error) => setError(e.message));
  }, []);

  const share = () => {
    const lines = tab === '학기' && sem
      ? [`${sem.semester} 학기 결산`, `끝낸 일 ${sem.done}개`, sem.type ? `나는 "${sem.type}"` : '', sem.busiest ? `가장 바빴던 주 ${sem.busiest.week}주차` : '']
      : year ? [`${year.year} 연말 결산`, year.change ? `올해의 변화: ${year.change}` : '', `끝낸 일 ${year.done}개`, `미뤘다가 지킨 약속 ${year.postponedKept}번`] : [];
    void Share.share({ message: [...lines.filter(Boolean), '— CampuStar'].join('\n') });
  };

  return (
    <Sheet title="결산" onClose={onClose}>
      <Row>{(['학기', '연말'] as const).map((x) => <Chip key={x} title={`${x} 결산`} on={tab === x} onPress={() => setTab(x)} />)}</Row>
      <ErrorBox message={error} />
      {tab === '학기' ? (!sem ? (error ? null : <Loading label="학기를 돌아보는 중" />) : (
        <Card style={{ borderColor: C.gold }}>
          <T style={{ fontSize: 20, fontWeight: '800' }}>{sem.semester} 결산</T>
          <Line label="📅 가장 바빴던 주" value={sem.busiest ? `${sem.busiest.week}주차 (예보 ${sem.busiest.predicted}시간 → 실제 ${sem.busiest.actual ?? '기록 없음'}${sem.busiest.actual !== null ? '시간' : ''})` : '확정한 시간표가 없어요'} />
          <Line label="⏱ 예상 vs 실제" value={sem.ratio !== null ? `평균 ${sem.ratio}배 걸렸어요 (기록 ${sem.ratioRecords}개)` : '걸린 시간 기록이 아직 없어요'} />
          <Line label="🐢 가장 많이 미룬 과목" value={sem.mostPostponed ? `${sem.mostPostponed} (${sem.mostPostponedCount}번)` : '미룬 과목이 없어요'} />
          <Line label="⚖️ 미루기 재판" value={`${sem.trials}번`} />
          <Line label="✅ 끝낸 일" value={`${sem.done} / ${sem.total}개${sem.autoDone ? ` (제출 확인으로 자동 완료 ${sem.autoDone}개)` : ''}`} />
          {sem.type ? <Line label="🧭 나는" value={`"${sem.type}" (마감 ${sem.leadDays}일 전에 끝내요)`} /> : null}
          {sem.next.length ? <Line label="➡️ 다음 학기에는" value={sem.next.join('\n')} /> : null}
        </Card>
      )) : null}
      {tab === '연말' ? (!year ? (error ? null : <Loading label="한 해를 돌아보는 중" />) : (
        <Card style={{ borderColor: C.gold }}>
          <T style={{ fontSize: 20, fontWeight: '800' }}>{year.year} 연말 결산</T>
          <Line label="올해의 변화" value={year.change ?? '두 학기 기록이 모이면 보여 줘요'} />
          {year.semesters.map((x) => <Sub key={x.semester}>{x.semester}: 끝낸 일 {x.done}개{x.type ? ` · ${x.type}` : ''}</Sub>)}
          <Line label="끝낸 일" value={`${year.done}개`} />
          <Line label="미뤘다가 지킨 약속" value={`${year.postponedKept}번`} />
          <Line label="놓친 마감" value={`${year.missed}번`} />
        </Card>
      )) : null}
      <Btn title="공유하기" onPress={share} />
    </Sheet>
  );
}
