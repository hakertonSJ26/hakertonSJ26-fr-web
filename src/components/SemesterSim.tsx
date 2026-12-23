import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Semester } from '../api';
import { C } from '../theme';
import { Btn, H, Row, Sub, T } from '../ui';
import { Mascot, type Mood } from './Mascot';

/** 16주를 한 주씩 미리 살아 본다. 쓰러지는 주에서 멈춘다. */
export function SemesterSim({ data }: { data: Semester }) {
  const [week, setWeek] = useState(0); // 0 은 시작 전
  const { weeks, collapseWeek } = data.forecast;
  const last = collapseWeek ?? weeks.length;
  const playing = week > 0 && week < last;
  useEffect(() => setWeek(0), [data]);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setWeek((w) => w + 1), 900);
    return () => clearTimeout(t);
  }, [week, playing]);
  const now = week > 0 ? weeks[week - 1] : null;
  const energy = now?.energy ?? 100;
  const mood: Mood = energy <= 0 ? 'down' : energy < 50 ? 'tired' : 'happy';
  const color = energy <= 0 ? C.storm : energy < 50 ? C.pink : C.call;
  return (
    <View style={{ gap: 12 }}>
      <H>가상 학기 미리 살아보기</H>
      <Row style={{ gap: 16 }}>
        <Mascot mood={mood} size={84} />
        <View style={{ flex: 1, gap: 6 }}>
          <T style={{ fontWeight: '700' }}>{now ? data.lines[week - 1] : '이 시간표로 16주를 미리 살아 볼게요.'}</T>
          <View accessibilityLabel={`에너지 ${energy}`} style={s.gauge}><View style={{ width: `${energy}%`, backgroundColor: color, height: '100%' }} /></View>
          <Sub>에너지 {energy} / 100</Sub>
        </View>
      </Row>
      {week === last ? <T style={{ color: collapseWeek ? C.danger : C.call, fontWeight: '800' }}>{data.ending}</T> : null}
      <Btn title={playing ? `${week}주차를 지나는 중` : week === 0 ? '미리 살아보기' : '다시 보기'} tone="soft" disabled={playing} onPress={() => setWeek(1)} />
    </View>
  );
}

const s = StyleSheet.create({ gauge: { height: 14, borderRadius: 7, backgroundColor: C.line, overflow: 'hidden' } });
