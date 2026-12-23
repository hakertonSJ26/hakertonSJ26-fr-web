import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Forecast } from '../api';
import { C } from '../theme';
import { Row, Sub } from '../ui';
import { Text } from '../text';

const HEIGHT = 150;

/** 과목별로 쌓은 주차별 막대. compare 를 주면 다른 조합의 합계를 가로선으로 겹친다. */
export function LoadChart({ forecast, colors, compare, compareLabel, selected, onSelect }: {
  forecast: Forecast; colors: Record<string, string>; compare?: Forecast | null; compareLabel?: string; selected: number | null; onSelect: (week: number) => void;
}) {
  const max = Math.max(forecast.capacity, forecast.peakHours, compare?.peakHours ?? 0) * 1.12;
  const y = (h: number) => (h / max) * HEIGHT;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ height: HEIGHT + 20 }}>
        <View style={[s.capacity, { bottom: 20 + y(forecast.capacity) }]}><Text style={s.capacityText}>감당 {forecast.capacity}시간</Text></View>
        <View style={{ flexDirection: 'row', flex: 1 }}>
          {forecast.weeks.map((w, i) => (
            <Pressable key={w.week} accessibilityRole="button" accessibilityLabel={`${w.week}주차 ${w.hours}시간${w.storm ? ' 폭풍 주간' : ''}`} onPress={() => onSelect(w.week)}
              style={[s.week, w.storm && { backgroundColor: C.stormSoft }, selected === w.week && { backgroundColor: C.line }]}>
              <View style={{ height: HEIGHT, justifyContent: 'flex-end' }}>
                {Object.entries(w.byCourse).map(([name, h]) => <View key={name} style={{ height: y(h), backgroundColor: colors[name] ?? C.sub, marginHorizontal: 2, borderTopWidth: 1, borderColor: C.dark }} />)}
                {compare ? <View style={[s.compare, { bottom: y(compare.weeks[i]?.hours ?? 0) }]} /> : null}
              </View>
              <Text style={[s.label, w.storm && { color: C.storm, fontWeight: '800' }]}>{w.week}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <Row style={{ flexWrap: 'wrap', columnGap: 12, rowGap: 4 }}>
        {Object.entries(colors).map(([name, color]) => <Row key={name} style={{ gap: 4 }}><View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: color }} /><Sub style={{ fontSize: 12 }}>{name}</Sub></Row>)}
        {compare ? <Row style={{ gap: 4 }}><View style={{ width: 14, height: 3, backgroundColor: C.ink }} /><Sub style={{ fontSize: 12 }}>{compareLabel}</Sub></Row> : null}
      </Row>
    </View>
  );
}

const s = StyleSheet.create({
  week: { flex: 1, borderRadius: 4 },
  label: { height: 20, textAlign: 'center', fontSize: 11, lineHeight: 20, color: C.sub },
  compare: { position: 'absolute', left: 0, right: 0, height: 3, backgroundColor: C.ink },
  capacity: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed', borderColor: C.danger },
  capacityText: { fontSize: 11, color: C.danger, marginTop: -16 },
});
