import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { chainHook, chainLoop, dipGlow } from '../../shapes/hanging-chain-dip.ts';

type Params = 'spread' | 'hang' | 'dip' | 'links' | 'thickness' | 'sheen' | 'halo' | 'glints';

/** Two seconds is a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps). */
const PERIOD = 2;
/** Radius of the small top bend the loop makes over the hook, in units. */
const TOP = 0.28;

/** Signed, wrapped phase in -0.5..0.5. */
function wrapPhase(t: number): number {
  return t - Math.round(t);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { spread, hang, dip, links, thickness, sheen, halo, glints } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  // Reduced motion: the loop only breathes gently, with fewer glints.
  const amp = calm ? 0.22 : 1;
  const count = Math.max(6, 2 * Math.round(links / 2));
  const nudge = fx.rand.next() * 0.06;

  // One slow dip and rise per period: lifted at u = 0 and 1, deepest at u = 0.5.
  const dips = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * u);
  const depth = (u: number): number => hang + dip * amp * dips(u);
  const reach = hang + dip * amp;

  // The chain quad covers the whole loop at any phase of the dip, in a square.
  const half = Math.max(spread + thickness + 0.14, (reach + thickness + 0.14) / 2) * k;
  const cy = -(reach / 2) * k;

  // Start the light pulse at the top bend over the hook, so it runs down the right strand as the loop dips.
  const side0 = Math.hypot(spread - TOP, hang - spread - TOP);
  const len0 = Math.PI * TOP + 2 * side0 + Math.PI * spread;
  const phase0 = (Math.PI * TOP * 0.5) / len0;
  const phase = (u: number): number => (u + phase0 + nudge) % 1;

  // Endings: the loop retracts up into its hook and vanishes, the glow shrinks shut, glints shrink out.
  const retract = keys([0, 1], [0.08, 1], [0.86, 0]);
  const shrinkOut = keys([0, 1], [0.1, 1], [0.34, 0]);

  // ---- 1. Hook: a ceiling eyelet the loop hangs from ----
  fx.shape(chainHook, {
    name: 'chain',
    size: 0.46 * k,
    pos: [0, 0.1 * k],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.2,
    p: {
      width: thickness * k,
      cy: 0.1 * k,
      box: 0.46 * k,
      flash: (u: number) => sheen * 0.85 * Math.exp(-Math.pow(wrapPhase(u + nudge) / 0.12, 2)),
    },
    close: { size: retract },
  });

  // ---- 2. Chain: a closed loop of alternating forged links, lowering and lifting ----
  fx.shape(chainLoop, {
    name: 'chain',
    size: half,
    pos: [0, cy],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.26,
    p: {
      spread: spread * k,
      depth: (u: number) => depth(u) * k,
      top: TOP * k,
      width: thickness * k,
      links: count,
      sheen,
      box: half,
      cy,
      phase,
    },
    close: { size: retract },
  });

  // ---- 3. Glow: a soft pool of light at the low point of the loop ----
  fx.shape(dipGlow, {
    name: 'glow',
    size: (u: number) => halo * k * (0.8 + 0.3 * dips(u)),
    pos: (u: number) => [0, -(depth(u) - spread * 0.5) * k],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.7,
    p: { radius: 0.76, power: 1.7 },
    close: { size: retract },
  });

  // ---- 4. Glints: small sparks shed from the bottom as it dips, then motes lifting as it rises ----
  const density = fx.intensity * (calm ? 0.25 : 1);
  const fallCount = Math.max(1, Math.round(glints * density));
  const riseCount = Math.max(1, Math.round(glints * 0.7 * density));
  const sizeOver = (u: number): number => (1 - u * u) ** 1.2;

  fx.sprites({
    name: 'glints',
    sprite: 'spark',
    count: fallCount,
    at: PERIOD * 0.44,
    emit: 0.15,
    from: { shape: 'disc', r: spread * 0.6 * k, at: [0, -(hang + dip * amp * 0.86) * k] },
    speed: [0.15 * k, 0.6 * k],
    gravity: 1.7 * k,
    drag: 1.1,
    life: [0.32, 0.6],
    size: [0.05 * k, 0.085 * k],
    aspect: [1.1, 2.0],
    sizeOver,
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.06, 0.5),
    glow: 0.85,
    close: { size: shrinkOut },
  });

  fx.sprites({
    name: 'glints',
    sprite: 'mote',
    count: riseCount,
    at: PERIOD * 0.55,
    emit: 0.24,
    from: { shape: 'disc', r: spread * 0.5 * k, at: [0, -(hang + dip * amp * 0.42) * k] },
    dir: Math.PI / 2,
    spread: 2.0,
    speed: [0.2 * k, 0.65 * k],
    gravity: -1.4 * k,
    drag: 1.0,
    life: [0.34, 0.58],
    size: [0.045 * k, 0.08 * k],
    sizeOver,
    color: ['core', 'primary', 'accent'],
    alphaOver: fade(0.08, 0.5),
    glow: 0.75,
    close: { size: shrinkOut },
  });

  fx.sound('hum', { loop: true, pitch: 0.62, volume: 0.32 });
  fx.sound('click', { when: 'stop', pitch: 0.82, volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.hanging-chain-dip',
  title: 'Hanging chain dips and rises',
  category: 'ambient',
  use: 'Hang it from a ceiling hook or beam as a looping ambience where a heavy loop of chain slowly lowers and lifts.',
  find: {
    en: ['hanging chain dips and rises', 'chain loop lowering and lifting', 'hanging chain bob', 'hook chain dipping', 'swaying chain loop'],
    zh: ['悬挂铁链起伏', '铁链下垂又升起', '挂链摆动', '吊钩铁链上下', '链条摇晃'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  attack: 0,
  extent: 1.8,
  extentMax: 2.45,
  center: [0, -1.31],
  kind: 'cord',
  objects: ['chain'],
  elemental: true,
  params: {
    spread: { default: 0.52, min: 0.4, max: 0.68, about: "Half-width of the loop's rounded bottom." },
    hang: { default: 1.75, min: 1.45, max: 2.1, about: 'How far the loop hangs down when lifted.' },
    dip: { default: 0.55, min: 0.2, max: 0.9, about: 'How much further the loop dips at the bottom of each cycle.' },
    links: { default: 12, min: 8, max: 16, about: 'Number of links around the loop, rounded to an even count.' },
    thickness: { default: 0.07, min: 0.052, max: 0.088, about: 'Thickness of the iron wire in each link.' },
    sheen: { default: 1, min: 0.3, max: 1.5, about: 'Brightness of the light pulse chasing around the links.' },
    halo: { default: 0.72, min: 0.45, max: 0.95, about: 'Radius of the glow under the loop.' },
    glints: { default: 9, min: 3, max: 18, about: 'How many small glints are shed each cycle.' },
  },
  variants: {
    heavy: {
      about: 'A long, heavy bronze chain that sinks deep in slow dips with thick links and a broad warm glow.',
      speed: 0.75,
      colors: ['#c9a45c', '#6b4a2e', '#ffd98a', '#fff6dc'],
      params: { hang: 2, dip: 0.85, thickness: 0.085, spread: 0.64, links: 16, sheen: 1.2, halo: 0.9, glints: 14 },
    },
    swift: {
      about: 'A short, light steel chain that bobs quickly with fine bright links and a shower of cyan glints.',
      speed: 1.5,
      colors: ['#7fdcff', '#2a5b96', '#eaffff', '#ffffff'],
      params: { hang: 1.5, dip: 0.35, thickness: 0.052, spread: 0.42, links: 10, sheen: 1.4, halo: 0.5, glints: 16 },
    },
    ghost: {
      about: 'A pale violet chain that barely dips or sheds glints, lit by a cold steady pulse for a haunted hook.',
      speed: 1,
      colors: ['#b58cff', '#3a2a66', '#e6d4ff'],
      params: { dip: 0.3, sheen: 1.35, halo: 0.9, thickness: 0.064 },
      parts: { glints: { off: true } },
    },
    mini: {
      about: 'A small mint-green loop that bobs quickly on a short hook with a bright core and a few glints.',
      speed: 1.2,
      scale: 0.85,
      colors: ['#1fae62', '#0c4a30', '#c9ffe0'],
      params: { spread: 0.42, hang: 1.5, dip: 0.6, links: 10, thickness: 0.062, halo: 0.62, glints: 7, sheen: 1.25 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
