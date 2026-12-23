import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import type { Forecast } from '../api';
import { C } from '../theme';
import { Text } from '../text';

const W = 393, H = 352;
// 디자인의 별 자리(393 기준). 1주차부터 ㄹ자로 이어진다.
const SPOTS = [[52, 32], [140, 13], [232, 40], [322, 16], [347, 98], [262, 120], [166, 98], [66, 122], [48, 207], [152, 203], [262, 207], [338, 191], [336, 281], [246, 299], [149, 281], [57, 303]];
const DUST = [[8, 60], [58, 4], [108, 62], [214, 2], [262, 54], [308, 72], [386, 40], [84, 144], [130, 128], [210, 188], [376, 160], [20, 250], [218, 281], [98, 330], [300, 322], [380, 300], [196, 340]];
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
      {DUST.map(([x, y], i) => <View key={i} style={[s.dust, { left: x * k, top: y * k, opacity: 0.25 + (i % 3) * 0.2 }]} />)}
      {stars.slice(1).map((b, i) => {
        const a = stars[i];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        return <View key={b.w.week} style={[s.line, { left: (a.x + b.x) / 2 - len / 2, top: (a.y + b.y) / 2 - 0.6, width: len, transform: [{ rotate: `${Math.atan2(b.y - a.y, b.x - a.x)}rad` }] }]} />;
      })}
      {stars.map(({ w, x, y, size, color }) => {
        const on = selected === w.week;
        const ring = size + 16;
        const box = Math.max(44, ring);
        return (
          <Pressable key={w.week} accessibilityRole="button" accessibilityLabel={`${w.week}주차 ${w.hours}시간`} accessibilityState={{ selected: on }} onPress={() => onSelect(w.week)} style={{ position: 'absolute', left: x - box / 2, top: y - box / 2, width: box, height: box + 14, alignItems: 'center' }}>
            <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
              {on ? <View style={{ position: 'absolute', width: ring, height: ring, borderRadius: ring / 2, borderWidth: 1.5, borderColor: C.gold }} /> : null}
              <Image source={require('../../assets/icons/star.png')} tintColor={color} style={{ width: size, height: size }} />
            </View>
            <Text style={[s.week, { top: box / 2 + (on ? ring : size) / 2 + 2 }, on && { fontWeight: '800' }]}>{w.week}주</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  dust: { position: 'absolute', width: 2, height: 2, borderRadius: 1, backgroundColor: '#9ADCF5' },
  line: { position: 'absolute', height: 1.6, backgroundColor: '#5B4BA6' },
  week: { position: 'absolute', color: C.ink, fontSize: 12, lineHeight: 15, fontWeight: '500', width: 44, textAlign: 'center' },
});
