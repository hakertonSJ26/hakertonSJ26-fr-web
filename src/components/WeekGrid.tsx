import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Catalog, Placed, Task } from '../api';
import { C, DAYS, addDays, dateOf, timeOf } from '../theme';
import { findSection } from './TimetableGrid';

const ROW = 42;
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
type Block = { key: string; day: number; from: number; to: number; title: string; color: string; done?: boolean };

/** 2-2 주간. 수업은 노랑, 작업 시간은 보라, 개인 일정은 분홍. 시간이 정해진 것만 그린다. */
export function WeekGrid({ days, tasks, sections, catalog, onPress }: { days: string[]; tasks: Task[]; sections: Placed[]; catalog: Catalog | null; onPress: (date: string) => void }) {
  const blocks: Block[] = [];
  // 수업은 학기 안에 있는 주에만 그린다.
  const semester = catalog?.semester;
  if (catalog && semester && days[0] >= semester.firstMonday && days[0] < addDays(semester.firstMonday, semester.weeks * 7)) {
    for (const p of sections) {
      const found = findSection(catalog, p.sectionId);
      found?.section.times.forEach((t, i) => blocks.push({ key: `${p.sectionId}-${i}`, day: t.day, from: minutes(t.start), to: minutes(t.end), title: found.course.name, color: C.classBlock }));
    }
  }
  for (const t of tasks) {
    if (!t.startAt || !t.dueAt) continue;
    const day = days.indexOf(dateOf(t.startAt)) + 1;
    if (!day) continue;
    const from = minutes(timeOf(t.startAt));
    const to = dateOf(t.dueAt) === dateOf(t.startAt) ? minutes(timeOf(t.dueAt)) : 24 * 60;
    blocks.push({ key: `t${t.id}`, day, from, to: Math.max(to, from + 30), title: t.title, color: t.type === 'EVENT' && !t.blockFor ? C.eventBlock : C.workBlock, done: t.status === 'DONE' });
  }
  const last = Math.max(5, ...blocks.map((b) => b.day));
  const start = Math.min(9, ...blocks.map((b) => Math.floor(b.from / 60)));
  const end = Math.max(18, ...blocks.map((b) => Math.ceil(b.to / 60)));
  const hours = Array.from({ length: end - start }, (_, i) => start + i);
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 24, paddingTop: 24 }}>{[...hours, end].map((h) => <Text key={h} style={[s.hour, { height: ROW }]}>{h}</Text>)}</View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row' }}>{Array.from({ length: last }, (_, i) => <Text key={i} style={s.day}>{DAYS[i + 1]}</Text>)}</View>
          <View style={{ height: hours.length * ROW }}>
            {[...hours, end].map((h, i) => <View key={h} style={[s.rule, { top: i * ROW }]} />)}
            {blocks.map((b) => (
              <Pressable key={b.key} accessibilityRole="button" accessibilityLabel={`${DAYS[b.day]}요일 ${b.title}`} onPress={() => onPress(days[b.day - 1])}
                style={[s.block, { left: `${((b.day - 1) / last) * 100}%`, width: `${100 / last}%`, top: (b.from / 60 - start) * ROW + 1, height: ((b.to - b.from) / 60) * ROW - 2 }]}>
                <View style={[s.fill, { backgroundColor: b.color, opacity: b.done ? 0.45 : 1 }]}><Text style={s.name}>{b.title}</Text></View>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
      <View style={s.legend}>
        {[['수업', C.classBlock], ['작업 시간', C.workBlock], ['개인 일정', C.eventBlock]].map(([name, color]) => (
          <View key={name} style={s.key}><View style={[s.swatch, { backgroundColor: color }]} /><Text style={s.keyText}>{name}</Text></View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hour: { fontSize: 11, color: C.sub, textAlign: 'center' },
  day: { flex: 1, height: 24, textAlign: 'center', fontSize: 12, fontWeight: '600', color: C.sub },
  rule: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: C.line },
  block: { position: 'absolute', paddingHorizontal: 1.5 },
  fill: { flex: 1, borderRadius: 5, padding: 4, overflow: 'hidden' },
  name: { fontSize: 11, lineHeight: 14, fontWeight: '700', color: C.dark },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  key: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  keyText: { fontSize: 12, color: C.sub },
});
