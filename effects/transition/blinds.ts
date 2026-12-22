import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { blindsEdges, blindsSheen, blindsSlats } from '../../shapes/blinds.ts';

type Param = 'slats' | 'angle' | 'stagger' | 'hold' | 'snap' | 'rim' | 'sheen' | 'tint';

const EXTENT = 4;
/** Framing units matching the preview's 8% margin so rim width scales predictably with scale and part size. */
const UNITS = EXTENT * 1.08;
const DEG = Math.PI / 180;

/**
 * Shared transition builder for normal and reduced-motion plays.
 * Closing runs over [0, a] (~0.5 s at default hold 0.16), holds full cover over [a, b] where 'covered' fires at the
 * midpoint, and opens in the exact same corner-to-corner order over [b, 1]. `calm` draws a plain fade with the same
 * timing and no moving parallel slats.
 */
function buildBlinds(fx: Fx<Param>, calm: boolean): void {
  const { slats, stagger, hold, snap, rim, sheen, tint } = fx.p;
  const angle = fx.p.angle * DEG;
  const a = (1 - hold) * 0.5;
  const b = a + hold;

  const closeCurve = (u: number): number => (u <= 0 ? 0 : u >= a ? 1 : u / a);
  const openCurve = (u: number): number => (u <= b ? 0 : u >= 1 ? 1 : (u - b) / (1 - b));

  const px = fx.look.theme.pixel;
  const solid = fx.look.solid > 0.2 ? 1 : 0;

  const main = fx.look.rgb.primary;
  const gold = fx.look.rgb.gold;
  const whole = Math.abs(main[0] - gold[0]) + Math.abs(main[1] - gold[1]) + Math.abs(main[2] - gold[2]) < 0.004 ? 1 : 0;

  // The core reads color3 on post layers just like on shapes; pass via spread to keep types clean.
  const slatColors = { color: 'gold', color2: 'primary', color3: 'secondary' } as const;
  const edgeColors = { color: 'accent', color2: 'primary', color3: 'secondary' } as const;
  const sheenColors = { color: 'accent', color2: 'core', color3: 'primary' } as const;

  if (calm) {
    // Reduced motion: smooth screen fade matching the same closing/hold/opening timing, no moving stripes.
    const fadeAlpha = (u: number): number => {
      if (u <= 0 || u >= 1) return 0;
      if (u < a) return u / a;
      if (u <= b) return 1;
      return 1 - (u - b) / (1 - b);
    };
    fx.post(blindsSlats, {
      name: 'slats',
      ...slatColors,
      alpha: fadeAlpha,
      p: { flat: 1, tint },
    });
  } else {
    fx.post(blindsSlats, {
      name: 'slats',
      ...slatColors,
      p: { close: closeCurve, open: openCurve, slats, angle, stagger, snap, tint, px, solid, flat: 0 },
    });

    if (sheen > 0.005) {
      fx.post(blindsSheen, {
        name: 'sheen',
        flash: true,
        ...sheenColors,
        p: {
          close: closeCurve, open: openCurve, slats, angle, stagger, snap, sheen, px, solid,
          whole, mr: main[0], mg: main[1], mb: main[2],
        },
      });
    }

    if (rim > 0.0005) {
      const rimChunk = 1 + 0.35 * (fx.look.chunk - 1);
      fx.post(blindsEdges, {
        name: 'edges',
        ...edgeColors,
        p: {
          close: closeCurve, open: openCurve, slats, angle, stagger, snap,
          rim: rim * rimChunk, units: UNITS, px, solid,
          whole, mr: main[0], mg: main[1], mb: main[2],
        },
      });
    }
  }

  fx.signal('covered', fx.duration * (a + b) / 2);
  fx.sound('sweep', { pitch: 0.95, volume: 0.75 });
  fx.sound('sweep', { at: fx.duration * b, pitch: 1.25, volume: 0.7 });
}

export default defineEffect({
  id: 'transition.blinds',
  title: 'Blinds',
  category: 'transition',
  kind: 'transition',
  objects: [],
  use: 'Change scenes or levels with closing window blinds: slats ripple shut across the screen, fire "covered" at full cover, then thin out in the same order to reveal the new scene.',
  find: {
    en: ['blinds', 'venetian blinds', 'slat wipe', 'shutter transition', 'striped transition', 'diagonal blinds', 'scene change'],
    zh: ['百叶窗转场', '斜条转场', '条纹转场', '场景切换', '关卡过渡'],
  },
  events: ['scene.change', 'level.complete', 'level.start'],
  timing: 'transition',
  duration: 1.2,
  extent: EXTENT,
  source: 'transitions/venetian-slats',
  params: {
    slats: { default: 12, min: 6, max: 20, about: 'Number of parallel slats spanning the screen.' },
    angle: { default: 45, min: -90, max: 90, about: 'Angle of the slats in degrees: 0 for vertical blinds, 45 diagonal, 90 horizontal.' },
    stagger: { default: 0.55, min: 0, max: 0.85, about: 'How much slats lag one after another across the screen: 0 closes all slats in unison, 0.85 sends a tight corner-to-corner ripple.' },
    hold: { default: 0.16, min: 0.05, max: 0.5, about: 'Share of the transition spent fully covered while the game swaps scenes.' },
    snap: { default: 2.4, min: 1, max: 4.5, about: 'How sharply each slat eases in and out: 1 is linear, 4.5 snaps briskly shut and open.' },
    rim: { default: 0.018, min: 0, max: 0.045, about: 'Thickness of the bright highlight edges along each moving slat as a share of screen height; 0 for none.' },
    sheen: { default: 0.28, min: 0, max: 0.55, about: 'Width of the travelling specular glint across each rotating slat; 0 for none.' },
    tint: { default: 0.35, min: 0, max: 1, about: 'How much the slats take the effect\'s deep colour in the theme\'s own palette: 0 is dark ink, 1 the full deep colour.' },
  },
  variants: {
    horizontal: {
      about: 'Classic horizontal window blinds sweeping top to bottom in warm amber-tinted slats.',
      colors: ['#2b1f3a', '#ff9f43', '#ffe58f'],
      params: { angle: 90, slats: 14, stagger: 0.6, rim: 0.022 },
    },
    vertical: {
      about: 'Tall vertical theatre shutters slamming shut left to right in deep crimson and gold.',
      colors: ['#52081c', '#d9264e', '#ffd166'],
      params: { angle: 0, slats: 10, stagger: 0.5, snap: 3.6, hold: 0.24 },
    },
    cyber: {
      about: 'A fast neon shutter scan: many razor-thin diagonal cyan-magenta slats with bright rims and brisk timing.',
      colors: ['#0d1838', '#00e5ff', '#ff2d95'],
      speed: 1.5,
      params: { slats: 18, angle: -45, stagger: 0.72, rim: 0.026, sheen: 0.36 },
    },
    noir: {
      about: 'Stark monochrome venetian shadows: flat untinted slats with no coloured rims and a slow dramatic hold.',
      colors: ['#14161c', '#4a5568', '#e2e8f0'],
      speed: 0.8,
      params: { slats: 12, angle: 75, stagger: 0.45, tint: 0, rim: 0, sheen: 0.14, hold: 0.3 },
      parts: { edges: { off: true } },
    },
    flash: {
      about: 'A bright whiteout shutter: wide luminous slats closing almost in unison with soft warm gold highlights.',
      colors: ['#ffffff', '#dce8ff', '#ffd56b'],
      speed: 1.35,
      params: { slats: 8, angle: 30, stagger: 0.2, snap: 3.2, sheen: 0.4 },
    },
    rain: {
      about: 'Thin rain-slick vertical strips close one after another in cold blue-silver and hold to freeze the scene like suspended monsoon rain.',
      colors: ['#16283d', '#5bc0eb', '#d7f2ff'],
      speed: 0.95,
      params: { slats: 20, angle: 0, stagger: 0.85, snap: 2.8, hold: 0.3, rim: 0.034, sheen: 0.52, tint: 0.55 },
    },
    vent: {
      about: 'Dark steel louvre vent blades snap shut one after another in a fast crisp stagger, for a mechanical shutter or air-vent seal.',
      colors: ['#12181d', '#6e808c', '#d3e3ec'],
      speed: 1.35,
      params: { slats: 10, angle: 90, stagger: 0.84, snap: 4.5, hold: 0.2, rim: 0.028, sheen: 0.28, tint: 0.45 },
    },
  },
  build(fx) {
    buildBlinds(fx, false);
  },
  reduced(fx) {
    buildBlinds(fx, true);
  },
});
