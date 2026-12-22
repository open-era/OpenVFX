import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { turnCard, turnCardAura, turnStage } from '../../shapes/turn-card-carousel.ts';

type Knob = 'count' | 'radius' | 'cardSize' | 'turnTime' | 'swing' | 'halo' | 'glints' | 'motes';

/** Seconds the whole play lasts. */
const DURATION = 2.2;
/** Seconds into the play when the hoop starts turning. */
const TURN_START = 0.06;
/** Seconds before the end when the cards and highlight begin to shrink away. */
const OUT_LEN = 0.42;
const END = DURATION - 0.06;

/** Card proportions in local card units: card half-height is 1, its half-width is CARD_HW. */
const CARD_HW = 0.66;
/** Cord length above the card, in card half-heights. */
const CORD_LEN = 0.55;
/** Distance from the hanging point to the middle of a card, in card half-heights. */
const HANG = CORD_LEN + 1;
/** Shape quad half-size in card half-heights: covers the card, its cord and the hanger clamp with room for the ink outline. */
const QUAD = 1.80;
/** How much cards stay turned toward the viewer instead of facing straight out from the hoop. */
const FACE_BIAS = 0.34;
/** Tilt of the hanging hoop: vertical amplitude over radius; the depth amplitude completes the circle. */
const SIN_TILT = 0.62;
const COS_TILT = Math.sqrt(1 - SIN_TILT * SIN_TILT);
/** Radius of the floor ring in the stage shape's own quad units. */
const STAGE_RING = 0.72;
/** Position of the front slot in the stage shape's uv: under the front card's floor contact point. */
const STAGE_FRONT = -STAGE_RING * COS_TILT;

type Pose = { phi: number; yaw: number; tilt: number; cx: number; cy: number; cz: number };

/** The full carousel and its calm reduced-motion version: the hoop turns the next card to the front and lights it. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(6, Math.round(p.count)));
  const H = p.cardSize * k;
  const CW = H * CARD_HW;
  const R = p.radius * k;
  const Ky = R * SIN_TILT;
  const Kz = R * COS_TILT;
  const step = TAU / n;
  const turnTime = p.turnTime;
  const arrive = calm ? TURN_START + 0.24 : TURN_START + turnTime;
  const hangDist = HANG * H;
  // Lift everything so the front card and its aura plate stay above the floor.
  const clearance = 0.12 * k + H * Math.max(0, p.halo - 1);
  const cyH = Ky + (HANG + 1) * H + clearance;
  const frontY = cyH - Ky - hangDist;
  const flatLook = fx.look.solid > 0;
  const railEnv = (u: number): number => envIn(u * DURATION) * envOut(u * DURATION);

  // Seed choices: each card sways with its own phase, hangs a hair off true and sits at a tiny twist.
  const phases: number[] = [];
  const hangs: number[] = [];
  const twists: number[] = [];
  for (let i = 0; i < n; i += 1) {
    phases.push(fx.rand.range(0, TAU));
    hangs.push(fx.rand.range(-0.012, 0.012) * H);
    twists.push(fx.rand.range(-0.022, 0.022));
  }

  const progAt = (t: number): number => {
    if (calm) return 1;
    const q = clamp01((t - TURN_START) / turnTime);
    return lerp(ease.inOut(q), ease.outBack(q), 0.26);
  };
  const envOut = (t: number): number => ease.smooth(clamp01((END - t) / OUT_LEN));
  const envIn = (t: number): number => ease.outCubic(clamp01(t / 0.14));
  const envAt = (t: number): number => envIn(t) * envOut(t);
  const litAt = (t: number): number => ease.outCubic(clamp01((t - (arrive - 0.20)) / 0.28)) * envOut(t);
  const flashAt = (t: number): number => (t < arrive ? 0 : Math.exp(-(t - arrive) / 0.17));
  const pulseAt = (t: number): number => clamp01((t - arrive) / 0.52);
  const swingOf = (t: number, phase: number): number => {
    if (calm || p.swing <= 0) return 0;
    const q = clamp01((t - TURN_START) / turnTime);
    const drive = Math.sin(Math.PI * q) * 0.75;
    const dt = t - arrive;
    const wob = dt > 0 ? Math.exp(-dt / 0.28) * Math.sin(TAU * 1.3 * dt) * 0.9 : 0;
    const idle = 0.05 * Math.sin(TAU * 0.55 * t + phase);
    return p.swing * (drive + wob + idle) * envOut(t);
  };
  const poseOf = (i: number, t: number): Pose => {
    const phi = (i - progAt(t)) * step;
    const yaw = phi * (1 - FACE_BIAS) + (twists[i] ?? 0);
    const tilt = swingOf(t, phases[i] ?? 0);
    const hx = R * Math.sin(phi);
    const hy = cyH - Ky * Math.cos(phi) + (hangs[i] ?? 0);
    const hz = Kz * Math.cos(phi);
    const s = Math.sin(tilt);
    const c = Math.cos(tilt);
    return { phi, yaw, tilt, cx: hx + hangDist * s, cy: hy - hangDist * c, cz: hz };
  };

  // ---- Floor contact: a pool and ring under the carousel, with a landing pulse at the front slot.
  fx.shape(turnStage, {
    name: 'stage',
    space: 'ground',
    pos: [0, 0, 0],
    size: (u) => (R / STAGE_RING) * envAt(u * DURATION),
    color: 'accent', color2: 'secondary', color3: 'core',
    glow: 0.38,
    alpha: 1,
    p: {
      ring: STAGE_RING,
      width: 0.052,
      front: STAGE_FRONT,
      pulse: (u) => pulseAt(u * DURATION),
      amp: (u) => flashAt(u * DURATION),
      lit: 1,
    },
  });

  // ---- The hanging hoop: a real tilted circle in space, brighter near the front slot.
  fx.ribbon({
    name: 'rail',
    segments: 48,
    path: (s) => {
      const a = Math.PI + s * TAU;
      return [R * Math.sin(a), cyH - Ky * Math.cos(a), Kz * Math.cos(a)];
    },
    taper: () => 1,
    width: (u) => 0.05 * k * Math.max(0.8, R / 0.92) * (flatLook ? railEnv(u) : 1),
    color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
    alpha: flatLook ? 1 : railEnv,
    glow: 0.3,
  });

  // ---- The glow plate behind the front card.
  fx.shape(turnCardAura, {
    name: 'halo',
    pos: (u) => {
      const t = u * DURATION;
      const ps = poseOf(1, t);
      return [ps.cx, ps.cy, ps.cz - 0.05];
    },
    facing: 'upright',
    size: [
      (u) => {
        const t = u * DURATION;
        return CW * (p.halo + 0.55) * envAt(t) * (0.82 + 0.2 * litAt(t) + 0.08 * flashAt(t));
      },
      (u) => {
        const t = u * DURATION;
        return H * (p.halo + 0.55) * envAt(t) * (0.82 + 0.2 * litAt(t) + 0.08 * flashAt(t));
      },
    ],
    rot: (u) => poseOf(1, u * DURATION).tilt,
    color: 'accent', color2: 'core', color3: 'primary',
    glow: 0.38,
    alpha: 1,
    p: {
      card: 1 / (p.halo + 0.55),
      lit: (u) => litAt(u * DURATION),
      pulse: (u) => flashAt(u * DURATION),
    },
  });

  // ---- The hanging cards around the tilted hoop, drawn from the back of the hoop to the front.
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) =>
    (Math.cos(a * step) + Math.cos((a - 1) * step)) - (Math.cos(b * step) + Math.cos((b - 1) * step)));
  for (const i of order) {
    const hero = i === 1;
    const colMain: Role = hero ? 'accent' : (i % 2 === 0 ? 'primary' : 'secondary');
    const colShade: Role = hero ? 'secondary' : (i % 2 === 0 ? 'secondary' : 'primary');
    const colTrim: Role = hero ? 'core' : 'accent';
    fx.shape(turnCard, {
      name: 'cards',
      pos: (u) => {
        const ps = poseOf(i, u * DURATION);
        return [ps.cx, ps.cy, ps.cz];
      },
      facing: 'upright',
      size: (u) => {
        const t = u * DURATION;
        const pop = 1 + 0.055 * (hero ? litAt(t) : 0) + 0.02 * (hero ? flashAt(t) : 0);
        return QUAD * H * envAt(t) * pop;
      },
      rot: (u) => poseOf(i, u * DURATION).tilt,
      color: colMain, color2: colShade, color3: colTrim,
      glow: hero ? 0.5 : 0.16,
      alpha: 1,
      p: {
        yaw: (u) => poseOf(i, u * DURATION).yaw,
        lit: hero ? (u) => litAt(u * DURATION) : 0,
        sheen: hero ? (u) => clamp01((u * DURATION - (arrive - 0.05)) / 0.55) : 0,
        spark: hero ? (u) => clamp01(flashAt(u * DURATION) * 1.5) : 0,
      },
    });
  }

  // ---- Glints: sparkles bursting around the front card as it arrives.
  const glints = Math.max(2, Math.round(p.glints * fx.intensity));
  fx.field({
    name: 'glints',
    sprite: 'flare',
    at: Math.max(0, arrive - 0.03),
    count: glints,
    emit: 0.11,
    life: [0.30, 0.62],
    from3d: { shape: 'box', at: [0, frontY, Kz], w: 2 * CW * 1.35, h: 2 * H * 1.2, d: Math.min(0.6, Kz * 0.7) },
    speed: [0.45 * k, 1.55 * k],
    drag: 2.1,
    gravity: 1.1 * k,
    size: [0.045 * k, 0.105 * k],
    sizeOver: (u) => 1 - u * u,
    alphaOver: (u) => Math.min(clamp01(u / 0.12), clamp01((1 - u) / 0.35)),
    color: ['core', 'accent', 'secondary'],
    glow: 0.85,
  });

  // ---- Motes: dust drifting through the hoop in the air around the hanging cards.
  const motes = Math.max(1, Math.round(p.motes * fx.intensity));
  fx.field({
    name: 'motes',
    sprite: 'mote',
    at: 0,
    count: motes,
    emit: 0.78,
    life: [0.62, 1.12],
    from3d: {
      shape: 'box',
      at: [0, cyH - Ky - H * 1.6, 0],
      w: 2 * R * 1.12,
      h: Math.max(1.15, 2 * Ky + H * 2.6),
      d: 2 * Kz + 0.5,
    },
    speed: [0.04 * k, 0.2 * k],
    drag: 1.1,
    gravity: -0.16 * k,
    flow: { strength: 0.1 * k, scale: 0.75 * k, scroll: 0.7, z: 0.06 * k },
    size: [0.032 * k, 0.07 * k],
    sizeOver: (u) => 0.8 + 0.2 * u,
    alphaOver: (u) => Math.min(clamp01(u / 0.22), clamp01((1 - u) / 0.42)),
    color: ['core', 'accent', 'secondary'],
    glow: 0.72,
  });

  fx.sound('click', { at: TURN_START, volume: 0.16, pitch: 1.1 });
  fx.sound('sweep', { at: TURN_START + 0.02, volume: 0.22, pitch: 1.15 });
  fx.sound('chime', { at: arrive, volume: 0.3, pitch: 1.32 });
  fx.sound('sparkle', { at: arrive + 0.02, volume: 0.22, pitch: 1.2 });
  if (!calm) fx.feel({ at: arrive, shake: 0.025, zoom: 0.02 });
  fx.signal('front', arrive);
}

export default defineEffect({
  id: 'ui.turn-card-carousel',
  title: 'Turn card carousel',
  category: 'ui',
  use: 'Play on a card turn counter or hanging card selector when the hoop turns the next card around to the front and lights it up as the new active card.',
  find: {
    en: [
      'rotating turn cards highlight front',
      'hanging cards turn one to the front',
      'card carousel turning to the active card',
      'turn counter cards rotating highlight',
      'ring of hanging cards lit at the front',
    ],
    zh: ['旋转轮次卡牌高亮', '悬挂卡牌转向前方', '卡牌轮盘转到最前高亮', '回合卡牌轮换高亮', '吊牌旋转到前排亮起'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.9,
  center: [0, 0.74],
  kind: 'orbit',
  objects: ['cards', 'rail'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of hanging cards on the hoop, rounded to a whole number.' },
    radius: { default: 0.92, min: 0.68, max: 1.24, about: 'Radius of the hanging hoop the cards turn on.' },
    cardSize: { default: 0.42, min: 0.33, max: 0.54, about: 'Half-height of each card in effect units.' },
    turnTime: { default: 0.68, min: 0.42, max: 0.92, about: 'Seconds the hoop takes to turn one card forward.' },
    swing: { default: 0.2, min: 0, max: 0.42, about: 'How far a card swings on its cord as the hoop turns, in radians; 0 hangs them still.' },
    halo: { default: 1.45, min: 1.25, max: 1.85, about: 'Reach of the glow plate behind the front card, in card halves.' },
    glints: { default: 14, min: 4, max: 30, about: 'Sparkles that burst around the front card when it arrives.' },
    motes: { default: 10, min: 0, max: 22, about: 'Dust motes drifting around the hoop; 0 for none.' },
  },
  variants: {
    quickTurn: {
      about: 'A brisk compact hoop: small cards turn around fast with a tight glow and just a few sparkles.',
      speed: 1.25,
      params: { count: 4, radius: 0.78, cardSize: 0.36, turnTime: 0.44, swing: 0.24, halo: 1.3, glints: 8, motes: 6 },
    },
    grandRing: {
      about: 'A wide slow hoop of six tall cards with a broad halo and a heavy sparkle burst.',
      speed: 0.88,
      params: { count: 6, radius: 1.16, cardSize: 0.5, turnTime: 0.86, swing: 0.3, halo: 1.7, glints: 26, motes: 18 },
    },
    calmHang: {
      about: 'Stiff cards that hang without swinging, with a quieter halo and a light dusting of sparkles.',
      params: { swing: 0, halo: 1.27, glints: 4, motes: 4 },
    },
    gilded: {
      about: 'A warm gold hoop with a broad halo and extra sparkles.',
      colors: ['#ffb64a', '#8a3d5c', '#fff0b8'],
      params: { halo: 1.62, glints: 24, motes: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
