import React from 'react';
import { Image } from 'react-native';

export type TabKey = 'today' | 'calendar' | 'plan' | 'settings';
const ICONS = {
  today: require('../../assets/icons/today.png'),
  calendar: require('../../assets/icons/calendar.png'),
  plan: require('../../assets/icons/plan.png'),
  settings: require('../../assets/icons/settings.png'),
};

/** 하단 탭 아이콘. Figma 네비게이션바 모양을 흰색 그림으로 두고 색만 입힌다. */
export function TabIcon({ name, color }: { name: TabKey; color: string }) {
  return <Image source={ICONS[name]} tintColor={color} style={{ width: 20, height: 20 }} aria-hidden />;
}
