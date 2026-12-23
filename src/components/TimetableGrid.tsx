import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { BusyBlock, Catalog } from '../api';
import { C, COURSE_COLORS, DAYS } from '../theme';
import { Text } from '../text';

const ROW = 27;
const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** 긴 과목명은 비슷한 길이로 나눠 한 글자만 떨어지지 않게 한다. */
const twoLines = (name: string) => {
  if (name.length <= 4 || /\s/.test(name)) return name;
  const n = Math.ceil(name.length / Math.ceil(name.length / 5));
  return name.match(new RegExp(`.{1,${n}}`, 'g'))!.join('\n');
};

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

export function TimetableGrid({ catalog, ids, pinned = [], busy = [], free, onPress }: { catalog: Catalog; ids: string[]; pinned?: string[]; busy?: BusyBlock[]; free?: boolean; onPress?: (sectionId: string) => void }) {
  const placed = ids.map((id) => findSection(catalog, id)).filter((x) => x !== null);
  // 수업이 있는 요일과 시간만 보여 준다. 비워 둔 시간은 그 안에 들어올 때만 그린다.
  const times = placed.flatMap((p) => p.section.times);
  const days = Math.max(5, ...times.map((t) => t.day));
  const from = Math.min(10 * 60, ...times.map((t) => Math.floor(minutes(t.start) / 60) * 60));
  const to = Math.max(17 * 60, ...times.map((t) => Math.ceil(minutes(t.end) / 60) * 60));
  const shownBusy = busy.filter((b) => minutes(b.end) > from && minutes(b.start) < to);
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from / 60 + i);
  const colors = courseColors(catalog, ids);
  const box = (t: { start: string; end: string }) => {
    const a = Math.max(from, minutes(t.start)), b = Math.min(to, minutes(t.end));
    return { top: ((a - from) / 60) * ROW + 1, height: ((b - a) / 60) * ROW - 2 };
  };
  const isFree = (day: number) => !!free && times.length > 0 && day <= 5 && !times.some((t) => t.day === day);
  return (
    <View style={{ flexDirection: 'row' }}>
      <View style={{ width: 28, paddingTop: 20, marginBottom: -14 }}>{hours.map((h) => <Text key={h} style={[s.hour, { height: ROW }]}>{h}</Text>)}</View>
      {Array.from({ length: days }, (_, i) => i + 1).map((day) => (
        <View key={day} style={{ flex: 1 }}>
          <Text style={[s.day, isFree(day) && { color: C.gold }]}>{DAYS[day]}</Text>
          <View style={[s.col, { height: (hours.length - 1) * ROW }]}>
            {hours.map((h, i) => <View key={h} style={[s.rule, { top: i * ROW }]} />)}
            {isFree(day) && !shownBusy.some((b) => b.day === day) ? <View style={s.free}><Text style={s.freeText}>공강</Text></View> : null}
            {shownBusy.filter((b) => b.day === day).map((b, i) => <View key={`b${i}`} style={[s.block, box(b), { backgroundColor: C.eventBlock }]}><Text style={s.meta}>{b.label}</Text></View>)}
            {placed.flatMap(({ course, section }) => section.times.filter((t) => t.day === day).map((t, i) => (
              <Pressable key={section.id + i} accessibilityRole="button" accessibilityLabel={`${course.name} ${section.no}분반 ${DAYS[day]} ${t.start.slice(0, 5)}`} disabled={!onPress} onPress={() => onPress?.(section.id)}
                style={[s.block, box(t), { backgroundColor: colors[course.name] }]}>
                <Text style={s.name} numberOfLines={3}>{pinned.includes(section.id) ? '📌' : ''}{twoLines(course.name)}</Text>
              </Pressable>
            )))}
          </View>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  hour: { fontSize: 12, lineHeight: 14, fontWeight: '600', color: '#CFCADF' },
  day: { height: 27, lineHeight: 16, textAlign: 'center', fontSize: 13, fontWeight: '700', color: C.ink },
  col: {},
  rule: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#332D50' },
  block: { position: 'absolute', left: 1.5, right: 1.5, borderRadius: 8, paddingHorizontal: 2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 11, lineHeight: 13, fontWeight: '700', color: C.dark, textAlign: 'center' },
  meta: { fontSize: 11, fontWeight: '700', color: C.dark },
  free: { position: 'absolute', left: 1.5, right: 1.5, top: 1, bottom: 0, borderRadius: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#A8946A', alignItems: 'center', justifyContent: 'center' },
  freeText: { fontSize: 12, lineHeight: 15, fontWeight: '800', color: C.gold },
});
