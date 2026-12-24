import { bump, clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { choirLantern, chordRing, reedRing } from '../../shapes/heal-choral-healing-motes.ts';

type Params =
  | 'singerCount'
  | 'standStagger'
  | 'lanternGlow'
  | 'ringRadius'
  | 'moteCount'
  | 'riseHeight'
  | 'chordSize'
  | 'crossCount';

const DURATION = 1.6;
const END_AT = 1.44;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const singers = Math.round(fx.p.singerCount);
  const stagger = fx.p.standStagger;
  const glowAmt = fx.p.lanternGlow;
  const R = fx.p.ringRadius * k;
  const rise = fx.p.riseHeight * k;
  const chordR = fx.p.chordSize * k;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Seeded starting angle around the marsh ring so each play starts the staggered chorus from a different singer.
  const startAngle = fx.rand.angle();
  const baseY = -0.36;
  const ringSquash = 0.48;

  /** Shared clean shrink-out envelope (zero ghost in flat and pixel themes). */
  const shrinkOut = (t: number, startFade: number, endT: number): number => {
    if (t <= startFade) return 1;
    const out = clamp01((t - startFade) / Math.max(0.05, endT - startFade));
    const s = 1 - ease.in(out);
    return flat && s < 0.16 ? 0 : s;
  };

  // ---- 1. Fen-water harmonic reed ring sitting beneath the circle of singers.
  fx.shape(reedRing, {
    name: 'reedRing',
    dur: END_AT,
    pos: [0, baseY],
    size: [
      (u) => {
        const t = u * END_AT;
        const intro = t < 0.14 ? 0.35 + 0.65 * ease.outCubic(t / 0.14) : 1;
        return R * 1.42 * intro * shrinkOut(t, 1.16, 1.4);
      },
      (u) => {
        const t = u * END_AT;
        const intro = t < 0.14 ? 0.35 + 0.65 * ease.outCubic(t / 0.14) : 1;
        return R * 1.42 * ringSquash * intro * shrinkOut(t, 1.16, 1.4);
      },
    ],
    color: 'secondary',
    color2: 'good',
    color3: 'accent',
    alpha: flat ? 1 : fall(0.76, ease.out),
    glow: 0.38,
    p: {
      radius: 0.72,
      width: (u) => {
        const t = u * END_AT;
        const baseW = 0.14 + 0.03 * fx.look.chunk;
        return baseW * shrinkOut(t, 1.14, 1.4);
      },
      tufts: singers,
      chord: (u) => {
        const t = u * END_AT;
        return ease.outCubic(clamp01((t - 0.08) / Math.max(0.18, stagger + 0.25)));
      },
    },
  });

  // ---- 2. Staggered ring of marsh lanterns brightening one by one as each singer stands into the chord.
  const lanternBaseSize = (0.37 + 0.17 * glowAmt) * k;
  for (let i = 0; i < singers; i += 1) {
    const frac = singers > 1 ? i / (singers - 1) : 0;
    const ang = startAngle + (i / singers) * TAU;
    const lx = Math.cos(ang) * R;
    const ly = baseY + Math.sin(ang) * R * ringSquash;
    const joinAt = 0.06 + frac * stagger;
    // Slight perspective scale: lanterns on the near rim read a touch larger than the far rim.
    const depthScale = 1 - 0.14 * Math.sin(ang);

    fx.shape(choirLantern, {
      name: 'lanterns',
      dur: END_AT,
      pos: (u): Vec2 => {
        const t = u * END_AT;
        // Each singer rises slightly as their voice joins the chord.
        const stand = ease.outBack(clamp01((t - joinAt) / 0.18));
        const lift = (0.14 + 0.09 * glowAmt) * stand;
        return [lx, ly + 0.14 + lift];
      },
      size: (u) => {
        const t = u * END_AT;
        const intro = t < 0.08 ? 0.4 + 0.6 * ease.out(t / 0.08) : 1;
        const litBoost = 0.76 + 0.34 * ease.outBack(clamp01((t - joinAt) / 0.18));
        return lanternBaseSize * depthScale * intro * litBoost * shrinkOut(t, 1.14 + frac * 0.03, 1.38);
      },
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      alpha: 1,
      glow: 0.78,
      p: {
        lit: (u) => {
          const t = u * END_AT;
          const on = ease.outCubic(clamp01((t - joinAt) / 0.16));
          const flare = t >= joinAt && t < joinAt + 0.24 ? 0.25 * bump(0.35)(clamp01((t - joinAt) / 0.24)) : 0;
          return 0.22 + 0.78 * on + flare;
        },
        glow: glowAmt,
      },
    });
  }
  fx.light({
    name: 'lanterns',
    at: 0.08,
    dur: 1.24,
    pos: [0, baseY + 0.3],
    color: 'accent',
    intensity: (u) => (0.6 + 0.85 * glowAmt) * bump(0.45)(u),
    radius: (R + 1.8) * k,
  });

  // ---- 3. Ascending harmonic voice ribbons weaving inward & upward from the lantern ring into the chord.
  const ribbonCount = 4;
  const ribbonStart = 0.1 + stagger * 0.28;
  const ribbonDur = Math.min(0.82, END_AT - ribbonStart - 0.08);
  for (let r = 0; r < ribbonCount; r += 1) {
    const a0 = startAngle + (r / ribbonCount) * TAU + 0.3;
    const delay = (r / ribbonCount) * stagger * 0.35;
    const dur = Math.max(0.42, ribbonDur - delay);
    fx.ribbon({
      name: 'voiceRibbons',
      at: ribbonStart + delay,
      dur,
      segments: 16,
      path: (s, u): Vec2 => {
        const turn = calm ? 0 : s * 1.35 + u * 0.45;
        const rad = lerp(R * 0.92, chordR * 0.42, ease.out(s));
        const x = Math.cos(a0 + turn) * rad;
        const y = baseY + Math.sin(a0 + turn) * rad * ringSquash + rise * 1.15 * (s ** 0.92);
        return [x, y];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.44)),
      tail: (u) => (u < 0.3 ? 0 : ease.in(clamp01((u - 0.3) / 0.7))),
      width: (u) => (0.095 + 0.025 * fx.look.chunk) * k * (1 - ease.in(clamp01((u - 0.56) / 0.44))),
      taper: (s) => Math.sin(s * Math.PI) ** 0.75,
      color: ['core', 'accent', 'good'],
      alpha: 1,
      glow: 0.8,
    });
  }

  // ---- 4. Scalloped harmonic chord halo blooming above the choir once the voices unite.
  const chordAt = 0.14 + stagger * 0.55;
  const chordDur = Math.max(0.42, END_AT - chordAt);
  fx.shape(chordRing, {
    name: 'chordHalo',
    at: chordAt,
    dur: chordDur,
    pos: (u): Vec2 => [0, baseY + 0.32 + rise * 0.72 * ease.outCubic(u)],
    size: [
      (u) => chordR * 1.35 * (0.42 + 0.68 * ease.outCubic(u)) * shrinkOut(chordAt + u * chordDur, END_AT - 0.24, END_AT),
      (u) => chordR * 1.35 * 0.56 * (0.42 + 0.68 * ease.outCubic(u)) * shrinkOut(chordAt + u * chordDur, END_AT - 0.24, END_AT),
    ],
    color: 'good',
    color2: 'accent',
    color3: 'core',
    alpha: flat ? 1 : (u) => bump(0.32)(u),
    glow: 0.82,
    p: {
      radius: 0.68,
      width: (u) => (0.14 + 0.03 * fx.look.chunk) * keys([0, 0], [0.22, 1], [0.68, 0.72], [0.88, 0])(u),
      voices: singers,
      spin: calm ? 0 : ramp(0, 0.75),
    },
  });

  // ---- 5. Buoyant green-gold healing motes lifting from the lit lantern rims under real negative gravity.
  if (fx.p.moteCount >= 1) {
    const moteEmit = Math.min(0.68, stagger + 0.12);
    const maxLife = Math.max(0.36, END_AT - 0.08 - moteEmit);
    const minLife = Math.min(0.32, maxLife * 0.65);
    fx.sprites({
      name: 'motes',
      at: 0.08,
      sprite: 'mote',
      count: fx.p.moteCount * fx.intensity,
      emit: moteEmit,
      life: [minLife, maxLife],
      from: { shape: 'ring', r: R * 0.96, at: [0, baseY + 0.22] },
      dir: UP,
      spread: 0.55,
      speed: [0.75 * rise, 1.55 * rise],
      gravity: -2.2 * (0.6 + 0.4 * fx.p.riseHeight),
      drag: 1.1,
      wobble: calm ? undefined : { amp: 0.16, freq: 1.6 },
      orbit: calm ? 0 : [0.4, 1.1],
      size: [0.072 * k, 0.122 * k],
      sizeOver: keys([0, 0.3], [0.16, 1], [0.74, 0.84], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.28),
      color: ['core', 'good', 'accent'],
      glow: 0.95,
    });
  }

  // ---- 6. Gentle healing plus-glints rising through the central harmonic chord under real buoyancy.
  if (fx.p.crossCount >= 1) {
    const crossAt = 0.16 + stagger * 0.45;
    const crossEmit = 0.22;
    const maxLife = Math.max(0.32, END_AT - crossAt - crossEmit);
    const minLife = Math.min(0.28, maxLife * 0.68);
    const plusMul = 1 + 0.35 * fx.look.edge;
    fx.sprites({
      name: 'crosses',
      at: crossAt,
      sprite: 'cross',
      count: fx.p.crossCount * fx.intensity,
      emit: crossEmit,
      life: [minLife, maxLife],
      from: { shape: 'box', w: chordR * 1.1, h: 0.35, at: [0, baseY + 0.3] },
      dir: UP,
      spread: 0.35,
      speed: [0.75 * rise, 1.45 * rise],
      gravity: -1.8 * (0.6 + 0.4 * fx.p.riseHeight),
      drag: 1.0,
      wobble: calm ? undefined : { amp: 0.08, freq: 1.2 },
      size: [0.12 * plusMul * k, 0.19 * plusMul * k],
      sizeOver: keys([0, 0.3], [0.15, 1], [0.74, 0.86], [1, 0]),
      rot: [-0.12, 0.12],
      alphaOver: pix ? undefined : fade(0.1, 0.26),
      color: ['core', 'good', 'secondary'],
      glow: 0.9,
    });
  }

  // ---- Signals, soft restorative feel and choral healing audio.
  fx.signal('chord', chordAt);
  fx.sound('heal', { at: 0.06, pitch: 0.95, volume: 0.7 });
  fx.sound('rise', { at: 0.06 + stagger * 0.5, pitch: 1.12, volume: 0.45 });
  fx.sound('sparkle', { at: chordAt, pitch: 1.18, volume: 0.5 });
}

export default defineEffect({
  id: 'heal.choral-healing-motes',
  title: 'Choral Healing Motes',
  category: 'heal',
  kind: 'lamprow',
  objects: ['reedRing', 'lanterns'],
  source: 'choral-healing-motes/ambermere-reed-singers-stand',
  use: 'A ring of marsh lanterns brightens one by one as choral voices join a healing chord, lifting green-gold motes, harmonic ribbons and soft healing glints upward. Place at the target or gathering circle.',
  find: {
    en: ['choral heal', 'healing motes', 'lantern ring', 'choir healing', 'reed marsh heal', 'restorative motes', 'green gold heal'],
    zh: ['合唱治疗', '光点治愈', '灯笼光环', '芦苇合唱', '绿金疗愈', '圣歌回血'],
  },
  events: ['pickup.health', 'debuff.clear'],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  center: [0, 0.42],
  // At max params: ringRadius 1.95 + riseHeight 1.9 + chordSize 1.65 + buoyant lift under elements.
  extentMax: 4.2,
  elemental: true,
  params: {
    singerCount: {
      default: 8, min: 4, max: 12,
      about: 'Number of reed singers and lit lanterns arranged around the fen ring; rounded to a whole number.',
    },
    standStagger: {
      default: 0.45, min: 0.1, max: 0.72,
      about: 'Seconds over which the lanterns brighten one by one around the ring as voices join the chord.',
    },
    lanternGlow: {
      default: 1.0, min: 0.35, max: 1.75,
      about: 'Size and radiance of each lantern flame and halo as it brightens.',
    },
    ringRadius: {
      default: 1.32, min: 0.75, max: 1.95,
      about: 'Radius in units of the circular ring of marsh reeds and lanterns.',
    },
    moteCount: {
      default: 24, min: 0, max: 52,
      about: 'Number of green-gold healing motes lifting from the lit lantern rims; 0 for none.',
    },
    riseHeight: {
      default: 1.25, min: 0.6, max: 1.9,
      about: 'How high the healing motes, crosses and choral voice ribbons ascend above the ring.',
    },
    chordSize: {
      default: 1.05, min: 0.55, max: 1.65,
      about: 'Radius in units of the scalloped harmonic chord halo blooming above the choir.',
    },
    crossCount: {
      default: 8, min: 0, max: 20,
      about: 'Number of gentle healing plus-glints rising through the joined chord; 0 for none.',
    },
  },
  variants: {
    ambermereDusk: {
      about: 'Warm green-gold dusk over the fen: ten lanterns lighting in a leisurely wave with radiant glow and lush rising motes.',
      colors: ['#7dff9b', '#2f6e52', '#ffd859', '#fffbe0'],
      params: { singerCount: 10, standStagger: 0.62, lanternGlow: 1.45, moteCount: 38, riseHeight: 1.55 },
    },
    soloHymn: {
      about: 'A compact four-voice chapel hum: tight ring, fast unison rise, soft lantern light and no crosses or voice ribbons.',
      speed: 1.25,
      params: { singerCount: 4, standStagger: 0.14, ringRadius: 0.85, lanternGlow: 0.75, crossCount: 0, moteCount: 14 },
      parts: { voiceRibbons: { off: true } },
    },
    cathedralChord: {
      about: 'A grand twelve-voice golden sanctuary chord: wide ring, soaring voice ribbons, tall ascent and abundant crosses.',
      colors: ['#ffd95e', '#6e4c1e', '#82ffca', '#ffffff'],
      params: { singerCount: 12, ringRadius: 1.78, chordSize: 1.5, riseHeight: 1.75, crossCount: 18, lanternGlow: 1.55 },
    },
    moonlitFen: {
      about: 'A hush of silver-teal marsh song at midnight: slow stagger, cool lantern beads and no upper chord halo.',
      colors: ['#69f0d8', '#1f445c', '#c2e6ff', '#ffffff'],
      speed: 0.82,
      params: { standStagger: 0.68, lanternGlow: 1.2, moteCount: 30, riseHeight: 1.35 },
      parts: { chordHalo: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
