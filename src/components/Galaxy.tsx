import React from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Catalog, CommitteeEvent, GenerateResult, Role } from '../api';
import { C, DAYS, PANEL, ROLES, SKY } from '../theme';
import { Text } from '../text';
import { ErrorBox } from '../ui';
import { BigBtn } from './PlanParts';
import { courseColors, findSection } from './TimetableGrid';

type AI = 'GRAD' | 'LIFE' | 'GRADE';
const AIS: AI[] = ['GRAD', 'LIFE', 'GRADE'];
const PLANET: Record<AI, { happy: ImageSourcePropType; angry: ImageSourcePropType }> = {
  GRAD: { happy: require('../../assets/galaxy/grad.png'), angry: require('../../assets/galaxy/grad-angry.png') },
  LIFE: { happy: require('../../assets/galaxy/life.png'), angry: require('../../assets/galaxy/life-angry.png') },
  GRADE: { happy: require('../../assets/galaxy/grade.png'), angry: require('../../assets/galaxy/grade-angry.png') },
};
/** 행성 그림은 원반 반지름의 2.7배(학점은 고리 때문에 가로 4.1배) 크기다. */
const RATIO: Record<AI, number> = { GRAD: 2.7, LIFE: 2.7, GRADE: 4.1 };
/** Figma 02 기준 자리(393pt 화면). 원반 가운데와 반지름, 이름표 위치. */
const SPOT: Record<AI, { x: number; y: number; r: number; label: number }> = {
  GRAD: { x: 70, y: 266, r: 42, label: 314 },
  LIFE: { x: 239, y: 153, r: 40, label: 197 },
  GRADE: { x: 279, y: 324, r: 40, label: 370 },
};
/** Figma 09: 완성 제목이 들어가도록 행성이 조금 내려온다. */
const DONE_SPOT: Record<AI, { x: number; y: number; r: number; label: number }> = {
  GRAD: { x: 88, y: 262, r: 42, label: 310 },
  LIFE: { x: 234, y: 168, r: 40, label: 212 },
  GRADE: { x: 267, y: 313, r: 40, label: 360 },
};
const isAI = (r: Role): r is AI => r === 'GRAD' || r === 'LIFE' || r === 'GRADE';

function Planet({ ai, angry, size }: { ai: AI; angry?: boolean; size: number }) {
  const w = size * RATIO[ai] / 2, h = size * 2.7 / 2;
  return <Image source={PLANET[ai][angry ? 'angry' : 'happy']} style={{ width: w, height: h, marginHorizontal: -(w - size) / 2, marginVertical: -(h - size) / 2 }} resizeMode="contain" aria-hidden />;
}

/** 2단계 시작(Figma iPhone 16 - 9). 세 행성을 보여 주고 대결을 시작한다. */
export function PlanetIntro({ onStart, disabled }: { onStart: () => void; disabled?: boolean }) {
  const flat: { ai: AI; name: string; color: string }[] = [
    { ai: 'LIFE', name: '워라밸 행성', color: '#A6EBCB' },
    { ai: 'GRADE', name: '학점 행성', color: C.pink },
    { ai: 'GRAD', name: '졸업 행성', color: C.gold },
  ];
  return (
    <View>
      <Text style={s.introLead}>조건에 맞춰 학업, 졸업, 워라밸 AI가{'\n'}서로 토론을 통해서 시간표를 정해요.</Text>
      <View style={s.introRow}>
        {flat.map((p) => (
          <View key={p.ai} style={s.introItem}>
            <View style={s.introPlanet}>
              {p.ai === 'GRADE' ? <View style={s.introRing} /> : null}
              <View style={[s.introBall, p.ai === 'GRADE' && s.introBallSmall, { backgroundColor: p.color }]}>
                <View style={s.introEyes}><View style={s.introEye} /><View style={s.introEye} /></View>
                <View style={s.introSmile} />
              </View>
            </View>
            <Text style={s.introName}>{p.name}</Text>
          </View>
        ))}
      </View>
      <View style={{ marginHorizontal: 14 }}><BigBtn title="행성 충돌 실행" disabled={disabled} onPress={onStart} /></View>
    </View>
  );
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const HOUR = 17.5;
/** 칩이 좁아 4자가 넘으면 반으로 나눠 두 줄로 쓴다. */
const short = (name: string) => (name.length <= 4 ? name : `${name.slice(0, Math.ceil(name.length / 2))}\n${name.slice(Math.ceil(name.length / 2))}`);

/** 대결 아래 주간 시간표. 정해진 과목은 색 칩, 지금 다투는 과목의 분반은 점선 칩. */
function BattleGrid({ catalog, placed, candidates }: { catalog: Catalog; placed: string[]; candidates: string[] }) {
  const solid = placed.map((id) => findSection(catalog, id)).filter((x) => x !== null);
  const dashed = candidates.map((id) => findSection(catalog, id)).filter((x) => x !== null);
  const times = [...solid, ...dashed].flatMap((x) => x.section.times);
  const days = Math.max(5, ...times.map((t) => t.day));
  const from = Math.min(9, ...times.map((t) => Math.floor(minutes(t.start) / 60)));
  const to = Math.max(18, ...times.map((t) => Math.ceil(minutes(t.end) / 60)));
  const marks = Array.from({ length: to - from }, (_, i) => from + i).filter((h) => (h - from) % 2 === 0);
  const colors = courseColors(catalog, placed);
  const box = (t: { start: string; end: string }) => ({ top: ((minutes(t.start) - from * 60) / 60) * HOUR + 1, height: Math.max(22, ((minutes(t.end) - minutes(t.start)) / 60) * HOUR - 2) });
  return (
    <View style={s.grid}>
      <View style={{ flexDirection: 'row', marginLeft: 34 }}>{Array.from({ length: days }, (_, i) => <Text key={i} style={s.gridDay}>{DAYS[i + 1]}</Text>)}</View>
      <View style={{ height: (to - from) * HOUR }}>
        {marks.map((h) => (
          <View key={h} style={[s.gridMark, { top: (h - from) * HOUR - 7 }]}>
            <Text style={s.gridHour}>{h}</Text>
            <View style={s.gridRule} />
          </View>
        ))}
        <View style={[StyleSheet.absoluteFill, { left: 34, flexDirection: 'row' }]}>
          {Array.from({ length: days }, (_, i) => i + 1).map((day) => (
            <View key={day} style={{ flex: 1 }}>
              {dashed.flatMap(({ section }) => section.times.filter((t) => t.day === day).map((t, i) => (
                <View key={`c${section.id}${i}`} accessibilityLabel={`후보 ${section.no}분반 ${DAYS[day]} ${t.start.slice(0, 5)}`} style={[s.chip, s.candidate, box(t)]}><Text style={[s.chipText, { color: C.gold }]}>{section.no}분반</Text></View>
              )))}
              {solid.flatMap(({ course, section }) => section.times.filter((t) => t.day === day).map((t, i) => (
                <View key={`p${section.id}${i}`} accessibilityLabel={`${course.name} ${section.no}분반 ${DAYS[day]} ${t.start.slice(0, 5)}`} style={[s.chip, box(t), { backgroundColor: colors[course.name] }]}><Text style={[s.chipText, course.name.length > 4 && { fontSize: 10, lineHeight: 11.5 }]} numberOfLines={2}>{short(course.name)}</Text></View>
              )))}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

function Bubble({ role, text }: { role: AI; text: string }) {
  const r = ROLES[role];
  const right = role === 'GRADE';
  return (
    <View style={[s.bubbleRow, right && { flexDirection: 'row-reverse' }]}>
      <View style={s.avatar}><Planet ai={role} size={28} /></View>
      <View style={[s.bubble, { backgroundColor: r.color }]}>
        <Text style={s.bubbleName}>{r.name}</Text>
        <Text style={s.bubbleText}>{text}</Text>
      </View>
    </View>
  );
}

type Props = {
  catalog: Catalog; shown: CommitteeEvent[]; running: boolean; error: string | null; ai: boolean; restarted: boolean; skipping: boolean;
  topics: { count: number; final: boolean }; result: GenerateResult | null; demo: boolean;
  onSkip: () => void; onClose: () => void; onNext: () => void; onRetry: () => void;
};

/** 은하 시간표 대결(Figma 02·07·09). 서버 토론 발언을 과목마다 행성 대결로 보여 주고, 끝나면 시간표와 점수를 보여 준다. */
export function GalaxyBattle({ catalog, shown, running, error, ai, restarted, skipping, topics, result, demo, onSkip, onClose, onNext, onRetry }: Props) {
  const inset = useSafeAreaInsets();
  const from = shown.reduce((at, e, i) => (e.type === 'topic' ? i : at), -1);
  const topic = from >= 0 ? shown[from] : null;
  const now = from >= 0 ? shown.slice(from + 1) : [];
  const done = shown.some((e) => e.type === 'done') && !!result?.plans.length;
  const blocked = shown.find((e) => e.type === 'blocked');
  const placed = shown.flatMap((e) => (e.type === 'place' ? [e.section.sectionId] : []));
  const plan = done ? result!.plans[0] : null;
  const ids = plan ? plan.sections.map((x) => x.sectionId) : placed;
  const settled = now.find((e) => e.type === 'place');
  const course = topic?.type === 'topic' ? catalog.courses.find((c) => c.id === topic.courseId) : undefined;
  const candidates = !done && course && !settled ? course.sections.filter((x) => x.times.length).map((x) => x.id) : [];
  // 서버가 합의 문장에 "다른 분반을 원했다"고 적은 AI는 찡그린다. 발언만으로는 판단하지 않는다.
  const angry = new Set<AI>(settled?.type === 'place' && !done ? AIS.filter((x) => settled.text.includes(ROLES[x].name)) : []);
  const talk = now.filter((e) => e.type === 'speech' || e.type === 'place');
  const last = [...talk].reverse().find((e) => e.type === 'speech');
  const speaker = !done && last?.type === 'speech' && isAI(last.role) ? last.role : null;
  const no = shown.filter((e) => e.type === 'topic').length;
  const progress = topic?.type === 'topic' ? `${topics.final ? `${no} / ${topics.count}` : `${no}번째`} ${topic.name}` : running ? '세 AI가 자리에 앉고 있어요' : '';
  const failed = plan?.checks.filter((c) => !c.ok) ?? [];
  const peak = plan?.forecast;
  const star = angry.size ? require('../../assets/galaxy/star-pink.png') : require('../../assets/galaxy/star-cream.png');

  return (
    <Modal animationType="fade" onRequestClose={onClose}>
      <View style={[{ flex: 1 }, SKY]}>
        <ScrollView contentContainerStyle={{ alignItems: 'center', paddingBottom: Math.max(34, inset.bottom + 16) }}>
          <View style={[s.scene, { marginTop: Math.max(0, inset.top - 20) }]}>
            <Image source={require('../../assets/galaxy/galaxy.png')} style={s.galaxy} resizeMode="stretch" aria-hidden />
            {done ? null : <Image source={star} style={s.star} aria-hidden />}
            {done || !topic || topic.type !== 'topic' ? null : <Text style={s.courseName}>{topic.name}</Text>}
            {AIS.map((x) => {
              const p = (done ? DONE_SPOT : SPOT)[x];
              const big = speaker === x;
              return (
                <React.Fragment key={x}>
                  <View accessibilityLabel={`${ROLES[x].name}${angry.has(x) ? ' 다른 분반을 원했어요' : ''}`} style={{ position: 'absolute', left: p.x - p.r, top: p.y - p.r, width: p.r * 2, height: p.r * 2, transform: [{ scale: big ? 1.1 : 1 }] }}>
                    <Planet ai={x} angry={angry.has(x)} size={p.r * 2} />
                  </View>
                  <Text style={[s.planetName, { top: p.label, left: p.x - 60, color: ROLES[x].color }]}>{ROLES[x].name}</Text>
                </React.Fragment>
              );
            })}
            <Pressable accessibilityRole="button" accessibilityLabel="은하 시간표 대결 닫기" hitSlop={12} onPress={onClose} style={s.back}>
              <Text style={s.title}>{'<'} 은하 시간표 대결</Text>
            </Pressable>
            {running ? <Pressable accessibilityRole="button" accessibilityLabel="토론 건너뛰기" accessibilityState={{ disabled: skipping }} disabled={skipping} hitSlop={8} onPress={onSkip} style={s.skip}><Text style={s.skipText}>{skipping ? '기다리는 중' : '건너뛰기'}</Text></Pressable> : null}
            {done ? <Text accessibilityRole="header" style={s.complete}>시간표 완성</Text> : <Text style={s.progress}>{progress}</Text>}
          </View>
          <View style={s.body}>
            <ErrorBox message={error} />
            {blocked?.type === 'blocked' ? <ErrorBox message={`조건에 맞는 시간표가 없어요.\n${blocked.reasons.join('\n')}`} /> : null}
            {restarted ? <Text style={s.note}>AI 토론이 중간에 멈춰서, 정해진 방식으로 처음부터 다시 진행해요.</Text> : null}
            {running && ai && !restarted ? <Text style={s.note}>AI가 토론하는 중이에요. 1분쯤 걸릴 수 있어요.</Text> : null}
            {plan ? (
              <View style={s.result}>
                <Text style={s.resultTitle}>{plan.credits}학점 시간표 완성</Text>
                <Text style={s.resultText}>
                  {peak && peak.peakHours > 0 ? `가장 바쁜 주는 ${peak.peakWeek}주차, ${peak.peakHours}시간이에요.` : '강의계획서가 없어 바쁜 주는 아직 몰라요.'}
                  {failed.length ? `\n${failed.map((c) => c.name).join(', ')}은 지키지 못했어요.` : ''}{demo ? ' (예시 데이터)' : ''}
                </Text>
                {AIS.map((x) => {
                  const v = x === 'GRAD' ? plan.grad : x === 'LIFE' ? plan.life : plan.grade;
                  return (
                    <View key={x} accessibilityLabel={`${ROLES[x].name} ${v}점`} style={s.bar}>
                      <Text style={s.barName}>{ROLES[x].name}</Text>
                      <View style={s.track}><View style={{ width: `${Math.max(0, Math.min(100, v))}%`, height: '100%', borderRadius: 4, backgroundColor: ROLES[x].color }} /></View>
                      <Text style={s.barValue}>{v}</Text>
                    </View>
                  );
                })}
              </View>
            ) : (
              <View style={s.talk}>
                {talk.slice(-3).map((e, i) => (e.type === 'speech' && isAI(e.role) ? <Bubble key={i} role={e.role} text={e.text} />
                  : e.type === 'place' ? <View key={i} accessibilityLabel={e.text} style={s.placed}><Text style={s.placedText}>{e.section.name} {e.section.no}분반{(() => { const f = findSection(catalog, e.section.sectionId); const t = f?.section.times[0]; return t ? `, ${DAYS[t.day]} ${t.start.slice(0, 5)}` : ''; })()}</Text></View>
                  : e.type === 'speech' ? <Text key={i} style={s.note}>{e.text}</Text> : null))}
              </View>
            )}
            <BattleGrid catalog={catalog} placed={ids} candidates={candidates} />
            {done ? <View style={{ gap: 4, marginTop: 8 }}><BigBtn title="바쁜 주 미리 보기" onPress={onNext} /><Pressable accessibilityRole="button" onPress={onClose} style={s.link}><Text style={s.linkText}>다른 안과 비교하기</Text></Pressable></View> : null}
            {!running && !done ? <View style={{ marginTop: 8 }}><BigBtn title={blocked ? '조건 다시 고르기' : '다시 실행'} onPress={blocked ? onClose : onRetry} /></View> : null}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  introLead: { color: C.ink, fontSize: 18.5, lineHeight: 27.5, fontWeight: '800', paddingHorizontal: 15 },
  introRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 50, marginBottom: 52, paddingHorizontal: 13 },
  introItem: { alignItems: 'center', width: 90, gap: 13 },
  introPlanet: { width: 90, height: 70, alignItems: 'center', justifyContent: 'center' },
  introBall: { width: 70, height: 70, borderRadius: 35, alignItems: 'center', justifyContent: 'center', paddingTop: 4 },
  introBallSmall: { width: 58, height: 58, borderRadius: 29 },
  introRing: { position: 'absolute', width: 88, height: 26, borderRadius: 13, borderWidth: 6, borderColor: '#FFE3F0', transform: [{ rotate: '-22deg' }] },
  introEyes: { flexDirection: 'row', gap: 16 },
  introEye: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.dark },
  introSmile: { width: 18, height: 9, borderBottomWidth: 3.5, borderLeftWidth: 3.5, borderRightWidth: 3.5, borderColor: C.dark, borderBottomLeftRadius: 10, borderBottomRightRadius: 10, borderTopWidth: 0, marginTop: 2 },
  introName: { color: C.ink, fontSize: 13, lineHeight: 16, fontWeight: '600' },

  scene: { width: 393, height: 410 },
  galaxy: { position: 'absolute', left: 0, top: 7, width: 393, height: 410 },
  star: { position: 'absolute', left: 154, top: 200, width: 84, height: 84 },
  courseName: { position: 'absolute', left: 96, width: 200, top: 276, textAlign: 'center', color: C.ink, fontSize: 15, lineHeight: 19, fontWeight: '800' },
  planetName: { position: 'absolute', width: 120, textAlign: 'center', fontSize: 15, lineHeight: 19, fontWeight: '800' },
  back: { position: 'absolute', left: 14, top: 60 },
  title: { color: C.ink, fontSize: 22, lineHeight: 28, fontWeight: '800' },
  skip: { position: 'absolute', right: 16, top: 62, minHeight: 25, borderRadius: 13, backgroundColor: C.cream, paddingHorizontal: 10, justifyContent: 'center' },
  skipText: { color: C.dark, fontSize: 12, lineHeight: 15, fontWeight: '600' },
  progress: { position: 'absolute', left: 16, top: 100, color: C.sub, fontSize: 14, lineHeight: 18, fontWeight: '700' },
  complete: { position: 'absolute', left: 0, right: 0, top: 98, textAlign: 'center', color: C.ink, fontSize: 30, lineHeight: 38, fontWeight: '900' },

  body: { width: '100%', maxWidth: 393, paddingHorizontal: 16, gap: 10 },
  note: { color: C.sub, fontSize: 13, lineHeight: 18, paddingHorizontal: 4 },
  talk: { minHeight: 196, justifyContent: 'flex-end', gap: 8 },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  avatar: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  bubble: { flexShrink: 1, maxWidth: 300, borderRadius: 22, paddingVertical: 9, paddingHorizontal: 14, gap: 2 },
  bubbleName: { color: '#6E6688', fontSize: 11, lineHeight: 14, fontWeight: '600' },
  bubbleText: { color: C.dark, fontSize: 15, lineHeight: 20, fontWeight: '800' },
  placed: { alignSelf: 'center', minHeight: 32, borderRadius: 16, backgroundColor: C.sheet, paddingHorizontal: 15, justifyContent: 'center' },
  placedText: { color: C.ink, fontSize: 14, lineHeight: 18, fontWeight: '800' },

  result: { ...PANEL, backgroundColor: 'rgba(68,58,126,0.78)', paddingHorizontal: 17, paddingTop: 15, paddingBottom: 18, gap: 4, marginTop: 34 },
  resultTitle: { color: C.ink, fontSize: 19, lineHeight: 25, fontWeight: '800' },
  resultText: { color: C.sub, fontSize: 14, lineHeight: 21, fontWeight: '500', marginBottom: 6 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 20 },
  barName: { width: 70, color: C.ink, fontSize: 13, lineHeight: 17, fontWeight: '700' },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(13,11,24,0.55)', overflow: 'hidden' },
  barValue: { width: 30, textAlign: 'right', color: C.ink, fontSize: 14, lineHeight: 18, fontWeight: '700' },

  grid: { ...PANEL, borderRadius: 26, paddingLeft: 8, paddingRight: 12, paddingTop: 10, paddingBottom: 12 },
  gridDay: { flex: 1, textAlign: 'center', color: C.sub, fontSize: 13, lineHeight: 18, fontWeight: '600', marginBottom: 4 },
  gridMark: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center' },
  gridHour: { width: 30, textAlign: 'center', color: C.sub, fontSize: 11, lineHeight: 14, fontWeight: '500' },
  gridRule: { flex: 1, height: 1, marginLeft: 4, backgroundColor: 'rgba(172,122,255,0.35)' },
  chip: { position: 'absolute', left: 2, right: 2, borderRadius: 9, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', paddingHorizontal: 2 },
  candidate: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.gold },
  chipText: { color: C.dark, fontSize: 11, lineHeight: 13, fontWeight: '800', textAlign: 'center' },
  link: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  linkText: { color: C.sub, fontSize: 13, lineHeight: 17, fontWeight: '600', textDecorationLine: 'underline' },
});
