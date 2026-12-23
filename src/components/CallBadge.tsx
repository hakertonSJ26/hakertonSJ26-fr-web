import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

/** 전화 화면 머리. Figma 전화 수신 화면처럼 별 배경 위에 원형 마크와 Campustar 글자를 올린다. */
export function CallBadge({ state }: { state: string }) {
  return (
    <View style={s.box}>
      <Image source={require('../../assets/stars.png')} style={s.stars} resizeMode="cover" aria-hidden />
      <View style={s.circle}><Image source={require('../../assets/call-mark.png')} style={s.mark} resizeMode="contain" /></View>
      <Image accessibilityLabel="Campustar" source={require('../../assets/call-word.png')} style={s.word} resizeMode="contain" />
      <Text style={s.state}>{state}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  box: { width: '100%', maxWidth: 393, height: 300, alignItems: 'center', justifyContent: 'center' },
  stars: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, width: '100%', height: '100%', opacity: 0.9 },
  circle: { width: 106, height: 106, borderRadius: 53, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(119,96,163,0.45)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  mark: { width: 89, height: 36 },
  word: { width: 174, height: 57, marginTop: -6 },
  state: { color: '#E4E0DC', fontSize: 15, marginTop: 2 },
});
