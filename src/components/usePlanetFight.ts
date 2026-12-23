import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';
import { PLANETS, type Face, type PlanetRole } from './Planet';

/** 393pt 화면 좌표(Figma 행성 충돌). 가운데 별과 행성마다의 자리, 공 반지름. */
export const CENTER = { x: 197, y: 263 };
export const HOME: Record<PlanetRole, { x: number; y: number; r: number }> = {
  LIFE: { x: 198, y: 154, r: 35 }, GRAD: { x: 71, y: 270, r: 35 }, GRADE: { x: 287, y: 327, r: 29 },
};
/** 완성 화면(Figma 12)에서 별을 둘러싸는 자리. */
const PARTY: Record<PlanetRole, { x: number; y: number }> = { LIFE: { x: 255, y: 150 }, GRAD: { x: 76, y: 252 }, GRADE: { x: 305, y: 317 } };
const FIELD = { left: 40, right: 353, top: 120, bottom: 455 };
const WIND_UP = 0.28;
const GRAVITY_CALM = 30, DRAG_CALM = 8;

type Body = { x: number; y: number; vx: number; vy: number; size: number; angle: number; spin: number; stunned: number };
/** to 가 null 이면 가운데 별로 돌진한다. left 는 남은 주고받기 횟수, ko 는 끝내기 한 방. */
type Charge = { from: PlanetRole; to: PlanetRole | null; age: number; left: number; hard: boolean; ko: boolean };
export type Faces = Record<PlanetRole, Face>;
const HAPPY: Faces = { LIFE: 'happy', GRAD: 'happy', GRADE: 'happy' };

/**
 * 세 행성의 싸움. 평소에는 제자리에 떠 있고, 시키면 물러났다가 달려들어 부딪히고 튕겨 나간다.
 * 매 프레임 Animated 값만 바꿔서 화면을 다시 그리지 않는다. 표정이 바뀔 때만 다시 그린다.
 */
export function usePlanetFight(active: boolean) {
  const [faces, setFaces] = useState<Faces>(HAPPY);
  const [front, setFront] = useState<PlanetRole | null>(null);
  const [still, setStill] = useState(false); // 기기에서 '동작 줄이기'를 켰다
  const body = useRef<Record<PlanetRole, Body>>({
    LIFE: { x: 198, y: -80, vx: 0, vy: 0, size: 1, angle: 0, spin: 0, stunned: 0 },
    GRAD: { x: -90, y: 330, vx: 0, vy: 0, size: 1, angle: 0, spin: 0, stunned: 0 },
    GRADE: { x: 480, y: 380, vx: 0, vy: 0, size: 1, angle: 0, spin: 0, stunned: 0 },
  });
  const charge = useRef<Charge | null>(null);
  const big = useRef<PlanetRole | null>(null);
  const party = useRef(false);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const v = useMemo(() => {
    const n = (x = 0) => new Animated.Value(x);
    const planet = () => ({ x: n(-300), y: n(-300), size: n(1), angle: n() });
    return { LIFE: planet(), GRADE: planet(), GRAD: planet(), spin: n(), shake: n(), boom: { x: n(), y: n(), t: n(1), power: n(1) } };
  }, []);

  const later = useCallback((ms: number, run: () => void) => {
    const id = setTimeout(() => { timers.current.delete(id); run(); }, ms);
    timers.current.add(id);
  }, []);
  const clear = useCallback(() => { timers.current.forEach(clearTimeout); timers.current.clear(); charge.current = null; }, []);
  useEffect(() => clear, [clear]);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((on) => { if (live) setStill(on); }, () => undefined);
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!active) return;
    let frame = 0, last = 0, clock = 0, shake = 0, boom = 1;
    const hit = (c: Charge, nx: number, ny: number, x: number, y: number) => {
      const a = body.current[c.from], power = c.ko ? 1.7 : c.hard ? 1 : 0.55;
      const b = c.to ? body.current[c.to] : null;
      // 때린 쪽은 조금, 맞은 쪽은 멀리 튕겨 돈다. 끝내기는 때린 쪽이 거의 밀리지 않는다.
      const back = c.ko ? 160 : 430 * power;
      a.vx = -nx * back; a.vy = -ny * back; a.size *= 0.86;
      if (b) { b.vx += nx * 620 * power; b.vy += ny * 620 * power; b.spin = (nx >= 0 ? 1 : -1) * 520 * power; b.size *= 0.78; if (c.ko) b.stunned = 1.3; }
      v.boom.x.setValue(x); v.boom.y.setValue(y); v.boom.power.setValue(0.55 + power * 0.45);
      boom = 0; shake = 8 * power;
      charge.current = null;
      if (!b || !c.to) return;
      const { from, to } = c;
      if (c.ko) { setFaces({ ...HAPPY, [to]: 'ko' }); big.current = from; return; }
      if (c.hard) setFaces({ ...HAPPY, [from]: 'angry', [to]: 'angry' });
      if (c.left > 1) later(260, () => { setFront(to); charge.current = { ...c, from: to, to: from, left: c.left - 1, age: 0 }; });
    };
    const tick = (now: number) => {
      const dt = Math.min(0.032, last ? (now - last) / 1000 : 0.016);
      last = now;
      clock += dt;
      const c = charge.current;
      if (c) c.age += dt;
      for (const role of PLANETS) {
        const b = body.current[role], home = party.current ? PARTY[role] : HOME[role], beat = clock * 1.4 + home.x;
        let tx = home.x + (still ? 0 : Math.sin(beat) * 3), ty = home.y + (still ? 0 : Math.cos(beat * 0.8) * 4), pull = GRAVITY_CALM, drag = DRAG_CALM;
        b.stunned = Math.max(0, b.stunned - dt);
        if (b.stunned) { pull = 2; drag = 2.2; }
        if (c?.from === role) {
          const goal = c.to ? body.current[c.to] : CENTER;
          // 뒤로 물러났다가 달려든다.
          if (c.age < WIND_UP) { tx = b.x - (goal.x - b.x) * 0.45; ty = b.y - (goal.y - b.y) * 0.45; } else { tx = goal.x; ty = goal.y; pull = c.ko ? 170 : 115; drag = 4; }
        }
        if (still) { b.x = tx; b.y = ty; b.vx = b.vy = b.angle = b.spin = 0; } else {
          b.vx += ((tx - b.x) * pull - b.vx * drag) * dt;
          b.vy += ((ty - b.y) * pull - b.vy * drag) * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          // 맞아서 날아간 행성은 화면 끝에 부딪혀 되돌아온다.
          if (b.x < FIELD.left && b.vx < 0 && clock > 1.5) { b.x = FIELD.left; b.vx *= -0.6; shake = Math.max(shake, 3); }
          if (b.x > FIELD.right && b.vx > 0 && clock > 1.5) { b.x = FIELD.right; b.vx *= -0.6; shake = Math.max(shake, 3); }
          if (b.y < FIELD.top && b.vy < 0 && clock > 1.5) { b.y = FIELD.top; b.vy *= -0.6; }
          if (b.y > FIELD.bottom && b.vy > 0) { b.y = FIELD.bottom; b.vy *= -0.6; }
          // 돌다가 바로 선다.
          b.spin += (-b.angle * (b.stunned ? 6 : 70) - b.spin * (b.stunned ? 1.5 : 11)) * dt;
          b.angle += b.spin * dt;
        }
        b.size += ((big.current === role ? 1.22 : c?.from === role && c.age < WIND_UP ? 0.92 : 1) - b.size) * Math.min(1, dt * 9);
        v[role].x.setValue(b.x);
        v[role].y.setValue(b.y);
        v[role].size.setValue(b.size);
        v[role].angle.setValue(b.angle);
      }
      // 달려드는 중이 아니면 서로 겹치지 않게 밀어낸다. 맞아서 날아가던 쪽이 비켜난다.
      PLANETS.forEach((one, i) => PLANETS.slice(i + 1).forEach((two) => {
        if (c?.from === one || c?.from === two) return;
        const a = body.current[one], b = body.current[two], dx = b.x - a.x, dy = b.y - a.y, gap = Math.hypot(dx, dy) || 1;
        const over = HOME[one].r + HOME[two].r + 14 - gap;
        if (over <= 0) return;
        const push = over * Math.min(1, dt * 14), share = a.stunned > b.stunned ? 1 : b.stunned > a.stunned ? 0 : 0.5;
        a.x -= (dx / gap) * push * share; a.y -= (dy / gap) * push * share;
        b.x += (dx / gap) * push * (1 - share); b.y += (dy / gap) * push * (1 - share);
      }));
      if (c && c.age > WIND_UP) {
        const a = body.current[c.from], goal = c.to ? body.current[c.to] : CENTER;
        const dx = goal.x - a.x, dy = goal.y - a.y, gap = Math.hypot(dx, dy) || 1;
        const touch = HOME[c.from].r + (c.to ? HOME[c.to].r : 14);
        if (gap < touch || c.age > 1.3) hit(c, dx / gap, dy / gap, a.x + (dx / gap) * HOME[c.from].r, a.y + (dy / gap) * HOME[c.from].r);
      }
      boom = Math.min(1, boom + dt / 0.6);
      shake *= Math.exp(-dt * 8);
      v.boom.t.setValue(boom);
      v.shake.setValue(shake > 0.2 && !still ? Math.sin(now / 15) * shake : 0);
      v.spin.setValue(still ? 0 : clock * 3);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, still, v, later]);

  const go = useCallback((c: Omit<Charge, 'age'>) => {
    clear();
    big.current = null;
    setFront(c.from);
    if (still) { if (c.ko && c.to) { setFaces({ ...HAPPY, [c.to]: 'ko' }); big.current = c.from; } return; }
    charge.current = { ...c, age: 0 };
  }, [clear, still]);
  /** 의견이 갈린 둘이 화난 얼굴로 rounds 번 주고받는다. */
  const fight = useCallback((from: PlanetRole, to: PlanetRole, rounds: number) => { setFaces({ ...HAPPY, [from]: 'angry', [to]: 'angry' }); go({ from, to, left: rounds, hard: true, ko: false }); }, [go]);
  /** 화내지 않고 가볍게 부딪힌다. to 가 없으면 과목 별을 밀어 본다. */
  const nudge = useCallback((from: PlanetRole, to: PlanetRole | null = null) => { setFaces(HAPPY); go({ from, to, left: 1, hard: false, ko: false }); }, [go]);
  /** 이긴 행성의 끝내기 한 방. */
  const knockout = useCallback((winner: PlanetRole, loser: PlanetRole) => { setFaces({ ...HAPPY, [winner]: 'angry', [loser]: 'angry' }); go({ from: winner, to: loser, left: 1, hard: true, ko: true }); }, [go]);
  const calm = useCallback(() => { clear(); big.current = null; setFaces(HAPPY); }, [clear]);
  /** 화해하고 완성한 별을 둘러싼다. */
  const celebrate = useCallback(() => { calm(); party.current = true; }, [calm]);
  const reset = useCallback(() => { calm(); party.current = false; }, [calm]);
  return { v, faces, front, fight, nudge, knockout, calm, celebrate, reset };
}
