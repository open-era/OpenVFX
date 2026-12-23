import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { tornadoBase, tornadoFunnel } from '../../shapes/tornado.ts';

type Params = 'height' | 'width' | 'debris' | 'spin' | 'sway' | 'streaks' | 'dust' | 'flare';

/** Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps, 24 at 12 fps), so loops never stutter. */
const PERIOD = 2;
/** Seconds the tornado takes to touch down and spin up before the standing loop takes over. */
const OPEN = 0.28;
/** Seconds the close takes after stop(): spin weakens, debris flies outward, funnel unwinds upward. */
const RELEASE = 0.85;
/** Fraction of the funnel quad half-height actually occupied by the funnel (leaves room inside the quad for soft glow). */
const FUNNEL_FILL = 0.78;
const UP = Math.PI / 2;

interface Band {
  /** Normalized height along the funnel, 0 foot .. 1 top. */
  h: number;
  /** Base whole turns per 2 s period: faster near the narrow bottom, slower near the broad top. */
  turns: number;
  /** Angular arc length of the streak, in radians. */
  arc: number;
  /** Phase offset 0..1 around the funnel. */
  offset: number;
  /** Vertical rise across the streak, as a share of funnel height. */
  pitch: number;
  /** Relative ribbon thickness. */
  thick: number;
  /** Orbit radius multiplier relative to funnel radius. */
  ring: number;
  /** Colour gradient along the ribbon. */
  color: readonly Role[];
}

const BANDS: readonly Band[] = [
  { h: 0.08, turns: 4, arc: 2.05, offset: 0.02, pitch: 0.055, thick: 0.95, ring: 1.44, color: ['accent', 'core', 'primary'] },
  { h: 0.19, turns: 4, arc: 2.15, offset: 0.52, pitch: 0.065, thick: 1.05, ring: 1.34, color: ['primary', 'accent', 'secondary'] },
  { h: 0.32, turns: 3, arc: 2.2, offset: 0.22, pitch: 0.075, thick: 1.12, ring: 1.26, color: ['accent', 'core', 'primary'] },
  { h: 0.45, turns: 3, arc: 2.25, offset: 0.74, pitch: 0.075, thick: 1.18, ring: 1.22, color: ['primary', 'accent', 'secondary'] },
  { h: 0.59, turns: 2, arc: 2.3, offset: 0.36, pitch: 0.075, thick: 1.22, ring: 1.18, color: ['accent', 'core', 'primary'] },
  { h: 0.72, turns: 2, arc: 2.3, offset: 0.85, pitch: 0.07, thick: 1.26, ring: 1.16, color: ['primary', 'accent', 'secondary'] },
  { h: 0.85, turns: 1, arc: 2.35, offset: 0.14, pitch: 0.06, thick: 1.32, ring: 1.15, color: ['accent', 'core', 'primary'] },
];

/** Both normal and reduced-motion versions share one builder so they never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.height;
  const hScale = H / 5;
  const W = fx.p.width;
  const flare = fx.p.flare;
  const spinP = fx.p.spin;
  const swayAmp = calm ? 0 : fx.p.sway;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  // Funnel radii in world units: narrow whipping foot widening into a broad trumpet storm mouth.
  const rBase = 0.22 * W;
  const rTop = 1.22 * W * flare;
  const swayUnits = swayAmp * (0.68 + 0.32 * hScale);

  // Quad sizing for the standing funnel: leaves generous margin outside the widest swayed contour so glow never clips.
  const quadHH = (H * 0.5) / FUNNEL_FILL;
  const quadHW = (rTop * 1.24 + swayUnits * 1.05) / 0.72;
  const wBaseUv = rBase / quadHW;
  const wTopUv = rTop / quadHW;
  const swayUv = swayUnits / quadHW;

  // Spine x-offset and funnel radius at normalized height h (0..1) and period phase u (0..1), matching shapes/tornado.ts.
  const spineX = (h: number, u: number): number => {
    if (calm || swayUnits <= 0) return 0;
    const ph = TAU * (u + phase);
    const hc = clamp01(h);
    return swayUnits * (Math.sin(hc * Math.PI - ph) * 0.68 + Math.sin(hc * 5.6 - ph) * 0.24) * (hc ** 0.78);
  };
  const funnelR = (h: number): number => {
    const hc = clamp01(h);
    return rBase + (rTop - rBase) * (0.78 * (hc ** 1.75) + 0.22 * (hc ** 3.6));
  };

  // Deceleration curve for `drift` over the release (0 at stop, 1 at end): starts at drift = 1 with zero slope so
  // there is no jump in angle or speed, and slows the spin steadily toward a halt as the funnel unwinds upward.
  const slowDown = (e: number): number => 1 - (RELEASE / PERIOD) * 0.45 * e * e;
  // Intro drift matches the loop's exact angular velocity and lands cleanly on drift = 1 at u = 1 (t = OPEN).
  const introDrift = (u: number): number => 1 - u + (u - 1) * (OPEN / PERIOD);

  const funnelBaseP = {
    wBase: wBaseUv,
    wTop: wTopUv,
    spin: spinP,
    twist: 0.95 + 0.18 / Math.max(0.5, flare),
    phase,
    calm: calm ? 1 : 0,
  };

  // ---- 1. Funnel: opening touch-down and standing swaying column that unwinds upward on stop.
  fx.shape(tornadoFunnel, {
    name: 'funnel', loop: false, dur: OPEN, pos: [0, H * 0.5],
    size: [ramp(quadHW * 0.55, quadHW, ease.outCubic), quadHH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45, alpha: 1,
    p: {
      ...funnelBaseP,
      sway: ramp(0, swayUv, ease.outCubic),
      drift: introDrift,
      remain: ramp(0.14, 1, ease.outCubic),
    },
  });
  fx.shape(tornadoFunnel, {
    name: 'funnel', at: OPEN, pos: [0, H * 0.5], size: [quadHW, quadHH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.45, alpha: 1,
    p: { ...funnelBaseP, sway: swayUv, drift: 1, remain: 1 },
    // Unwind upward (`remain` 1 -> 0 lifts the foot toward the top) while collapsing the quad cleanly before the end.
    close: {
      size: keys([0, 1], [0.58, 0.9], [0.84, 0]),
      p: { remain: keys([0, 1], [0.8, 0]), drift: slowDown },
    },
  });

  // ---- 2. Base dust: perspective-flattened floor dust skirt + puffs kicked outward left and right along the ground.
  if (fx.p.dust > 0) {
    const dustScale = fx.p.dust;
    const baseQuadX = (0.72 * W + 0.62 * dustScale) / 0.78;
    const baseQuadY = baseQuadX * 0.34;
    const baseP = { radius: 0.78, inner: 0.18, spin: spinP, phase, calm: calm ? 1 : 0 };
    const touchAt = OPEN * 0.32;
    const baseIntroDur = OPEN - touchAt;
    const baseIntroDrift = (u: number): number => 1 - u + (u - 1) * (baseIntroDur / PERIOD);
    fx.shape(tornadoBase, {
      name: 'baseDust', loop: false, at: touchAt, dur: baseIntroDur, pos: [0, 0.08],
      size: [ramp(baseQuadX * 0.25, baseQuadX, ease.outCubic), ramp(baseQuadY * 0.25, baseQuadY, ease.outCubic)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.36, alpha: 1,
      p: { ...baseP, drift: baseIntroDrift },
    });
    fx.shape(tornadoBase, {
      name: 'baseDust', at: OPEN, pos: [0, 0.08], size: [baseQuadX, baseQuadY],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.36, alpha: 1,
      p: { ...baseP, drift: 1 },
      close: { size: keys([0, 1], [0.12, 1.16], [0.58, 0]), p: { drift: slowDown } },
    });
    // Billowing floor dust kicked radially outward along the ground to both sides, arcing under real gravity.
    const kickSize = [0.17 * (0.68 + 0.32 * dustScale), 0.3 * (0.68 + 0.32 * dustScale)] as const;
    const kickOver = keys([0, 0.35], [0.22, 1], [0.74, 0.88], [1, 0]);
    const kickClose = { size: keys([0, 1], [0.35, 0]) };
    fx.sprites({
      name: 'baseDust', sprite: 'puff', rate: (calm ? 6 : 12) * dustScale * fx.intensity, life: [0.45, 1.0],
      from: { shape: 'box', w: Math.max(0.3, rBase * 1.4), h: 0.18, at: [rBase * 0.65, 0.14] },
      dir: 0.32, spread: 0.42, speed: [1.5 * dustScale, 3.0 * dustScale], gravity: 4.8, drag: 2.2,
      size: kickSize, sizeOver: kickOver, alphaOver: fade(0.08, 0.3),
      color: ['secondary', 'primary', 'accent'], glow: 0.28, close: kickClose,
    });
    fx.sprites({
      name: 'baseDust', sprite: 'puff', rate: (calm ? 6 : 12) * dustScale * fx.intensity, life: [0.45, 1.0],
      from: { shape: 'box', w: Math.max(0.3, rBase * 1.4), h: 0.18, at: [-rBase * 0.65, 0.14] },
      dir: Math.PI - 0.32, spread: 0.42, speed: [1.5 * dustScale, 3.0 * dustScale], gravity: 4.8, drag: 2.2,
      size: kickSize, sizeOver: kickOver, alphaOver: fade(0.08, 0.3),
      color: ['secondary', 'primary', 'accent'], glow: 0.28, close: kickClose,
    });
  }

  // ---- 3. Wind streaks: bold curved helical wind ribbons whipping around the funnel, faster at the bottom.
  if (fx.p.streaks > 0) {
    const streakThick = fx.p.streaks;
    const activeBands = calm ? BANDS.filter((_, i) => i % 2 === 0) : BANDS;
    // Shrink width to 0 while staying solid (zero ghosts in flat themes), then cut alpha once width is 0 so no
    // zero-width vertices linger to the end of the release.
    const closeRibbon = { size: keys([0, 1], [0.52, 0]), alpha: keys([0, 1], [0.53, 1], [0.55, 0]) };
    for (let i = 0; i < activeBands.length; i += 1) {
      const b = activeBands[i];
      if (b) {
        const turns = calm ? 1 : Math.max(1, Math.round(b.turns * spinP));
        const baseOff = b.offset + phase * (0.7 + 0.11 * i);
        const ribbonW = (0.16 + 0.05 * b.h) * b.thick * streakThick * (0.65 + 0.35 * W);
        fx.ribbon({
          name: 'streaks',
          segments: 18,
          path: (s, u) => {
            const hy = clamp01(b.h + (s - 0.5) * b.pitch);
            const ang = TAU * (turns * u + baseOff) + (s - 0.5) * b.arc;
            const r = funnelR(hy) * b.ring;
            return [
              spineX(hy, u) + r * Math.sin(ang),
              hy * H - r * 0.3 * Math.cos(ang),
            ];
          },
          width: ribbonW,
          taper: (s) => Math.sin(s * Math.PI),
          color: b.color,
          alpha: 0.95,
          glow: 0.72,
          close: closeRibbon,
        });
      }
    }
  }

  // ---- 4. Debris: dust motes, leaves (petals) and chunks (shards) orbiting and climbing, then flinging outward on stop.
  if (fx.p.debris > 0) {
    const deb = fx.p.debris;
    const spinSpeed = calm ? 0.55 : 0.65 + 0.45 * spinP;
    const shrinkOut = { size: keys([0, 1], [0.24, 0]) };
    const orbitSize = keys([0, 0.2], [0.2, 1], [0.8, 0.92], [1, 0.15]);

    // Climbing dust motes weaving rapidly across the funnel under upward suction (real negative gravity).
    fx.sprites({
      name: 'debris', sprite: 'mote', rate: (calm ? 12 : 24) * deb * fx.intensity, life: [0.65, 1.0],
      from: { shape: 'box', w: Math.max(0.55, rBase * 2.6), h: 0.65, at: [0, 0.4] },
      dir: UP, spread: 0.52, speed: [1.6 * hScale, 2.9 * hScale], gravity: -2.4 * hScale, drag: 0.35,
      wobble: { amp: (calm ? 0.24 : 0.78) * W, freq: calm ? 0.6 : 2.8 * spinSpeed },
      size: [0.075, 0.135], sizeOver: orbitSize, alphaOver: fade(0.08, 0.26),
      color: ['core', 'accent', 'primary'], glow: 0.85, close: shrinkOut,
    });

    // Leaves sweeping left-to-right across the front of the funnel while climbing and tumbling.
    fx.sprites({
      name: 'debris', sprite: 'petal', rate: (calm ? 7 : 15) * deb * fx.intensity, life: [0.5, 1.0],
      from: { shape: 'line', from: [-rBase * 1.6, 0.3], to: [-rTop * 1.05, H * 0.8] },
      dir: 0.28, spread: 0.28, speed: [2.4 * W * spinSpeed, 4.2 * W * spinSpeed],
      gravity: -1.7 * hScale, drag: 1.0,
      wobble: { amp: (calm ? 0.12 : 0.32) * W, freq: calm ? 0.7 : 2.4 * spinSpeed },
      rot: [0, TAU], spin: calm ? [1, 2.5] : [6, 12],
      size: [0.11, 0.18], aspect: [1.45, 2.1], sizeOver: orbitSize, alphaOver: fade(0.08, 0.24),
      color: ['accent', 'primary', 'secondary'], glow: 0.35, close: shrinkOut,
    });

    // Small chunks sweeping right-to-left across the funnel while climbing and tumbling.
    fx.sprites({
      name: 'debris', sprite: 'shard', rate: (calm ? 6 : 13) * deb * fx.intensity, life: [0.5, 1.0],
      from: { shape: 'line', from: [rBase * 1.6, 0.35], to: [rTop * 1.05, H * 0.82] },
      dir: Math.PI - 0.28, spread: 0.28, speed: [2.3 * W * spinSpeed, 4.0 * W * spinSpeed],
      gravity: -1.6 * hScale, drag: 1.05,
      wobble: { amp: (calm ? 0.12 : 0.3) * W, freq: calm ? 0.7 : 2.3 * spinSpeed },
      rot: [0, TAU], spin: calm ? [-2.5, -1] : [-11, -5],
      size: [0.1, 0.165], aspect: [1.15, 1.65], sizeOver: orbitSize, alphaOver: fade(0.08, 0.24),
      color: ['secondary', 'primary', 'accent'], glow: 0.3, close: shrinkOut,
    });

    // On stop: spin weakens and orbiting debris flings outward and falls under real downward gravity.
    const flingSize = keys([0, 0.55], [0.12, 1], [0.68, 0.88], [1, 0]);
    fx.sprites({
      name: 'debris', when: 'stop', sprite: 'petal', count: Math.round((calm ? 9 : 18) * deb * k), emit: 0.14,
      life: [0.36, 0.6], from: { shape: 'ring', r: (rBase + rTop) * 0.44, at: [0, H * 0.48] },
      speed: [2.6 * W, 4.8 * W], gravity: 6.4, drag: 1.5,
      rot: [0, TAU], spin: calm ? [1, 3] : [6, 13],
      size: [0.11, 0.18], aspect: [1.45, 2.1], sizeOver: flingSize, alphaOver: fade(0.04, 0.14),
      color: ['accent', 'primary', 'secondary'], glow: 0.35,
    });
    fx.sprites({
      name: 'debris', when: 'stop', sprite: 'shard', count: Math.round((calm ? 8 : 15) * deb * k), emit: 0.14,
      life: [0.35, 0.58], from: { shape: 'ring', r: (rBase + rTop) * 0.4, at: [0, H * 0.42] },
      speed: [2.4 * W, 4.4 * W], gravity: 7.5, drag: 1.45,
      rot: [0, TAU], spin: calm ? [-3, -1] : [-12, -5],
      size: [0.1, 0.165], aspect: [1.15, 1.6], sizeOver: flingSize, alphaOver: fade(0.04, 0.14),
      color: ['secondary', 'primary'], glow: 0.3,
    });
    fx.sprites({
      name: 'debris', when: 'stop', sprite: 'mote', count: Math.round((calm ? 8 : 16) * deb * k), emit: 0.14,
      life: [0.32, 0.54], from: { shape: 'ring', r: (rBase + rTop) * 0.48, at: [0, H * 0.52] },
      speed: [2.8 * W, 5.0 * W], gravity: 3.6, drag: 1.7,
      size: [0.075, 0.13], sizeOver: flingSize, alphaOver: fade(0.04, 0.16),
      color: ['core', 'accent', 'primary'], glow: 0.85,
    });
  }

  // ---- 5. Storm crown: churning top cloud puffs crowning the wide upper mouth of the funnel.
  fx.sprites({
    name: 'crown', sprite: 'puff', rate: (calm ? 9 : 16) * fx.intensity, life: [0.65, 1.0],
    from: { shape: 'box', w: rTop * 2.0, h: 0.42, at: [0, H * 0.96] },
    dir: UP, spread: 2.6, speed: [0.45 * W, 1.2 * W], gravity: -0.35 * hScale, drag: 2.2,
    wobble: { amp: (calm ? 0.1 : 0.34) * W, freq: calm ? 0.5 : 1.6 },
    size: [0.24 * (0.7 + 0.3 * W), 0.4 * (0.7 + 0.3 * W)],
    sizeOver: keys([0, 0.22], [0.24, 1], [0.76, 0.9], [1, 0]),
    alphaOver: fade(0.1, 0.3),
    color: ['secondary', 'primary', 'accent'], glow: 0.32,
    close: { size: keys([0, 1], [0.55, 0]) },
  });

  // ---- 6. Light: pulsing storm light illuminating the funnel on hosts with lighting.
  fx.light({
    name: 'light', pos: [0, H * 0.42], color: 'primary',
    intensity: (u) => (0.75 + 0.2 * Math.cos(u * TAU * 2)) * Math.min(1.5, fx.intensity),
    radius: Math.max(3, H * 0.9 + rTop * 2),
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- Camera feel & sound: grounded touchdown rumble, continuous howling wind roar, upward unwind sweep on stop.
  fx.feel({ at: 0.04, shake: 0.24 * Math.min(1.5, fx.intensity), zoom: 0.02 });
  fx.feel({ when: 'stop', shake: 0.12 });
  fx.sound('whoosh', { at: 0, pitch: 0.72, volume: 0.65 });
  fx.sound('rain', { loop: true, pitch: 0.55, volume: Math.min(1, 0.55 + 0.2 * W) });
  fx.sound('sweep', { when: 'stop', pitch: 1.15, volume: 0.55 });
}

export default defineEffect({
  id: 'wind.tornado',
  title: 'Tornado',
  category: 'wind',
  kind: 'vortex',
  objects: [],
  use: 'A violent spinning funnel of wind stands on the ground, kicking up floor dust and orbiting debris; place it at the foot of the twister and stop it when the storm dissipates.',
  find: {
    en: ['tornado', 'twister', 'whirlwind', 'cyclone', 'wind funnel', 'vortex', 'dust devil', 'storm funnel', 'gale'],
    zh: ['龙卷风', '旋风', '飓风', '风柱', '尘卷风', '风暴'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 3.6,
  center: [0, 2.4],
  extentMax: 7.4,
  elemental: true,
  params: {
    height: { default: 5, min: 2.5, max: 7.5, about: 'Height of the standing funnel in units, from the floor to its wide top.' },
    width: { default: 1, min: 0.5, max: 1.8, about: 'Width of the funnel and its wind streaks, as a share of the usual width.' },
    debris: { default: 1, min: 0, max: 2.2, about: 'Amount of dust motes, leaves and chunks orbiting and climbing the funnel; 0 for none.' },
    spin: { default: 1, min: 0.5, max: 2, about: 'How fast the wind bands, streaks and debris whip around the funnel.' },
    sway: { default: 0.35, min: 0, max: 0.85, about: 'How far the funnel bends and sways side to side as it stands; 0 holds it straight.' },
    streaks: { default: 1, min: 0, max: 2, about: 'Thickness of the curved wind streaks spinning around the funnel; 0 for none.' },
    dust: { default: 1, min: 0, max: 2, about: 'Size and density of the dust ring kicked out along the floor at the base; 0 for none.' },
    flare: { default: 1, min: 0.5, max: 1.6, about: 'How widely the upper crown of the funnel flares open relative to its narrow foot.' },
  },
  variants: {
    dustDevil: {
      about: 'A dry desert dust devil: narrow sandy amber funnel with strong sway, heavy kicked-up floor dust and fine streaks.',
      colors: ['#e0a653', '#8c5622', '#fff0b8'],
      params: { height: 4.2, width: 0.7, flare: 0.75, sway: 0.65, dust: 1.8, streaks: 0.5, debris: 1.5 },
    },
    firenado: {
      about: 'A blazing fire tornado: glowing orange flame column whipping fast with soaring ember sparks and bright bands.',
      colors: ['#ff6e1a', '#a81c00', '#ffe35c'],
      glow: 1.5,
      shapes: { mote: 'streak', shard: 'diamond' },
      params: { spin: 1.7, debris: 1.8, streaks: 1.5, dust: 0.8 },
    },
    twister: {
      about: 'A massive storm wedge: towering, broad-mouthed tornado with thick wind ribbons, heavy dust and violent debris.',
      params: { height: 7, width: 1.55, flare: 1.4, spin: 1.5, debris: 1.8, streaks: 1.5, dust: 1.6 },
      volume: 1.25,
    },
    rope: {
      about: 'A slender snaking rope funnel: tall, thin and swaying hard with light dust and no heavy storm crown.',
      params: { height: 5.8, width: 0.55, flare: 0.55, sway: 0.8, dust: 0.6, debris: 0.7 },
      parts: { crown: { off: true } },
    },
    tempest: {
      about: 'A heavy icy cyclone: cool storm-cyan vortex turning slowly with a broad crown and thick frosted wind bands.',
      colors: ['#56d4ff', '#1b4f8c', '#e6fbff'],
      speed: 0.75,
      params: { flare: 1.35, streaks: 1.6, dust: 1.3, spin: 0.8 },
    },
    wavingDust: {
      about: 'A loose waving dust plume that bends hard from side to side like a fan\'s sweep, pale sand with a light floor skirt and no storm crown.',
      colors: ['#c49456', '#6a4a28', '#ffdca0'],
      glow: 0.9,
      speed: 0.8,
      params: { height: 5.8, width: 0.6, flare: 0.55, sway: 0.85, spin: 1.3, streaks: 0.7, dust: 1.0, debris: 0.9 },
      parts: { crown: { off: true } },
    },
    sandWake: {
      about: 'A broad sandy wake trailing behind the twister: a wide pale funnel dragging a heavy wall of rolling sand off to one side.',
      colors: ['#e6b96b', '#8a5a2a', '#fff0c2'],
      glow: 0.85,
      params: { height: 5.2, width: 1.6, flare: 1.35, spin: 0.85, sway: 0.5, dust: 2, streaks: 1.5, debris: 1.5 },
      parts: { baseDust: { offset: [-2.5, 0], size: 1.4, stretch: [1.1, 1.3], glow: 0.75 } },
    },
    backlitDust: {
      about: 'A backlit dust funnel: a dark sandy silhouette with a warm glowing rim, heavy kicked-up floor dust and dense glowing motes, without bright wind ribbons.',
      colors: ['#2c1808', '#ffc66a', '#7f5c2f'],
      glow: 1.5,
      params: { height: 5.2, width: 1.05, flare: 1.15, sway: 0.45, spin: 0.8, streaks: 0, dust: 1.9, debris: 2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
