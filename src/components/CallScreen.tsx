import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Modal, Pressable, type ImageSourcePropType, StyleSheet, Vibration, View } from 'react-native';
import { Api, type Briefing, type PendingCall } from '../api';
import { C, GLASS, shortDate, dateOf, timeOf, SKY } from '../theme';
import { CallBadge } from './CallBadge';
import { Text } from '../text';

const CLOSE = require('../../assets/icons/close.png');
const PHONE = require('../../assets/icons/phone.png');
const ANSWER_WAIT_MS = 8000;
type Stage = 'ringing' | 'talking' | 'asking' | 'ending';

/** 소리가 나지 않는 기기에서도 넘어가도록, 읽는 데 걸릴 시간이 지나면 다음으로 간다. */
function say(text: string, rate: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 2500 + text.length * 260);
    const end = () => { clearTimeout(timer); resolve(); };
    Speech.speak(text, { language: 'ko-KR', rate, onDone: end, onStopped: end, onError: end });
  });
}

/** ring=false 면 벨소리 없이 바로 브리핑을 읽는다("브리핑 듣기"). */
/**
 * 4-1 전화 수신 → 4-2 통화 중(자막) → 4-3 응답 후 종료.
 * pending 이 있으면 서버가 고른 "놓치면 안 되는 일" 하나를 말하고, "네"면 오늘 저녁 작업 시간을 캘린더에 넣는다.
 */
export function CallScreen({ ring, pending, onClose, onEdit }: { ring: boolean; pending: PendingCall | null; onClose: () => void; onEdit: () => void }) {
  const [stage, setStage] = useState<Stage>(ring ? 'ringing' : 'talking');
  const [data, setData] = useState<Briefing | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const player = useAudioPlayer(require('../../assets/ring.wav'));
  const alive = useRef(true);
  const answered = useRef(false);

  useEffect(() => {
    alive.current = true;
    if (pending?.ring && pending.taskId) {
      // 서버가 정한 이유를 그대로 읽고, 작업 시간을 넣을지 묻는다.
      const lines = [`${pending.title}.`, `${pending.reason}.`, '오늘 저녁에 작업 시간을 잡아 둘까요?'];
      setData({ lines, facts: { urgency: pending.alert === 'DEADLINE' ? 'URGENT' : 'FIRM', persona: 'FRIEND' } });
    } else Api.briefing().then((b) => alive.current && setData(b), (e: Error) => alive.current && setError(e.message));
    return () => { alive.current = false; Vibration.cancel(); void Speech.stop(); };
  }, []);

  useEffect(() => {
    if (stage !== 'ringing') return;
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    player.loop = true;
    player.play();
    Vibration.vibrate([0, 700, 900], true);
    return () => { try { player.pause(); } catch { /* 화면이 닫히며 이미 정리됨 */ } Vibration.cancel(); };
  }, [stage, player]);

  const speak = useCallback(async (line: string, rate: number) => {
    if (!alive.current) return;
    setText(line);
    await say(line, rate);
  }, []);

  useEffect(() => {
    if (stage !== 'talking' || !data) return;
    let stopped = false;
    void (async () => {
      const rate = data.facts.urgency === 'URGENT' ? 1.12 : 1;
      const question = data.lines[data.lines.length - 1];
      for (const line of data.lines.slice(0, -1)) { if (stopped) return; await speak(line, rate); }
      // 답이 없으면 한 번만 더 묻는다.
      for (let i = 0; i < 2 && !stopped && !answered.current; i++) {
        setStage((x) => (x === 'talking' ? 'asking' : x));
        await speak(question, rate);
        for (let t = 0; t < ANSWER_WAIT_MS && !answered.current && alive.current; t += 200) await new Promise((r) => setTimeout(r, 200));
      }
      if (alive.current && !answered.current) onClose();
    })();
    return () => { if (!alive.current) stopped = true; };
    // 'asking' 으로 바뀌어도 진행 중인 통화를 다시 시작하지 않는다.
  }, [stage, data, speak, onClose]);

  const answer = async (yes: boolean) => {
    if (answered.current) return;
    answered.current = true;
    setStage('ending');
    await Speech.stop();
    if (yes && pending?.taskId) {
      try {
        const blocks = await Api.suggestBlocks(pending.taskId, 'TONIGHT');
        if (!blocks.length) throw new Error('마감 전에 넣을 시간이 없어요');
        await Api.addBlocks(pending.taskId, blocks);
        const b = blocks[0];
        setDone(`${shortDate(dateOf(b.start))} ${timeOf(b.start)}–${timeOf(b.end)}에 작업 시간을 넣었어요.`);
        await speak('작업 시간을 넣었어요. 바꾸려면 앱에서 고치면 돼요.', 1);
      } catch (e) {
        setDone(`작업 시간을 넣지 못했어요: ${(e as Error).message}`);
        await speak('작업 시간을 넣지 못했어요. 앱에서 확인해 주세요.', 1);
      }
      return; // 4-3 화면에서 학생이 닫는다.
    }
    await speak(yes ? '앱이나 웹에서 수정해 주세요.' : '알겠습니다.', 1);
    if (alive.current) (yes ? onEdit : onClose)();
  };

  if (done) {
    return (
      <Modal animationType="fade" onRequestClose={onClose}>
        <View style={s.screen}>
          <View style={{ alignItems: 'center', gap: 14 }}><Text style={s.name}>✓</Text><Text style={s.state}>통화가 끝났어요</Text></View>
          <Text accessibilityLiveRegion="polite" style={s.line}>{done}</Text>
          <Text style={s.state}>통화 내용과 답은 앱 기록에 남아요.</Text>
          <View style={s.buttons}><Round title="앱에서 보기" color={C.main} onPress={onEdit} /><Round title="닫기" color="#5D5490" onPress={onClose} /></View>
        </View>
      </Modal>
    );
  }
  return (
    <Modal animationType="fade" onRequestClose={onClose}>
      <View style={s.screen}>
        <CallBadge state={stage === 'ringing' ? (pending?.ring ? '놓치면 안 되는 일정 1건' : '일정이가 전화했어요') : '일정이와 통화 중'} />
        <Text accessibilityLiveRegion="polite" style={s.line}>{error ?? (stage === 'ringing' ? '' : text || '브리핑을 준비하고 있어요')}</Text>
        {stage === 'ringing' ? (
          <View style={s.buttons}><Round icon={CLOSE} title="거절" color={C.reject} onPress={onClose} /><Round icon={PHONE} title="받기" color={C.accept} onPress={() => setStage('talking')} /></View>
        ) : stage === 'asking' ? (
          <View style={s.buttons}><Round title="아니요" color="#5D5490" onPress={() => void answer(false)} /><Round title="네" color={C.accept} onPress={() => void answer(true)} /></View>
        ) : (
          <View style={[s.buttons, { justifyContent: 'center' }]}><Round icon={CLOSE} title="끊기" color={C.reject} onPress={onClose} /></View>
        )}
      </View>
    </Modal>
  );
}

/** icon 이 있으면 Figma 처럼 글자 없는 둥근 아이콘 버튼, 없으면 글자 버튼. */
function Round({ title, color, onPress, icon }: { title: string; color: string; onPress: () => void; icon?: ImageSourcePropType }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [icon ? s.icon : s.round, { backgroundColor: color, opacity: pressed ? 0.7 : 1 }]}>
      {icon ? <Image source={icon} style={s.iconImage} /> : <Text style={s.roundText}>{title}</Text>}
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, ...SKY, alignItems: 'center', justifyContent: 'space-between', paddingTop: 163, paddingBottom: 88 },
  name: { color: C.ink, fontSize: 32, fontWeight: '800' },
  state: { color: C.ink, fontSize: 17 },
  line: { color: C.ink, fontSize: 22, lineHeight: 31, fontWeight: '700', textAlign: 'center', paddingHorizontal: 28, maxWidth: 560 },
  buttons: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: 277, gap: 24 },
  icon: { width: 68, height: 68, borderRadius: 34, ...GLASS, alignItems: 'center', justifyContent: 'center' },
  iconImage: { width: 34, height: 34 },
  round: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  roundText: { color: C.white, fontSize: 16, fontWeight: '800', textAlign: 'center' },
});
