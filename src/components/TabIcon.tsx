import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export type TabKey = 'today' | 'calendar' | 'plan' | 'settings';

/** 하단 탭 아이콘. 그림 파일이나 패키지 없이 선으로만 그린다. */
export function TabIcon({ name, color }: { name: TabKey; color: string }) {
  const line = { borderColor: color };
  const fill = { backgroundColor: color };
  return (
    <View style={s.box} aria-hidden>
      {name === 'today' ? <View style={[s.check, line]} /> : null}
      {name === 'calendar' ? (
        <View style={[s.page, line]}>
          <View style={[s.ring, fill, { left: 3 }]} /><View style={[s.ring, fill, { right: 3 }]} />
          <View style={[s.top, fill]} />
          <Text style={[s.day, { color }]}>12</Text>
        </View>
      ) : null}
      {name === 'plan' ? (
        <View style={[s.page, line]}>
          <View style={[s.spine, fill]} />
          <View style={[s.row, fill, { top: 4 }]} /><View style={[s.row, fill, { top: 8 }]} />
        </View>
      ) : null}
      {name === 'settings' ? (
        <>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => <View key={deg} style={[s.tooth, fill, { transform: [{ rotate: `${deg}deg` }, { translateY: -9 }] }]} />)}
          <View style={[s.gear, line]} /><View style={[s.hub, line]} />
        </>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  box: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  check: { width: 18, height: 9, borderLeftWidth: 2, borderBottomWidth: 2, transform: [{ translateY: -2 }, { rotate: '-45deg' }] },
  page: { width: 19, height: 19, borderWidth: 1.5, borderRadius: 3 },
  ring: { position: 'absolute', top: -4, width: 1.5, height: 5 },
  top: { position: 'absolute', left: 0, right: 0, top: 3, height: 1.5 },
  day: { position: 'absolute', left: 0, right: 0, top: 5, fontSize: 8, lineHeight: 10, fontWeight: '800', textAlign: 'center' },
  spine: { position: 'absolute', left: 3, top: 0, bottom: 0, width: 1.5 },
  row: { position: 'absolute', left: 7, right: 2, height: 1.5 },
  tooth: { position: 'absolute', width: 4, height: 3, borderRadius: 1 },
  gear: { position: 'absolute', width: 16, height: 16, borderRadius: 8, borderWidth: 1.5 },
  hub: { position: 'absolute', width: 6, height: 6, borderRadius: 3, borderWidth: 1.5 },
});
