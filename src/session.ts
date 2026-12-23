import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/** 로그인 토큰. 학번과 비밀번호는 저장하지 않는다. 휴대폰은 보안 저장소, 웹은 브라우저 저장소에 둔다. */
const KEY = 'campustar.token';
const web = Platform.OS === 'web';
let token: string | null = null;
let onEnd: () => void = () => undefined;

export const session = {
  token: () => token,
  /** 저장소를 못 쓰면 이번에 앱을 켠 동안만 로그인된다. */
  load: async () => {
    try { token = web ? localStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY); } catch { token = null; }
  },
  start: async (next: string) => {
    token = next;
    try { if (web) localStorage.setItem(KEY, next); else await SecureStore.setItemAsync(KEY, next); } catch { /* 위와 같음 */ }
  },
  /** 로그아웃했거나 서버가 토큰을 받지 않는다. 로그인 화면으로 보낸다. */
  end: () => {
    token = null;
    try { if (web) localStorage.removeItem(KEY); else void SecureStore.deleteItemAsync(KEY).catch(() => undefined); } catch { /* 위와 같음 */ }
    onEnd();
  },
  onEnd: (f: () => void) => { onEnd = f; },
};
