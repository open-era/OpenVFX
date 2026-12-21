import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Paint, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { harpBridge, sparkOrb } from '../../shapes/fire-pizzicato-spark-hop.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'hopHeight'
  | 'arcWidth'
  | 'sparkCount'
  | 'trailWidth'
  | 'bounceRatio'
  | 'stringTwang'
  | 'glintCount'
  | 'emberCount';

const UP = Math.PI / 2;
const DUR = 1.15;

/** Build the pizzicato bridge-pin hop effect (`calm` = reduced motion). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { arcWidth: W, hopHeight: H, trailWidth: tw, bounceRatio: bRatio, stringTwang, sparkCount, glintCount, emberCount } = fx.p as Record<Params, number>;
  const twang = (calm ? 0.35 : 1) * stringTwang;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;
  const zSign = fx.rand.next() < 0.5 ? 1 : -1;
  const zAmp = fx.rand.range(0.58, 0.88) * zSign;

  const pinSpan = 0.72;
  const bridgeW = 1.06 * W;
  const bridgeH = 0.44 * W;
  const bridgeY = -0.34 * W;
  const pinX = pinSpan * bridgeW;
  const pinY = bridgeY + 0.28 * bridgeH;
  const bounceX = pinX * 0.42;

  // Parabolic two-hop pizzicato trajectory: big leap bows forward in z to mid-board, short bounce bows back to the far pin.
  const HOP1_END = 0.62;
  const HOP2_END = 0.96;
  const hopAt = (t: number): Vec2 => {
    const s = Math.max(0, Math.min(1, t));
    if (s <= HOP1_END) {
      const a = s / HOP1_END;
      const x = -pinX + (bounceX + pinX) * a;
      const y = pinY + 4 * a * (1 - a) * H;
      return [x, y];
    }
    const b = Math.min(1, (s - HOP1_END) / (HOP2_END - HOP1_END));
    const x = bounceX + (pinX - bounceX) * b;
    const y = pinY + 4 * b * (1 - b) * H * bRatio;
    return [x, y];
  };
  const hopZ = (t: number): number => {
    const s = Math.max(0, Math.min(1, t));
    if (s <= HOP1_END) return zAmp * Math.sin((s / HOP1_END) * Math.PI);
    const b = Math.min(1, (s - HOP1_END) / (HOP2_END - HOP1_END));
    return -zAmp * 0.58 * Math.sin(b * Math.PI);
  };

  // Normalized timing milestones across the 1.15 s effect (all layers clear cleanly before 1.06 s).
  const ARC_DUR = 0.88;
  const BOUNCE_AT = ARC_DUR * HOP1_END; // ~0.546 s
  const LAND_AT = ARC_DUR * HOP2_END;   // ~0.845 s

  const sparkPaint: Paint = lightBg ? ['primary', 'secondary'] : ['core', 'primary', 'secondary'];
  const glintPaint: Paint = 'accent';
  const emberPaint: Paint = 'secondary';
  const arcPaint: Paint = flat ? 'primary' : ['primary', 'accent'];
  const sparkSize = pix ? keys([0, 0.7], [0.25, 1], [0.76, 0.78], [1, 0]) : keys([0, 1], [0.65, 0.8], [1, 0]);
  const glintSize = pix ? keys([0, 0.45], [0.28, 1], [0.74, 0.8], [1, 0]) : bump(0.35);

  // ---- 1. Carved fantasy harp soundboard bridge, two pins & vibrating plucked string (`bridge`)
  const bridgeClose = (u: number): number => {
    if (u < 0.08) return 0.55 + 0.45 * ease.outBack(u / 0.08);
    if (u < 0.8) return 1;
    const c = (u - 0.8) / 0.2;
    const v = 1 - ease.inCubic(c);
    return flat && v < 0.32 ? 0 : v;
  };
  const bridgeP = {
    pinSpan,
    twang,
    leftGlow: (u: number) => Math.max(0, 1.25 * (1 - Math.min(1, u / 0.42))),
    rightGlow: (u: number) => {
      const hit = (u - 0.72) / 0.24;
      return hit > 0 && hit < 1 ? 1.3 * bump(0.32)(hit) : 0;
    },
    bloom: 0.95,
  };
  for (const [z, glow] of [[-0.18, 0.35], [-0.09, 0.55], [0, 0.85]] as const) {
    fx.shape(harpBridge, {
      name: 'bridge',
      dur: 1.0,
      pos: [0, bridgeY, z],
      facing: 'upright',
      size: [(u) => bridgeW * bridgeClose(u), (u) => bridgeH * bridgeClose(u)],
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      glow,
      alpha: flat ? 1 : (u) => (u < 0.8 ? 1 : Math.max(0, 1 - (u - 0.8) / 0.2)),
      p: z === 0 ? bridgeP : { ...bridgeP, bloom: 0.25 },
    });
  }

  // ---- 2. Soft soundboard pluck warmth pool (soft themes only, paired with `bridge`)
  if (soft) {
    fx.shape(glow, {
      name: 'bridge',
      dur: 0.65,
      pos: [-pinX, pinY, 0.04],
      size: ramp(0.45 * W, 0.95 * W, ease.out),
      color: 'primary',
      color2: 'secondary',
      glow: 0.9,
      alpha: (u) => 0.44 * bump(0.18)(u),
      p: { power: 1.7 },
    });
    fx.shape(glow, {
      name: 'bridge',
      at: BOUNCE_AT,
      dur: 0.45,
      pos: [bounceX, pinY, 0.04],
      size: ramp(0.32 * W, 0.72 * W, ease.out),
      color: 'accent',
      color2: 'primary',
      glow: 0.92,
      alpha: (u) => 0.38 * bump(0.22)(u),
      p: { power: 1.75 },
    });
  }

  // ---- 3. Luminous double-hop parabolic trail ribbon sweeping in 3D (`hopArc`)
  fx.ribbon({
    name: 'hopArc',
    dur: ARC_DUR + 0.08,
    path: (s) => {
      const [x, y] = hopAt(s);
      return [x, y, hopZ(s)];
    },
    segments: 44,
    head: (u) => Math.min(1, u / 0.88),
    tail: (u) => {
      const t = Math.max(0, (u - 0.18) / 0.78);
      return Math.min(1, ease.in(t));
    },
    width: (u) => {
      const baseW = tw * (flat ? Math.min(chunk, 1.35) : 1);
      const endFade = u > 0.84 ? Math.max(0, 1 - (u - 0.84) / 0.14) : 1;
      if (flat && endFade < 0.28) return 0;
      return baseW * endFade;
    },
    taper: (s) => 0.18 + 0.82 * Math.sin(Math.min(1, Math.max(0, s)) * Math.PI),
    color: arcPaint,
    glow: 0.96,
    alpha: flat ? 1 : (u) => (u > 0.84 ? Math.max(0, 1 - (u - 0.84) / 0.16) : 1),
  });

  // ---- 4. Blazing pizzicato spark bead leaping along the 3D arc (`leadSpark`)
  const orbScale = 0.36 * (0.75 + 0.25 * W);
  fx.shape(sparkOrb, {
    name: 'leadSpark',
    dur: ARC_DUR,
    pos: (u) => {
      const [x, y] = hopAt(u);
      return [x, y, hopZ(u)];
    },
    size: (u) => {
      const pop = u < 0.08 ? 0.55 + 0.45 * ease.outBack(u / 0.08) : 1;
      const pulse = 1 + 0.16 * Math.sin(u * Math.PI * 5);
      const shrink = u > 0.82 ? Math.max(0, 1 - ease.inCubic((u - 0.82) / 0.16)) : 1;
      if (flat && shrink < 0.28) return 0;
      return orbScale * pop * pulse * shrink;
    },
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 1,
    alpha: flat ? 1 : (u) => (u > 0.85 ? Math.max(0, 1 - (u - 0.85) / 0.15) : 1),
    p: {
      radius: 0.32,
      ray: (u) => 0.52 + 0.14 * Math.abs(Math.sin(u * Math.PI * 4)),
      bloom: 1,
    },
  });

  // Point light paired with `leadSpark` flashing on pluck and far-pin landing.
  fx.light({
    name: 'leadSpark',
    dur: 0.55,
    pos: [-pinX, pinY + 0.2 * H],
    color: 'primary',
    intensity: (u) => 1.3 * bump(0.18)(u),
    radius: 2.2 * W + 0.8,
  });
  fx.light({
    name: 'leadSpark',
    at: BOUNCE_AT,
    dur: 0.45,
    pos: [pinX * 0.7, pinY + 0.2 * H],
    color: 'accent',
    intensity: (u) => 1.0 * bump(0.24)(u),
    radius: 1.9 * W + 0.6,
  });

  // ---- 5. Crisp musical pluck & bounce shock rings tilted in 3D (`pinPings`)
  const pingFacing: [number, number, number] = [0.35 * zSign, 0.52, 1];
  const addPing = (at: number, pos: Vec2, scale: number, dur: number, col: 'accent' | 'primary'): void => {
    if (flat) {
      fx.shape(solidRing, {
        name: 'pinPings',
        at,
        dur,
        pos: [pos[0], pos[1], 0],
        facing: pingFacing,
        size: scale * W,
        color: col,
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.18, 0.92, ease.outCubic),
          width: (u) => (u < 0.8 ? 0.12 * chunk * (1 - u / 0.8) : 0),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'pinPings',
        at,
        dur,
        pos: [pos[0], pos[1], 0],
        facing: pingFacing,
        size: scale * W,
        color: col,
        color2: 'core',
        glow: 0.92,
        alpha: (u) => 0.85 * bump(0.18)(u),
        p: {
          radius: ramp(0.16, 0.94, ease.outCubic),
          width: ramp(0.12, 0.025, ease.out),
          bloom: 0.9,
        },
      });
    }
  };
  addPing(0, [-pinX, pinY], 0.56, 0.32, 'accent');
  addPing(BOUNCE_AT, [bounceX, pinY], 0.44, 0.26, 'primary');
  addPing(LAND_AT - 0.04, [pinX, pinY], 0.46, 0.22, 'accent');

  // ---- 6. Leaping fire sparks flung in depth from launch pin, bounce & far pin under gravity (`sparks`)
  if (sparkCount > 0) {
    const launchCount = Math.max(3, Math.round(sparkCount * 0.52 * k));
    const bounceCount = Math.max(2, Math.round(sparkCount * 0.28 * k));
    const landCount = Math.max(2, Math.round(sparkCount * 0.2 * k));

    fx.sprites({
      name: 'sparks',
      at: 0.01,
      sprite: 'spark',
      count: launchCount,
      emit: 0.06,
      life: [0.36, 0.66],
      from: { shape: 'point', at: [-pinX, pinY] },
      depthOffset: (p) => (p.r[3] - 0.5) * (0.4 + 1.4 * p.u),
      dir: UP - 0.34,
      spread: 1.25,
      speed: [1.3 * H, 2.35 * H],
      gravity: 3.6,
      drag: 0.85,
      size: [0.072, 0.132],
      sizeOver: sparkSize,
      aspect: [2.3, 3.8],
      rot: 'velocity',
      alphaOver: pix ? undefined : fade(0.06, 0.28),
      color: sparkPaint,
      glow: 1,
    });
    fx.sprites({
      name: 'sparks',
      at: BOUNCE_AT,
      sprite: 'spark',
      count: bounceCount,
      emit: 0.04,
      life: [0.22, 0.38],
      from: { shape: 'point', at: [bounceX, pinY] },
      depthOffset: (p) => (p.r[3] - 0.5) * (0.35 + 1.2 * p.u),
      dir: UP - 0.18,
      spread: 1.3,
      speed: [0.9 * H, 1.7 * H],
      gravity: 3.4,
      drag: 0.9,
      size: [0.068, 0.122],
      sizeOver: sparkSize,
      aspect: [2.2, 3.6],
      rot: 'velocity',
      alphaOver: pix ? undefined : fade(0.06, 0.24),
      color: sparkPaint,
      glow: 1,
    });
    fx.sprites({
      name: 'sparks',
      at: LAND_AT - 0.04,
      sprite: 'spark',
      count: landCount,
      emit: 0.03,
      life: [0.14, 0.2],
      from: { shape: 'point', at: [pinX, pinY] },
      depthOffset: (p) => (p.r[3] - 0.5) * (0.3 + 0.9 * p.u),
      dir: UP + 0.18,
      spread: 1.35,
      speed: [0.65 * H, 1.25 * H],
      gravity: 3.2,
      drag: 1.1,
      size: [0.062, 0.11],
      sizeOver: keys([0, 1], [0.6, 0.85], [1, 0]),
      aspect: [2.0, 3.2],
      rot: 'velocity',
      alphaOver: pix ? undefined : fade(0.05, 0.2),
      color: sparkPaint,
      glow: 1,
    });
  }

  // ---- 7. Floating musical glint flares rising in depth off the hop crests & plucked string (`glints`)
  if (glintCount > 0) {
    fx.sprites({
      name: 'glints',
      at: 0.05,
      sprite: 'flare',
      count: Math.max(3, Math.round(glintCount * k)),
      emit: 0.56,
      life: [0.24, 0.38],
      from: { shape: 'box', w: 1.45 * W, h: 0.55 * H, at: [0, pinY + 0.48 * H] },
      depthOffset: (p) => (p.r[3] - 0.5) * (0.55 + 1.25 * p.u),
      dir: UP,
      spread: 1.2,
      speed: [0.18, 0.52],
      gravity: -0.65,
      drag: 0.9,
      wobble: calm ? undefined : { amp: 0.12 * W, freq: 2.2 },
      size: [0.095, 0.175],
      sizeOver: glintSize,
      alphaOver: pix ? undefined : bump(0.36),
      spin: calm ? 0 : [-3.2, 3.2],
      color: glintPaint,
      glow: 1,
    });
  }

  // ---- 8. Warm glowing embers tumbling downward in depth off the hopping arc under gravity (`embers`)
  if (emberCount > 0) {
    fx.sprites({
      name: 'embers',
      at: 0.06,
      sprite: 'mote',
      count: Math.max(3, Math.round(emberCount * k)),
      emit: 0.52,
      life: [0.26, 0.4],
      from: { shape: 'box', w: 1.35 * W, h: 0.52 * H, at: [0, pinY + 0.35 * H] },
      depthOffset: (p) => (p.r[3] - 0.5) * (0.45 + 1.15 * p.u),
      dir: UP - 0.15,
      spread: 1.45,
      speed: [0.25, 0.72],
      gravity: 2.6,
      drag: 0.65,
      size: [0.075, 0.135],
      sizeOver: keys([0, 0.5], [0.22, 1], [0.76, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      color: emberPaint,
      glow: 0.92,
    });
  }

  // ---- Musical pizzicato audio & crisp pluck feel
  fx.sound('sparkle', { volume: 0.72, pitch: 1.18 });
  fx.sound('pop', { at: BOUNCE_AT, volume: 0.52, pitch: 1.45 });
  fx.sound('sparkle', { at: LAND_AT - 0.05, volume: 0.38, pitch: 1.65 });
  if (!calm) {
    fx.feel({ shake: 0.05, zoom: 0.012 });
    fx.feel({ at: BOUNCE_AT, shake: 0.03, zoom: 0.008 });
  }
}

export default defineEffect({
  id: 'fire.pizzicato-spark-hop',
  title: 'Pizzicato Spark Hop',
  source: 'pizzicato-spark-hop/pizzicato-bridge-pin-hop',
  category: 'fire',
  kind: 'pathpulse',
  objects: ['bridge'],
  use: 'A musical harp or bardic instrument string is plucked cleanly: place on the bridge or cast point for a blazing spark that arcs over the soundboard in a crisp bounce and fades at the far pin.',
  find: {
    en: [
      'pizzicato spark hop',
      'plucked spark',
      'harp bridge spark',
      'bouncing spark',
      'bardic pluck',
      'fire spark arc',
      'musical spark',
      'string pluck glint',
      'bridge pin hop',
      'ember skip',
    ],
    zh: ['拨弦火花', '竖琴琴马火花', '弹跳火星', '弦鸣火弧', '吟游拨弦', '余烬跳跃'],
  },
  events: ['spell.cast', 'attack.shoot', 'ui.select'],
  timing: 'once',
  duration: DUR,
  extent: 2.3,
  center: [0, 0.08],
  extentMax: 3.7,
  elemental: true,
  params: {
    hopHeight: {
      default: 1.3,
      min: 0.45,
      max: 1.85,
      about: 'Peak height of the pizzicato spark leap above the harp soundboard, in units.',
    },
    arcWidth: {
      default: 1.65,
      min: 0.9,
      max: 2.15,
      about: 'Horizontal span of the soundboard bridge between the launch pin and the far landing pin, in units.',
    },
    sparkCount: {
      default: 22,
      min: 0,
      max: 48,
      about: 'Fiery pluck sparks thrown up from the bridge pins and bounce point; 0 for none.',
    },
    trailWidth: {
      default: 0.16,
      min: 0.06,
      max: 0.3,
      about: 'Thickness of the glowing double-hop trail ribbon arcing across the soundboard, in units.',
    },
    bounceRatio: {
      default: 0.4,
      min: 0.1,
      max: 0.78,
      about: 'Height of the second short bounce before the far pin relative to the main pizzicato leap.',
    },
    stringTwang: {
      default: 0.85,
      min: 0.15,
      max: 1.5,
      about: 'Vibration amplitude and shimmer intensity of the plucked string stretched between the bridge pins.',
    },
    glintCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Floating musical star glints rising off the plucked arc and pins; 0 for none.',
    },
    emberCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Warm falling ember motes tumbling downward from the hopping arc; 0 for none.',
    },
  },
  variants: {
    goldenHarp: {
      about: 'A gilded concert-harp pluck with a lofty golden arc, gleaming bronze pins and rich musical glints.',
      colors: ['#ffbe33', '#994816', '#fff28c'],
      params: { hopHeight: 1.42, arcWidth: 1.72, sparkCount: 30, glintCount: 22 },
    },
    forgePyre: {
      about: 'A fierce crimson-orange psaltery strike throwing a thick blazing ribbon, heavy sparks and high rebound.',
      colors: ['#ff4b1f', '#7d1910', '#ffd440'],
      params: { trailWidth: 0.26, sparkCount: 44, emberCount: 28, bounceRatio: 0.68 },
      shake: 1.5,
      speed: 1.15,
    },
    frostLute: {
      about: 'A brisk icy-blue lute skip with a fine ribbon, tight low hop and zero heavy embers.',
      colors: ['#5ce1ff', '#215099', '#d6f7ff'],
      params: { hopHeight: 0.74, trailWidth: 0.09, bounceRatio: 0.24, emberCount: 0 },
      parts: { embers: { off: true } },
      speed: 1.25,
    },
    quietGlade: {
      about: 'A hushed woodland-dusk pluck with warm moss-and-gold hues, gentle skip and light drifting glints.',
      colors: ['#c4e86b', '#2b5e3b', '#ffe285'],
      params: { hopHeight: 0.84, arcWidth: 1.25, sparkCount: 8, glintCount: 18, emberCount: 6 },
      speed: 0.8,
      volume: 0.65,
    },
    platterSparks: {
      about: 'Tiny white sparks flicker across a silver platter.',
      colors: ['#ffffff', '#e2ecf5', '#ffffff'],
      params: { hopHeight: 0.45, arcWidth: 1.95, stringTwang: 0.15, sparkCount: 10, glintCount: 32, emberCount: 32 },
      glow: 0.55,
      parts: {
        bridge: { colors: ['#66798d', '#aabaca', '#8597a7'], size: 1.12 },
        hopArc: { off: true },
        leadSpark: { off: true },
        pinPings: { off: true },
        sparks: { size: 0.32 },
        glints: { size: 0.84 },
        embers: { size: 0.72 },
      },
      shake: 0,
      volume: 0.35,
    },
    pureArc: {
      about: 'A free-floating pizzicato spark skip with the wooden soundboard bridge hidden for mid-air spell casts.',
      params: { hopHeight: 1.45, trailWidth: 0.22, bounceRatio: 0.56, sparkCount: 26 },
      parts: { bridge: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
