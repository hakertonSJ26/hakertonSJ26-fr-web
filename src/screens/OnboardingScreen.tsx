import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Api, ApiError, type Mode, type Onboarding, type Profile } from '../api';
import { session } from '../session';
import { Logo } from '../components/Logo';
import { C } from '../theme';
import { Btn, Card, ErrorBox, Field, H, Loading, Row, Sub, T } from '../ui';

/**
 * 1-1 포털 인증 → 1-2 가져오는 중 → (1-3 캘린더로 시작은 App 이 캘린더 탭을 열며 안내한다).
 * 포털로 로그인하면 1-2 를 건너뛰고 바로 캘린더를 연다. 수집은 App 이 이어서 기다린다(collecting).
 * 실제 모드는 학교 포털로 로그인한다. 비밀번호는 로그인 요청 한 번에만 쓰고 저장하지 않는다. 시연 모드는 입력한 값을 보내지 않는다.
 */
export function OnboardingScreen({ mode, onDone }: { mode: Mode | null; onDone: (o: Onboarding, collecting: boolean) => void }) {
  const [stage, setStage] = useState<'auth' | 'loading'>('auth');
  const [status, setStatus] = useState<Onboarding | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<{ profile: Profile; department: string } | null>(null);
  const [studentId, setStudentId] = useState('');
  const [password, setPassword] = useState('');
  const live = useRef(true);
  useEffect(() => () => { live.current = false; }, []);
  const done = !!status && status.sources.every((s) => s.count >= 0);
  // 포털에서 받은 학과·학년을 보여 준다.
  useEffect(() => {
    if (!done || me) return;
    Promise.all([Api.profile(), Api.catalog()]).then(([profile, c]) => setMe({ profile, department: c.department }), () => undefined);
  }, [done, me]);

  const start = async () => {
    setPassword('');
    setError(null);
    setMe(null);
    setStatus(null);
    setStage('loading');
    try {
      const m = mode ?? await Api.mode();
      if (m.loginRequired) {
        const login = await Api.login(studentId, password);
        if (!live.current) return;
        await session.start(login.token);
        const o = await Api.connect();
        if (live.current) onDone(o, true);
        return;
      }
      let o = await Api.connect();
      if (m.mode === 'REAL') {
        // 실패해도 이미 가져온 데이터로 시작할 수 있다. 오류는 보여 주고 계속 간다.
        try { await Api.sync(); } catch (e) { setError((e as Error).message); }
        o = await Api.onboarding();
      }
      // 하나씩 채워지는 모습을 보여 준다.
      for (let i = 1; i <= o.sources.length; i++) {
        if (!live.current) return;
        setStatus({ ...o, sources: o.sources.map((s, k) => (k < i ? s : { ...s, done: false, count: -1 })) });
        await new Promise((r) => setTimeout(r, 350));
      }
      if (live.current) setStatus(o);
    } catch (e) {
      if (!live.current) return;
      setError(e instanceof ApiError && e.code === 'LOGIN_REQUIRED' ? '로그인이 끝났어요. 다시 로그인해 주세요.' : (e as Error).message);
      setStage('auth');
    }
  };

  if (stage === 'auth') {
    return (
      <View style={{ gap: 16, paddingHorizontal: 22 }}>
        <View style={{ marginHorizontal: -38 }}><Logo /></View>
        <View style={{ gap: 3, marginTop: -16, marginBottom: 17 }}>
          <T style={{ fontSize: 20, lineHeight: 25, fontWeight: '800' }}>학교 포털로 한 번만 인증하세요</T>
          <Sub style={{ color: C.ink, fontSize: 12, lineHeight: 15 }}>비밀번호는 저장하지 않아요.</Sub>
        </View>
        <View style={{ gap: 12 }}>
        <Field label="학번" value={studentId} onChangeText={(v) => setStudentId(v.replace(/\D/g, '').slice(0, 10))} placeholder="학번 8자리" keyboardType="number-pad" autoComplete="off" autoCorrect={false} />
        <Field label="비밀번호" value={password} onChangeText={setPassword} placeholder="포털 비밀번호" secureTextEntry autoComplete="off" autoCorrect={false} autoCapitalize="none" onSubmitEditing={() => { if (studentId && password) void start(); }} />
        </View>
        <ErrorBox message={error} />
        <Btn title="포털로 인증하기" disabled={!studentId || !password} onPress={() => void start()} />
      </View>
    );
  }

  return (
    <View style={{ gap: 14, paddingTop: 24 }}>
      <H>{done ? '다 가져왔어요' : mode?.loginRequired ? '로그인하는 중이에요' : '가져오는 중이에요'}</H>
      <ErrorBox message={error} />
      {!status ? <Loading label={mode?.loginRequired ? '학교 포털에서 확인하는 중' : '학교 정보를 가져오는 중'} /> : (
        <Card>
          {status.sources.map((s) => (
            <Row key={s.key} style={{ justifyContent: 'space-between' }}>
              <T>{s.label}</T>
              <Sub>{s.count < 0 ? '읽는 중…' : s.count > 0 ? `${s.count}개 ✓` : '없음'}</Sub>
            </Row>
          ))}
        </Card>
      )}
      {done && me ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T>학과 · 학년</T>
            <Sub>{me.department} · {me.profile.year}학년 ✓</Sub>
          </Row>
        </Card>
      ) : null}
      {done ? <Btn title="캘린더로 시작하기" onPress={() => onDone(status!, false)} /> : null}
    </View>
  );
}
