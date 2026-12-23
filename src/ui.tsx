import React, { useRef } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, GLASS, SKY } from './theme';
import { Text, TextInput } from './text';
import { Stars } from './components/Stars';

export function T({ children, style, lines }: { children: React.ReactNode; style?: StyleProp<TextStyle>; lines?: number }) {
  return <Text style={[s.text, style]} numberOfLines={lines}>{children}</Text>;
}
export const H = ({ children }: { children: React.ReactNode }) => <Text accessibilityRole="header" style={s.h}>{children}</Text>;
export const Sub = ({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) => <Text style={[s.sub, style]}>{children}</Text>;
export const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.card, style]}>{children}</View>;
/** 일정 한 줄. 할 일은 보라(main), 정해진 일정이나 끝난 일은 크림색(cream). done 은 오늘 끝낸 일(보라 테두리). */
export function Pill({ tone, left, right, title, lines = [], struck, done, onPress, label, children }: { tone: 'main' | 'cream'; left?: React.ReactNode; right?: React.ReactNode; title: string; lines?: (string | null | false | undefined)[]; struck?: boolean; done?: boolean; onPress?: () => void; label?: string; children?: React.ReactNode }) {
  const main = tone === 'main';
  const muted = done ? C.done : C.darkSub;
  return (
    <View style={[s.pill, !!left && s.pillLeft, { backgroundColor: main ? C.main : C.cream }, done && { boxShadow: `inset 0 0 0 2px ${C.main}` }]}>
      {/* 알약 전체를 누르는 버튼. 안의 작은 버튼과 겹치지 않게 뒤에 깐다. */}
      {onPress ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={StyleSheet.absoluteFill} /> : null}
      <View pointerEvents="box-none" style={[s.row, { gap: 10 }]}>
        {left}
        <View pointerEvents={onPress ? 'none' : 'auto'} style={{ flex: 1, gap: 3 }}>
            <Text style={[s.pillTitle, { color: main ? C.ink : muted }, struck && { textDecorationLine: 'line-through' }, !!right && { paddingRight: 52 }]}>{title}</Text>
          {lines.filter(Boolean).map((x, i) => <Text key={i} style={[s.pillText, { color: main ? C.ink : muted }, !!right && i === 0 && { paddingRight: 44 }]}>{x}</Text>)}
        </View>
      </View>
      {right ? <View pointerEvents="box-none" style={left ? s.pillTop : s.pillMiddle}>{right}</View> : null}
      {children}
    </View>
  );
}
/** 알약 안에 들어가는 작은 버튼. */
export function MiniBtn({ title, onPress, on = 'main' }: { title: string; onPress: () => void; on?: 'main' | 'cream' }) {
  return (
    <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress} style={({ pressed }) => [s.mini, { backgroundColor: on === 'main' ? C.cream : C.quiet, opacity: pressed ? 0.7 : 1 }]}>
      <Text style={{ fontSize: 11, lineHeight: 14, fontWeight: '700', color: on === 'main' ? C.deep : C.ink }}>{title}</Text>
    </Pressable>
  );
}
export const Row = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[s.row, style]}>{children}</View>;

type Tone = 'main' | 'soft' | 'danger';
export function Btn({ title, onPress, tone = 'main', disabled, style }: { title: string; onPress: () => void; tone?: Tone; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const bg = tone === 'main' ? C.main : tone === 'danger' ? C.dangerSoft : 'rgba(255,255,255,0.16)';
  const fg = tone === 'main' ? C.white : tone === 'danger' ? C.danger : C.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }, style]}>
      <Text style={[s.btnText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ title, on, onPress, color = C.main }: { title: string; on?: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress} style={[s.chip, on && { backgroundColor: color, borderColor: color }]}>
      <Text style={[s.chipText, on && { color: C.white }]}>{title}</Text>
    </Pressable>
  );
}

export function Tag({ title, bg = C.inset, fg = C.sub }: { title: string; bg?: string; fg?: string }) {
  return <View style={[s.tag, { backgroundColor: bg }]}><Text style={[s.tagText, { color: fg }]}>{title}</Text></View>;
}

export function Stepper({ label, value, onChange, min, max, step = 1, unit = '' }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; unit?: string }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <T>{label}</T>
      <Row>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} 줄이기`} disabled={value <= min} onPress={() => onChange(Math.max(min, value - step))} style={[s.step, value <= min && { opacity: 0.35 }]}><Text style={s.stepText}>−</Text></Pressable>
        <T style={{ minWidth: 58, textAlign: 'center', fontWeight: '700' }}>{value}{unit}</T>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} 늘리기`} disabled={value >= max} onPress={() => onChange(Math.min(max, value + step))} style={[s.step, value >= max && { opacity: 0.35 }]}><Text style={s.stepText}>+</Text></Pressable>
      </Row>
    </Row>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} aria-checked={value} hitSlop={10} onPress={() => onChange(!value)} style={[s.toggle, { backgroundColor: value ? C.main : C.line, alignItems: value ? 'flex-end' : 'flex-start' }]}>
      <View style={s.knob} />
    </Pressable>
  );
}

export function Field({ label, error, style, ...props }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={[{ gap: 5 }, style]}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor="#A9A3C4" style={[s.input, props.multiline && { minHeight: 110, paddingTop: 10, textAlignVertical: 'top' }, !!error && { borderColor: C.danger }]} {...props} />
      {error ? <Text style={{ color: C.danger, fontSize: 13 }}>{error}</Text> : null}
    </View>
  );
}

/** 입력칸이 아닌 것 위에 붙이는 이름. Field 의 이름과 같은 모양. */
export const Label = ({ children }: { children: React.ReactNode }) => <Text style={s.label}>{children}</Text>;

/** 이름을 왼쪽에 두는 짧은 입력칸. Figma 일정 추가의 "시작 [18:00]  끝 [20:00]". */
export function InlineField({ label, style, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={[s.row, { gap: 14 }, style]}>
      <Text style={[s.label, { flexShrink: 0 }]}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor="#A9A3C4" style={[s.input, { width: 102, minHeight: 37, borderRadius: 19, textAlign: 'center', paddingHorizontal: 8 }]} {...props} />
    </View>
  );
}

export const ErrorBox = ({ message }: { message: string | null }) =>
  message ? <View accessibilityRole="alert" style={s.error}><Text style={{ color: C.danger, fontSize: 15, lineHeight: 21 }}>{message}</Text></View> : null;
export const Loading = ({ label }: { label: string }) => <Row style={{ justifyContent: 'center', padding: 24 }}><ActivityIndicator color={C.gold} /><Sub>{label}</Sub></Row>;

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const inset = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={[s.sheet, { paddingBottom: 16 + inset.bottom }]}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
            <View style={{ flex: 1 }}><Text accessibilityRole="header" style={s.sheetTitle}>{title}</Text></View>
            <Pressable accessibilityRole="button" hitSlop={10} onPress={onClose} style={({ pressed }) => [s.close, { opacity: pressed ? 0.7 : 1 }]}><Text style={s.closeText}>닫기</Text></Pressable>
          </Row>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** 화면 전체를 덮는 페이지. Figma 재판·판결 화면처럼 "‹ 제목" 머리와 그라데이션 배경을 쓴다. footer 는 아래에 붙는다. follow 면 내용이 늘 때 끝으로 내려간다(채팅). */
export function Page({ title, onBack, children, footer, follow, action, lead, stars }: { title: string; onBack: () => void; children: React.ReactNode; /** 제목 오른쪽 버튼 */ action?: { title: string; onPress: () => void } | null; /** 제목 아래에 고정하는 금색 한 줄 */ lead?: string; /** 별 배경 */ stars?: boolean; footer?: React.ReactNode; follow?: boolean }) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const inset = useSafeAreaInsets();
  return (
    <Modal animationType="slide" onRequestClose={onBack}>
      <View style={[s.page, { paddingTop: Math.max(87, inset.top + 16), paddingBottom: Math.max(44, inset.bottom + 10) }]}>
        {stars ? <Stars /> : null}
        <View style={s.top}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${title} 닫기`} hitSlop={12} onPress={onBack} style={{ flexShrink: 1 }}>
            <Text style={s.backText}>{'<'} {title}</Text>
          </Pressable>
          {action ? <Pressable accessibilityRole="button" hitSlop={10} onPress={action.onPress} style={({ pressed }) => [s.action, pressed && { opacity: 0.75 }]}><Text style={s.actionText}>{action.title}</Text></Pressable> : null}
        </View>
        {lead ? <Text style={s.lead}>{lead}</Text> : null}
        <ScrollView style={lead ? { marginHorizontal: -30 } : undefined} ref={scroll} onContentSizeChange={() => { if (follow) scroll.current?.scrollToEnd({ animated: true }); }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10, paddingBottom: 24, paddingHorizontal: lead ? 30 : 0 }}>{children}</ScrollView>
        {footer ? <View style={{ gap: 10, paddingTop: 8 }}>{footer}</View> : null}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, ...SKY, paddingHorizontal: 30, width: '100%' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 30, marginBottom: 27, marginLeft: -7, marginRight: -2 },
  action: { minWidth: 74, minHeight: 29, borderRadius: 15, backgroundColor: C.cream, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: C.dark, fontSize: 14, lineHeight: 18, fontWeight: '700' },
  backText: { color: C.white, fontSize: 24, lineHeight: 30, fontWeight: '800' },
  lead: { color: C.gold, fontSize: 14, lineHeight: 17, fontWeight: '700', marginLeft: 13, marginTop: -1, marginBottom: 10 },
  text: { color: C.ink, fontSize: 16, lineHeight: 23 },
  h: { color: C.ink, fontSize: 19, lineHeight: 26, fontWeight: '800' },
  sub: { color: C.sub, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: C.card, borderRadius: 29, ...GLASS, padding: 18, gap: 10 },
  pill: { borderRadius: 28, minHeight: 60, justifyContent: 'center', paddingVertical: 11, paddingHorizontal: 18, gap: 8 },
  pillLeft: { borderRadius: 40, minHeight: 80, paddingLeft: 14 },
  pillTop: { position: 'absolute', right: 30, top: 12 },
  pillMiddle: { position: 'absolute', right: 14, top: 0, bottom: 0, justifyContent: 'center' },
  pillTitle: { fontSize: 15, lineHeight: 17, fontWeight: '800' },
  pillText: { fontSize: 13, lineHeight: 15, fontWeight: '500' },
  mini: { minHeight: 20, borderRadius: 10, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btn: { minHeight: 45, borderRadius: 23, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 15, lineHeight: 19, fontWeight: '700' },
  chip: { minHeight: 40, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: C.inset, paddingHorizontal: 12, justifyContent: 'center' },
  chipText: { color: C.ink, fontSize: 15, fontWeight: '600' },
  tag: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2 },
  tagText: { fontSize: 12, fontWeight: '700' },
  step: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.inset, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 22, color: C.ink },
  toggle: { width: 40, height: 24, borderRadius: 12, padding: 2, justifyContent: 'center' },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.cream },
  label: { color: C.ink, fontSize: 13, lineHeight: 16, fontWeight: '700', marginLeft: 3 },
  input: { minHeight: 45, borderWidth: 1, borderColor: 'transparent', borderRadius: 23, ...GLASS, paddingHorizontal: 16, fontSize: 15, fontWeight: '700', color: C.ink, backgroundColor: C.field, outlineColor: C.gold },
  error: { backgroundColor: C.dangerSoft, borderRadius: 16, padding: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(8,6,18,0.45)', justifyContent: 'flex-end', alignItems: 'center' },
  // Figma 일정 추가 시트: 위는 밝은 보라, 아래로 갈수록 어두워진다.
  sheet: { backgroundColor: C.sheet, backgroundImage: 'linear-gradient(180deg, #9366DB 0%, #6C4DB0 42%, #2E2756 100%)', borderTopLeftRadius: 29, borderTopRightRadius: 29, ...GLASS, padding: 20, paddingTop: 22, maxHeight: '88%', width: '100%', maxWidth: 720 },
  sheetTitle: { color: C.ink, fontSize: 20, lineHeight: 26, fontWeight: '800' },
  close: { minHeight: 26, borderRadius: 13, backgroundColor: C.cream, paddingHorizontal: 13, alignItems: 'center', justifyContent: 'center' },
  closeText: { color: C.dark, fontSize: 12, lineHeight: 15, fontWeight: '600' },
});
