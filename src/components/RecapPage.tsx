import React, { useEffect, useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import { Api, type SemesterRecap } from '../api';
import { downloadRecap, type RecapCard } from '../recapImage';
import { Text } from '../text';
import { C, GLASS } from '../theme';
import { Btn, ErrorBox, Loading, Page } from '../ui';

const LEAD = '한 학기 동안 수고 많았어요.';
const COLOR = { cream: C.cream, pink: C.pink, yellow: C.classBlock, orange: '#FFC9A3', blue: '#97DCFF', purple: '#C49FFF', green: '#B5EBCF' };

const semesterCards = (r: SemesterRecap): RecapCard[] => [
  { title: '가장 바빴던 주', hint: '몇 주차, 예보 시간과 실제 시간', color: COLOR.cream, tall: true, value: r.busiest ? `${r.busiest.week}주차` : '아직 없어요', detail: r.busiest ? `예보 ${r.busiest.predicted}시간\n실제 ${r.busiest.actual !== null ? `${r.busiest.actual}시간` : '기록 없음'}` : '시간표를 정하면 보여요' },
  { title: '예상 vs 실제', hint: '평균 몇 배 걸렸는지', color: COLOR.pink, tall: true, value: r.ratio !== null ? `${r.ratio}배` : '아직 없어요', detail: r.ratio !== null ? `기록 ${r.ratioRecords}개의 평균` : '걸린 시간을 적으면 보여요' },
  { title: '가장 많이 미룬 과목', hint: '과목명과 횟수', color: COLOR.yellow, tall: false, value: r.mostPostponed ?? '없어요', detail: r.mostPostponed ? `${r.mostPostponedCount}번` : undefined },
  { title: '미루기 재판', hint: '횟수', color: COLOR.orange, tall: false, value: `${r.trials}번` },
  { title: '끝낸 일', hint: '끝낸 수/전체, 자동 완료 수', color: COLOR.blue, tall: true, value: `${r.done}/${r.total}개`, detail: `자동 완료 ${r.autoDone}개` },
  { title: '마감 습관 유형', hint: '나는 …', color: COLOR.purple, tall: false, value: r.type ?? '아직 몰라요', detail: r.type && r.leadDays !== null ? (r.leadDays > 0 ? `마감 ${r.leadDays}일 전에 끝내요` : r.leadDays < 0 ? `마감 ${-r.leadDays}일 뒤에 끝내요` : '마감 당일에 끝내요') : undefined },
  { title: '다음 학기에는?', hint: '조언 최대 3개', color: COLOR.green, tall: true, value: r.next.length ? '이렇게 해 봐요' : '아직 없어요', detail: r.next.length ? r.next.map((x) => `· ${x}`).join('\n') : '기록이 쌓이면 알려 드려요' },
];

/** 학기 결산(Figma iPhone 16 - 17·20). 숫자는 서버가 기록으로 계산한다. */
export function RecapPage({ onClose }: { onClose: () => void }) {
  const [recap, setRecap] = useState<SemesterRecap | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { Api.semesterRecap().then(setRecap, (e: Error) => setError(e.message)); }, []);

  const cards = recap && semesterCards(recap);
  const save = async () => {
    if (!cards) return;
    setError(null);
    try {
      if (Platform.OS === 'web') await downloadRecap('학기 결산', LEAD, cards, `campustar-${recap.semester}.png`);
      else await Share.share({ message: ['학기 결산', ...cards.map((c) => `${c.title}: ${[c.value, c.detail].filter(Boolean).join(' ')}`), '— CampuStar'].join('\n') });
    } catch (e) { setError((e as Error).message); }
  };

  return (
    <Page title="학기 결산" lead={LEAD} onBack={onClose}
      footer={<Btn title={Platform.OS === 'web' ? '이미지 다운로드' : '공유하기'} disabled={!cards} style={s.edge} onPress={() => void save()} />}>
      <ErrorBox message={error} />
      {!cards && !error ? <Loading label="기록을 돌아보는 중" /> : null}
      {cards?.map((c) => (
        <View key={c.title} style={[s.edge, s.card, { minHeight: c.tall ? 138 : 88 }]}>
          <View style={{ flex: 1, paddingTop: 7 }}>
            <Text accessibilityRole="header" style={s.title}>{c.title}</Text>
            <Text style={s.hint}>{c.hint}</Text>
          </View>
          <View style={[s.box, { backgroundColor: c.color }]}>
            <Text style={s.value}>{c.value}</Text>
            {c.detail ? <Text style={s.detail}>{c.detail}</Text> : null}
          </View>
        </View>
      ))}
    </Page>
  );
}

const s = StyleSheet.create({
  edge: { marginHorizontal: -7 },
  card: { flexDirection: 'row', gap: 8, borderRadius: 29, backgroundColor: C.card, ...GLASS, paddingLeft: 20, paddingRight: 13, paddingVertical: 12 },
  title: { color: C.ink, fontSize: 20, lineHeight: 25, fontWeight: '700' },
  hint: { color: C.ink, fontSize: 11, lineHeight: 14, fontWeight: '500', marginTop: 7 },
  box: { width: 136, borderRadius: 20, paddingHorizontal: 11, paddingVertical: 10, gap: 2 },
  value: { color: C.dark, fontSize: 17, lineHeight: 21, fontWeight: '700' },
  detail: { color: C.dark, fontSize: 11, lineHeight: 15, fontWeight: '500' },
});
