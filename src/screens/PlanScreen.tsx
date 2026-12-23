import Slider from '@react-native-community/slider';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { Api, planTerm, type Catalog, type Forecast, type Future, type GenerateResult, type Graduation, type Mode, type Profile, type ReadStates, type Semester, type SwapResult, type SyllabusStatuses, type Weights } from '../api';
import { CommitteeLog, useCommittee } from '../components/Committee';
import { Constellation } from '../components/Constellation';
import { GalaxyBattle, PlanetIntro } from '../components/Galaxy';
import { LoadChart } from '../components/LoadChart';
import { BigBtn, ConditionToggles, More, Opinions, PlanTabs, Steps, headline, planLabel, type Known, type PlanStep } from '../components/PlanParts';
import { SectionSheet } from '../components/SectionSheet';
import { SemesterSim } from '../components/SemesterSim';
import { TimetableGrid, courseColors, findSection } from '../components/TimetableGrid';
import { UploadSheet, type UploadKind } from '../components/UploadSheet';
import { C, DAYS, KIND_NAME, PANEL, ROLES, isTime, toDate } from '../theme';
import { Btn, Card, Chip, ErrorBox, Field, H, Loading, Page, Row, Stepper, Sub, T, Tag, Toggle } from '../ui';
import { Text } from '../text';

const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
const toggle = <V,>(list: V[], v: V) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

type Props = { version: number; mode: Mode | null; collecting: boolean; onChanged: () => void; onConfirmed: () => void };

/** 학기를 바꾸면 화면을 새로 연다. 학기마다 강좌와 시간표가 다르다. */
export function PlanScreen(props: Props) {
  const [term, setTerm] = useState(planTerm.get());
  const [terms, setTerms] = useState<string[]>([]);
  const pick = useCallback((next: string | null) => { planTerm.set(next); setTerm(next); }, []);
  useEffect(() => {
    let live = true;
    // 옛 서버는 학기를 고를 수 없다. 그때는 고르는 칸을 숨긴다.
    Api.planTerms().then((x) => {
      if (!live) return;
      const names = x.map((s) => s.name);
      setTerms(names);
      const now = planTerm.get();
      if (now && !names.slice(1).includes(now)) pick(null);
    }, () => undefined);
    return () => { live = false; };
  }, [props.version, pick]);
  const picker = terms.length > 1 ? (
    <View accessibilityRole="radiogroup" accessibilityLabel="계획할 학기" style={s.terms}>
      {terms.map((name, i) => {
        const on = i === 0 ? !term : term === name;
        return <Pressable key={name} accessibilityRole="radio" accessibilityLabel={`${name}학기`} accessibilityState={{ checked: on }} onPress={() => { if (!on) pick(i === 0 ? null : name); }} style={[s.term, on && { backgroundColor: C.main }]}><Text style={[s.termText, on && { color: C.white, fontWeight: '700' }]}>{name}학기</Text></Pressable>;
      })}
    </View>
  ) : null;
  return <Plan key={term ?? 'now'} {...props} ahead={!!term} picker={picker} />;
}

function Plan({ version, mode, collecting, onChanged, onConfirmed, ahead, picker }: Props & { ahead: boolean; picker: React.ReactNode }) {
  const [step, setStep] = useState<PlanStep>('조건');
  const [known, setKnown] = useState<Known | null>(null); // 스위치를 꺼도 다시 켤 수 있게 원래 값을 기억한다
  const local = useRef<Profile | null>(null);
  const [panel, setPanel] = useState<'요건' | null>(null);
  const [more, setMore] = useState(false);
  const [forecast, setForecast] = useState<{ key: string; data: Forecast } | null>(null);
  // 바쁜 주는 화면 전체를 쓴다. 하단 탭은 App 이 숨긴다.
  useEffect(() => { setMore(false); }, [step]);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [grad, setGrad] = useState<Graduation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [ids, setIds] = useState<string[]>([]);
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const [pinned, setPinned] = useState<string[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const [upload, setUpload] = useState<{ kind: UploadKind; sectionId?: string } | null>(null);
  const [school, setSchool] = useState<SyllabusStatuses>({});
  const [reading, setReading] = useState<ReadStates>({}); // 시간표에 넣은 분반의 강의계획서를 서버가 읽는 상태
  const [stale, setStale] = useState(false); // 토론 뒤에 우선순위를 바꿨다
  const [intro, setIntro] = useState(false); // 2단계 시작: 행성 충돌 실행을 기다린다
  const [galaxy, setGalaxy] = useState(false); // 은하 시간표 대결 화면
  const rerun = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const demo = mode?.mode === 'DEMO';
  // 다른 단계로 가면 예약해 둔 다시 토론은 취소한다.
  useEffect(() => () => clearTimeout(rerun.current), [step]);

  const load = useCallback(async () => {
    try {
      const [c, p, g, cur] = await Promise.all([Api.planCatalog(), Api.profile(), Api.graduation(), Api.planCurrent()]);
      setCatalog(c);
      // 처음에는 지난 시간표로 추론한 조건을 채운다. 그 뒤로는 화면에서 고른 조건을 지킨다.
      const mine = local.current;
      const next = mine ? { ...p, avoidBefore: mine.avoidBefore, freeDays: mine.freeDays, busyBlocks: mine.busyBlocks, targetCredits: mine.targetCredits, maxConsecutive: mine.maxConsecutive } : await Api.inferred().then((x) => x.profile, () => p);
      local.current = next;
      setProfile(next);
      setKnown((k) => k ?? { avoidBefore: next.avoidBefore.slice(0, 5) > '00:00' ? next.avoidBefore : '10:00', freeDays: next.freeDays.length ? next.freeDays : [5], busyBlocks: next.busyBlocks });
      setGrad(g);
      const now = cur.sections.map((x) => x.sectionId);
      setConfirmed(now);
      // 개설 강좌가 바뀌면 없어진 분반은 버린다.
      const alive = (list: string[]) => list.filter((id) => findSection(c, id));
      setIds((x) => (alive(x).length ? alive(x) : now));
      setPinned(alive);
      setResult((r) => (r?.plans.every((p) => p.sections.every((x) => findSection(c, x.sectionId))) ? r : null));
      setError(null);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load, version]);
  // 학교 강의계획서 상태는 화면을 열 때 한 번만 받는다. 표시용이라 실패해도 화면은 그대로 쓴다.
  useEffect(() => { Api.syllabusStatus().then((x) => setSchool((now) => ({ ...x.items, ...now })), () => undefined); }, []);

  const committee = useCommittee((r) => {
    setResult(r);
    if (r.plans[0]) setIds(r.plans[0].sections.map((x) => x.sectionId));
  });

  /** 바꾼 순서대로 저장되도록 앞선 저장이 끝난 뒤에 보낸다. */
  const update = (patch: Partial<Profile>, refreshGrad = false) => {
    if (!profile) return;
    const next = { ...(local.current ?? profile), ...patch };
    local.current = next;
    setProfile(next);
    setKnown((k) => k && {
      avoidBefore: next.avoidBefore.slice(0, 5) > '00:00' ? next.avoidBefore : k.avoidBefore,
      freeDays: [...new Set([...k.freeDays, ...next.freeDays])].sort(),
      busyBlocks: [...k.busyBlocks, ...next.busyBlocks.filter((b) => !k.busyBlocks.some((x) => x.label === b.label && x.day === b.day && x.start === b.start && x.end === b.end))],
    });
    saving.current = saving.current.then(() => ('completedCourses' in patch || 'otherCredits' in patch ? Api.saveProfile(next) : Api.savePreferences(next))).then(async () => { if (refreshGrad) setGrad(await Api.graduation()); setError(null); }).catch((e: Error) => setError(e.message));
  };
  /** show 면 은하 시간표 대결 화면을 연다. 시연에서 슬라이더로 다시 토론할 때는 열지 않는다. */
  const debate = (p = profile, pins = pinned, out = excluded, show = true) => {
    if (!p) return;
    clearTimeout(rerun.current);
    setIntro(false);
    if (show) setGalaxy(true);
    setStale(false);
    setResult(null);
    setStep('시간표');
    void committee.start(p, pins, out);
  };

  // 직접 바꾼 시간표도 학점 AI가 말할 수 있게 공부량을 다시 계산한다.
  const idsKey = ids.join();
  useEffect(() => {
    if (!idsKey || step !== '시간표') return;
    let live = true;
    Api.semester(idsKey.split(',')).then((d) => { if (live) setForecast({ key: idsKey, data: d.forecast }); }, () => undefined);
    return () => { live = false; };
  }, [idsKey, step, catalog]);

  // 시간표에 넣은 분반의 강의계획서를 서버가 읽게 하고, 새로 읽은 것이 생기면 화면을 다시 불러온다.
  const latest = useRef(catalog);
  latest.current = catalog;
  const ready = !!catalog;
  useEffect(() => {
    if (!idsKey || !ready || !mode || demo || committee.running) return;
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const told = new Set<string>();
    const ask = () => Api.readSyllabi(idsKey.split(',')).then(({ items }) => {
      if (!live) return;
      setReading(items);
      const fresh = Object.keys(items).filter((id) => items[id] === 'DONE' && !told.has(id) && latest.current && !findSection(latest.current, id)?.section.items.length);
      fresh.forEach((id) => told.add(id));
      if (fresh.length) onChanged();
      if (Object.values(items).includes('READING')) timer = setTimeout(ask, 4000);
    }, () => undefined); // 옛 서버이거나 잠깐 끊겼으면 지금 있는 것만 보여 준다
    void ask();
    return () => { live = false; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, ready, !mode, demo, committee.running]);

  // 한 과목은 한 분반만 고정할 수 있으므로, 같은 과목의 다른 고정은 함께 푼다.
  const pinsWithout = (sectionId: string) => {
    const course = catalog && findSection(catalog, sectionId)?.course;
    return pinned.filter((id) => !course?.sections.some((x) => x.id === id));
  };

  if (!catalog || !profile || !grad || !known) return error ? <View style={{ gap: 12 }}><ErrorBox message={error} /><Btn title="다시 불러오기" onPress={() => void load()} /></View> : <Loading label="수강 정보를 불러오는 중" />;

  const placed = committee.shown.flatMap((e) => (e.type === 'place' ? [e.section.sectionId] : []));
  const gridIds = committee.running ? placed : ids;
  const setWeight = (key: keyof Weights, v: number) => {
    const weights = { ...profile.weights, [key]: Math.round(v) };
    update({ weights });
    clearTimeout(rerun.current);
    // 실제 모드는 토론 한 번마다 AI 비용이 들어 버튼을 눌러야 다시 한다. 시연은 손을 멈춘 뒤 한 번만 다시 한다.
    if (demo) rerun.current = setTimeout(() => debate({ ...profile, weights }, pinned, excluded, false), 1200);
    else setStale(true);
  };

  /** iOS 는 창이 닫히는 중에 새 창을 띄우지 못해 잠깐 기다린다. */
  const openUpload = (kind: UploadKind) => { setPanel(null); setTimeout(() => setUpload({ kind }), 400); };
  const plans = result?.plans ?? [];
  // 들은 과목을 모르면 필수 과목이 모두 '꼭 들을 과목'으로 나온다. 1학년은 다 가져온 뒤에도 비어 있을 수 있다.
  const unknown = !profile.completedCourses.length && !profile.otherCredits && (collecting || profile.year >= 2);
  const unknownText = collecting ? '들은 과목을 확인하는 중이에요' : '들은 과목을 가져오지 못했어요';
  const term = termName(catalog, ahead);
  const chosen = plans.findIndex((p) => same(ids, p.sections.map((x) => x.sectionId)));
  // 1단계는 조건을 저장하고 2단계 시작 화면으로 간다. 대결은 "행성 충돌 실행"으로 시작한다.
  const start = () => { saving.current = saving.current.then(() => Api.savePreferences(profile)).then(() => undefined, (e: Error) => setError(e.message)); setIntro(true); setStep('시간표'); };

  return (
    <View style={{ marginHorizontal: 12 }}>
      <View style={{ gap: 32, marginBottom: 40 }}>
        <Text accessibilityRole="header" style={s.title}>수강 계획</Text>
        {step === '조건' ? picker : null}
        <Steps now={step} open={ids.length > 0 && !committee.running} onGo={setStep} />
      </View>
      <ErrorBox message={error} />
      {step === '조건' ? (
        <View style={{ gap: 16 }}>
          <Row style={{ justifyContent: 'space-between', paddingHorizontal: 15 }}>
            <Text style={[s.lead, { flex: 1 }]}>이 조건으로 찾아볼게요.</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="졸업요건 보기" hitSlop={8} onPress={() => setPanel('요건')} style={s.pillBtn}><Text style={s.pillBtnText}>졸업요건</Text></Pressable>
          </Row>
          <Pressable accessibilityRole="button" accessibilityLabel="졸업요건과 꼭 들을 과목 보기" onPress={() => setPanel('요건')} style={s.must}>
            <Text style={s.mustLabel}>{grad.groups.length ? `${term}에 꼭 들을 과목` : '졸업요건'}</Text>
            <Row style={{ flexWrap: 'wrap' }}>
              {unknown && grad.groups.length ? <View style={s.course}><Text style={s.courseText}>{unknownText}</Text></View> : null}
              {unknown ? null : grad.must.map((m) => <View key={m.courseId} style={s.course}><Text style={s.courseText}>{m.name}</Text></View>)}
              {(unknown && grad.groups.length) || grad.must.length ? null : <View style={s.course}><Text style={s.courseText}>{grad.groups.length ? '꼭 들을 과목이 없어요' : '아직 가져온 졸업요건이 없어요'}</Text></View>}
            </Row>
            {!unknown && grad.notOpen?.length ? <Text style={s.mustLabel}>{notOpenText(catalog)}: {grad.notOpen.join(', ')}</Text> : null}
          </Pressable>
          <ConditionToggles known={known} profile={profile} onChange={update} />
          <More title={`조건 더 보기 · ${profile.targetCredits}학점, 연강 ${profile.maxConsecutive}개까지`} open={more} onPress={() => setMore(!more)} />
          {more ? <Conditions catalog={catalog} profile={profile} onChange={update} /> : null}
          <View style={{ marginTop: more ? 0 : 72 }}><BigBtn title={committee.running && !demo ? '시간표를 찾는 중이에요' : '시간표 찾기'} disabled={committee.running && !demo} onPress={start} /></View>
        </View>
      ) : null}
      {step === '시간표' && (intro || (!result && !committee.running && !committee.shown.length && !committee.error)) ? <PlanetIntro disabled={committee.running} onStart={() => debate()} /> : null}
      {step === '시간표' && !(intro || (!result && !committee.running && !committee.shown.length && !committee.error)) ? (
        <View style={{ gap: 12 }}>
          <Text style={[s.lead, { paddingHorizontal: 15 }]}>{committee.running ? '세 행성이 시간표를 짜고 있어요' : ids.length ? headline(catalog, ids) : '아직 만든 시간표가 없어요'}</Text>
          {!committee.running && plans.length ? <PlanTabs labels={plans.map((_, i) => planLabel(catalog, plans, i))} on={chosen} onPick={(i) => setIds(plans[i].sections.map((x) => x.sectionId))} /> : null}
          {gridIds.length ? <View style={s.grid}><TimetableGrid catalog={catalog} ids={gridIds} pinned={pinned} busy={profile.busyBlocks} free={!committee.running} onPress={committee.running ? undefined : setOpen} /></View> : null}
          {committee.running || committee.error || (committee.shown.length && !result) ? <Card><CommitteeLog {...committee} onSkip={committee.skip} /></Card> : null}
          {!committee.running && ids.length ? <Opinions catalog={catalog} ids={ids} grad={grad} forecast={plans[chosen]?.forecast ?? (forecast?.key === idsKey ? forecast.data : null)} /> : null}
          {!committee.running && ids.length ? <View style={{ marginTop: 4 }}><BigBtn title="바쁜 주 미리 보기" onPress={() => setStep('바쁜 주')} /></View> : null}
          {!committee.running && !ids.length ? <BigBtn title="조건 다시 고르기" onPress={() => setStep('조건')} /> : null}
          {committee.running ? null : <More title={pinned.length || excluded.length ? `우선순위 바꾸기 · 고정 ${pinned.length}개, 뺀 과목 ${excluded.length}개` : '우선순위 바꾸고 다시 찾기'} open={more} onPress={() => setMore(!more)} />}
          {more && !committee.running ? <>
          <Card>
            <H>위원회 우선순위</H>
            {(['grad', 'life', 'grade'] as const).map((key) => {
              const role = ROLES[key === 'grad' ? 'GRAD' : key === 'life' ? 'LIFE' : 'GRADE'];
              return (
                <Row key={key}>
                  <T style={{ width: 104, color: role.color, fontWeight: '700' }}>{role.face} {role.name}</T>
                  <Slider accessibilityLabel={`${role.name} 비중`} style={{ flex: 1, height: 44 }} minimumValue={0} maximumValue={100} step={10} value={profile.weights[key]} minimumTrackTintColor={role.color} maximumTrackTintColor={C.line} thumbTintColor={role.color} onSlidingComplete={(v) => { if (Math.round(v) !== profile.weights[key]) setWeight(key, v); }} />
                  <T style={{ width: 34, textAlign: 'right' }}>{profile.weights[key]}</T>
                </Row>
              );
            })}
            {stale && !committee.running ? <><Sub>우선순위를 바꿨어요. 버튼을 누르면 새로 토론해요.</Sub><Btn title="바뀐 우선순위로 다시 토론" onPress={() => debate()} /></> : null}
          </Card>
          {plans[chosen] ? <Card>
            <Row style={{ flexWrap: 'wrap' }}>{plans[chosen].checks.map((c) => <Tag key={c.name} title={`${c.ok ? '✓' : '✕'} ${c.name}`} bg={c.ok ? C.callSoft : C.dangerSoft} fg={c.ok ? C.call : C.danger} />)}</Row>
            {plans[chosen].reasons.map((r) => <T key={r}>{r}</T>)}
            <Sub>졸업 {plans[chosen].grad} · 워라밸 {plans[chosen].life} · 학점 {plans[chosen].grade}점</Sub>
          </Card> : null}
          {pinned.length || excluded.length ? (
            <Card>
              {pinned.length ? <T>고정: {pinned.map((id) => { const f = findSection(catalog, id); return f ? `${f.course.name} ${f.section.no}분반` : id; }).join(', ')}</T> : null}
              {excluded.length ? <T>뺀 과목: {excluded.map((id) => catalog.courses.find((c) => c.id === id)?.name ?? id).join(', ')}</T> : null}
              <Row style={{ flexWrap: 'wrap' }}>
                <Btn title="나머지 다시 채우기" disabled={committee.running} onPress={() => debate()} />
                <Btn title="고정·제외 모두 풀기" tone="soft" disabled={committee.running} onPress={() => { setPinned([]); setExcluded([]); }} />
              </Row>
            </Card>
          ) : null}
          <Btn title="다시 토론하기" tone="soft" onPress={() => debate()} />
          </> : null}
        </View>
      ) : null}
      {step === '바쁜 주' ? (
        <ForecastView catalog={catalog} school={school} reading={reading} ids={ids} result={result} confirmed={same(ids, confirmed)} onIds={setIds} onOpen={setOpen}
          onConfirm={async () => { await Api.confirm(ids); setConfirmed(ids); if (ahead) return; setStep('조건'); onChanged(); onConfirmed(); }}
          onUpload={(sectionId) => setUpload({ kind: 'syllabus', sectionId })} />
      ) : null}
      {open ? (
        <SectionSheet key={open} catalog={catalog} sectionId={open} school={school} reading={reading[open]} pinned={pinned.includes(open)} onClose={() => setOpen(null)}
          onPin={() => { setPinned(pinned.includes(open) ? pinsWithout(open) : [...pinsWithout(open), open]); setOpen(null); }}
          onExclude={() => { const f = findSection(catalog, open); if (f) setExcluded([...excluded, f.course.id]); setPinned(pinsWithout(open)); setIds(ids.filter((x) => x !== open)); setOpen(null); }}
          onReplace={(to) => { setIds(ids.map((x) => (x === open ? to : x))); setPinned([...pinsWithout(open), to]); setOpen(null); }}
          // iOS 는 시트가 닫히는 중에 새 시트를 띄우지 못해 잠깐 기다린다.
          onUpload={() => { const sectionId = open; setOpen(null); setTimeout(() => setUpload({ kind: 'syllabus', sectionId }), 400); }}
          onSyllabusSaved={() => { setOpen(null); onChanged(); }} />
      ) : null}
      {panel ? <Page title="졸업요건" onBack={() => setPanel(null)}><Requirements term={term} catalog={catalog} grad={grad} profile={profile} unknown={unknown ? unknownText : null} canUpload={unknown && !collecting} onToggle={(id) => update({ completedCourses: toggle(profile.completedCourses, id) }, true)} onNext={() => setPanel(null)} onUpload={() => openUpload('transcript')} /></Page> : null}
      {galaxy ? <GalaxyBattle catalog={catalog} {...committee} result={result} demo={demo} onSkip={committee.skip} onClose={() => setGalaxy(false)} onRetry={() => debate()} onNext={() => { setGalaxy(false); setStep('바쁜 주'); }} /> : null}
      {upload ? <UploadSheet {...upload} catalog={catalog} demo={demo} school={school} onSchoolStatus={(id, status) => setSchool((x) => ({ ...x, [id]: status }))} onClose={() => setUpload(null)} onSaved={() => { setUpload(null); onChanged(); }} /> : null}
    </View>
  );
}

/** 방학에는 다음 학기를 계획한다. */
const termName = (c: Catalog, ahead: boolean) => ahead ? `${c.semester.name}학기` : `${toDate(new Date()) < c.semester.firstMonday ? '다음' : '이번'} 학기(${c.semester.name})`;
const notOpenText = (_c: Catalog) => '남은 필수 중 안 열리는 과목';

function Requirements({ term, catalog, grad, profile, unknown, canUpload, onToggle, onNext, onUpload }: { term: string; catalog: Catalog; grad: Graduation; profile: Profile; unknown: string | null; canUpload: boolean; onToggle: (id: string) => void; onNext: () => void; onUpload: () => void }) {
  const [editing, setEditing] = useState(false);
  const [more, setMore] = useState(false);
  // 이수 내역은 로그인할 때 학교에서 가져온다. 가져오지 못했을 때만 직접 올리게 한다.
  const uploads = canUpload ? <Btn title="이수 내역 올리기" tone="soft" onPress={onUpload} /> : null;
  if (!grad.groups.length) {
    return (
      <>
        <Card>
          <H>아직 졸업요건이 없어요</H>
          <T>학교에서 학과와 입학년도에 맞는 졸업요건을 찾지 못했어요. 없어도 시간표는 만들 수 있어요.</T>
          {uploads}
        </Card>
        <Btn title="요건 없이 조건 고르기" tone="soft" onPress={onNext} />
      </>
    );
  }
  const finder = (
    <>
      <Btn title={editing ? '이수 과목 닫기' : '이수한 과목 고치기'} tone="soft" onPress={() => setEditing(!editing)} />
      {editing ? (
        <Finder label="과목 이름으로 찾기" items={catalog.courses} name={(c) => c.name} chosen={(c) => profile.completedCourses.includes(c.id)}
          chip={(c) => <Chip key={c.id} title={c.name} on={profile.completedCourses.includes(c.id)} color={C.main} onPress={() => onToggle(c.id)} />} />
      ) : null}
    </>
  );
  if (unknown) {
    return (
      <>
        <Card>
          <H>{unknown}</H>
          <T>{canUpload ? '로그아웃했다가 다시 로그인하면 학교에서 다시 가져와요. 그래도 안 되면 이수 내역을 올려 주세요.' : '들은 과목을 알아야 남은 학점과 꼭 들을 과목을 보여 드릴 수 있어요.'}</T>
          {finder}
          {uploads}
        </Card>
        <Btn title="조건 고르러 가기" onPress={onNext} />
      </>
    );
  }
  return (
    <>
      <Card>
        <T style={{ fontSize: 22, lineHeight: 30, fontWeight: '800' }}>졸업까지 {grad.totalLeft}학점 남았어요</T>
        <Sub>{grad.totalRequired}학점 중 {grad.totalEarned}학점 이수</Sub>
        {grad.groups.map((g) => (
          <View key={g.category} style={{ gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}><T style={{ fontWeight: '700' }}>{g.name}</T><T>{g.left > 0 ? `${g.left}학점 남음` : '채웠어요'}</T></Row>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: C.line, overflow: 'hidden' }}><View style={{ height: '100%', width: `${Math.min(100, (g.earned / Math.max(1, g.required)) * 100)}%`, backgroundColor: C.call }} /></View>
            {g.missingCourses.length ? <Sub>남은 필수: {g.missingCourses.join(', ')}</Sub> : null}
          </View>
        ))}
        {finder}
      </Card>
      <Card>
        <H>{term}에 꼭 들어야 해요</H>
        {grad.must.length === 0 ? <Sub>{term}에 꼭 들어야 하는 과목은 없어요.</Sub> : null}
        {grad.must.map((p, i) => <PickRow key={p.courseId} pick={p} first={i === 0} />)}
      </Card>
      <Card>
        <H>더 들으면 좋은 과목</H>
        {grad.recommended.length === 0 ? <Sub>지금 더 추천할 과목은 없어요.</Sub> : null}
        {grad.recommended.slice(0, more ? 8 : 3).map((p, i) => <PickRow key={p.courseId} pick={p} first={i === 0} />)}
        {grad.recommended.length > 3 ? <Btn title={more ? '접기' : `${Math.min(8, grad.recommended.length) - 3}개 더 보기`} tone="soft" onPress={() => setMore(!more)} /> : null}
      </Card>
      {grad.notOpen?.length ? (
        <Card>
          <H>{notOpenText(catalog)}</H>
          {grad.notOpen.map((name) => <T key={name} style={{ fontWeight: '700' }}>{name}</T>)}
        </Card>
      ) : null}
      {grad.blocked.length ? (
        <Card>
          <H>아직 들을 수 없는 과목</H>
          {grad.blocked.map((b) => {
            const m = b.match(/^(.+): 선수과목 (.+) 이수 후 가능$/);
            return m
              ? <Row key={b} style={{ justifyContent: 'space-between' }}><T style={{ fontWeight: '700' }}>{m[1]}</T><Sub>{m[2]} 먼저 듣기</Sub></Row>
              : <Sub key={b}>{b}</Sub>;
          })}
        </Card>
      ) : null}
      <Btn title="조건 고르러 가기" onPress={onNext} />
    </>
  );
}

/** 서버의 이유 문장을 짧은 표시로 바꾼다. 위 막대에 이미 있는 "N학점이 남았어요"는 뺀다. */
function shortReasons(reasons: string[]): { text: string; strong: boolean }[] {
  return reasons.flatMap((r): { text: string; strong: boolean }[] => {
    let m: RegExpMatchArray | null;
    if ((m = r.match(/^아직 듣지 않은 (.+) 과목이에요$/))) return [{ text: m[1], strong: true }];
    if (/학점이 남았어요$/.test(r)) return [];
    if ((m = r.match(/^(.+)의 선수과목이에요$/))) return [{ text: `${m[1]} 선수`, strong: true }];
    if (r === '이번 학기에만 열려요') return [{ text: '이번 학기만 개설', strong: true }];
    if ((m = r.match(/^관심 분야\((.+)\)와 맞아요$/))) return [{ text: `관심: ${m[1]}`, strong: false }];
    if ((m = r.match(/^권장 학년이 (\d)학년이에요$/))) return [{ text: `${m[1]}학년 권장`, strong: false }];
    if (r === '모든 분반에 팀플이 있어요') return [{ text: '팀플 있음', strong: false }];
    return [{ text: r, strong: false }];
  });
}

function PickRow({ pick, first }: { pick: { name: string; credits: number; reasons: string[] }; first: boolean }) {
  return (
    <View style={{ gap: 6, paddingTop: first ? 0 : 10, borderTopWidth: first ? 0 : 1, borderTopColor: C.line }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T style={{ fontWeight: '700' }}>{pick.name}</T>
        <Sub>{pick.credits}학점</Sub>
      </Row>
      <Row style={{ flexWrap: 'wrap', gap: 6 }}>
        {shortReasons(pick.reasons).map((r) => <Tag key={r.text} title={r.text} bg={r.strong ? C.callSoft : C.inset} fg={r.strong ? C.call : C.sub} />)}
      </Row>
    </View>
  );
}

/** 많으면(실제 학교는 과목이 200개 넘는다) 고른 것만 보여 주고 나머지는 이름으로 찾는다. */
function Finder<V>({ label, items, name, chosen, chip }: { label: string; items: V[]; name: (v: V) => string; chosen: (v: V) => boolean; chip: (v: V) => React.ReactNode }) {
  const [query, setQuery] = useState('');
  if (items.length <= 40) return <Row style={{ flexWrap: 'wrap' }}>{items.map(chip)}</Row>;
  const plain = (x: string) => x.replace(/\s/g, '').toLowerCase();
  const word = plain(query);
  const found = word ? items.filter((x) => !chosen(x) && plain(name(x)).includes(word)) : [];
  return (
    <>
      <Row style={{ flexWrap: 'wrap' }}>{items.filter(chosen).map(chip)}</Row>
      <Field label={label} value={query} onChangeText={setQuery} placeholder={`${items.length}개 중에서 찾아요`} />
      <Row style={{ flexWrap: 'wrap' }}>{found.slice(0, 30).map(chip)}</Row>
      {word && !found.length ? <Sub>찾는 이름이 없어요.</Sub> : null}
      {found.length > 30 ? <Sub>{found.length - 30}개가 더 있어요. 더 자세히 적어 주세요.</Sub> : null}
    </>
  );
}

function Conditions({ catalog, profile, onChange }: { catalog: Catalog; profile: Profile; onChange: (p: Partial<Profile>) => void }) {
  const tags = [...new Set(catalog.courses.flatMap((c) => c.tags))];
  const professors = [...new Set(catalog.courses.flatMap((c) => c.sections.map((x) => x.professor)))].sort();
  const [block, setBlock] = useState({ label: '알바', day: 1, start: '18:00', end: '22:00' });
  const [error, setError] = useState<string | null>(null);
  const addBlock = () => {
    if (!block.label.trim()) return setError('이름을 입력해 주세요.');
    if (!isTime(block.start) || !isTime(block.end) || block.start >= block.end) return setError('시각은 18:00 처럼, 끝이 시작보다 늦게 입력해 주세요.');
    setError(null);
    onChange({ busyBlocks: [...profile.busyBlocks, block] });
  };
  // 누를 때마다 보통 → 선호 → 피하기 → 보통
  const cycle = (p: string) => {
    if (profile.preferredProfessors.includes(p)) onChange({ preferredProfessors: profile.preferredProfessors.filter((x) => x !== p), dislikedProfessors: [...profile.dislikedProfessors, p] });
    else if (profile.dislikedProfessors.includes(p)) onChange({ dislikedProfessors: profile.dislikedProfessors.filter((x) => x !== p) });
    else onChange({ preferredProfessors: [...profile.preferredProfessors, p] });
  };
  return (
    <>
      <Card>
        <H>반드시 지킬 조건</H>
        <Stepper label="목표 학점" value={profile.targetCredits} min={9} max={24} unit="학점" onChange={(targetCredits) => onChange({ targetCredits })} />
        <Sub>비워 둘 시간을 더하면 위 스위치에 생겨요</Sub>
        <Row style={{ flexWrap: 'wrap' }}>{[1, 2, 3, 4, 5, 6, 7].map((d) => <Chip key={d} title={DAYS[d]} on={block.day === d} onPress={() => setBlock({ ...block, day: d })} />)}</Row>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="이름" value={block.label} onChangeText={(label) => setBlock({ ...block, label })} style={{ flex: 1.2 }} />
          <Field label="시작" value={block.start} onChangeText={(start) => setBlock({ ...block, start })} style={{ flex: 1 }} />
          <Field label="끝" value={block.end} onChangeText={(end) => setBlock({ ...block, end })} style={{ flex: 1 }} />
        </Row>
        <ErrorBox message={error} />
        <Btn title="비워 둘 시간 더하기" tone="soft" onPress={addBlock} />
      </Card>
      <Card>
        <H>되도록 지킬 조건</H>
        <Sub>이 시각 전 수업 피하기</Sub>
        <Row style={{ flexWrap: 'wrap' }}>{[['상관없음', '00:00'], ['10시', '10:00'], ['11시', '11:00'], ['12시', '12:00']].map(([name, v]) => <Chip key={v} title={name} on={profile.avoidBefore.slice(0, 5) === v} onPress={() => onChange({ avoidBefore: v })} />)}</Row>
        <Sub>공강이면 좋은 요일</Sub>
        <Row style={{ flexWrap: 'wrap' }}>{[1, 2, 3, 4, 5].map((d) => <Chip key={d} title={DAYS[d]} on={profile.freeDays.includes(d)} onPress={() => onChange({ freeDays: toggle(profile.freeDays, d) })} />)}</Row>
        <Stepper label="연강은 최대" value={profile.maxConsecutive} min={1} max={5} unit="개" onChange={(maxConsecutive) => onChange({ maxConsecutive })} />
        <Row style={{ justifyContent: 'space-between' }}><T>팀플 있는 수업 피하기</T><Toggle label="팀플 있는 수업 피하기" value={profile.avoidTeamwork} onChange={(avoidTeamwork) => onChange({ avoidTeamwork })} /></Row>
        {tags.length ? <Sub>관심 분야</Sub> : null}
        <Row style={{ flexWrap: 'wrap' }}>{tags.map((t) => <Chip key={t} title={t} on={profile.interests.includes(t)} onPress={() => onChange({ interests: toggle(profile.interests, t) })} />)}</Row>
        <Sub>교수</Sub>
        <Finder label="교수 이름으로 찾기" items={professors} name={(p) => p} chosen={(p) => profile.preferredProfessors.includes(p) || profile.dislikedProfessors.includes(p)}
          chip={(p) => { const like = profile.preferredProfessors.includes(p); const no = profile.dislikedProfessors.includes(p); return <Chip key={p} title={`${like ? '선호 ' : no ? '피하기 ' : ''}${p}`} on={like || no} color={like ? C.main : C.reject} onPress={() => cycle(p)} />; }} />
      </Card>
    </>
  );
}

/** 조사 을/를. 받침이 있으면 을. */
const eul = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 ? `${w}을` : `${w}를`; };
const ro = (w: string) => { const c = w.charCodeAt(w.length - 1) - 0xac00; const end = c >= 0 && c < 11172 ? c % 28 : 0; return end && end !== 8 ? `${w}으로` : `${w}로`; };
type Offer = { title: string; done: string; ids: string[]; before: number; after: number };

/** 16주 별자리. 가장 바쁜 주를 보여 주고, 분반을 바꾸면 붉은 별이 작아진다. */
/**
 * Figma 처럼 버튼을 탭 막대 위에 붙여 둔다. 지나가는 카드는 버튼 뒤에서 흐려져 사라진다.
 * sticky 는 웹에서만 되고, 휴대폰 앱에서는 내용 맨 아래에 그대로 있다.
 */
const STICKY = Platform.OS === 'web' ? ({ position: 'sticky', bottom: 0, zIndex: 1, marginHorizontal: -28, marginBottom: -130, paddingHorizontal: 28, paddingTop: 26, paddingBottom: 115, backgroundImage: 'linear-gradient(180deg, rgba(57,48,107,0) 0%, #39306B 24px, #443A7E 100%)' } as unknown as ViewStyle) : null;
function ForecastView({ catalog, school, reading, ids, result, confirmed, onIds, onOpen, onConfirm, onUpload }: {
  catalog: Catalog; school: SyllabusStatuses; reading: ReadStates; ids: string[]; result: GenerateResult | null; confirmed: boolean; onIds: (ids: string[]) => void; onOpen: (id: string) => void; onConfirm: () => Promise<void>; onUpload: (sectionId: string) => void;
}) {
  const [data, setData] = useState<Semester | null>(null);
  const [swaps, setSwaps] = useState<{ key: string; data: SwapResult } | null>(null);
  const [future, setFuture] = useState<Future | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [compare, setCompare] = useState<number | null>(null);
  const [week, setWeek] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(false);
  const [detail, setDetail] = useState(false);
  const [changed, setChanged] = useState<{ from: string[]; offer: Offer } | null>(null);
  const key = ids.join();
  useEffect(() => {
    if (!key) return;
    let live = true;
    const list = key.split(',');
    setError(null);
    // 바꾸기 전 별자리를 그대로 두었다가 새 값이 오면 바꾼다. 보던 주도 그대로 둔다.
    Api.semester(list).then((d) => { if (live) { setData(d); setWeek((w) => w ?? d.forecast.peakWeek); } }, (e: Error) => live && setError(e.message));
    Api.swaps(list).then((x) => live && setSwaps({ key, data: x }), (e: Error) => live && setError(e.message));
    Api.futureSelfFor(list).then((x) => live && setFuture(x), () => live && setFuture(null));
    return () => { live = false; };
  }, [key, catalog]);

  const colors = courseColors(catalog, ids);
  const f = data?.forecast;
  const missing = ids.map((id) => findSection(catalog, id)).filter((x) => x !== null).filter((x) => !x.section.items.length);
  const waiting = missing.filter((x) => reading[x.section.id] === 'READING').length;
  const picked = f?.weeks.find((w) => w.week === week);
  const others = (result?.plans ?? []).map((p, i) => ({ p, i })).filter(({ p }) => !same(ids, p.sections.map((x) => x.sectionId)));
  const other = others.find((x) => x.i === compare);
  const confirm = async () => { setBusy(true); try { await onConfirm(); } catch (e) { setError((e as Error).message); } setBusy(false); };

  const now = swaps?.key === key ? swaps.data : null;
  const offers: Offer[] = (now?.single ?? []).flatMap((x) => {
    const a = findSection(catalog, x.fromSection), b = findSection(catalog, x.toSection);
    if (!a || !b) return [];
    const to = a.course.id === b.course.id ? `${b.section.no}분반` : b.course.name;
    return [{ title: `${eul(a.course.name)} ${ro(to)}`, done: `${a.course.name} ${ro(to)} 바꿨어요`, ids: ids.map((id) => (id === x.fromSection ? x.toSection : id)), before: x.peakBefore, after: x.peakAfter }];
  });
  if (now && now.bestPeak < now.currentPeak) offers.push({ title: '같은 과목의 분반만 바꾸기', done: '같은 과목의 분반만 바꿨어요', ids: now.bestSections, before: now.currentPeak, after: now.bestPeak });
  // 과목을 그대로 두고 분반만 바꾸는 제안을 먼저 보여 준다.
  const courses = (list: string[]) => list.map((id) => findSection(catalog, id)?.course.id ?? id);
  const first = offers.find((o) => same(courses(o.ids), courses(ids))) ?? offers[0];
  const undo = changed && same(ids, changed.offer.ids) ? changed : null;
  const apply = (offer: Offer) => { setChanged({ from: ids, offer }); onIds(offer.ids); };
  const calmer = !!undo && !!f && f.peakHours < undo.offer.before;
  const counts = Object.entries((picked?.due ?? []).reduce<Record<string, number>>((n, d) => { const k = d.kind === 'EXAM' || d.kind === 'QUIZ' || d.kind === 'PRESENTATION' ? KIND_NAME[d.kind] : '과제'; n[k] = (n[k] ?? 0) + 1; return n; }, {}));
  const order = ['과제', '시험', '퀴즈', '발표'];
  return (
    <View>
      <Text accessibilityRole="header" style={s.peak}>{!f ? '16주를 내다보고 있어요' : !f.peakHours ? '아직 잡힌 공부량이 없어요' : calmer ? '붉은 별이 작아졌어요' : `${f.peakWeek}주차가 가장 바빠요.`}</Text>
      <Text style={s.peakSub}>{waiting ? `강의계획서 ${waiting}개를 읽고 있어요. 다 읽으면 별이 바뀌어요` : missing.length ? `강의계획서가 없는 ${missing.length}과목은 빠졌어요` : '별이 크고 붉을수록 바쁜 주예요'}</Text>
      <ErrorBox message={error} />
      {f ? <View style={{ marginHorizontal: -28, marginTop: 22 }}><Constellation forecast={f} scale={Math.max(f.peakHours, undo?.offer.before ?? 0)} selected={week} onSelect={setWeek} /></View> : !error ? <Loading label="16주를 내다보는 중" /> : null}
      {picked ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${picked.week}주차 마감 ${detail ? '접기' : '펼치기'}`} accessibilityState={{ expanded: detail }} onPress={() => setDetail(!detail)} style={s.week}>
          <Row style={{ justifyContent: 'space-between' }}><Text style={s.weekNo}>{picked.week}주차</Text><Text style={s.weekHours}>{picked.hours}시간</Text></Row>
          <Text style={s.weekText}>{counts.length ? counts.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([k, n]) => `${k} ${n}개`).join(', ') : '마감되는 일이 없어요'}</Text>
        </Pressable>
      ) : null}
      {picked && detail ? <View style={{ marginTop: 10 }}><Card>{picked.due.length ? picked.due.map((d, i) => <Row key={i} style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T>{d.course} {d.title}</T><Sub>{KIND_NAME[d.kind]} {d.hours}시간{d.estimated ? ' · 추정' : ''}</Sub></View><Btn title="원문 위치" tone="soft" onPress={() => onOpen(d.sectionId)} /></Row>) : <Sub>이 주에 마감되는 항목은 없어요.</Sub>}</Card></View> : null}
      {undo ? <OfferCard title={undo.offer.done} line={`가장 바쁜 주 ${undo.offer.before}시간 → ${undo.offer.after}시간`} action="되돌리기" onPress={() => { setChanged(null); onIds(undo.from); }} />
        : first ? <OfferCard title={first.title} line={`가장 바쁜 주 ${first.before}시간 → ${first.after}시간`} action="바꾸기" onPress={() => apply(first)} />
        : now && now.currentPeak > 0 ? <OfferCard title="지금 조합이 가장 여유로워요" line="바꿔도 더 줄어들지 않아요" /> : null}
      <More title="더 자세히 보기" open={more} onPress={() => setMore(!more)} />
      {more ? (
        <View style={{ gap: 14 }}>
          {missing.length ? (
            <Card>
              <H>강의계획서가 없는 과목</H>
              {missing.map(({ course, section }) => <Row key={section.id} style={{ justifyContent: 'space-between' }}><T style={{ flex: 1 }}>{course.name} {section.no}분반</T>{reading[section.id] === 'READING' ? <Tag title="읽는 중" bg={C.callSoft} fg={C.call} /> : <Btn title="올리기" tone="soft" onPress={() => onUpload(section.id)} />}</Row>)}
            </Card>
          ) : null}
          {offers.length > (undo ? 0 : 1) ? (
            <Card>
              <H>다르게 바꿔 보기</H>
              {offers.filter((o) => undo || o !== first).map((o) => <Row key={o.ids.join()} style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T>{o.title}</T><Sub>{o.before}시간 → {o.after}시간</Sub></View><Btn title="바꾸기" tone="soft" onPress={() => apply(o)} /></Row>)}
            </Card>
          ) : null}
          {f && f.peakHours > 0 ? (
            <Card>
              <H>과목별 공부량</H>
              <LoadChart forecast={f} colors={colors} compare={other?.p.forecast} compareLabel={other ? `${other.i + 1}안` : undefined} selected={week} onSelect={setWeek} />
              {others.length ? <Row style={{ flexWrap: 'wrap' }}><Sub>겹쳐 보기</Sub>{others.map(({ i }) => <Chip key={i} title={`${i + 1}안`} on={compare === i} onPress={() => setCompare(compare === i ? null : i)} />)}</Row> : null}
            </Card>
          ) : null}
          {data && data.forecast.peakHours > 0 ? <Card><SemesterSim data={data} /></Card> : null}
          {future?.text ? <View style={{ backgroundColor: C.stormSoft, borderRadius: 14, padding: 14, gap: 4 }}><Sub style={{ color: C.storm, fontWeight: '800' }}>⏳ {future.facts?.week}주차의 나</Sub><T>{future.text}</T></View> : null}
        </View>
      ) : null}
      <View style={[{ marginTop: 16 }, STICKY]}><BigBtn title={confirmed ? '정한 시간표예요' : '이 시간표로 정하기'} disabled={busy || confirmed} onPress={() => void confirm()} /></View>
    </View>
  );
}

function OfferCard({ title, line, action, onPress }: { title: string; line: string; action?: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={action ? `${title} ${action}` : title} disabled={!onPress} onPress={onPress} style={s.offer}>
      <View style={{ flex: 1, gap: 3 }}><Text style={s.offerTitle}>{title}</Text><Text style={s.offerLine}>{line}</Text></View>
      {action ? <View style={s.pillBtn}><Text style={s.pillBtnText}>{action}</Text></View> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  title: { color: C.ink, fontSize: 26, lineHeight: 32, fontWeight: '800', marginLeft: 2 },
  terms: { ...PANEL, flexDirection: 'row', padding: 4, gap: 4, marginTop: -12 },
  term: { flex: 1, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  termText: { color: C.sub, fontSize: 15, lineHeight: 19, fontWeight: '500' },
  lead: { color: C.ink, fontSize: 21, lineHeight: 28, fontWeight: '800' },
  pillBtn: { minHeight: 25, borderRadius: 13, backgroundColor: C.cream, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  pillBtnText: { color: C.dark, fontSize: 12, lineHeight: 15, fontWeight: '600' },
  must: { ...PANEL, paddingHorizontal: 18, paddingVertical: 17, gap: 13 },
  mustLabel: { color: C.ink, fontSize: 13, lineHeight: 17, fontWeight: '500' },
  course: { minHeight: 32, borderRadius: 16, backgroundColor: C.main, justifyContent: 'center', paddingHorizontal: 11 },
  courseText: { color: C.white, fontSize: 14, lineHeight: 18, fontWeight: '600' },
  grid: { ...PANEL, marginHorizontal: -6, paddingLeft: 8, paddingRight: 10, paddingTop: 10, paddingBottom: 18 },
  peak: { color: C.ink, fontSize: 21, lineHeight: 28, fontWeight: '800', paddingHorizontal: 15 },
  peakSub: { color: C.ink, fontSize: 12, lineHeight: 16, marginTop: 4, paddingHorizontal: 17 },
  week: { ...PANEL, paddingHorizontal: 20, paddingVertical: 16, gap: 7, marginTop: 12 },
  weekNo: { color: C.gold, fontSize: 15, lineHeight: 19, fontWeight: '700' },
  weekHours: { color: C.ink, fontSize: 15, lineHeight: 19, fontWeight: '700' },
  weekText: { color: C.ink, fontSize: 13, lineHeight: 17, fontWeight: '500' },
  offer: { ...PANEL, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 68, paddingHorizontal: 20, paddingVertical: 12, marginTop: 14 },
  offerTitle: { color: C.ink, fontSize: 15, lineHeight: 19, fontWeight: '700' },
  offerLine: { color: C.ink, fontSize: 13, lineHeight: 17 },
});
