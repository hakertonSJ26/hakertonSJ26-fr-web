import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Catalog, CommitteeEvent, Decision, GenerateResult } from '../api';
import { C, DAYS, GLASS, ROLES, SKY } from '../theme';
import { Text } from '../text';
import { ErrorBox } from '../ui';
import { PLANETS, Planet, isPlanet, type PlanetRole } from './Planet';
import { BigBtn } from './PlanParts';
import { courseColors, findSection } from './TimetableGrid';
import { CENTER, HOME, usePlanetFight } from './usePlanetFight';

const STAR = require('../../assets/icons/star4.png');

/** 2단계 시작(Figma iPhone 16 - 9). 세 행성을 보여 주고 충돌을 시작한다. */
export function PlanetIntro({ onStart, disabled }: { onStart: () => void; disabled?: boolean }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 3200, easing: Easing.linear, useNativeDriver: false }));
    loop.start();
    return () => loop.stop();
  }, [t]);
  const at = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => n / 8);
  return (
    <View>
      <Text style={s.introLead}>조건에 맞춰 학업, 졸업, 워라밸 AI가{'\n'}서로 토론을 통해서 시간표를 정해요.</Text>
      <View style={s.introRow}>
        {PLANETS.map((role, i) => (
          <View key={role} style={s.introItem}>
            <Animated.View style={{ height: 70, justifyContent: 'center', transform: [{ translateY: t.interpolate({ inputRange: at, outputRange: at.map((n) => Math.sin(n * Math.PI * 2 + i * 2) * 4) }) }] }}>
              <Planet color={ROLES[role].color} size={HOME[role].r * 2} ring={role === 'GRADE'} />
            </Animated.View>
            <Text style={s.introName}>{ROLES[role].name}</Text>
          </View>
        ))}
      </View>
      <View style={{ marginHorizontal: 14 }}><BigBtn title="행성 충돌 실행" disabled={disabled} onPress={onStart} /></View>
    </View>
  );
}

/** 가운데로 갈수록 빽빽한 별가루. 볼 때마다 같은 모양이 되게 정해진 순서로 뿌린다. */
const DUST = (() => {
  let seed = 20261224;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  return Array.from({ length: 170 }, (_, i) => {
    const far = i % 9 === 0, r = far ? 90 + rand() * 170 : Math.pow(rand(), 1.7) * 125, a = rand() * Math.PI * 2;
    return { left: 260 + Math.cos(a) * r, top: 260 + Math.sin(a) * r, size: rand() < 0.25 ? 2 : 1.3, opacity: 0.45 + rand() * 0.55, blue: rand() < 0.5 };
  });
})();

type Fight = ReturnType<typeof usePlanetFight>;
type Star = { key: string; name: string; leaving: boolean };

/** 별가루, 과목 별, 행성, 충돌 효과. 표정이나 과목이 바뀔 때만 다시 그린다. */
const Arena = React.memo(function Arena({ v, faces, front, star, winner, complete, hidden }: { v: Fight['v']; faces: Fight['faces']; front: PlanetRole | null; star: Star | null; winner: PlanetRole | null; complete: boolean; hidden: boolean }) {
  const order = [...PLANETS].sort((a, b) => Number(a === front) - Number(b === front));
  const t = v.boom.t;
  return (
    <Animated.View pointerEvents="none" style={[s.arena, { transform: [{ translateX: v.shake }] }]}>
      <Animated.View aria-hidden style={[s.dust, { transform: [{ rotate: v.spin.interpolate({ inputRange: [0, 360], outputRange: ['0deg', '360deg'] }) }] }]}>
        {DUST.map((d, i) => <View key={i} style={{ position: 'absolute', left: d.left, top: d.top, width: d.size, height: d.size, borderRadius: 1, opacity: d.opacity, backgroundColor: d.blue ? '#97DCFF' : C.cream }} />)}
      </Animated.View>
      {star && !complete && !hidden ? <CourseStar key={star.key} name={star.name} leaving={star.leaving} /> : null}
      {complete ? <CompleteStar /> : null}
      {hidden ? null : order.map((role) => {
        const r = HOME[role].r;
        return (
          <Animated.View key={role} accessibilityLabel={`${ROLES[role].name}${faces[role] === 'angry' ? ' 싸우는 중' : ''}`} style={[s.planet, { transform: [{ translateX: Animated.subtract(v[role].x, 60) }, { translateY: Animated.subtract(v[role].y, r) }] }]}>
            <Animated.View style={{ transform: [{ scale: v[role].size }, { rotate: v[role].angle.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] }) }] }}>
              <Planet color={ROLES[role].color} size={r * 2} ring={role === 'GRADE'} face={faces[role]} />
            </Animated.View>
            <Text style={s.planetName}>{ROLES[role].name}</Text>
          </Animated.View>
        );
      })}
      <Animated.View aria-hidden style={[s.boom, { transform: [{ translateX: Animated.subtract(v.boom.x, 60) }, { translateY: Animated.subtract(v.boom.y, 60) }, { scale: v.boom.power }] }]}>
        <Animated.View style={[s.wave, { opacity: t.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.9, 0] }), transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1.25] }) }] }]} />
        <Animated.Image source={STAR} tintColor={C.cream} style={[s.flash, { opacity: t.interpolate({ inputRange: [0, 0.05, 0.4, 1], outputRange: [0, 1, 0, 0] }), transform: [{ rotate: '22deg' }, { scale: t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.4, 1.25, 1.25] }) }] }]} />
        {SPARKS.map(({ x, y, color }, i) => (
          <Animated.View key={i} style={[s.spark, { backgroundColor: color, opacity: t.interpolate({ inputRange: [0, 0.05, 0.6, 1], outputRange: [0, 1, 0.8, 0] }), transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [x * 14, x * 74] }) }, { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [y * 14, y * 74 + 14] }) }] }]} />
        ))}
      </Animated.View>
      {winner && star?.leaving && !complete && !hidden ? <Win key={star.key} role={winner} /> : null}
    </Animated.View>
  );
});
const SPARKS = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + (i % 2) * 0.2, far = i % 3 ? 1 : 0.65; return { x: Math.cos(a) * far, y: Math.sin(a) * far, color: [C.cream, C.gold, C.pink][i % 3] }; });

/** 지금 다투는 과목. 정해지면 아래 시간표로 떨어진다. */
function CourseStar({ name, leaving }: { name: string; leaving: boolean }) {
  const t = useRef(new Animated.Value(0)).current; // 0 → 1 등장, 1 → 2 시간표로
  useEffect(() => {
    const move = Animated.timing(t, { toValue: leaving ? 2 : 1, delay: leaving ? 750 : 0, duration: leaving ? 650 : 450, easing: leaving ? Easing.in(Easing.quad) : Easing.out(Easing.back(2)), useNativeDriver: false });
    move.start();
    return () => move.stop();
  }, [leaving, t]);
  const range = [0, 1, 2];
  return (
    <Animated.View style={[s.star, { opacity: t.interpolate({ inputRange: [0, 1, 1.7, 2], outputRange: [0, 1, 1, 0], extrapolate: 'clamp' }), transform: [{ translateY: t.interpolate({ inputRange: range, outputRange: [0, 0, 300] }) }, { scale: t.interpolate({ inputRange: range, outputRange: [0.2, 1, 0.4] }) }] }]}>
      <Image source={STAR} tintColor={C.cream} style={{ width: 54, height: 54 }} />
      <Text numberOfLines={1} style={s.starName}>{name}</Text>
    </Animated.View>
  );
}

/** Figma 12. 보라 별과 함께 "시간표 완성!"이 튀어나온다. */
function CompleteStar() {
  const t = usePop(620);
  return (
    <Animated.View style={[s.complete, { opacity: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }), transform: [{ scale: t }] }]}>
      <Image source={STAR} tintColor={C.main} style={{ position: 'absolute', width: 132, height: 132 }} />
      <Text accessibilityRole="header" style={s.completeText}>시간표 완성!</Text>
    </Animated.View>
  );
}

function usePop(duration = 280, delay = 0) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const pop = Animated.timing(t, { toValue: 1, duration, delay, easing: Easing.out(Easing.back(1.6)), useNativeDriver: false });
    pop.start();
    return () => pop.stop();
  }, [t, duration, delay]);
  return t;
}
function Win({ role }: { role: PlanetRole }) {
  const t = usePop(320, 520);
  return <Animated.View style={[s.win, { opacity: t, transform: [{ scale: t }] }]}><Text style={[s.winText, { color: ROLES[role].color }]}>{ROLES[role].name} 승리</Text></Animated.View>;
}

/** 말풍선 자리. 행성이 움직여도 읽을 수 있게 제자리에 둔다. */
const SAY: Record<PlanetRole, { left: number; top: number }> = { LIFE: { left: 238, top: 134 }, GRAD: { left: 34, top: 338 }, GRADE: { left: 206, top: 386 } };
function Bubble({ role, text, now }: { role: PlanetRole; text: string; now: boolean }) {
  const t = usePop();
  return (
    <Animated.View style={[s.bubble, SAY[role], { backgroundColor: ROLES[role].color, zIndex: now ? 2 : 1, opacity: t, transform: [{ scale: t }] }]}>
      <Text style={s.bubbleText}>{text}</Text>
    </Animated.View>
  );
}

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const HOUR = 27;
/** 칩이 좁아 4자가 넘으면 반으로 나눠 두 줄로 쓴다. */
const short = (name: string) => (name.length <= 4 ? name : `${name.slice(0, Math.ceil(name.length / 2))}\n${name.slice(Math.ceil(name.length / 2))}`);
type Claim = { sectionId: string; role: PlanetRole };

/** 아래 주간 시간표. 정해진 과목은 색 칩, 행성이 원하는 분반은 그 행성 색의 점선 칩. */
function BattleGrid({ catalog, placed, claims }: { catalog: Catalog; placed: string[]; claims: Claim[] }) {
  const solid = placed.map((id) => findSection(catalog, id)).filter((x) => x !== null);
  const wanted = claims.flatMap((c) => { const f = findSection(catalog, c.sectionId); return f ? [{ ...f, role: c.role }] : []; });
  const times = [...solid, ...wanted].flatMap((x) => x.section.times);
  const days = Math.max(5, ...times.map((t) => t.day));
  const from = Math.min(9, ...times.map((t) => Math.floor(minutes(t.start) / 60)));
  const to = Math.max(18, ...times.map((t) => Math.ceil(minutes(t.end) / 60)));
  const marks = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const colors = courseColors(catalog, placed);
  const box = (t: { start: string; end: string }) => ({ top: ((minutes(t.start) - from * 60) / 60) * HOUR + 1, height: Math.max(22, ((minutes(t.end) - minutes(t.start)) / 60) * HOUR - 2) });
  return (
    <View style={s.grid}>
      <View style={{ flexDirection: 'row', marginLeft: 24 }}>{Array.from({ length: days }, (_, i) => <Text key={i} style={s.gridDay}>{DAYS[i + 1]}</Text>)}</View>
      <View style={{ height: (to - from) * HOUR + 8 }}>
        {marks.map((h) => (
          <View key={h} style={[s.gridMark, { top: (h - from) * HOUR - 7 }]}>
            <Text style={s.gridHour}>{h}</Text>
            <View style={s.gridRule} />
          </View>
        ))}
        <View style={[StyleSheet.absoluteFill, { left: 24, flexDirection: 'row' }]}>
          {Array.from({ length: days }, (_, i) => i + 1).map((day) => (
            <View key={day} style={{ flex: 1 }}>
              {solid.flatMap(({ course, section }) => section.times.filter((t) => t.day === day).map((t, i) => (
                <Landed key={`p${section.id}${i}`} label={`${course.name} ${section.no}분반 ${DAYS[day]} ${t.start.slice(0, 5)}`} style={[s.chip, box(t), { backgroundColor: colors[course.name] }]}>
                  <Text style={[s.chipText, course.name.length > 4 && { fontSize: 10, lineHeight: 11.5 }]} numberOfLines={2}>{short(course.name)}</Text>
                </Landed>
              )))}
              {wanted.flatMap(({ section, role }) => section.times.filter((t) => t.day === day).map((t, i) => (
                <View key={`c${role}${i}`} accessibilityLabel={`${ROLES[role].name}이 원하는 ${section.no}분반 ${DAYS[day]} ${t.start.slice(0, 5)}`} style={[s.chip, s.claim, box(t), { borderColor: ROLES[role].color }]}><Text style={[s.chipText, { color: ROLES[role].color }]}>{ROLES[role].name.replace(' 행성', '')}</Text></View>
              )))}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
function Landed({ label, style, children }: { label: string; style: React.ComponentProps<typeof Animated.View>['style']; children: React.ReactNode }) {
  const t = usePop(300);
  return <Animated.View accessibilityLabel={label} style={[style, { transform: [{ scale: t }] }]}>{children}</Animated.View>;
}

/** 뽑힌 분반을 원한 쪽이 이긴다. 둘 다 원했거나 둘 다 아니면 승자가 없다. */
const winnerOf = (d?: Decision): PlanetRole | null => (!d || d.lifePick === d.gradePick ? null : d.chosen === d.lifePick ? 'LIFE' : d.chosen === d.gradePick ? 'GRADE' : null);

type Props = {
  catalog: Catalog; shown: CommitteeEvent[]; decisions: Decision[]; running: boolean; error: string | null; ai: boolean; restarted: boolean; skipping: boolean;
  topics: { count: number; final: boolean }; result: GenerateResult | null; demo: boolean;
  onSkip: () => void; onClose: () => void; onNext: () => void; onRetry: () => void;
};

/**
 * 행성 충돌(Figma iPhone 16 - 10·11·12·18). 서버의 토론을 과목마다 세 행성의 싸움으로 보여 준다.
 * 워라밸과 학점이 서로 다른 분반을 원할 때만 싸우고, 실제로 뽑힌 분반을 원한 행성이 이긴다.
 */
export function GalaxyBattle({ catalog, shown, decisions, running, error, ai, restarted, skipping, topics, result, demo, onSkip, onClose, onNext, onRetry }: Props) {
  const inset = useSafeAreaInsets();
  const { v, faces, front, fight, nudge, knockout, calm, celebrate, reset } = usePlanetFight(true);
  const [ended, setEnded] = useState<'star' | 'card' | null>(null);

  const from = shown.reduce((at, e, i) => (e.type === 'topic' ? i : at), -1);
  const topic = from >= 0 && shown[from].type === 'topic' ? shown[from] : null;
  const round = from >= 0 ? shown.slice(from + 1) : [];
  const decision = topic ? decisions.find((d) => d.courseId === topic.courseId) : undefined;
  const split = !!decision && decision.lifePick !== decision.gradePick;
  const place = round.find((e) => e.type === 'place');
  const winner = place ? winnerOf(decision) : null;
  const done = shown.some((e) => e.type === 'done') && !!result?.plans.length;
  const blocked = shown.find((e) => e.type === 'blocked');
  const placed = shown.flatMap((e) => (e.type === 'place' ? [e.section.sectionId] : []));
  const plan = done ? result!.plans[0] : null;
  const card = ended === 'card' && plan;

  // 새 발언이 보일 때마다 행성을 움직인다.
  const count = shown.length;
  useEffect(() => {
    if (!count) { setEnded(null); reset(); return; }
    const last = shown[count - 1];
    if (last.type === 'done') { setEnded('star'); celebrate(); const t = setTimeout(() => setEnded('card'), 2600); return () => clearTimeout(t); }
    if (last.type === 'place') { if (winner) knockout(winner, winner === 'LIFE' ? 'GRADE' : 'LIFE'); else calm(); return; }
    if (last.type !== 'speech' || !isPlanet(last.role)) { calm(); return; }
    const other = last.role === 'LIFE' ? 'GRADE' : 'LIFE';
    // 상대가 이미 말했고 원하는 분반이 다르면 싸운다. 아니면 과목 별을 밀며 의견만 낸다.
    if (split && last.role !== 'GRAD' && round.some((e) => e.type === 'speech' && e.role === other)) fight(last.role, other, 2);
    else nudge(last.role);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  // AI 답을 기다리는 동안에는 몸을 푼다.
  const waiting = running && !count;
  useEffect(() => {
    if (!waiting) return;
    let i = 0;
    const timer = setInterval(() => { nudge(PLANETS[i % 3], PLANETS[(i + 1) % 3]); i++; }, 1900);
    return () => clearInterval(timer);
  }, [waiting, nudge]);

  const said = useMemo(() => {
    const out: Partial<Record<PlanetRole, string>> = {};
    for (const e of round) if (e.type === 'speech' && isPlanet(e.role)) out[e.role] = e.text;
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, from]);
  const speaker = [...round].reverse().find((e) => e.type === 'speech');
  // 의견을 낸 행성이 원하는 시간을 점선으로 띄운다.
  const claims: Claim[] = place || !decision || done ? [] : [
    ...(said.LIFE ? [{ sectionId: decision.lifePick, role: 'LIFE' as const }] : []),
    ...(said.GRADE && (split || !said.LIFE) ? [{ sectionId: decision.gradePick, role: 'GRADE' as const }] : []),
  ];
  const no = shown.filter((e) => e.type === 'topic').length;
  const progress = done ? '' : topic ? `${topics.final ? `${no}/${topics.count}` : `${no}번째`} ${topic.name}` : running ? (ai && !restarted ? 'AI가 토론을 준비하고 있어요. 1분쯤 걸려요' : '세 행성이 모이고 있어요') : '';
  const star = useMemo(() => (topic ? { key: topic.courseId, name: topic.name, leaving: !!place } : null), [topic?.courseId, topic?.name, !!place]); // eslint-disable-line react-hooks/exhaustive-deps
  const failed = plan?.checks.filter((c) => !c.ok) ?? [];

  return (
    <Modal animationType="fade" onRequestClose={onClose}>
      <View style={[{ flex: 1, overflow: 'hidden' }, SKY]}>
        <ScrollView contentContainerStyle={{ alignItems: 'center', paddingBottom: Math.max(34, inset.bottom + 16) }}>
          <View style={[s.scene, { marginTop: Math.max(0, inset.top - 47) }]}>
            <Arena v={v} faces={faces} front={front} star={star} winner={winner} complete={ended === 'star'} hidden={!!card || !!blocked} />
            <Pressable accessibilityRole="button" accessibilityLabel="행성 충돌 닫기" hitSlop={12} onPress={onClose} style={s.back}><Text style={s.title}>{'<'} 행성 충돌</Text></Pressable>
            {running && count ? <Pressable accessibilityRole="button" accessibilityLabel="토론 건너뛰기" accessibilityState={{ disabled: skipping }} disabled={skipping} hitSlop={10} onPress={onSkip} style={s.skip}><Text style={s.skipText}>{skipping ? '기다리는 중' : '건너뛰기'}</Text></Pressable> : null}
            <Text style={s.progress}>{progress}</Text>
            <View accessibilityLiveRegion="polite" pointerEvents="none" style={StyleSheet.absoluteFill}>
              {done || place || blocked ? null : PLANETS.map((role) => (said[role] ? <Bubble key={`${from}${role}${said[role]}`} role={role} text={said[role]} now={speaker?.type === 'speech' && speaker.role === role} /> : null))}
            </View>
            <View style={s.notes}>
              <ErrorBox message={error} />
              {blocked?.type === 'blocked' ? <ErrorBox message={`조건에 맞는 시간표가 없어요.\n${blocked.reasons.join('\n')}`} /> : null}
              {restarted && running && no <= 1 ? <Text style={s.note}>AI 토론이 멈춰서 정해진 방식으로 다시 진행해요.</Text> : null}
            </View>
            {card ? <Summary plan={card} text={`${card.forecast.peakHours > 0 ? `가장 바쁜 주는 ${card.forecast.peakWeek}주차, ${card.forecast.peakHours}시간이에요.` : '강의계획서를 읽으면 바쁜 주를 알려 드려요.'}${failed.length ? `\n${failed.map((c) => c.name).join(', ')}은 지키지 못했어요.` : ''}${demo ? ' (예시 데이터)' : ''}`} /> : null}
          </View>
          <View style={s.body}>
            <BattleGrid catalog={catalog} placed={plan ? plan.sections.map((x) => x.sectionId) : placed} claims={claims} />
            {card ? <View style={{ gap: 4, marginTop: 16 }}><BigBtn title="바쁜 주 미리 보기" onPress={onNext} /><Pressable accessibilityRole="button" onPress={onClose} style={s.link}><Text style={s.linkText}>다른 안과 비교하기</Text></Pressable></View> : null}
            {!running && !done ? <View style={{ marginTop: 16 }}><BigBtn title={blocked ? '조건 다시 고르기' : '다시 실행'} onPress={blocked ? onClose : onRetry} /></View> : null}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Figma 18. */
function Summary({ plan, text }: { plan: GenerateResult['plans'][number]; text: string }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(t, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [t]);
  return (
    <Animated.View style={[s.result, { opacity: t.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }]}>
      <Text accessibilityRole="header" style={s.resultTitle}>{plan.credits}학점 시간표 완성</Text>
      <Text style={s.resultText}>{text}</Text>
      {(['GRAD', 'LIFE', 'GRADE'] as const).map((role) => {
        const score = Math.round(role === 'GRAD' ? plan.grad : role === 'LIFE' ? plan.life : plan.grade);
        return (
          <View key={role} accessibilityLabel={`${ROLES[role].name} ${score}점`} style={s.bar}>
            <Text style={s.barName}>{ROLES[role].name}</Text>
            <View style={s.track}><Animated.View style={{ width: t.interpolate({ inputRange: [0, 1], outputRange: ['0%', `${Math.max(0, Math.min(100, score))}%`] }), height: '100%', borderRadius: 6, backgroundColor: ROLES[role].color }} /></View>
            <Text style={s.barValue}>{score}</Text>
          </View>
        );
      })}
    </Animated.View>
  );
}

const glow = { textShadowColor: 'rgba(13,11,24,0.9)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 0 } } as const;
const s = StyleSheet.create({
  introLead: { color: C.ink, fontSize: 18.5, lineHeight: 27.5, fontWeight: '800', paddingHorizontal: 15 },
  introRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 50, marginBottom: 52, paddingHorizontal: 13 },
  introItem: { alignItems: 'center', width: 90, gap: 13 },
  introName: { color: C.ink, fontSize: 13, lineHeight: 16, fontWeight: '600' },

  scene: { width: 393, height: 503 },
  arena: { position: 'absolute', left: 0, top: 0, width: 393, height: 503 },
  dust: { position: 'absolute', left: CENTER.x - 260, top: CENTER.y - 260, width: 520, height: 520 },
  planet: { position: 'absolute', left: 0, top: 0, width: 120, alignItems: 'center', gap: 9 },
  planetName: { color: '#ADB5BD', fontSize: 12, lineHeight: 15, fontWeight: '600', ...glow },
  star: { position: 'absolute', left: CENTER.x - 75, top: CENTER.y - 27, width: 150, alignItems: 'center', gap: 5 },
  starName: { color: C.ink, fontSize: 13, lineHeight: 16, fontWeight: '700', ...glow },
  complete: { position: 'absolute', left: CENTER.x - 100, top: CENTER.y - 66, width: 200, height: 132, alignItems: 'center', justifyContent: 'center' },
  completeText: { color: C.gold, fontSize: 25, lineHeight: 32, fontWeight: '800' },
  boom: { position: 'absolute', left: 0, top: 0, width: 120, height: 120, alignItems: 'center', justifyContent: 'center' },
  wave: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: C.cream },
  flash: { position: 'absolute', width: 96, height: 96 },
  spark: { position: 'absolute', width: 5, height: 5, borderRadius: 3 },
  win: { position: 'absolute', left: 0, right: 0, top: 398, alignItems: 'center' },
  winText: { fontSize: 25, lineHeight: 32, fontWeight: '900', ...glow },
  back: { position: 'absolute', left: 26, top: 88 },
  title: { color: C.ink, fontSize: 23, lineHeight: 30, fontWeight: '800' },
  skip: { position: 'absolute', right: 33, top: 92, minWidth: 63, minHeight: 25, borderRadius: 13, backgroundColor: C.cream, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  skipText: { color: C.dark, fontSize: 12, lineHeight: 15, fontWeight: '600' },
  progress: { position: 'absolute', left: 49, top: 126, width: 112, color: C.ink, fontSize: 13, lineHeight: 17, fontWeight: '600', ...glow },
  bubble: { position: 'absolute', width: 146, borderRadius: 12, borderTopLeftRadius: 4, paddingVertical: 7, paddingHorizontal: 9, transformOrigin: 'top left' },
  bubbleText: { color: C.dark, fontSize: 11.5, lineHeight: 15.5, fontWeight: '600' },
  notes: { position: 'absolute', left: 26, right: 26, bottom: 12, gap: 8 },
  note: { color: C.sub, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  body: { width: 393, paddingHorizontal: 26 },

  result: { position: 'absolute', left: 26, right: 26, bottom: 16, minHeight: 198, borderRadius: 29, backgroundColor: 'rgba(92,85,125,0.72)', ...GLASS, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 16 },
  resultTitle: { color: C.ink, fontSize: 19, lineHeight: 25, fontWeight: '800' },
  resultText: { color: C.ink, fontSize: 13, lineHeight: 18, fontWeight: '500', marginTop: 6, marginBottom: 14 },
  bar: { flexDirection: 'row', alignItems: 'center', minHeight: 26 },
  barName: { width: 63, color: C.ink, fontSize: 12.5, lineHeight: 16, fontWeight: '700' },
  track: { flex: 1, height: 11, borderRadius: 6, backgroundColor: C.dark, overflow: 'hidden' },
  barValue: { width: 34, textAlign: 'right', color: C.ink, fontSize: 13, lineHeight: 17, fontWeight: '700' },

  grid: { borderRadius: 29, backgroundColor: C.card, ...GLASS, paddingLeft: 8, paddingRight: 17, paddingTop: 9, paddingBottom: 14 },
  gridDay: { flex: 1, textAlign: 'center', color: '#ADB5BD', fontSize: 11, lineHeight: 15, fontWeight: '600', marginBottom: 5 },
  gridMark: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center' },
  gridHour: { width: 20, textAlign: 'center', color: '#ADB5BD', fontSize: 10, lineHeight: 14, fontWeight: '500' },
  gridRule: { flex: 1, height: 1, marginLeft: 4, backgroundColor: 'rgba(173,181,189,0.75)' },
  chip: { position: 'absolute', left: 1, right: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', paddingHorizontal: 2 },
  claim: { borderWidth: 2, borderStyle: 'dashed' },
  chipText: { color: C.dark, fontSize: 11.5, lineHeight: 14, fontWeight: '700', textAlign: 'center' },
  link: { minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  linkText: { color: C.sub, fontSize: 13, lineHeight: 17, fontWeight: '600', textDecorationLine: 'underline' },
});
