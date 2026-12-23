import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

/** 시작 화면 로고. Figma(CampuStar UI) 시작 화면의 별 배경·건물 마크·글자 그림을 그대로 쓴다. 393×337 기준 자리. */
export function Logo() {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Campustar" style={s.box}>
      <Image source={require('../../assets/stars.png')} style={s.stars} resizeMode="contain" />
      <Image source={require('../../assets/logo-mark.png')} style={s.mark} resizeMode="contain" />
      <Image source={require('../../assets/logo-word.png')} style={s.word} resizeMode="contain" />
    </View>
  );
}

const pct = (n: number, of: number) => `${(n / of) * 100}%` as const;
const s = StyleSheet.create({
  box: { width: '100%', maxWidth: 393, aspectRatio: 393 / 337, alignSelf: 'center' },
  stars: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  mark: { position: 'absolute', left: pct(111, 393), top: pct(108, 337), width: pct(173, 393), height: pct(70, 337) },
  word: { position: 'absolute', left: pct(70, 393), top: pct(178, 337), width: pct(260, 393), height: pct(66, 337) },
});
