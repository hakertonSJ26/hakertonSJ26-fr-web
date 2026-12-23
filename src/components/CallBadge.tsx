import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from '../text';
import { C, GLASS } from '../theme';

/** 전화 화면 머리. Figma 전화 수신 화면처럼 별 배경 위에 원형 마크와 Campustar 글자를 올린다. */
export function CallBadge({ state }: { state: string }) {
  return (
    <View style={s.box}>
      <Image source={require('../../assets/stars.png')} style={s.stars} resizeMode="contain" aria-hidden />
      <View style={s.circle}><Image source={require('../../assets/call-mark.png')} style={s.mark} resizeMode="contain" /></View>
      <Image accessibilityLabel="Campustar" source={require('../../assets/call-word.png')} style={s.word} resizeMode="contain" />
      <Text style={s.state}>{state}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  box: { width: 393, maxWidth: '100%', height: 337, alignItems: 'center', paddingTop: 78 },
  stars: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%', opacity: 1 },
  circle: { width: 106, height: 106, borderRadius: 53, alignItems: 'center', justifyContent: 'center', backgroundColor: C.badge, ...GLASS },
  mark: { width: 89, height: 36 },
  word: { width: 174, height: 57, marginTop: -5 },
  state: { color: C.ink, fontSize: 15, lineHeight: 19, fontWeight: '500', marginTop: 4 },
});
