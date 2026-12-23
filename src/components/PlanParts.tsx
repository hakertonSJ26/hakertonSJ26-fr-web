import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import type { Catalog, Forecast, Graduation, Plan, Profile } from '../api';
import { C, DAYS, ROLES } from '../theme';
import { Text } from '../text';
import { Toggle } from '../ui';
import { findSection } from './TimetableGrid';

export type PlanStep = '조건' | '시간표' | '바쁜 주';
export const PLAN_STEPS: PlanStep[] = ['조건', '시간표', '바쁜 주'];

/** 1 조건 — 2 시간표 — 3 바쁜 주. 지나온 단계는 체크로 바뀐다. */
export function Steps({ now, open, onGo }: { now: PlanStep; open: boolean; onGo: (x: PlanStep) => void }) {
  const at = PLAN_STEPS.indexOf(now);
  return (
    <View style={s.steps}>
      {PLAN_STEPS.map((x, i) => (
        <React.Fragment key={x}>
          {i ? <View style={s.line} /> : null}
          <Pressable accessibilityRole="button" accessibilityLabel={`${i + 1}단계 ${x}`} accessibilityState={{ selected: i === at, disabled: i > 0 && !open }} disabled={i > 0 && !open} hitSlop={10} onPress={() => onGo(x)} style={s.step}>
            <View style={[s.dot, i === at && { backgroundColor: C.gold }]}>
              {i < at ? <Image source={require('../../assets/icons/done.png')} style={{ width: 14, height: 14 }} /> : <Text style={[s.dotText, i === at && { color: C.dark }]}>{i + 1}</Text>}
            </View>
            <Text style={[s.stepText, i === at && { color: C.gold }]}>{x}</Text>
          </Pressable>
        </React.Fragment>
      ))}
    </View>
  );
}

export function BigBtn({ title, tone = 'main', disabled, onPress }: { title: string; tone?: 'main' | 'gold'; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.big, tone === 'gold' && { backgroundColor: C.gold, minHeight: 56, borderRadius: 28 }, { opacity: disabled ? 0.5 : pressed ? 0.75 : 1 }]}>
      <Text style={s.bigText}>{title}</Text>
    </Pressable>
  );
}

/** "조건 더 보기 ⌄" 처럼 눌러서 펼치는 줄. */
export function More({ title, open, onPress }: { title: string; open: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onPress} style={s.more}>
      <Text style={s.moreText}>{title}</Text>
      <Image source={require('../../assets/icons/down.png')} tintColor={C.faint} style={{ width: 18, height: 18, transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
    </Pressable>
  );
}

export type Known = Pick<Profile, 'avoidBefore' | 'freeDays' | 'busyBlocks'>;
const hour = (t: string) => (t.slice(3, 5) === '00' ? String(Number(t.slice(0, 2))) : t.slice(0, 5));
/** 12–6시처럼 짧게. 오전·오후가 헷갈리는 시간은 24시간으로 둔다. */
const span = (from: string, to: string) => (from >= '12:00' && to > '12:59' && from.slice(3, 5) === '00' && to.slice(3, 5) === '00' ? `${Number(from.slice(0, 2)) === 12 ? 12 : Number(from.slice(0, 2)) - 12}–${Number(to.slice(0, 2)) - 12}시` : `${hour(from)}–${hour(to)}시`);

/** 끄면 이번 조건에서 빠지고, 다시 켜면 원래 값으로 돌아온다. */
export function ConditionToggles({ known, profile, onChange }: { known: Known; profile: Profile; onChange: (p: Partial<Profile>) => void }) {
  const same = (a: Profile['busyBlocks'][number], b: Profile['busyBlocks'][number]) => a.label === b.label && a.day === b.day && a.start.slice(0, 5) === b.start.slice(0, 5) && a.end.slice(0, 5) === b.end.slice(0, 5);
  const avoiding = profile.avoidBefore.slice(0, 5) > '00:00';
  const rows = [
    { label: `${hour(known.avoidBefore)}시 전 수업 피하기`, on: avoiding, set: (on: boolean) => onChange({ avoidBefore: on ? known.avoidBefore : '00:00' }) },
    ...known.freeDays.map((d) => ({ label: `${DAYS[d]}요일 공강`, on: profile.freeDays.includes(d), set: (on: boolean) => onChange({ freeDays: on ? [...profile.freeDays, d].sort() : profile.freeDays.filter((x) => x !== d) }) })),
    ...known.busyBlocks.map((b) => ({ label: `${DAYS[b.day]}요일 ${span(b.start, b.end)} ${b.label}`, on: profile.busyBlocks.some((x) => same(x, b)), set: (on: boolean) => onChange({ busyBlocks: on ? [...profile.busyBlocks, b] : profile.busyBlocks.filter((x) => !same(x, b)) }) })),
  ];
  return (
    <View style={[s.card, { paddingVertical: 11, gap: 0 }]}>
      {rows.map((r) => <View key={r.label} style={s.toggle}><Text style={s.toggleText}>{r.label}</Text><Toggle label={r.label} value={r.on} onChange={r.set} /></View>)}
    </View>
  );
}

const facts = (catalog: Catalog, ids: string[]) => {
  const found = ids.map((id) => findSection(catalog, id)).filter((x) => x !== null);
  const times = found.flatMap((x) => x.section.times);
  return { found, free: times.length ? [1, 2, 3, 4, 5].filter((d) => !times.some((t) => t.day === d)) : [], afternoon: times.length > 0 && times.every((t) => t.start >= '12:00'), credits: found.reduce((n, x) => n + x.course.credits, 0) };
};
export const freeDaysOf = (catalog: Catalog, ids: string[]) => facts(catalog, ids).free;
export function headline(catalog: Catalog, ids: string[]) {
  const f = facts(catalog, ids);
  if (f.free.length) return `${f.free.map((d) => DAYS[d]).join('·')}요일이 비는 시간표예요`;
  return f.afternoon ? '모두 오후에 듣는 시간표예요' : `${f.credits}학점을 채운 시간표예요`;
}

const examPeak = (f: Forecast) => f.weeks.map((w) => ({ week: w.week, n: w.due.filter((d) => d.kind === 'EXAM').length })).reduce((a, b) => (b.n > a.n ? b : a), { week: 0, n: 0 });
/** 다른 안과 무엇이 다른지 한마디로 적는다. */
export function planLabel(catalog: Catalog, plans: Plan[], i: number): string {
  const of = (p: Plan) => p.sections.map((x) => x.sectionId);
  const me = facts(catalog, of(plans[i]));
  const rest = plans.filter((_, k) => k !== i);
  const others = rest.map((p) => facts(catalog, of(p)));
  if (me.free.length && (!rest.length || others.some((o) => !o.free.length))) return `${me.free.map((d) => DAYS[d]).join('·')}요일 공강`;
  if (me.afternoon && (!rest.length || others.some((o) => !o.afternoon))) return '모두 오후 수업';
  if (rest.length && rest.every((p) => examPeak(p.forecast).n > examPeak(plans[i].forecast).n)) return '시험 분산';
  if (rest.length && rest.every((p) => p.forecast.peakHours > plans[i].forecast.peakHours)) return '가장 여유로움';
  const only = plans[i].sections.find((x) => rest.every((p) => !p.sections.some((y) => y.courseId === x.courseId)));
  if (only) return only.name;
  const moved = plans[i].sections.find((x) => rest.every((p) => !p.sections.some((y) => y.sectionId === x.sectionId)));
  return moved ? `${moved.name} ${moved.no}분반` : `${me.credits}학점`;
}

export function PlanTabs({ labels, on, onPick }: { labels: string[]; on: number; onPick: (i: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: 7 }}>
      {labels.map((label, i) => (
        <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${i + 1}안 ${label}`} accessibilityState={{ selected: on === i }} onPress={() => onPick(i)} style={[s.tab, on === i && { backgroundColor: '#5B4A9C' }]}>
          <Text style={[s.tabNo, on === i && { color: C.ink }]}>{i + 1}안</Text>
          <Text numberOfLines={1} style={[s.tabText, on === i && { color: C.ink }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** 세 AI의 한 줄 의견. 문장은 모두 지금 시간표에서 계산한 사실이다. */
export function Opinions({ catalog, ids, grad, forecast }: { catalog: Catalog; ids: string[]; grad: Graduation; forecast: Forecast | null }) {
  const f = facts(catalog, ids);
  const missing = grad.must.filter((m) => !f.found.some((x) => x.course.id === m.courseId));
  const exam = forecast ? examPeak(forecast) : null;
  const perDay = Math.max(0, ...[1, 2, 3, 4, 5, 6].map((d) => f.found.filter((x) => x.section.times.some((t) => t.day === d)).length));
  const lines = [
    { role: ROLES.GRAD, text: !grad.must.length ? `${f.credits}학점을 들어요` : missing.length ? `${missing.map((m) => m.name).join(', ')} 과목이 빠졌어요` : `꼭 들을 ${grad.must.length}과목이 모두 들어갔어요` },
    { role: ROLES.LIFE, text: f.free.length ? `${f.free.map((d) => DAYS[d]).join('·')}요일을 통째로 쉴 수 있어요` : `공강은 없고 하루에 최대 ${perDay}과목이에요` },
    { role: ROLES.GRADE, text: !forecast ? '공부량을 계산하고 있어요' : exam && exam.n > 1 ? `${exam.week}주차에 시험 ${exam.n}개가 겹쳐요` : forecast.peakHours ? `${forecast.peakWeek}주차가 ${forecast.peakHours}시간으로 가장 바빠요` : '아직 강의계획서가 없어요' },
  ];
  return (
    <View style={{ gap: 10, paddingHorizontal: 6 }}>
      {lines.map(({ role, text }) => (
        <View key={role.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
          <View style={{ width: 38, height: 38 }}>
            <Image source={require('../../assets/icons/star.png')} tintColor={role.color} style={s.face} />
            <Image source={require('../../assets/icons/star-face.png')} style={s.face} />
          </View>
          <View style={{ flex: 1, gap: 2 }}><Text style={[s.role, { color: role.color }]}>{role.name}</Text><Text style={s.say}>{text}</Text></View>
        </View>
      ))}
    </View>
  );
}

export const PANEL = '#1F1B33';
const s = StyleSheet.create({
  steps: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { flex: 1, height: 1, backgroundColor: '#3A3358' },
  dot: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#3A3066', alignItems: 'center', justifyContent: 'center' },
  dotText: { color: C.ink, fontSize: 12, lineHeight: 15, fontWeight: '800' },
  stepText: { color: '#CFCADF', fontSize: 14, lineHeight: 18, fontWeight: '700' },
  big: { minHeight: 52, borderRadius: 26, backgroundColor: C.main, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  bigText: { color: C.dark, fontSize: 16, lineHeight: 20, fontWeight: '700' },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, paddingHorizontal: 5 },
  moreText: { flex: 1, color: '#CFCADF', fontSize: 14, lineHeight: 18, fontWeight: '600' },
  card: { backgroundColor: PANEL, borderRadius: 24, paddingHorizontal: 20 },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50 },
  toggleText: { flex: 1, color: C.ink, fontSize: 16, lineHeight: 20, fontWeight: '700' },
  tab: { flex: 1, minHeight: 52, borderRadius: 18, backgroundColor: PANEL, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, gap: 2 },
  tabNo: { color: '#CFCADF', fontSize: 13, lineHeight: 16, fontWeight: '800' },
  tabText: { color: '#CFCADF', fontSize: 13, lineHeight: 16, fontWeight: '600' },
  face: { position: 'absolute', width: 38, height: 38 },
  role: { fontSize: 12, lineHeight: 15, fontWeight: '700' },
  say: { color: C.ink, fontSize: 15, lineHeight: 19, fontWeight: '700' },
});
