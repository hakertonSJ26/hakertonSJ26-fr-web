import React from 'react';
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type StyleProp, type TextInputProps, type TextProps, type TextStyle } from 'react-native';

/** App 이 처음에 불러오는 글꼴. Figma 와 같이 본문은 SUIT, 달 이름은 Dimbo. */
export const FONTS = {
  'SUIT-Regular': require('../assets/fonts/SUIT-Regular.otf'),
  'SUIT-Medium': require('../assets/fonts/SUIT-Medium.otf'),
  'SUIT-SemiBold': require('../assets/fonts/SUIT-SemiBold.otf'),
  'SUIT-Bold': require('../assets/fonts/SUIT-Bold.otf'),
  'SUIT-ExtraBold': require('../assets/fonts/SUIT-ExtraBold.otf'),
  'SUIT-Heavy': require('../assets/fonts/SUIT-Heavy.otf'),
  Dimbo: require('../assets/fonts/Dimbo-Regular.ttf'),
};
const BY_WEIGHT: Record<string, string> = {
  normal: 'SUIT-Regular', bold: 'SUIT-Bold', 400: 'SUIT-Regular', 500: 'SUIT-Medium', 600: 'SUIT-SemiBold', 700: 'SUIT-Bold', 800: 'SUIT-ExtraBold', 900: 'SUIT-Heavy',
};

/** 휴대폰은 굵기마다 글꼴 파일이 달라서 fontWeight 를 글꼴 이름으로 바꾼다. */
function withFont(style: StyleProp<TextStyle>): TextStyle {
  const { fontWeight, ...rest } = StyleSheet.flatten(style) ?? {};
  return { ...rest, fontFamily: rest.fontFamily ?? BY_WEIGHT[String(fontWeight ?? 400)] ?? 'SUIT-Regular' };
}

export const Text = ({ style, ...props }: TextProps) => <RNText {...props} style={withFont(style)} />;
export const TextInput = ({ style, ...props }: TextInputProps) => <RNTextInput {...props} style={withFont(style)} />;
