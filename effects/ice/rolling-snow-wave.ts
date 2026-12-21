import { defineEffect } from '../../core/index.ts';

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

const duration = 1.6;

function wave(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { travel, height, spread, curl, breakAt, powder, grain } = fx.p as Record<
      'travel' | 'height' | 'spread' | 'curl' | 'breakAt' | 'powder' | 'grain', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 1) * Math.PI * 2;
    const advance = (u: number) => travel * (calm ? 0.32 : 1) * (0.6 - (1 - Math.min(1, u / 0.81)) ** 1.7);
    const press = (u: number) => smooth((u - breakAt) / 0.29);
    const rise = (u: number) => smooth(u / 0.24) * (1 - press(u));
    const finish = (u: number) => 1 - smooth((u - 0.76) / 0.2);
    const crest = (u: number) => height * rise(u) * (calm ? 0.68 : 1);
    const reach = (u: number) => spread * (0.3 + 0.7 * smooth(u / 0.38) + 0.37 * press(u));

    // The rear edge stays behind while the foot of the wave runs ahead of the collapsing lip.
    for (const [i, color] of (['secondary', 'primary', 'core'] as const).entries()) {
      fx.ribbon({ name: 'drift', dur: duration, color, glow: 0, alpha: finish,
        path: (s, u) => {
          const bank = Math.sin(Math.PI * s);
          const x = advance(u) + (s - 0.66) * reach(u) * (1 - 0.06 * i) * finish(u);
          const y = bank * (0.075 + 0.032 * i + (0.21 + 0.045 * i) * rise(u) * smooth(s * 1.6)
            + 0.017 * Math.cos(22 * s + phase - 7 * u)) * finish(u);
          return [k * x, k * y];
        },
        width: u => k * (0.25 - 0.085 * i + (0.49 - 0.16 * i) * rise(u)) * smooth(u / 0.15) * finish(u),
        taper: s => Math.sin(Math.PI * s) ** 0.62,
      });
    }

    // Packed powder connects the uphill face to the foot, leaving an open pocket under the lip.
    for (const [i, color] of (['secondary', 'primary', 'core'] as const).entries()) {
      fx.ribbon({ name: 'shoulder', dur: duration, color, glow: 0, alpha: u => 1 - press(u) ** 3,
        path: (s, u) => {
          const x = (s - 1) * 1.42 - 0.1 - i * 0.055;
          const y = 0.065 + crest(u) * (0.07 + (0.73 + i * 0.085) * smooth(s));
          return [k * (advance(u) + x * (0.45 + 0.55 * rise(u))), k * y];
        },
        width: u => k * (0.99 - i * 0.34) * crest(u),
        taper: s => Math.sin(Math.PI * s) ** 0.66,
      });
    }

    // The snow climbs the back of the bank, then coils clockwise into its own leading edge.
    const roll = (s: number, u: number, offset: number): [number, number] => {
      const t = (s - 0.46) / 0.54;
      const a = Math.PI / 2 - Math.max(t, 0) * curl * (0.51 + 0.49 * smooth(u / (breakAt + 0.13)));
      const r = (0.63 + offset) * (1 - 0.77 * Math.max(0, t));
      const back = 1 + t;
      const x = t < 0 ? -1.45 * (1 - back) + 0.06 * Math.sin(2 * Math.PI * back) : r * Math.cos(a);
      const y = t < 0 ? 0.015 + (1.405 + offset) * smooth(back) : 0.79 + r * Math.sin(a);
      return [k * (advance(u) + x * (0.45 + 0.55 * rise(u)) + 0.32 * s * press(u)),
        k * (0.08 + crest(u) * (y + 0.021 * Math.sin(32 * s - 11 * u + phase)))];
    };
    for (const [i, color] of (['secondary', 'primary', 'core'] as const).entries()) {
      fx.ribbon({ name: 'curl', dur: duration, color, glow: 0, alpha: u => 1 - press(u) ** 3,
        path: (s, u) => roll(s, u, i * 0.096 - 0.08),
        width: u => k * (0.71 - i * 0.258) * crest(u),
        taper: s => smooth(s * 4) * (1 - 0.66 * smooth((s - 0.38) / 0.58)) * smooth((1 - s) * 10),
      });
    }

    // Moving scallops tumble over the crest with the powder rather than translating as one block.
    for (let j = 0; j < 8; j++) {
      const size = 0.12 + 0.12 * fx.rand.range(0, 1);
      const start = (j + 0.3 * fx.rand.range(0, 1)) / 8;
      fx.ribbon({ name: 'clumps', dur: duration, color: j % 3 === 0 ? 'primary' : 'core', glow: 0, alpha: u => 1 - press(u) ** 3,
        path: (s, u) => roll(0.06 + 0.66 * start + 0.14 * (calm ? 0.3 : 1) * u + 0.089 * s, u,
          0.14 + size * 0.38 * Math.sin(Math.PI * s)),
        width: u => k * size * crest(u), taper: s => Math.sin(Math.PI * s) ** 0.55,
      });
    }

    for (let j = 0; j < 5; j++) {
      const landing = j === 4;
      const u = landing ? breakAt + 0.2 : 0.16 + j * (breakAt - 0.08) / 3;
      const [x, y] = landing ? [k * (advance(u) + 0.46), k * 0.14] : roll(0.34 + j * 0.082, u, 0.14);
      fx.sprites({ name: 'powder', at: u * duration, emit: landing ? 0.06 : 0.105, count: powder * fx.intensity / 5,
        from: { shape: 'disc', at: [x, y], r: (landing ? 0.1 : 0.23) * k }, sprite: 'mote', life: landing ? [0.16, 0.31] : [0.24, 0.45],
        dir: landing ? 0.54 : 1.2, spread: landing ? 0.65 : 2.35, speed: [0.75 * k, (calm ? 0.95 : 2.6) * k], gravity: (landing ? 5 : 8.5) * k,
        size: [grain * 0.45 * k, grain * k], sizeOver: v => (1 - v * v) * smooth(v * 7),
        color: ['core', 'primary', 'secondary'], glow: 0.24,
      });
    }
    fx.sound('hit', { at: (breakAt + 0.19) * duration, volume: 0.42, pitch: 0.7 });
    fx.feel({ at: (breakAt + 0.19) * duration, shake: 0.09 });
  };
}

export default defineEffect({
  id: 'ice.rolling-snow-wave',
  title: 'Rolling snow wave',
  category: 'ice',
  use: 'Place at ground level where an avalanche rolls forward and flattens into a drift.',
  find: {
    en: ['rolling snow wave flattening', 'avalanche settling', 'snow curl collapsing', 'powder wave', 'snowdrift spreading'],
    zh: ['翻滚的雪浪逐渐摊平', '雪崩消散', '雪浪翻卷', '积雪铺开', '雪粉飞扬'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, extent: 2.65, extentMax: 3.55, center: [0, 0.83],
  kind: 'grains', objects: [], elemental: true,
  params: {
    travel: { default: 2.1, min: 1.1, max: 2.7, about: 'Distance the curl advances before it flattens.' },
    height: { default: 1.05, min: 0.75, max: 1.32, about: 'Height and thickness of the rolling crest.' },
    spread: { default: 2.8, min: 2.1, max: 3.6, about: 'Width of the bank before it fans out.' },
    curl: { default: 5.35, min: 3.6, max: 6.5, about: 'Angle in radians swept out by the curling lip.' },
    breakAt: { default: 0.43, min: 0.32, max: 0.51, about: 'Fraction of the play before the crest begins to collapse.' },
    powder: { default: 55, min: 20, max: 100, about: 'Number of loose snow grains tossed above the wave.' },
    grain: { default: 0.085, min: 0.055, max: 0.13, about: 'Radius of the largest airborne flakes.' },
  },
  variants: {
    avalanche: { about: 'A high tumbling wall of snow with a long run and heavy spray.', params: { height: 1.32, travel: 2.7, powder: 98, breakAt: 0.5 }, speed: 0.85 },
    slush: { about: 'A short wet wave falls early and spreads wide over the ground.', params: { height: 0.76, spread: 3.6, curl: 3.8, breakAt: 0.32, powder: 22 }, colors: ['#78afcd', '#385587', '#d1efff'] },
    flurry: { about: 'A quick tight curl scatters fine snow from a small landing.', scale: 0.72, speed: 1.36, params: { travel: 1.25, curl: 6.45, grain: 0.056, spread: 2.15 } },
    sugarRipples: {
      about: 'A shallow ripple moves slowly across a snowdrift, lifting fine grains like sugar.',
      speed: 0.45, colors: ['#d8effa', '#91b8d7', '#effbff', '#fffef6'],
      params: { spread: 3.6, travel: 1.9, height: 0.75, powder: 100, grain: 0.11, breakAt: 0.49 },
      density: 1.75,
      parts: {
        curl: { off: true }, shoulder: { off: true }, clumps: { stretch: [1, 0.3] },
        drift: { stretch: [1, 0.62] }, powder: { stretch: [1.08, 0.35] },
      },
    },
    powderSlide: {
      about: 'Loose powder slips low and wide across the ground with no curling lip, settling into a thin drift at the foot.',
      speed: 0.62, intensity: 1.25, colors: ['#eaf6ff', '#a9cbe4', '#f8fdff', '#ffffff'],
      params: { height: 0.82, spread: 2.7, travel: 2.7, curl: 3.6, breakAt: 0.36, powder: 100, grain: 0.13 },
      density: 1.7,
      parts: { curl: { off: true }, clumps: { off: true } },
    },
  },
  build: wave(false),
  reduced: wave(true),
});
