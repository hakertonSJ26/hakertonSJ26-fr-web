import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import type { Forecast } from '../api';
import { C } from '../theme';
import { Text } from '../text';
import { scatter } from './Stars';

const W = 393, H = 312;
// Figma 의 별 자리(393 기준). 1주차부터 ㄹ자로 이어진다.
const SPOTS = [[85, 45], [164, 13], [224, 38], [291, 16], [322, 78], [255, 112], [163, 92], [77, 130], [68, 184], [155, 196], [230, 176], [319, 190], [323, 247], [271, 278], [140, 268], [77, 281]];
/** 선과 겹치지 않게 이름을 옆에 두는 주. */
const SIDE: Record<number, 'left' | 'right'> = { 8: 'right', 12: 'left' };
const DUST = scatter(110, 16);
// Figma: 한가한 주는 하늘색, 보통은 노랑, 바쁘면 주황, 가장 바쁜 주는 빨강.
const COLORS: [number, string][] = [[0, '#9EC3D6'], [0.45, '#FFE29B'], [0.75, '#FFA05C'], [0.97, '#F94040']];

/** 16주 별자리. 크고 붉을수록 바쁜 주. scale 은 가장 붉은 별의 시간이라, 분반을 바꿔도 같은 기준으로 비교된다. */
export function Constellation({ forecast, scale, selected, onSelect }: { forecast: Forecast; scale: number; selected: number | null; onSelect: (week: number) => void }) {
  const [width, setWidth] = useState(W);
  const k = width / W;
  const stars = forecast.weeks.slice(0, SPOTS.length).map((w, i) => {
    const r = scale > 0 ? Math.min(1, w.hours / scale) : 0;
    return { w, x: SPOTS[i][0] * k, y: SPOTS[i][1] * k + 8, size: 13 + 32 * r ** 1.6, color: COLORS.filter(([from]) => r >= from).pop()![1] };
  });
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: H * k + 8 }}>
      {DUST.map((d, i) => <View key={i} style={[s.dust, { left: d.x * width, top: d.y * H * k, opacity: d.o }]} />)}
      {stars.slice(1).map((b, i) => {
        const a = stars[i];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        return <View key={b.w.week} style={[s.line, { left: (a.x + b.x) / 2 - len / 2, top: (a.y + b.y) / 2 - 0.6, width: len, transform: [{ rotate: `${Math.atan2(b.y - a.y, b.x - a.x)}rad` }] }]} />;
      })}
      {stars.map(({ w, x, y, size, color }) => {
        const on = selected === w.week;
        const ring = size + 16;
        const side = on ? undefined : SIDE[w.week];
        const box = Math.max(44, ring);
        return (
          <Pressable key={w.week} accessibilityRole="button" accessibilityLabel={`${w.week}주차 ${w.hours}시간`} accessibilityState={{ selected: on }} onPress={() => onSelect(w.week)} style={{ position: 'absolute', left: x - box / 2, top: y - box / 2, width: box, height: box + 14, alignItems: 'center' }}>
            <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
              {on ? <View style={{ position: 'absolute', width: ring, height: ring, borderRadius: ring / 2, borderWidth: 1.5, borderColor: C.gold }} /> : null}
              <Image source={require('../../assets/icons/star.png')} tintColor={color} style={{ width: size, height: size }} />
            </View>
            <Text style={[s.week, side ? { top: box / 2 + 2, left: side === 'right' ? box / 2 + size / 2 - 4 : box / 2 - size / 2 - 40 } : { top: box / 2 + (on ? ring : size) / 2 + 2, left: box / 2 - 22 }, on && { fontWeight: '800' }]}>{w.week}주</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  dust: { position: 'absolute', width: 1.5, height: 1.5, borderRadius: 1, backgroundColor: '#97DCFF' },
  line: { position: 'absolute', height: 1.6, backgroundColor: '#5B4BA6' },
  week: { position: 'absolute', color: C.ink, fontSize: 12, lineHeight: 15, fontWeight: '500', width: 44, textAlign: 'center' },
});
