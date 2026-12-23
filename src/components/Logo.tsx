import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

/** 시작 화면 로고. Figma(CampuStar UI) 시작 화면의 별 배경·건물 마크·글자 그림을 그대로 쓴다. 393×326 기준 자리. */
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
  box: { width: '100%', maxWidth: 393, aspectRatio: 393 / 326, alignSelf: 'center' },
  stars: { position: 'absolute', left: 0, top: 0, width: '100%', height: pct(337, 326) },
  mark: { position: 'absolute', left: pct(127, 393), top: pct(120, 326), width: pct(141, 393), height: pct(57, 326) },
  word: { position: 'absolute', left: pct(96, 393), top: pct(177, 326), width: pct(209, 393), height: pct(53, 326) },
});
