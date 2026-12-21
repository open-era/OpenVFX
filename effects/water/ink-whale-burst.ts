import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inkFog, inkSplash, inkWhale } from '../../shapes/ink-whale-burst.ts';

const DURATION = 2.15;
const BASE_Y = -1.65;
const FLIGHT_AT = 0.12;
const FLIGHT_DUR = 1.46;
const DIVE = 0.3;
const SURFACE_Y = -0.34;

type Params = 'size' | 'arc' | 'span' | 'fog' | 'ink' | 'burst' | 'wisp' | 'tail' | 'curl';

interface Breach {
  x: number;
  y: number;
  at: number;
  emit: number;
  life: [number, number];
  share: number;
}

/** Shared builder; `calm` gives reduced motion a slow vertical emergence with gentle ink. */
function make(calm: boolean) {
  return function build(fx: Fx<Params>): void {
    const { size, arc, span, fog, ink, burst, wisp, tail, curl } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const r0 = fx.rand.next();
    const r1 = fx.rand.next();
    const S = size * k;
    const L = 1.45 * S;
    const travel = span * S;
    const half = travel * 0.5;
    const wave = calm ? 0.35 : 1;

    // whale path and its slope
    const calmX = (u: number): number => 0.15 * travel * (u - 0.5);
    const calmY = (u: number): number => BASE_Y + arc * 0.85 * Math.sin(Math.PI * u);
    const calmRot = (u: number): number => 0.95 - 0.35 * Math.sin(Math.PI * u);
    const airX = (u: number): number => -half + travel * u;
    const airY = (u: number): number => {
      const s = Math.max(0, Math.min(1, (u - 0.55) / 0.45));
      return BASE_Y + arc * 4 * u * (1 - u) - DIVE * s * s;
    };
    const airRot = (u: number): number => {
      const h = 0.001;
      const a = Math.max(0, u - h);
      const b = Math.min(1, u + h);
      const dx = travel * (b - a);
      const dy = airY(b) - airY(a);
      return Math.atan2(dy, dx);
    };
    const px = calm ? calmX : airX;
    const py = calm ? calmY : airY;
    const rot = calm ? calmRot : airRot;
    const noseAt = (u: number): [number, number] => {
      const a = rot(u);
      return [px(u) + L * 1.02 * Math.cos(a), py(u) + L * 1.02 * Math.sin(a)];
    };

    let uHit = 0.68;
    let found = false;
    for (let i = 0; i <= 240; i += 1) {
      const u = 0.5 + 0.5 * (i / 240);
      if (!found && noseAt(u)[1] <= -0.08) {
        uHit = u;
        found = true;
      }
    }
    const calmNose = noseAt(0.03);
    const breaches: Breach[] = calm
      ? [{ x: calmNose[0], y: SURFACE_Y, at: 0.17, emit: 0.16, life: [0.42, 0.6], share: 1 }]
      : [
          { x: -half + 0.28 * L, y: SURFACE_Y, at: FLIGHT_AT + 0.01, emit: 0.14, life: [0.34, 0.52], share: 0.55 },
          { x: noseAt(uHit)[0], y: SURFACE_Y, at: FLIGHT_AT + FLIGHT_DUR * uHit, emit: 0.1, life: [0.24, 0.4], share: 0.45 },
        ];

    // fog bank
    const W = 2.15 * S;
    const H = 2.2 * S;
    const crestWorld = 0.55 * fog - 0.9;
    const fogY = crestWorld - 0.45 * H;
    const fogX = (x: number): number => x / W;
    const first = breaches[0]!;
    const second = breaches[1] ?? first;
    const part = calm
      ? keys([0, 0.12], [0.35, 0.55], [0.75, 0.42], [1, 0.2])
      : keys([0, 0.08], [0.14, 0.22], [0.4, 0.92], [0.58, 0.72], [0.72, 0.86], [0.9, 0.5], [1, 0.24]);
    const breachX = calm
      ? fogX(first.x)
      : keys([0, fogX(first.x)], [0.44, fogX(first.x)], [0.62, fogX(second.x)], [1, fogX(second.x)]);

    // whale (behind the fog bank so it rises out of it and dives back under)
    const whaleAlpha = calm
      ? keys([0, 0], [0.05, 1], [0.93, 1], [0.995, 0])
      : keys([0, 0], [0.04, 1], [0.94, 1], [0.995, 0]);
    fx.shape(inkWhale, {
      name: 'whale', at: FLIGHT_AT, dur: FLIGHT_DUR,
      size: [L * 1.227, L * 0.614], pos: (u) => [px(u), py(u)], rot,
      color: 'core', color2: 'accent', color3: 'secondary', glow: 0.22,
      alpha: whaleAlpha,
      p: {
        fluke: tail, arch: curl,
        gleam: (u: number) => (0.45 + 0.55 * Math.sin(Math.PI * u)) * (0.82 + 0.36 * r0),
        pleats: 1,
      },
    });

    // fog bank in front of the whale
    fx.shape(inkFog, {
      name: 'fog', dur: DURATION, size: [W, H], pos: [0, fogY],
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.16,
      alpha: keys([0, 1], [0.7, 1], [0.98, 0]),
      p: {
        drift: (u: number) => r0 * 18 + wave * (0.1 + 0.32 * u),
        swirl: (u: number) => r1 * 6 + wave * (0.25 + 0.95 * u),
        part, gap: 0.44, breachX,
      },
    });

    // ink crowns, droplets and mist in front of the fog at each breach
    const splashSize = 0.9 * burst * S;
    for (const b of breaches) {
      const X = splashSize;
      fx.sprites({
        name: 'mist', sprite: 'puff', at: b.at + 0.02, count: Math.max(2, Math.round(wisp * b.share * fx.intensity)), emit: 0.2,
        life: [0.42, 0.76], from: { shape: 'line', from: [b.x - 0.32 * X, b.y - 0.04], to: [b.x + 0.32 * X, b.y + 0.08] },
        dir: Math.PI / 2, spread: 0.75, speed: [0.4, 1.3], gravity: -0.32, drag: 1.4,
        size: [0.11 * S, 0.22 * S], sizeOver: ramp(0.7, 1.35),
        color: ['accent', 'accent', 'primary'], glow: 0.14,
        alphaOver: keys([0, 0], [0.16, 1], [0.55, 0.9], [1, 0]),
      });
      fx.shape(inkSplash, {
        name: 'inkSplash', at: b.at, dur: 0.62,
        size: X, pos: [b.x, b.y + 0.86 * X],
        color: 'core', color2: 'accent', color3: 'secondary', glow: 0.32,
        alpha: keys([0, 0], [0.14, 1], [0.5, 0.86], [1, 0]),
        p: {
          reach: 0.95, fan: 1.5,
          tear: (u: number) => 0.12 + 0.78 * ease.outCubic(u),
          ring: (u: number) => 0.16 + 0.84 * ease.outCubic(u),
          swirl: (u: number) => 0.7 * u + r1 * 2.5,
        },
      });
      fx.sprites({
        name: 'inkDrops', at: b.at, count: Math.max(2, Math.round(ink * b.share * fx.intensity)), emit: b.emit,
        sprite: 'mote', from: { shape: 'disc', r: 0.1 * X, at: [b.x, b.y + 0.12] },
        dir: Math.PI / 2, spread: 1.9, speed: [2.2 * burst, 4.1 * burst], gravity: 8, drag: 2.6,
        life: b.life, size: [0.08 * S, 0.18 * S], sizeOver: fall(0.36), aspect: [1, 1.9], rot: 'velocity',
        velocityStretch: { amount: 0.34, max: 2.2 },
        color: ['core', 'accent', 'accent'], glow: 0.42,
        alphaOver: keys([0, 1], [0.58, 1], [1, 0]),
      });
      fx.feel({ at: b.at, shake: calm ? 0.04 : b === breaches[0] ? 0.22 : 0.16, zoom: calm ? 0 : 0.04 });
      fx.sound('splash', { at: b.at, volume: calm ? 0.28 : b === breaches[0] ? 0.46 : 0.32, pitch: 0.82 });
    }
    fx.sound('whoosh', { at: FLIGHT_AT - 0.02, volume: calm ? 0.32 : 0.46, pitch: 0.68 });
  };
}

export default defineEffect({
  id: 'water.ink-whale-burst',
  title: 'Ink whale breaching fog',
  category: 'water',
  use: 'Place at the fog bank where a giant ink whale erupts through the mist in an arc of black splashes.',
  find: {
    en: ['ink whale bursting through fog', 'whale breaching fog bank', 'giant whale leaps out of mist', 'ink splash whale breach', 'monster whale emerges from fog'],
    zh: ['墨鲸冲破迷雾', '鲸鱼跃出雾海', '巨鲸冲出浓雾', '水墨鲸鱼跃起', '鲸鱼破雾墨溅'],
  },
  events: ['spawn', 'spawn.enemy', 'death.boss', 'water.splash'],
  timing: 'once', duration: DURATION, extent: 2.85, extentMax: 3.9, center: [0, -0.85],
  kind: 'figure', objects: ['whale'], elemental: true,
  params: {
    size: { default: 1, min: 0.72, max: 1.35, about: 'Scale of the whale, the ink crowns and the fog bank.' },
    arc: { default: 2.45, min: 2, max: 2.9, about: 'Height of the leap apex above the fog in units.' },
    span: { default: 2.2, min: 1.3, max: 2.7, about: 'Horizontal distance from breach to re-entry in units.' },
    fog: { default: 1, min: 0.6, max: 1.45, about: 'Thickness of the fog bank, from low mist to a tall wall.' },
    ink: { default: 26, min: 8, max: 48, about: 'Number of ink droplets flung up from the breaches.' },
    burst: { default: 1, min: 0.6, max: 1.4, about: 'Reach and size of the ink crowns and their droplets.' },
    wisp: { default: 12, min: 4, max: 24, about: 'Number of mist puffs rising around the breaches.' },
    tail: { default: 1, min: 0.72, max: 1.3, about: 'Spread of the whale tail flukes.' },
    curl: { default: 0.5, min: 0, max: 1, about: 'Arch of the whale back; 0 for a straight body.' },
  },
  variants: {
    abyss: {
      about: 'A cold deep-sea whale breaching high through a thick wall of blue-black fog.',
      colors: ['#1f6bff', '#0b1d4d', '#7df9ff'],
      params: { size: 1.22, arc: 2.75, span: 2.5, fog: 1.3, ink: 38, burst: 1.2, wisp: 18, tail: 1.15 },
    },
    squall: {
      about: 'A low wide breach through a pale storm bank with only a modest ink spray.',
      colors: ['#9fd4d0', '#2c4f5e', '#e8fff8'], speed: 1.15,
      params: { arc: 2.05, span: 2.65, fog: 1.4, ink: 12, burst: 0.75, wisp: 22, curl: 0.25, tail: 0.85 },
    },
    inkBloom: {
      about: 'A dense magenta ink burst that splashes wide over a shorter breach.',
      colors: ['#ff4fd8', '#4c0a66', '#fff0b0'], speed: 1.05,
      params: { arc: 2.2, span: 1.8, ink: 46, burst: 1.35, fog: 0.85, wisp: 8, tail: 1.25, curl: 0.85 },
    },
    mistVeil: {
      about: 'A pale ghostly whale that rises from a deep veil of fog with almost no spray.',
      colors: ['#e6f4ff', '#8fb3d9', '#3a6b9c'],
      params: { fog: 1.42, wisp: 24, ink: 10, burst: 0.65, arc: 2.3, span: 2.4 },
      parts: { inkSplash: { off: true } },
    },
  },
  build: make(false),
  reduced: make(true),
});
