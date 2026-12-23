import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BusyBlock, Catalog } from '../api';
import { C, COURSE_COLORS, DAYS } from '../theme';

const ROW = 40;
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export function findSection(catalog: Catalog, id: string) {
  for (const course of catalog.courses) {
    const section = course.sections.find((x) => x.id === id);
    if (section) return { course, section };
  }
  return null;
}

/** 과목 색은 시간표 안에서 놓인 순서로 정한다. */
export function courseColors(catalog: Catalog, ids: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  ids.forEach((id, i) => { const f = findSection(catalog, id); if (f) out[f.course.name] = COURSE_COLORS[i % COURSE_COLORS.length]; });
  return out;
}

export function TimetableGrid({ catalog, ids, pinned = [], busy = [], onPress }: { catalog: Catalog; ids: string[]; pinned?: string[]; busy?: BusyBlock[]; onPress?: (sectionId: string) => void }) {
  const placed = ids.map((id) => findSection(catalog, id)).filter((x) => x !== null);
  const all = [...placed.flatMap((p) => p.section.times), ...busy];
  const days = Math.max(5, ...all.map((t) => t.day));
  const from = Math.min(9 * 60, ...all.map((t) => Math.floor(minutes(t.start) / 60) * 60));
  const to = Math.max(18 * 60, ...all.map((t) => Math.ceil(minutes(t.end) / 60) * 60));
  const hours = Array.from({ length: (to - from) / 60 }, (_, i) => from / 60 + i);
  const colors = courseColors(catalog, ids);
  const box = (t: { start: string; end: string }) => ({ top: ((minutes(t.start) - from) / 60) * ROW, height: ((minutes(t.end) - minutes(t.start)) / 60) * ROW - 2 });
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: 24, paddingTop: 22 }}>{hours.map((h) => <Text key={h} style={[s.hour, { height: ROW }]}>{h}</Text>)}</View>
      {Array.from({ length: days }, (_, i) => i + 1).map((day) => (
        <View key={day} style={{ flex: 1 }}>
          <Text style={s.day}>{DAYS[day]}</Text>
          <View style={[s.col, { height: hours.length * ROW }]}>
            {hours.map((h, i) => <View key={h} style={[s.rule, { top: i * ROW }]} />)}
            {busy.filter((b) => b.day === day).map((b, i) => <View key={`b${i}`} style={[s.block, box(b), { backgroundColor: C.eventBlock }]}><Text style={s.meta}>{b.label}</Text></View>)}
            {placed.flatMap(({ course, section }) => section.times.filter((t) => t.day === day).map((t, i) => (
              <Pressable key={section.id + i} accessibilityRole="button" accessibilityLabel={`${course.name} ${section.no}분반 ${DAYS[day]} ${t.start.slice(0, 5)}`} disabled={!onPress} onPress={() => onPress?.(section.id)}
                style={[s.block, box(t), { backgroundColor: colors[course.name] }]}>
                <Text style={s.name} numberOfLines={2}>{pinned.includes(section.id) ? '📌' : ''}{course.name}</Text>
                <Text style={s.meta}>{section.no}분반</Text>
              </Pressable>
            )))}
          </View>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  hour: { fontSize: 11, color: C.sub, textAlign: 'center' },
  day: { height: 22, textAlign: 'center', fontSize: 13, fontWeight: '700', color: C.ink },
  col: { borderLeftWidth: 1, borderColor: C.line },
  rule: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderColor: C.line },
  block: { position: 'absolute', left: 1, right: 1, borderRadius: 5, padding: 3, overflow: 'hidden' },
  name: { fontSize: 11, lineHeight: 14, fontWeight: '700', color: C.dark },
  meta: { fontSize: 10, color: C.dark },
});
