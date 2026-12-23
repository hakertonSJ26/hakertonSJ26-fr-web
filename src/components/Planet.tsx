import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { Role } from '../api';
import { C } from '../theme';

export type PlanetRole = Extract<Role, 'LIFE' | 'GRADE' | 'GRAD'>;
export const PLANETS: PlanetRole[] = ['LIFE', 'GRADE', 'GRAD'];
export const isPlanet = (r: Role): r is PlanetRole => (PLANETS as Role[]).includes(r);

/** happy 웃음, angry 싸우는 중, ko 져서 어지러움. */
export type Face = 'happy' | 'angry' | 'ko';

/** Figma 의 납작한 행성. size 는 공의 지름이고, 고리는 그 밖으로 나간다. */
export function Planet({ color, size, ring, face = 'happy' }: { color: string; size: number; ring?: boolean; face?: Face }) {
  const u = size / 100;
  const at = (x: number, y: number, w: number, h: number) => ({ position: 'absolute', left: (50 + x - w / 2) * u, top: (50 + y - h / 2) * u, width: w * u, height: h * u }) as const;
  const arc = (y: number, down: boolean) => [at(0, y, 27, 14), { borderColor: C.dark, borderWidth: 6 * u }, down
    ? { borderTopWidth: 0, borderBottomLeftRadius: 14 * u, borderBottomRightRadius: 14 * u }
    : { borderBottomWidth: 0, borderTopLeftRadius: 14 * u, borderTopRightRadius: 14 * u }];
  const bar = (x: number, y: number, w: number, deg: number) => [at(x, y, w, 6.5), { borderRadius: 4 * u, backgroundColor: C.dark, transform: [{ rotate: `${deg}deg` }] }];
  return (
    <View style={{ width: size, height: size }}>
      {ring ? <View style={[at(0, 0, 156, 46), { borderRadius: 78 * u, borderWidth: 11 * u, borderColor: '#FFE3F0', transform: [{ rotate: '-20deg' }] }]} /> : null}
      <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, backgroundColor: color }]} />
      {face === 'ko' ? [-17, 17].flatMap((x) => [<View key={`a${x}`} style={bar(x, 0, 18, 45)} />, <View key={`b${x}`} style={bar(x, 0, 18, -45)} />])
        : [-15.5, 15.5].map((x) => <View key={x} style={[at(x, face === 'angry' ? 4 : 1, 13, 13), { borderRadius: 7 * u, backgroundColor: C.dark }]} />)}
      {face === 'angry' ? <><View style={bar(-19, -14, 27, 28)} /><View style={bar(19, -14, 27, -28)} /></> : null}
      {face === 'happy' ? <View style={arc(16, true)} /> : <View style={arc(23, false)} />}
    </View>
  );
}
