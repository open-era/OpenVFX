import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { receiptStamp, receiptStrip, receiptTrack } from '../../shapes/curling-receipt-bar.ts';

type Param = 'length' | 'height' | 'curl' | 'rows' | 'fillTime' | 'bars' | 'stampSize' | 'scraps';

/** One play: the gauge opens, the receipt prints out, the seal lands, then the slip pulls back into the slot. */
const DUR = 2.4;
/** u (0..1 of DUR) when the gauge starts opening, when it starts retracting, and when it is gone. */
const START = 0.055;
const CLOSE = 0.895;
const END = 0.975;
/** Receipt flecks flake off the curling tip at these places along the feed (1 is the moment it is full). */
const SHED_AT = [0.14, 0.34, 0.54, 0.74, 0.93, 1] as const;

function draw(fx: Fx<Param>, calm: boolean): void {
  const { length, height, curl, rows, fillTime, bars, stampSize, scraps } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const L = length * k;
  const halfT = 0.5 * height * k;
  const R = curl * k;
  const stampHalf = stampSize * k;
  const start = START;
  const dur = fillTime / DUR;
  const full = start + dur;
  const fullAt = full * DUR;

  const open = (u: number) => ease.outCubic(clamp01(u / start));
  const close = (u: number) => (u < CLOSE ? 1 : 1 - ease.inOut(clamp01((u - CLOSE) / (END - CLOSE))));
  const sc = (u: number) => open(u) * close(u);
  const fillOf = (u: number) => {
    const t = clamp01((u - start) / dur);
    return 0.24 * t + 0.76 * ease.smooth(t);
  };
  const done = (u: number) => ease.smooth(clamp01((u - full) / 0.12));
  const wobble = (u: number) => (calm ? 0 : Math.sin((u - start) * 22) * 0.16 * (1 - 0.7 * fillOf(u)));
  const curlA = (u: number) => 3.2 + 0.65 * fillOf(u) + wobble(u) + 0.28 * done(u);

  // ---- 1. Track: recessed gauge rail, progress ticks and the printer slot at the left.
  const syT = halfT + 0.50;
  const sxT = L + 0.42 + 0.18 * R;
  const ticks = Math.max(4, Math.round(L * 5.5));
  fx.shape(receiptTrack, {
    name: 'track',
    size: [u => sxT * sc(u), u => syT * sc(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { ratio: sxT / syT, len: L / syT, half: halfT / syT, ticks, progress: u => fillOf(u) },
  });

  // ---- 2. Paper: printed receipt strip feeding from the slot with a curling leading edge.
  const sy = R + halfT + 0.16;
  const sx = L + R + halfT + 0.14;
  fx.shape(receiptStrip, {
    name: 'paper',
    pos: u => [0, R * sc(u)],
    size: [u => sx * sc(u), u => sy * sc(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      ratio: sx / sy, len: L / sy, half: halfT / sy, curl: R / sy, curlA,
      fill: u => fillOf(u), rows, cells: 24, bars,
    },
  });

  // ---- 3. Glint: a four-point sparkle on the curling tip while printing, flaring as the slip completes.
  const glintAt = (u: number): [number, number] => {
    const a = curlA(u) - Math.PI / 2;
    const s = sc(u);
    return [(-L + 2 * L * fillOf(u) + R * Math.cos(a)) * s, (R + R * Math.sin(a)) * s];
  };
  const glintGrow = keys([0, 0], [start, 0], [start + 0.06, 1], [full - 0.02, 0.86], [full, 1.4],
    [full + 0.10, 1.05], [full + 0.22, 0]);
  fx.shape(burst, {
    name: 'glint',
    pos: u => glintAt(u),
    size: u => 0.34 * k * glintGrow(u) * close(u),
    rot: u => (calm ? 0 : u * 2.2) + 0.35,
    color: 'core', color2: 'accent', glow: 0.8,
    p: { radius: 0.95, spikes: 4, sharp: 2.3, inner: 0.15, jitter: 0 },
  });

  // ---- 4. Stamp: the approval seal that lands when the slip is full and stays on it.
  const slam = (u: number) => ease.outCubic(clamp01((u - full) / 0.15));
  const stampK = (u: number) => (u < full ? 0 : (1 + 0.55 * (1 - slam(u))) * sc(u));
  fx.shape(receiptStamp, {
    name: 'stamp',
    pos: u => [-L * 0.12 * sc(u), 0.06 * k * sc(u)],
    size: u => stampHalf * stampK(u),
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.1,
    p: { spin: u => -0.55 * (1 - slam(u)), pips: 12, ring: 0.8 },
  });

  // ---- 5. Scraps: paper flecks shed from the curling tip as the strip feeds, then a last puff when it is full.
  const shed = scraps <= 0 ? 0 : Math.max(1, Math.round((scraps * fx.intensity) / SHED_AT.length));
  for (const place of SHED_AT) {
    const tSec = start * DUR + fillTime * place;
    const u = Math.min(tSec / DUR, 0.999);
    const s = sc(u);
    const a = curlA(u) - Math.PI / 2;
    const px = (-L + 2 * L * fillOf(u) + R * Math.cos(a)) * s;
    const py = (R + R * Math.sin(a)) * s;
    const life = Math.max(0.22, Math.min(0.72, (DUR - tSec) * 0.82));
    fx.sprites({
      name: 'scraps', sprite: 'mote', at: tSec, count: shed,
      life: [life * 0.55, life],
      from: { shape: 'disc', r: 0.07 * k * s, at: [px, py] },
      speed: [0.25 * k, 0.85 * k],
      gravity: 2.2, drag: 1.1,
      wobble: { amp: 0.05 * k, freq: 1.8 },
      size: [0.05 * k, 0.11 * k], aspect: [1, 1.5], rot: [-0.9, 0.9], spin: [-5, 5],
      sizeOver: (v: number) => 1 - 0.55 * v,
      alphaOver: (v: number) => 1 - v * v,
      color: ['primary', 'accent', 'core'], glow: 0.12,
    });
  }

  fx.sound('click', { at: start * DUR, volume: 0.28 });
  fx.sound('sweep', { at: start * DUR, volume: 0.26 });
  fx.sound('chime', { at: fullAt, volume: 0.42, pitch: 1.12 });
  fx.sound('pop', { at: fullAt, pitch: 1.25, volume: 0.24 });
  fx.signal('full', fullAt);
}

export default defineEffect({
  id: 'ui.curling-receipt-bar',
  title: 'Curling receipt loading bar',
  category: 'ui',
  use: 'Center this on a checkout panel or loading HUD to show a receipt printing out as progress fills, then listen for full.',
  find: {
    en: ['curling receipt loading bar', 'receipt paper loading meter', 'printing receipt progress bar', 'paper slip curling as it fills', 'till receipt progress indicator'],
    zh: ['卷曲小票加载条', '打印小票进度条', '收据纸卷曲加载', '小票纸进度条', '卷纸进度条'],
  },
  events: ['ui.ready', 'ui.confirm'],
  timing: 'once', duration: DUR, extent: 2.6, extentMax: 3.45,
  kind: 'hud', objects: [],
  params: {
    length: { default: 1.9, min: 1.35, max: 2.5, about: 'Half the length of the receipt strip from its middle to either end.' },
    height: { default: 0.66, min: 0.46, max: 0.86, about: 'Full height of the paper strip.' },
    curl: { default: 0.6, min: 0.54, max: 0.86, about: 'Radius of the curled leading end of the paper.' },
    rows: { default: 5, min: 2, max: 8, about: 'Number of printed lines along the receipt.' },
    bars: { default: 16, min: 8, max: 28, about: 'Number of barcode bars printed near the tip of the slip.' },
    fillTime: { default: 1.4, min: 0.8, max: 1.62, about: 'Seconds the receipt takes to print out to full.' },
    stampSize: { default: 0.52, min: 0.34, max: 0.72, about: 'Size of the approval seal that lands when the slip is full.' },
    scraps: { default: 16, min: 0, max: 40, about: 'Number of paper flecks shed from the curl; 0 for none.' },
  },
  variants: {
    longTape: {
      about: 'A long, narrow receipt with eight printed rows and a dense barcode that takes its time.',
      colors: ['#fff2cf', '#c69b55', '#3b2a17'],
      params: { length: 2.46, height: 0.56, rows: 8, bars: 28, fillTime: 1.6, curl: 0.56, stampSize: 0.46 },
    },
    express: {
      about: 'A short, thick slip for a fast checkout with three rows, a quick fill and a big seal.',
      colors: ['#e8fbff', '#4d8fa8', '#0d3142'],
      params: { length: 1.5, height: 0.84, rows: 3, curl: 0.56, fillTime: 0.86, stampSize: 0.7, scraps: 34 },
    },
    tillRoll: {
      about: 'A big curled roll that feeds slowly with a bold seal and no paper flecks.',
      colors: ['#ffe9f0', '#b05a78', '#3a1424'],
      params: { length: 2.15, height: 0.8, curl: 0.84, rows: 4, bars: 12, fillTime: 1.58, stampSize: 0.64 },
      parts: { scraps: { off: true } },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
