import React from 'react';
import { View } from 'react-native';

/** 정해진 순서로 뿌려 언제 그려도 같은 자리에 있는 별. x, y 는 0~1. */
export const scatter = (n: number, seed: number) => {
  let x = seed;
  const rand = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
  return Array.from({ length: n }, () => ({ x: rand(), y: rand(), o: 0.45 + rand() * 0.55 }));
};

const SKY_STARS = scatter(80, 2026);
/** Figma 의 별 배경. 내용 뒤에 깔고 누르는 것을 막지 않는다. count 는 최대 80. */
export const Stars = React.memo(function Stars({ count = 80 }: { count?: number }) {
  return (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }}>
      {SKY_STARS.slice(0, count).map((d, i) => <View key={i} style={{ position: 'absolute', left: `${d.x * 100}%`, top: `${d.y * 100}%`, width: 2, height: 2, borderRadius: 1, opacity: d.o, backgroundColor: '#97DCFF' }} />)}
    </View>
  );
});
