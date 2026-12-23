import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Catalog, Placed, Task } from '../api';
import { C, DAYS, addDays, dateOf, timeOf } from '../theme';
import { findSection } from './TimetableGrid';
import { Text } from '../text';

const ROW = 38.2;
const DUE = 20;
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
type Block = { key: string; day: number; from: number; to: number; title: string; color: string; done?: boolean };

/** 2-2 주간. 수업은 노랑, 작업 시간은 보라, 개인 일정은 분홍. 시간이 정해진 것만 그리고, 마감은 요일 아래에 개수로 보여 준다. */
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
  // 화면 아래 '이번 주 마감'과 같은 기준으로 센다.
  const dues = days.map((d) => tasks.filter((t) => t.dueAt && !t.startAt && dateOf(t.dueAt) === d));
  const last = Math.max(5, ...blocks.map((b) => b.day), ...dues.map((d, i) => (d.length ? i + 1 : 0)));
  const hasDue = dues.some((d) => d.length > 0);
  const start = Math.min(9, ...blocks.map((b) => Math.floor(b.from / 60)));
  const end = Math.max(18, ...blocks.map((b) => Math.ceil(b.to / 60)));
  const hours = Array.from({ length: end - start }, (_, i) => start + i);
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 26, paddingTop: hasDue ? 13 + DUE : 13 }}>{[...hours, end].map((h) => <Text key={h} style={[s.hour, { height: ROW }]}>{h}</Text>)}</View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row' }}>{Array.from({ length: last }, (_, i) => <Text key={i} style={s.day}>{DAYS[i + 1]}</Text>)}</View>
          {hasDue ? (
            <View style={{ flexDirection: 'row', height: DUE }}>
              {dues.slice(0, last).map((d, i) => (d.length ? (
                <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${DAYS[i + 1]}요일 마감 ${d.length}개`} hitSlop={{ top: 12, bottom: 8 }} onPress={() => onPress(days[i])} style={s.due}>
                  <Text style={[s.dueText, d.every((t) => t.status === 'DONE') && { color: C.faint }]}>마감 {d.length}</Text>
                </Pressable>
              ) : <View key={i} style={s.due} />))}
            </View>
          ) : null}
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
    </View>
  );
}

const s = StyleSheet.create({
  hour: { fontSize: 10, lineHeight: 12, fontWeight: '500', color: C.faint },
  day: { flex: 1, height: 13, lineHeight: 13, textAlign: 'center', fontSize: 11, fontWeight: '700', color: C.faint },
  due: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dueText: { fontSize: 10, lineHeight: 12, fontWeight: '700', color: C.gold },
  rule: { position: 'absolute', left: 0, right: 0, height: 0.75, backgroundColor: C.faint },
  block: { position: 'absolute', paddingHorizontal: 2 },
  fill: { flex: 1, borderRadius: 4, padding: 5, overflow: 'hidden' },
  name: { fontSize: 10, lineHeight: 12, fontWeight: '700', color: C.text },
});
