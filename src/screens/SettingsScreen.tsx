import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Api, type Alert, type CallSettings, type Catalog, type Forecast, type Mode, type Persona, type Profile, type Student } from '../api';
import { session } from '../session';
import { C, addDays, dateOf, isDate, isTime, shortDate, timeOf } from '../theme';
import { Btn, Card, Chip, ErrorBox, Field, H, Loading, Row, Stepper, Sub, T, Toggle } from '../ui';

const PERSONAS: { key: Persona; name: string }[] = [{ key: 'FRIEND', name: '😊 다정한 친구' }, { key: 'TA', name: '🧐 엄격한 조교' }, { key: 'MOM', name: '😤 잔소리하는 엄마' }];

export function SettingsScreen({ version, today, mode, onChanged, onReset, onCall }: { version: number; today: string; mode: Mode | null; onChanged: () => void; onReset: () => void; onCall: () => void }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const [syncing, setSyncing] = useState(false);
  const [synced, setSynced] = useState<string | null>(null);
  const real = mode?.mode === 'REAL';

  useEffect(() => {
    Promise.all([Api.profile(), Api.catalog(), Api.current()]).then(([p, c, cur]) => { if (pending.current === 0) { setProfile(p); } setCatalog(c); setForecast(cur.forecast); setError(null); }, (e: Error) => setError(e.message));
  }, [version]);
  useEffect(() => setDate(today), [today]);

  if (!profile || !catalog) return error ? <ErrorBox message={error} /> : <Loading label="설정을 불러오는 중" />;
  const run = async (work: () => Promise<unknown>) => { try { await work(); setError(null); onChanged(); } catch (e) { setError((e as Error).message); } };
  // 빠르게 여러 번 눌러도 순서대로 저장하고, 마지막 저장이 끝난 뒤에만 다시 불러온다.
  const save = (patch: Partial<Profile>) => {
    const next = { ...profile, ...patch };
    setProfile(next);
    pending.current++;
    saving.current = saving.current.then(() => (patch.completedCourses ? Api.saveProfile(next) : Api.savePreferences(next))).then(() => setError(null), (e: Error) => setError(e.message)).then(() => { if (--pending.current === 0) onChanged(); });
  };
  const jump = (d: string) => { if (!isDate(d)) return setError('날짜는 2027-05-03 처럼 입력해 주세요.'); void run(() => Api.moveToday(d)); };
  const first = catalog.semester.firstMonday;
  const sync = async () => {
    setSyncing(true);
    setSynced(null);
    try {
      const r = await Api.sync();
      setSynced(`할 일 ${r.imported}개, 강좌 ${r.courses}개를 가져왔어요.${r.removed ? ` 사라진 항목 ${r.removed}개는 지웠어요.` : ''}`);
      setError(null);
    } catch (e) { setError((e as Error).message); }
    setSyncing(false);
    onChanged(); // 실패해도 위의 동기화 상태를 새로 읽는다
  };
  return (
    <View style={{ gap: 14 }}>
      <ErrorBox message={error} />
      <CallCard />
      <Card>
        <H>브리핑 말투</H>
        <Row style={{ flexWrap: 'wrap' }}>{PERSONAS.map((p) => <Chip key={p.key} title={p.name} on={profile.persona === p.key} color={C.main} onPress={() => save({ persona: p.key })} />)}</Row>
        <Btn title="지금 전화 받아 보기" tone="soft" onPress={onCall} />
      </Card>
      <Card>
        <H>내 공부 시간</H>
        <Stepper label="하루에 쓸 수 있는 시간" value={profile.dailyStudyHours} min={1} max={12} unit="시간" onChange={(dailyStudyHours) => save({ dailyStudyHours })} />
        <Stepper label="한 주에 감당할 수 있는 시간" value={profile.weeklyCapacity} min={5} max={50} unit="시간" onChange={(weeklyCapacity) => save({ weeklyCapacity })} />
      </Card>
      {mode?.loginRequired ? <AccountCard /> : null}
      {real ? (
        <Card>
          <H>학교 정보</H>
          <Sub>{mode.lastSyncAt ? `마지막 동기화 ${shortDate(dateOf(mode.lastSyncAt))} ${timeOf(mode.lastSyncAt)}` : '아직 동기화하지 못했어요.'}</Sub>
          {mode.syncError ? <ErrorBox message={mode.syncError} /> : null}
          <Btn title={syncing ? '가져오는 중' : '지금 동기화'} disabled={syncing} onPress={() => void sync()} />
          {synced ? <Sub>{synced}</Sub> : null}
        </Card>
      ) : null}
    </View>
  );
}

/** 포털로 로그인한 계정. */
function AccountCard() {
  const [me, setMe] = useState<Student | null>(null);
  useEffect(() => { Api.onboarding().then((o) => setMe(o.student), () => undefined); }, []);
  const logout = async () => {
    try { await Api.logout(); } catch { /* 서버에 닿지 않아도 이 기기에서는 로그아웃한다 */ }
    session.end();
  };
  return (
    <Card>
      <H>학교 계정</H>
      {me ? <T>{[me.name, me.department, me.year ? `${me.year}학년` : null, me.status].filter(Boolean).join(' · ')}</T> : null}
      {me?.classicReading ? <Sub>고전독서 인증: {me.classicReading}</Sub> : null}
      <Btn title="로그아웃" tone="soft" onPress={() => void logout()} />
    </Card>
  );
}

const ALERTS: { key: Alert; name: string }[] = [
  { key: 'DEADLINE', name: '마감 임박인데 미제출' },
  { key: 'NOTICE', name: '급한 학교 공지' },
  { key: 'LAST_CHANCE', name: '오늘 시작해야 하는 마지노선' },
];

/** 4-4 전화 설정 (선택). 기본값만으로도 놓치면 안 되는 일이 있을 때만 울린다. */
function CallCard() {
  const [c, setC] = useState<CallSettings | null>(null);
  const [from, setFrom] = useState('');
  const [until, setUntil] = useState('');
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { Api.callSettings().then((x) => { setC(x); setFrom(x.from.slice(0, 5)); setUntil(x.until.slice(0, 5)); }, (e: Error) => setError(e.message)); }, []);
  if (!c) return error ? <ErrorBox message={error} /> : null;
  const save = (patch: Partial<CallSettings>) => {
    const next = { ...c, ...patch };
    setC(next);
    Api.saveCallSettings(next).then(() => setError(null), (e: Error) => setError(e.message));
  };
  const time = (v: string, key: 'from' | 'until') => { (key === 'from' ? setFrom : setUntil)(v); if (isTime(v)) save({ [key]: v }); };
  return (
    <Card>
      <H>전화 설정</H>
      <Row style={{ justifyContent: 'space-between' }}><T>전화 받기</T><Toggle label="전화 받기" value={c.enabled} onChange={(enabled) => save({ enabled })} /></Row>
      <Sub>받을 내용</Sub>
      <Row style={{ flexWrap: 'wrap' }}>{ALERTS.map((a) => <Chip key={a.key} title={a.name} on={c.alerts.includes(a.key)} color={C.main} onPress={() => save({ alerts: c.alerts.includes(a.key) ? c.alerts.filter((x) => x !== a.key) : [...c.alerts, a.key] })} />)}</Row>
      <Row>
        <Field label="받을 시간 시작" value={from} onChangeText={(v) => time(v, 'from')} placeholder="09:00" style={{ flex: 1 }} error={isTime(from) ? undefined : '09:00 처럼'} />
        <Field label="끝" value={until} onChangeText={(v) => time(v, 'until')} placeholder="21:00" style={{ flex: 1 }} error={isTime(until) ? undefined : '21:00 처럼'} />
      </Row>
      <Row style={{ justifyContent: 'space-between' }}><T>수업 중엔 받지 않기</T><Toggle label="수업 중엔 받지 않기" value={c.skipDuringClass} onChange={(skipDuringClass) => save({ skipDuringClass })} /></Row>
      <ErrorBox message={error} />
    </Card>
  );
}
