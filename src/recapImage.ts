import { C } from './theme';

export type RecapCard = { title: string; hint: string; color: string; value: string; detail?: string; tall: boolean };

const W = 393, PAD = 23, BOX = 136;
/** 폭에 맞춰 줄을 나눈다. 한글은 글자 단위로 끊는다. */
function wrap(g: CanvasRenderingContext2D, text: string, width: number) {
  return text.split('\n').flatMap((line) => {
    const out: string[] = [];
    let now = '';
    for (const ch of line) { if (now && g.measureText(now + ch).width > width) { out.push(now); now = ch.trimStart(); } else now += ch; }
    return [...out, now];
  });
}

/** 결산 화면을 PNG 로 그려 내려받는다. 웹에서만 쓴다. */
export async function downloadRecap(title: string, lead: string, cards: RecapCard[], file: string) {
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  if (!g) throw new Error('이미지를 만들지 못했어요.');
  const small = '500 11px SUIT-Medium, sans-serif', big = '700 17px SUIT-Bold, sans-serif';
  const rows = cards.map((c) => {
    g.font = big;
    const value = wrap(g, c.value, BOX - 22);
    g.font = small;
    const detail = c.detail ? wrap(g, c.detail, BOX - 22) : [];
    const box = Math.max(c.tall ? 112 : 64, 20 + value.length * 21 + detail.length * 15);
    return { c, value, detail, box, h: box + 26 };
  });
  const H = 120 + rows.reduce((n, r) => n + r.h + 10, 0) + 44, k = 3;
  canvas.width = W * k;
  canvas.height = H * k;
  g.scale(k, k);
  g.textBaseline = 'top';
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, C.bg);
  sky.addColorStop(1, C.bgEnd);
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);
  const text = (t: string, x: number, y: number, font: string, color: string) => { g.font = font; g.fillStyle = color; g.fillText(t, x, y); };
  const panel = (x: number, y: number, w: number, h: number, r: number, color: string) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = color; g.fill(); };
  text(title, PAD + 7, 40, '800 24px SUIT-ExtraBold, sans-serif', C.ink);
  text(lead, PAD + 20, 86, '700 14px SUIT-Bold, sans-serif', C.gold);
  let y = 114;
  for (const { c, value, detail, box, h } of rows) {
    panel(PAD, y, W - PAD * 2, h, 29, C.card);
    g.strokeStyle = C.edge;
    g.stroke();
    text(c.title, PAD + 20, y + 20, '700 20px SUIT-Bold, sans-serif', C.ink);
    text(c.hint, PAD + 20, y + 50, small, C.ink);
    const x = W - PAD - 13 - BOX;
    panel(x, y + 13, BOX, box, 20, c.color);
    value.forEach((t, i) => text(t, x + 11, y + 23 + i * 21, big, C.dark));
    detail.forEach((t, i) => text(t, x + 11, y + 25 + value.length * 21 + i * 15, small, C.dark));
    y += h + 10;
  }
  text('CampuStar', PAD + 20, y + 10, small, C.faint);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error('이미지를 만들지 못했어요.');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
