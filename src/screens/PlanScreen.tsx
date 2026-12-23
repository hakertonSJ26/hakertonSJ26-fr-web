import Slider from '@react-native-community/slider';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Api, type Inferred, type Catalog, type Future, type GenerateResult, type Graduation, type Mode, type Profile, type Semester, type SwapResult, type SyllabusStatuses, type Weights } from '../api';
import { CommitteeLog, useCommittee } from '../components/Committee';
import { LoadChart } from '../components/LoadChart';
import { RecapSheet } from '../components/RecapSheet';
import { SectionSheet } from '../components/SectionSheet';
import { SemesterSim } from '../components/SemesterSim';
import { SchoolTag } from '../components/SyllabusItems';
import { TimetableGrid, courseColors, findSection } from '../components/TimetableGrid';
import { UploadSheet, type UploadKind } from '../components/UploadSheet';
import { C, DAYS, KIND_NAME, ROLES, isTime } from '../theme';
import { Btn, Card, Chip, ErrorBox, Field, H, Loading, Row, Stepper, Sub, T, Tag, Toggle } from '../ui';

type Step = '요건' | '조건' | '시간표' | '예보';
const STEPS: Step[] = ['요건', '조건', '시간표', '예보'];
const same = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
const toggle = <V,>(list: V[], v: V) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export function PlanScreen({ version, mode, onChanged, onConfirmed }: { version: number; mode: Mode | null; onChanged: () => void; onConfirmed: () => void }) {
  const [step, setStep] = useState<Step>('요건');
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
  const [stale, setStale] = useState(false); // 토론 뒤에 우선순위를 바꿨다
  const [recap, setRecap] = useState(false);
  const rerun = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const demo = mode?.mode === 'DEMO';
  // 다른 단계로 가면 예약해 둔 다시 토론은 취소한다.
  useEffect(() => () => clearTimeout(rerun.current), [step]);

  const load = useCallback(async () => {
    try {
      const [c, p, g, cur] = await Promise.all([Api.catalog(), Api.profile(), Api.graduation(), Api.current()]);
      setCatalog(c);
      setProfile(p);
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
    const next = { ...profile, ...patch };
    setProfile(next);
    saving.current = saving.current.then(() => Api.saveProfile(next)).then(async () => { if (refreshGrad) setGrad(await Api.graduation()); setError(null); }).catch((e: Error) => setError(e.message));
  };
  const debate = (p = profile, pins = pinned, out = excluded) => {
    if (!p) return;
    clearTimeout(rerun.current);
    setStale(false);
    setResult(null);
    setStep('시간표');
    void committee.start(p, pins, out);
  };

  // 한 과목은 한 분반만 고정할 수 있으므로, 같은 과목의 다른 고정은 함께 푼다.
  const pinsWithout = (sectionId: string) => {
    const course = catalog && findSection(catalog, sectionId)?.course;
    return pinned.filter((id) => !course?.sections.some((x) => x.id === id));
  };

  if (!catalog || !profile || !grad) return error ? <View style={{ gap: 12 }}><ErrorBox message={error} /><Btn title="다시 불러오기" onPress={() => void load()} /></View> : <Loading label="수강 정보를 불러오는 중" />;

  const placed = committee.shown.flatMap((e) => (e.type === 'place' ? [e.section.sectionId] : []));
  const gridIds = committee.running ? placed : ids;
  const setWeight = (key: keyof Weights, v: number) => {
    const weights = { ...profile.weights, [key]: Math.round(v) };
    update({ weights });
    clearTimeout(rerun.current);
    // 실제 모드는 토론 한 번마다 AI 비용이 들어 버튼을 눌러야 다시 한다. 시연은 손을 멈춘 뒤 한 번만 다시 한다.
    if (demo) rerun.current = setTimeout(() => debate({ ...profile, weights }), 1200);
    else setStale(true);
  };

  return (
    <View style={{ gap: 14 }}>
      <Row style={{ justifyContent: 'space-between' }}><H>{catalog.semester.name} 수강 계획</H><Btn title="결산" tone="soft" onPress={() => setRecap(true)} /></Row>
      <Row style={{ flexWrap: 'wrap' }}>{STEPS.map((x) => <Chip key={x} title={x} on={step === x} onPress={() => setStep(x)} />)}</Row>
      <ErrorBox message={error} />
      {step === '요건' ? <Requirements catalog={catalog} grad={grad} profile={profile} onToggle={(id) => update({ completedCourses: toggle(profile.completedCourses, id) }, true)} onNext={() => setStep('조건')} onUpload={(kind) => setUpload({ kind })} /> : null}
      {step === '조건' ? <InferredCard onApply={(p) => { setProfile(p); saving.current = saving.current.then(() => Api.saveProfile(p)).catch((e: Error) => setError(e.message)); debate(p); }} /> : null}
      {step === '조건' ? <Conditions catalog={catalog} profile={profile} onChange={update} onStart={() => debate()} busy={committee.running && !demo} /> : null}
      {step === '시간표' ? (
        <>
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
          {committee.shown.length || committee.running || committee.error ? <Card><CommitteeLog {...committee} onSkip={committee.skip} /></Card> : null}
          {result && result.plans.length ? (
            <Card>
              <Row style={{ flexWrap: 'wrap' }}>{result.plans.map((p, i) => <Chip key={i} title={p.forecast.peakHours ? `${i + 1}안 · ${p.forecast.peakHours}시간` : `${i + 1}안`} on={same(ids, p.sections.map((x) => x.sectionId))} onPress={() => setIds(p.sections.map((x) => x.sectionId))} />)}</Row>
              {result.plans.filter((p) => same(ids, p.sections.map((x) => x.sectionId))).map((p, i) => (
                <View key={i} style={{ gap: 6 }}>
                  <Row style={{ flexWrap: 'wrap' }}>{p.checks.map((c) => <Tag key={c.name} title={`${c.ok ? '✓' : '✕'} ${c.name}`} bg={c.ok ? C.callSoft : C.dangerSoft} fg={c.ok ? C.call : C.danger} />)}</Row>
                  {p.reasons.map((r) => <T key={r}>{r}</T>)}
                  <Sub>졸업 {p.grad} · 워라밸 {p.life} · 학점 {p.grade}점</Sub>
                </View>
              ))}
            </Card>
          ) : null}
          {gridIds.length ? (
            <Card>
              <TimetableGrid catalog={catalog} ids={gridIds} pinned={pinned} busy={profile.busyBlocks} onPress={committee.running ? undefined : setOpen} />
            </Card>
          ) : null}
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
          {committee.running ? null : <Row><Btn title={result ? '다시 토론하기' : '토론 시작'} tone={ids.length ? 'soft' : 'main'} style={{ flex: 1 }} onPress={() => debate()} />{ids.length ? <Btn title="학기 부하 보기" style={{ flex: 1 }} onPress={() => setStep('예보')} /> : null}</Row>}
        </>
      ) : null}
      {step === '예보' ? (
        <ForecastView catalog={catalog} school={school} ids={ids} result={result} confirmed={same(ids, confirmed)} onIds={setIds} onOpen={setOpen}
          onConfirm={async () => { await Api.confirm(ids); setConfirmed(ids); onChanged(); onConfirmed(); }} onGoPlan={() => setStep('시간표')}
          onUpload={(sectionId) => setUpload({ kind: 'syllabus', sectionId })} />
      ) : null}
      {open ? (
        <SectionSheet key={open} catalog={catalog} sectionId={open} school={school} pinned={pinned.includes(open)} onClose={() => setOpen(null)}
          onPin={() => { setPinned(pinned.includes(open) ? pinsWithout(open) : [...pinsWithout(open), open]); setOpen(null); }}
          onExclude={() => { const f = findSection(catalog, open); if (f) setExcluded([...excluded, f.course.id]); setPinned(pinsWithout(open)); setIds(ids.filter((x) => x !== open)); setOpen(null); }}
          onReplace={(to) => { setIds(ids.map((x) => (x === open ? to : x))); setPinned([...pinsWithout(open), to]); setOpen(null); }}
          // iOS 는 시트가 닫히는 중에 새 시트를 띄우지 못해 잠깐 기다린다.
          onUpload={() => { const sectionId = open; setOpen(null); setTimeout(() => setUpload({ kind: 'syllabus', sectionId }), 400); }}
          onSyllabusSaved={() => { setOpen(null); onChanged(); }} />
      ) : null}
      {recap ? <RecapSheet onClose={() => setRecap(false)} /> : null}
      {upload ? <UploadSheet {...upload} catalog={catalog} currentIds={ids} demo={demo} school={school} onSchoolStatus={(id, status) => setSchool((x) => ({ ...x, [id]: status }))} onClose={() => setUpload(null)} onSaved={() => { setUpload(null); onChanged(); }} /> : null}
    </View>
  );
}

function Requirements({ catalog, grad, profile, onToggle, onNext, onUpload }: { catalog: Catalog; grad: Graduation; profile: Profile; onToggle: (id: string) => void; onNext: () => void; onUpload: (kind: UploadKind) => void }) {
  const [editing, setEditing] = useState(false);
  const [more, setMore] = useState(false);
  const uploads = (
    <Row>
      <Btn title="졸업요건" tone={grad.groups.length ? 'soft' : 'main'} style={{ flex: 1 }} onPress={() => onUpload('requirements')} />
      <Btn title="이수 내역" tone="soft" style={{ flex: 1 }} onPress={() => onUpload('transcript')} />
      <Btn title="강의계획서" tone="soft" style={{ flex: 1 }} onPress={() => onUpload('syllabus')} />
    </Row>
  );
  if (!grad.groups.length) {
    return (
      <>
        <Card>
          <H>졸업요건을 알려 주세요</H>
          <T>학과의 졸업요건 문서를 올리면 남은 학점과 이번 학기에 꼭 들어야 할 과목을 알려 드려요.</T>
          {uploads}
        </Card>
        <Btn title="요건 없이 조건 고르기" tone="soft" onPress={onNext} />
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
        <Btn title={editing ? '이수 과목 닫기' : '이수한 과목 고치기'} tone="soft" onPress={() => setEditing(!editing)} />
        {editing ? (
          <Finder label="과목 이름으로 찾기" items={catalog.courses} name={(c) => c.name} chosen={(c) => profile.completedCourses.includes(c.id)}
            chip={(c) => <Chip key={c.id} title={c.name} on={profile.completedCourses.includes(c.id)} color={C.main} onPress={() => onToggle(c.id)} />} />
        ) : null}
      </Card>
      <Card>
        <H>이번 학기에 꼭 들어야 해요</H>
        {grad.must.length === 0 ? <Sub>이번 학기에 꼭 들어야 하는 과목은 없어요.</Sub> : null}
        {grad.must.map((p, i) => <PickRow key={p.courseId} pick={p} first={i === 0} />)}
      </Card>
      <Card>
        <H>더 들으면 좋은 과목</H>
        {grad.recommended.length === 0 ? <Sub>지금 더 추천할 과목은 없어요.</Sub> : null}
        {grad.recommended.slice(0, more ? 8 : 3).map((p, i) => <PickRow key={p.courseId} pick={p} first={i === 0} />)}
        {grad.recommended.length > 3 ? <Btn title={more ? '접기' : `${Math.min(8, grad.recommended.length) - 3}개 더 보기`} tone="soft" onPress={() => setMore(!more)} /> : null}
      </Card>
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
      <Btn title="다음 학기 시간표 비교" onPress={onNext} />
      <Card>
        <Sub style={{ fontWeight: '700' }}>문서 올리기</Sub>
        {uploads}
      </Card>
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

function Conditions({ catalog, profile, onChange, onStart, busy }: { catalog: Catalog; profile: Profile; onChange: (p: Partial<Profile>) => void; onStart: () => void; busy: boolean }) {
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
        <Sub>비워 둘 시간</Sub>
        {profile.busyBlocks.map((b, i) => (
          <Row key={i} style={{ justifyContent: 'space-between' }}><T>{b.label} · {DAYS[b.day]} {b.start.slice(0, 5)}~{b.end.slice(0, 5)}</T><Btn title="지우기" tone="danger" onPress={() => onChange({ busyBlocks: profile.busyBlocks.filter((_, k) => k !== i) })} /></Row>
        ))}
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
      <Btn title={busy ? '위원회가 토론하는 중이에요' : 'AI 위원회에 시간표 맡기기'} disabled={busy} onPress={onStart} />
    </>
  );
}

function ForecastView({ catalog, school, ids, result, confirmed, onIds, onOpen, onConfirm, onGoPlan, onUpload }: {
  catalog: Catalog; school: SyllabusStatuses; ids: string[]; result: GenerateResult | null; confirmed: boolean; onIds: (ids: string[]) => void; onOpen: (id: string) => void; onConfirm: () => Promise<void>; onGoPlan: () => void; onUpload: (sectionId: string) => void;
}) {
  const [data, setData] = useState<Semester | null>(null);
  const [swaps, setSwaps] = useState<SwapResult | null>(null);
  const [future, setFuture] = useState<Future | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [compare, setCompare] = useState<number | null>(null);
  const [week, setWeek] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const key = ids.join();
  useEffect(() => {
    if (!key) return;
    let live = true;
    const list = key.split(',');
    setError(null);
    setSwaps(null);
    Api.semester(list).then((d) => { if (live) { setData(d); setWeek(d.forecast.peakWeek); } }, (e: Error) => live && setError(e.message));
    Api.swaps(list).then((x) => live && setSwaps(x), (e: Error) => live && setError(e.message));
    Api.futureSelfFor(list).then((x) => live && setFuture(x), () => live && setFuture(null));
    return () => { live = false; };
  }, [key, catalog]);

  if (!ids.length) return <Card><T>먼저 시간표를 만들어 주세요.</T><Btn title="시간표 만들기" onPress={onGoPlan} /></Card>;
  const colors = courseColors(catalog, ids);
  const f = data?.forecast;
  const missing = ids.map((id) => findSection(catalog, id)).filter((x) => x !== null).filter((x) => !x.section.items.length);
  const picked = f?.weeks.find((w) => w.week === week);
  const others = (result?.plans ?? []).map((p, i) => ({ p, i })).filter(({ p }) => !same(ids, p.sections.map((x) => x.sectionId)));
  const other = others.find((x) => x.i === compare);
  const confirm = async () => { setBusy(true); try { await onConfirm(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  return (
    <>
      <ErrorBox message={error} />
      {!data && !error ? <Loading label="16주를 내다보는 중" /> : null}
      {missing.length ? (
        <Card>
          <H>강의계획서가 없는 과목</H>
          {missing.map(({ course, section }) => <Row key={section.id} style={{ justifyContent: 'space-between' }}><T style={{ flex: 1 }}>{course.name} {section.no}분반</T>{school[section.id] === 'FETCHED' ? <SchoolTag /> : null}<Btn title="올리기" tone="soft" onPress={() => onUpload(section.id)} /></Row>)}
        </Card>
      ) : null}
      {f && f.peakHours > 0 ? (
        <Card>
          <T style={{ fontSize: 20, lineHeight: 28, fontWeight: '800' }}>가장 바쁜 주는 {f.peakWeek}주차, {f.peakHours}시간</T>
          <LoadChart forecast={f} colors={colors} compare={other?.p.forecast} compareLabel={other ? `${other.i + 1}안` : undefined} selected={week} onSelect={setWeek} />
          {others.length ? <Row style={{ flexWrap: 'wrap' }}><Sub>겹쳐 보기</Sub>{others.map(({ i }) => <Chip key={i} title={`${i + 1}안`} on={compare === i} onPress={() => setCompare(compare === i ? null : i)} />)}</Row> : null}
          {picked ? (
            <View style={{ gap: 6 }}>
              <T style={{ fontWeight: '700' }}>{picked.week}주차 · {picked.hours}시간{picked.storm ? ' · 폭풍 주간' : ''}</T>
              {picked.due.length === 0 ? <Sub>이 주에 마감되는 항목은 없어요.</Sub> : null}
              {picked.due.map((d, i) => <Row key={i} style={{ flexWrap: 'wrap' }}><T>{d.course} {d.title}</T><Sub>{KIND_NAME[d.kind]} {d.hours}시간</Sub>{d.estimated ? <Tag title="추정" bg={C.warnSoft} fg={C.warn} /> : null}<Btn title="원문 위치" tone="soft" onPress={() => onOpen(d.sectionId)} /></Row>)}
            </View>
          ) : null}
        </Card>
      ) : null}
      {f && f.peakHours === 0 ? <Card><T>아직 잡힌 공부량이 없어서 주차별 부하를 그릴 수 없어요.</T></Card> : null}
      {data && data.forecast.peakHours > 0 ? <Card><SemesterSim data={data} /></Card> : null}
      {future?.text ? <View style={{ backgroundColor: C.stormSoft, borderRadius: 14, padding: 14, gap: 4 }}><Sub style={{ color: C.storm, fontWeight: '800' }}>⏳ {future.facts?.week}주차의 나</Sub><T>{future.text}</T></View> : null}
      {swaps && swaps.currentPeak > 0 ? (
        <Card>
          <H>이렇게 바꾸면 덜 몰려요</H>
          {swaps.single.length === 0 && swaps.bestPeak >= swaps.currentPeak ? <Sub>지금 조합이 가장 여유로워요.</Sub> : null}
          {swaps.bestPeak < swaps.currentPeak ? <View style={{ gap: 6 }}><T>같은 과목의 분반만 바꿔도 가장 바쁜 주가 {swaps.currentPeak}시간에서 {swaps.bestPeak}시간으로 줄어요.</T><Btn title="이 조합으로 바꾸기" tone="soft" onPress={() => onIds(swaps.bestSections)} /></View> : null}
          {swaps.single.map((x) => <Row key={x.fromSection + x.toSection} style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><T>{x.label}</T><Sub>{x.peakBefore}시간 → {x.peakAfter}시간</Sub></View><Btn title="바꾸기" tone="soft" onPress={() => onIds(ids.map((id) => (id === x.fromSection ? x.toSection : id)))} /></Row>)}
        </Card>
      ) : null}
      <Btn title={confirmed ? '확정한 시간표예요' : '이 시간표로 확정하고 캘린더에 넣기'} disabled={busy || confirmed} onPress={() => void confirm()} />
    </>
  );
}

/** 8-2 추론한 조건 확인. 지난 시간표를 보고 서버가 정한 조건을 보여 주고, 틀린 것만 끈다. */
function InferredCard({ onApply }: { onApply: (p: Profile) => void }) {
  const [data, setData] = useState<Inferred | null>(null);
  const [off, setOff] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { Api.inferred().then(setData, (e: Error) => setError(e.message)); }, []);
  if (error) return <ErrorBox message={error} />;
  if (!data) return <Loading label="지난 시간표를 보는 중" />;
  const apply = () => {
    const p = data.profile;
    const freeDays = p.freeDays.filter((d) => !off.includes(`freeDay:${d}`));
    const busyBlocks = p.busyBlocks.filter((b) => !off.includes(`busy:${b.label}`));
    onApply({ ...p, freeDays, busyBlocks, avoidBefore: off.includes('avoidBefore') ? '00:00' : p.avoidBefore });
  };
  return (
    <Card>
      <H>이렇게 정했어요</H>
      <Sub>틀린 것만 눌러 끄세요.</Sub>
      <Row style={{ flexWrap: 'wrap' }}>
        {data.conditions.filter((c) => c.on).map((c) => {
          const fixed = c.key === 'targetCredits' || c.key === 'maxConsecutive';
          return <Chip key={c.key} title={c.label} on={!off.includes(c.key)} onPress={() => { if (!fixed) setOff(toggle(off, c.key)); }} />;
        })}
      </Row>
      <Btn title="이대로 세 관점 AI 비교 시작" onPress={apply} />
    </Card>
  );
}
