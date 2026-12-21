import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { swingTag, tagCord, tagPin } from '../../shapes/hanging-percent-tag.ts';

type Controls = 'swing' | 'length' | 'tagSize' | 'breadth' | 'percent' | 'flutter' | 'glints';

const PERIOD = 2;
const RELEASE = 0.5;
// The tag quad's half-size at tagSize 1, and where the eyelet sits in its uv square (both in uv).
const QUAD = 0.74;
const EYE = 0.66;
const CARD_HALF = 0.86;
const TEXT_Y = -0.09;
const mod1 = (x: number): number => x - Math.floor(x);

/** Width of one character of the printed label in cap heights, close enough to fit the card. */
function charUnits(ch: string): number {
  if (ch === '%') return 0.96;
  if (ch === ' ' || ch === '.' || ch === ',' || ch === ':' || ch === "'") return 0.36;
  return ch.charCodeAt(0) > 255 ? 1.45 : 0.62;
}

function hang(fx: Fx<Controls>, calm: boolean): void {
  const { swing, length, tagSize, breadth, percent, flutter, glints } = fx.p;
  // Same shared builder for build() and reduced(): calm keeps a gentle sway instead of the full swing.
  const gust = calm ? 0.22 : Math.min(1.16, Math.sqrt(fx.intensity));
  const start = TAU * fx.rand.next();
  const clock = (u: number): number => start + u * TAU;
  // The cord pivots at the pin; the tag trails it a touch, so the card flips over a moment after the cord.
  const cordAngle = (u: number): number => {
    const c = clock(u);
    return swing * gust * (0.82 * Math.sin(c) + 0.16 * Math.sin(2 * c + 0.55));
  };
  const tagAngle = (u: number): number => {
    const c = clock(u) - 0.24;
    return swing * gust * (0.84 * Math.sin(c) + 0.15 * Math.sin(2 * c + 0.4));
  };

  const S = QUAD * tagSize;
  const eyeOffset = EYE * S;
  const eyelet = (u: number): [number, number] => {
    const a = cordAngle(u);
    return [length * Math.sin(a), -length * Math.cos(a)];
  };
  const tagCenter = (u: number): [number, number] => {
    const e = eyelet(u);
    const a = tagAngle(u);
    return [e[0] + eyeOffset * Math.sin(a), e[1] - eyeOffset * Math.cos(a)];
  };
  const tagPoint = (u: number, lx: number, ly: number): [number, number] => {
    const c = tagCenter(u);
    const a = tagAngle(u);
    return [c[0] + (lx * Math.cos(a) - ly * Math.sin(a)) * S, c[1] + (lx * Math.sin(a) + ly * Math.cos(a)) * S];
  };
  const close = { size: keys([0, 1], [0.5, 0.55], [0.82, 0], [1, 0]) };

  // --- Pin: the small wall tack the cord is tied to, sitting on the origin.
  const pinSize = 0.17 * (0.85 + 0.15 * tagSize);
  fx.shape(tagPin, {
    name: 'pin', size: pinSize, color: 'accent', color2: 'secondary', color3: 'core', glow: 0, close,
    p: { hub: 0.7 },
  });

  // --- Cord: a braided string from the pin to the eyelet, bowing against each swing.
  const gauge = 0.042 + 0.012 * tagSize;
  const bowAmp = 0.1 * length * gust * Math.min(1.4, swing / 0.42);
  const cordWidth = gauge + bowAmp + 0.06;
  fx.shape(tagCord, {
    name: 'cord',
    size: [cordWidth, length / 2],
    pos: (u) => {
      const e = eyelet(u);
      return [e[0] * 0.5, e[1] * 0.5];
    },
    rot: cordAngle,
    color: 'secondary', color2: 'accent', color3: 'core', glow: 0, close,
    p: {
      bow: (u) => -bowAmp * Math.cos(clock(u)),
      gauge,
      twist: (u) => start * 2 + u * TAU * 3,
    },
  });

  // --- Tag: the cloth sale label itself, rippling from its eyelet collar as it swings.
  fx.shape(swingTag, {
    name: 'tag',
    size: S,
    pos: tagCenter,
    rot: tagAngle,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, close,
    p: {
      breadth,
      flutter: flutter * (calm ? 0.3 : 1),
      phase: (u) => start * 1.3 + u * TAU * 2 + 1.1 * Math.sin(clock(u)),
      fill: Math.max(0, Math.min(1, percent / 100)),
    },
  });

  // --- Lettering: the percentage printed on the face, always following the swinging card.
  const label = fx.label ? (fx.label.includes('%') ? fx.label : `${fx.label}%`) : `${Math.round(percent)}%`;
  const units = Math.max(0.6, Array.from(label).reduce((n, ch) => n + charUnits(ch), 0));
  const innerW = 2 * CARD_HALF * breadth * S * 0.84;
  const cap = Math.min(0.5 * S, innerW / units);
  const textPos = (u: number): [number, number] => {
    const c = tagCenter(u);
    const a = tagAngle(u);
    return [c[0] - TEXT_Y * S * Math.sin(a), c[1] + TEXT_Y * S * Math.cos(a)];
  };
  const textRole: Role = fx.look.backdrop === 'light' ? 'accent' : 'core';
  fx.text({
    name: 'lettering', text: label, pos: textPos, rot: tagAngle, size: cap, color: textRole, close,
  });

  // --- Glints: small sparkles that pop off the outer corner as the tag turns at each swing peak.
  const sideTime = (offset: number): number => mod1((Math.PI / 2 + 0.24 + offset - start) / TAU);
  const g = calm ? 0.55 : Math.min(1.3, Math.sqrt(fx.intensity));
  const sparkle = (side: number, uPeak: number): void => {
    const [px, py] = tagPoint(uPeak, side * CARD_HALF * breadth * 0.78, -0.3);
    fx.sprites({
      name: 'glints', sprite: 'spark', at: uPeak * PERIOD,
      count: glints * fx.intensity,
      life: [0.28, 0.5],
      from: { shape: 'disc', r: 0.05 * S, at: [px, py] },
      dir: side > 0 ? 0.35 : Math.PI - 0.35,
      spread: 1.5,
      speed: [0.45 * g, 1.15 * g],
      gravity: 0.55,
      drag: 2.4,
      size: [0.055, 0.1],
      sizeOver: keys([0, 0.25], [0.15, 1], [0.7, 0.75], [1, 0]),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
      alphaOver: fade(0.05, 0.42),
      close,
    });
  };
  sparkle(1, sideTime(0));
  sparkle(-1, sideTime(Math.PI));

  fx.sound('wind', { loop: true, pitch: 1.18, volume: 0.2 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.35, volume: 0.16 });
}

export default defineEffect({
  id: 'ambient.hanging-percent-tag',
  title: 'Hanging percent tag',
  category: 'ambient',
  use: 'Hang this at a nail or hook to show a cloth sale tag swinging on its cord with a bold percentage printed on its face.',
  find: {
    en: ['hanging percentage label swings', 'swinging sale tag', 'swing price label percentage', 'hanging percent sign', 'cloth tag on a string'],
    zh: ['悬挂的百分比标签摆动', '摇摆的折扣吊牌', '飘动的百分比标签', '绳子上的百分号吊牌'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.16,
  extent: 1.45,
  extentMax: 2.2,
  center: [0, -0.82],
  kind: 'strips',
  objects: ['pin', 'cord', 'tag'],
  needs: ['text'],
  source: 'upload-box-seal-fill/tag-string-tug-measure',
  params: {
    swing: { default: 0.42, min: 0.12, max: 0.62, about: 'Peak swing angle of the hanging tag in radians.' },
    length: { default: 0.62, min: 0.32, max: 0.88, about: 'Length of the cord from the pin to the eyelet.' },
    tagSize: { default: 1, min: 0.72, max: 1.2, about: 'Overall size of the hanging tag.' },
    breadth: { default: 0.88, min: 0.68, max: 0.96, about: 'Width of the tag card relative to its height.' },
    percent: { default: 50, min: 0, max: 100, about: 'Percentage printed on the tag when the game passes no text of its own.' },
    flutter: { default: 0.12, min: 0.02, max: 0.2, about: 'Depth of the cloth ripple travelling down the tag.' },
    glints: { default: 8, min: 0, max: 16, about: 'Sparkles popping off the tag at each swing peak; 0 for none.' },
  },
  variants: {
    flashSale: {
      about: 'A big red-and-gold tag whipping through a wide, brisk swing with a spray of sparkles at every peak.',
      colors: ['#ff4d3d', '#8c1d2c', '#ffd45a', '#fff8e8'],
      params: { swing: 0.58, tagSize: 1.14, glints: 12, flutter: 0.16 }, speed: 1.35,
    },
    clearance: {
      about: 'A long narrow green tag swaying lazily on a long cord with only a few glints.',
      colors: ['#3ecf8e', '#145c4a', '#ffe066', '#f4fff8'],
      params: { length: 0.86, breadth: 0.72, tagSize: 1.08, swing: 0.32, flutter: 0.09, glints: 3 }, speed: 0.72,
    },
    mini: {
      about: 'A small quick key tag on a short cord, snapping through a compact brisk swing.',
      colors: ['#59c8ff', '#1d4d8f', '#ffd45a', '#f0fbff'],
      params: { tagSize: 0.74, length: 0.36, swing: 0.4, glints: 4, flutter: 0.08 }, speed: 1.28,
    },
    boutique: {
      about: 'A tall violet tag on a long cord drifting through a slow elegant sway with a rich sparkle shower.',
      colors: ['#b98cff', '#4b2d8f', '#ffd9a8', '#fff4ff'],
      params: { tagSize: 1.18, breadth: 0.8, length: 0.78, swing: 0.26, flutter: 0.19, glints: 14 }, speed: 0.8,
    },
  },
  build(fx) { hang(fx, false); },
  reduced(fx) { hang(fx, true); },
});
