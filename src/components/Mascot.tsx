import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { C } from '../theme';

export type Mood = 'happy' | 'tired' | 'down' | 'stern';

/** 일정이. 수화기를 머리에 얹은 달력. 쓰러지면 옆으로 눕는다. */
export function Mascot({ mood = 'happy', size = 72 }: { mood?: Mood; size?: number }) {
  const tilt = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(tilt, { toValue: mood === 'down' ? 1 : 0, duration: 350, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [mood, tilt]);
  const u = size / 72;
  const eye = mood === 'down' ? { width: 10 * u, height: 2.5 * u } : mood === 'tired' ? { width: 8 * u, height: 4 * u } : { width: 7 * u, height: 7 * u };
  const mouth = mood === 'happy'
    ? { width: 16 * u, height: 8 * u, borderBottomWidth: 3 * u, borderBottomLeftRadius: 10 * u, borderBottomRightRadius: 10 * u }
    : { width: 12 * u, height: 3 * u, backgroundColor: C.dark };
  return (
    <Animated.View accessibilityLabel="일정이" style={{ width: size, height: size, transform: [{ rotate: tilt.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '88deg'] }) }] }}>
      <View style={[s.handset, { width: 60 * u, height: 12 * u, borderRadius: 6 * u, left: 6 * u }]} />
      <View style={[s.ear, { width: 14 * u, height: 18 * u, borderRadius: 5 * u, left: 3 * u }]} />
      <View style={[s.ear, { width: 14 * u, height: 18 * u, borderRadius: 5 * u, right: 3 * u }]} />
      <View style={[s.body, { left: 10 * u, top: 14 * u, width: 52 * u, height: 54 * u, borderRadius: 10 * u, borderWidth: 3 * u }]}>
        <View style={{ height: 9 * u, backgroundColor: mood === 'stern' ? C.reject : mood === 'down' ? C.quiet : C.main }} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', height: 20 * u, paddingHorizontal: 6 * u }}>
          <View style={[eye, s.ink, { borderRadius: 4 * u }]} />
          <View style={[eye, s.ink, { borderRadius: 4 * u }]} />
        </View>
        <View style={[{ alignSelf: 'center', borderColor: C.dark }, mouth]} />
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  handset: { position: 'absolute', top: 0, backgroundColor: C.gold },
  ear: { position: 'absolute', top: 2, backgroundColor: C.gold },
  body: { position: 'absolute', backgroundColor: C.white, borderColor: C.dark, overflow: 'hidden' },
  ink: { backgroundColor: C.dark },
});
