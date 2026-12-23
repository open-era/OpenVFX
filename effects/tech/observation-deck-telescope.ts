import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import {
  brassCoin,
  telescopeLensCap,
  telescopePedestal,
} from '../../shapes/tech-observation-deck-telescope.ts';

type Params =
  | 'coinSpeed'
  | 'glintCount'
  | 'dropHeight'
  | 'housingSize'
  | 'coinSize'
  | 'capSwing'
  | 'chuteRattle'
  | 'rattleSparks';

const DURATION = 1.1;
const UP = Math.PI / 2;

/** Crisp pop-in and solid shrink-out curve over a once layer's lifetime, ending cleanly before duration ends. */
function cleanWindow(flat: boolean): (u: number) => number {
  return (u) => {
    const s = u < 0.11
      ? 0.28 + 0.72 * ease.outBack(u / 0.11)
      : u < 0.76
        ? 1
        : 1 - ease.in(Math.min(1, (u - 0.76) / 0.18));
    const cutoff = flat ? 0.26 : 0.05;
    return s < cutoff ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { coinSpeed: speed, dropHeight: dropH, housingSize: H, coinSize: coinR, capSwing: swing,
    chuteRattle: rattle, rattleSparks, glintCount } = fx.p as Record<Params, number>;
  const k = fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const chunk = fx.look.chunk;

  const hot: Role = onDark ? 'core' : 'accent';
  const bodyCurve = cleanWindow(flat);

  // Beat timestamps inside DURATION: coin hits side slot -> chute rattles -> telescope lens cap clicks open!
  const dropDur = Math.min(0.4, Math.max(0.18, 0.29 / Math.sqrt(speed)));
  const hitAt = dropDur * 0.92;
  const clickAt = Math.min(0.54, hitAt + 0.11);

  // Connected telescope assembly: sturdy pedestal + side coin box on right flank, viewing barrel on upper post!
  const axisX = -0.104 * H;
  const axisY = 0.478 * H;
  const setback = (2 - Math.sqrt(3)) * axisY;
  const slotZ = 0.18 * H - setback;
  const coinZ = 0.36 * H - setback;
  const boxX = 0.08 * H;
  const boxY = axisY - 0.938 * H;
  const slotX = boxX + 0.3 * H;
  const slotY = boxY + 0.14 * H;
  const lensX = -0.06 * H;
  const lensY = axisY - 0.058 * H;
  const lensFrontX = lensX + 0.48 * H;
  const lensFrontY = lensY + 0.1 * H;

  // 1. Pedestal post and side-mounted brass coin-slot box at the base of the telescope.
  //    Scale position and size together around the joint so head and pedestal stay bolted as one rigid machine!
  const bodyDur = DURATION * 0.92;
  const scale = (u: number): number => H * bodyCurve(u);
  const joint = [axisX, setback, axisY] as const;
  // Relative to the pitch axis: the mounting arm, coin housing and chute form one continuous casting.
  fx.mesh({
    name: 'coinBox', dur: bodyDur, size: scale, pos: joint,
    geometry: { kind: 'extrude', depth: 0.22, bevel: 0.012, outline: [
      [-0.09, -1.46], [0.12, -1.46], [0.12, -0.93], [0.33, -0.93],
      [0.33, -1.33], [0.58, -1.33], [0.58, -1.05], [0.67, -1.05],
      [0.67, -0.62], [0.24, -0.62], [0.24, -0.76], [0.12, -0.76],
      [0.12, -0.04], [-0.09, -0.04],
    ] },
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.28, fallback: 'none',
  });
  // Keep the base centred under the post when the housing shrinks back into the joint.
  fx.mesh({
    name: 'coinBox', dur: bodyDur, size: scale, pos: joint,
    geometry: { kind: 'lathe', segments: 16, profile: [[0.29, -1.52], [0.29, -1.43], [0.24, -1.4], [0.1, -1.39]] },
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.24, fallback: 'none',
  });
  fx.shape(telescopePedestal, {
    name: 'coinBox',
    dur: bodyDur,
    pos: u => [axisX + (boxX - axisX) * bodyCurve(u), axisY + (boxY - axisY) * bodyCurve(u), 0.115 * scale(u) - setback],
    facing: 'upright',
    size: (u) => H * 0.88 * bodyCurve(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.38,
    p: {
      pulse: (u) => {
        const t = u * bodyDur;
        if (t < hitAt) return 0;
        const dt = t - hitAt;
        return Math.exp(-dt * 6.5) * Math.min(1, dt / 0.03);
      },
      shudder: (u) => {
        if (calm) return 0;
        const t = u * bodyDur;
        if (t < hitAt) return 0;
        const dt = t - hitAt;
        return Math.sin(dt * TAU * 9) * Math.exp(-dt * 8.5) * rattle;
      },
      bloom: 0.65,
    },
  });

  // 2. Side-profile viewing telescope barrel mounted on the pedestal neck whose hinged front lens cap clicks open.
  const pitch = UP + 0.14;
  fx.mesh({
    name: 'lensCap', dur: bodyDur, size: scale, pos: joint, tilt: pitch,
    geometry: { kind: 'lathe', segments: 14, profile: [
      [0.077, -0.5], [0.085, -0.48], [0.085, -0.35], [0.14, -0.33], [0.14, 0.085],
      [0.17, 0.095], [0.17, 0.125], [0.19, 0.145], [0.19, 0.44], [0.175, 0.47],
    ] }, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.35, fallback: 'none',
  });
  fx.mesh({
    name: 'lensCap', dur: bodyDur, size: scale, pos: joint, tilt: pitch,
    geometry: { kind: 'lathe', segments: 14, profile: [[0.152, 0.47], [0.14, 0.49], [0, 0.51]] },
    color: 'accent', color2: 'secondary', color3: hot, emissive: 0.5, fallback: 'none',
  });
  fx.shape(telescopeLensCap, {
    name: 'lensCap',
    dur: bodyDur,
    pos: u => [axisX + (lensX - axisX) * bodyCurve(u), axisY + (lensY - axisY) * bodyCurve(u), 0.195 * scale(u) - setback],
    facing: 'upright',
    size: (u) => H * 0.96 * bodyCurve(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.46,
    p: {
      open: (u) => {
        const t = u * bodyDur;
        if (t < clickAt) return 0;
        const openU = clamp01((t - clickAt) / 0.18);
        return ease.outBack(openU);
      },
      swing,
      sheen: (u) => {
        const t = u * bodyDur;
        return clamp01((t - clickAt) / 0.34);
      },
      bloom: 0.72,
    },
  });

  // 3. Brass coin dropping cleanly on the right flank straight into the coin slot, flashing once under the deck lamp!
  const startY = slotY + dropH;
  const coinDepth = (u: number): number => coinZ + (slotZ - coinZ) * ease.in(clamp01(u));
  const scatter = H * fx.rand.range(0.4, 0.65);
  fx.shape(brassCoin, {
    name: 'coin',
    dur: dropDur,
    pos: (u) => [slotX, startY + (slotY - startY) * ease.in(u), coinDepth(u)],
    facing: 'upright',
    size: (u) => {
      const slip = u > 0.84 ? 1 - (u - 0.84) / 0.16 : 1;
      return coinR * 1.28 * Math.max(0, slip);
    },
    color: 'accent',
    color2: 'primary',
    color3: hot,
    glow: 0.85,
    p: {
      radius: 0.76,
      tilt: (u) => (calm ? 0.22 : 1.15 * TAU * u),
      flash: (u) => Math.sin(Math.PI * clamp01((u - 0.12) / 0.72)),
      bloom: 0.85,
    },
  });

  // 4. Crisp brass slot acceptance flash ring + deck lamp light the instant the coin enters the side slot.
  const flashDur = 0.3;
  if (flat) {
    fx.shape(solidRing, {
      name: 'slotFlash',
      at: hitAt,
      dur: flashDur,
      pos: [slotX, slotY, slotZ],
      facing: 'upright',
      size: H * 0.88,
      color: 'accent',
      color2: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.15, 0.88, ease.outCubic),
        width: ramp(0.12 * chunk, 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'slotFlash',
      at: hitAt,
      dur: flashDur,
      pos: [slotX, slotY, slotZ],
      facing: 'upright',
      size: H * 0.98,
      color: 'accent',
      color2: hot,
      glow: 0.9,
      alpha: keys([0, 0.95], [0.35, 0.75], [1, 0]),
      p: {
        radius: ramp(0.14, 0.82, ease.outCubic),
        width: ramp(0.11, 0.025, ease.out),
        bloom: 0.8,
      },
    });
  }

  fx.light({
    name: 'slotFlash',
    at: hitAt,
    dur: 0.36,
    pos: [slotX, slotY],
    color: 'accent',
    intensity: keys([0, 1.6], [0.25, 1.1], [1, 0]),
    radius: H * 3.0,
  });

  // 5. Zig-zag metal chute rattle pulse ribbon cascading down the coin chute as the coin clatters inside.
  const chuteDur = 0.4;
  const zigAmp = (calm ? 0.04 : 0.2 * rattle) * H;
  fx.ribbon({
    name: 'chutePulse',
    at: hitAt,
    dur: chuteDur,
    head: (u) => ease.outCubic(Math.min(1, u / 0.65)),
    tail: (u) => ease.in(clamp01((u - 0.22) / 0.68)),
    width: (u) => (0.12 + 0.06 * rattle) * H * keys([0, 0.4], [0.2, 1], [0.78, 0.55], [0.92, 0], [1, 0])(u),
    taper: (s) => Math.sin(Math.PI * Math.min(1, s)),
    color: onDark ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
    alpha: flat ? keys([0, 1], [0.88, 1], [0.93, 0]) : keys([0, 0.92], [0.75, 0.8], [0.94, 0]),
    glow: 0.85,
    segments: 20,
    path: (s, u) => {
      const y = slotY - s * H * 0.82;
      const bounce = Math.sin(s * TAU * 2.5 + u * 2.0) * zigAmp * (0.4 + 0.6 * s);
      return [slotX + bounce, y, slotZ + s * (0.06 * H + 0.45 * bounce)];
    },
  });

  // 6. Metallic chute rattle sparks cascading downward from the coin chute under real gravity.
  const sparkTotal = Math.round(rattleSparks * k);
  if (sparkTotal > 0) {
    fx.sprites({
      name: 'rattleSparks',
      depthOffset: p => slotZ + scatter * (p.r[3]! - 0.35) * p.u,
      at: hitAt,
      sprite: 'spark',
      count: sparkTotal,
      emit: 0.16,
      life: [0.22, 0.4],
      from: { shape: 'box', w: 0.34 * H, h: 0.2 * H, at: [slotX, slotY - 0.14 * H] },
      dir: -UP + 0.25,
      spread: 1.4,
      speed: [1.1 * (0.65 + 0.35 * rattle), 2.35 * (0.65 + 0.35 * rattle)],
      gravity: 3.9,
      drag: 1.5,
      size: [0.075, 0.13],
      aspect: [2.0, 3.4],
      sizeOver: pix ? keys([0, 0.55], [0.2, 1], [0.72, 0.85], [0.94, 0], [1, 0]) : keys([0, 0.5], [0.2, 1], [0.95, 0], [1, 0]),
      rot: 'velocity',
      alphaOver: pix ? undefined : fade(0.06, 0.35),
      color: ['accent', 'primary', 'secondary'],
      glow: 0.92,
    });
  }

  // 7. Bold deck-lamp star glints flashing off the falling brass coin and bursting out of the freshly opened glass lens!
  const glintTotal = Math.round(glintCount * k);
  if (glintTotal > 0) {
    const coinGlints = Math.max(2, Math.round(glintTotal * 0.38));
    const lensGlints = Math.max(2, glintTotal - coinGlints);

    fx.sprites({
      name: 'lampGlints',
      at: dropDur * 0.22,
      sprite: 'star',
      count: coinGlints,
      depthOffset: p => coinDepth(p.r[2]!) + scatter * (p.r[3]! - 0.5) * p.u,
      emit: dropDur * 0.55,
      life: [0.2, 0.34],
      from: { shape: 'line', from: [slotX, startY - 0.18 * dropH], to: [slotX, slotY + 0.12] },
      dir: UP,
      spread: 2.2,
      speed: [0.45, 1.1],
      gravity: -1.2,
      drag: 1.9,
      size: [0.1, 0.17],
      sizeOver: pix ? keys([0, 0.5], [0.24, 1], [0.72, 0.85], [0.94, 0], [1, 0]) : keys([0, 0.35], [0.24, 1], [0.94, 0], [1, 0]),
      rot: [-3.14, 3.14],
      spin: calm ? [-0.6, 0.6] : [-2.6, 2.6],
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: onDark ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
      glow: 0.95,
    });

    fx.sprites({
      name: 'lampGlints',
      at: clickAt,
      sprite: 'star',
      count: lensGlints,
      depthOffset: p => -setback + scatter * (p.r[3]! - 0.5) * (0.45 + p.u),
      emit: 0.14,
      life: [0.22, 0.38],
      from: { shape: 'disc', r: 0.36 * H, at: [lensFrontX, lensFrontY] },
      dir: 0.25,
      spread: 1.45,
      speed: [0.7, 1.75],
      gravity: -1.35,
      drag: 1.8,
      size: [0.105, 0.185],
      sizeOver: pix ? keys([0, 0.5], [0.24, 1], [0.72, 0.85], [0.94, 0], [1, 0]) : keys([0, 0.35], [0.24, 1], [0.94, 0], [1, 0]),
      rot: [-3.14, 3.14],
      spin: calm ? [-0.6, 0.6] : [-2.8, 2.8],
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: onDark ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'secondary'],
      glow: 0.95,
    });
  }

  // ---- Audio and subtle tactile feel: coin clink, chute rattle, and crisp lens-cap click.
  fx.sound('coin', { at: hitAt, volume: 0.65, pitch: 0.95 + 0.12 * speed });
  fx.sound('pop', { at: clickAt, volume: 0.5, pitch: 1.1 });
  fx.sound('sparkle', { at: clickAt + 0.04, volume: 0.4, pitch: 1.05 });
  fx.feel({ at: hitAt, shake: Math.min(0.18, 0.06 * rattle) });
}

export default defineEffect({
  id: 'tech.observation-deck-telescope',
  title: 'Observation Deck Telescope',
  category: 'tech',
  kind: 'pathpulse',
  source: 'observation-deck-telescope/coin-slot-drop-telescope',
  use: 'A brass coin drops into the side slot of a coin-operated viewing telescope, flashing under the deck lamp and rattling down the metal chute as the hinged front lens cap clicks open; play when a player activates a viewpoint or machine.',
  find: {
    en: ['telescope', 'observation deck', 'coin slot', 'brass coin', 'lens cap', 'chute rattle', 'binoculars', 'viewpoint', 'coin drop', 'arcade slot'],
    zh: ['观景台望远镜', '投币望远镜', '投币口', '铜币', '镜头盖', '金属滑道'],
  },
  events: ['ui.confirm', 'checkpoint', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  center: [0.1, 0.2],
  // At dropHeight 2.3, housingSize 1.75, coinSize 0.56, capSwing 1.6, chuteRattle 1.8.
  extentMax: 3.7,
  elemental: true,
  params: {
    coinSpeed: {
      default: 1, min: 0.55, max: 1.75,
      about: 'How briskly the brass coin drops into the slot and triggers the lens cap click.',
    },
    glintCount: {
      default: 16, min: 0, max: 36,
      about: 'Deck-lamp star glints flashing off the falling coin and freshly opened lens; 0 for none.',
    },
    dropHeight: {
      default: 1.4, min: 0.75, max: 2.3,
      about: 'Height above the pedestal slot from which the brass coin drops, in units.',
    },
    housingSize: {
      default: 1.32, min: 0.85, max: 1.75,
      about: 'Scale of the observation-deck telescope barrel and coin-slot pedestal housing.',
    },
    coinSize: {
      default: 0.38, min: 0.22, max: 0.56,
      about: 'Radius of the milled brass coin dropping into the slot, in units.',
    },
    capSwing: {
      default: 1, min: 0.4, max: 1.6,
      about: 'How wide the hinged brass lens cap flips open when the coin trips the chute latch.',
    },
    chuteRattle: {
      default: 1, min: 0.3, max: 1.8,
      about: 'Amplitude of the coin-chute zig-zag pulse and mechanical pedestal shudder.',
    },
    rattleSparks: {
      default: 18, min: 0, max: 38,
      about: 'Metallic rattle sparks cascading out of the coin chute after impact; 0 for none.',
    },
  },
  variants: {
    sunsetBrass: {
      about: 'Warm golden-hour deck lamp glinting off polished antique brass with a high coin drop and bright star glints.',
      colors: ['#d9822b', '#5e351c', '#ffe066'],
      params: { glintCount: 28, coinSize: 0.46, dropHeight: 1.8, capSwing: 1.35 },
    },
    harborChrome: {
      about: 'Cool steel-and-cyan waterfront binoculars with a fast coin drop and lively electric chute sparks.',
      colors: ['#3898d4', '#1d3b5c', '#8ce8ff'],
      glow: 1.25,
      params: { coinSpeed: 1.45, rattleSparks: 32, chuteRattle: 1.5, dropHeight: 1.15 },
    },
    emeraldToken: {
      about: 'Arcade-green souvenir token dropping from high overhead into a tall vintage deck viewer.',
      colors: ['#2eb86b', '#174f35', '#d9ff4d'],
      params: { dropHeight: 2.15, coinSize: 0.5, glintCount: 30, housingSize: 1.55 },
    },
    quietClick: {
      about: 'Compact, understated coin drop with a short fall, gentle cap click, no sparks and no chute pulse.',
      speed: 0.8,
      params: { dropHeight: 0.85, housingSize: 0.95, rattleSparks: 0, glintCount: 8, capSwing: 0.65 },
      parts: { chutePulse: { off: true } },
    },
    heavyCoin: {
      about: 'Oversized commemorative token rattling vigorously down the chute and snapping the lens cap wide open.',
      colors: ['#cc4b37', '#4a2328', '#ffba49'],
      params: { coinSize: 0.55, chuteRattle: 1.75, capSwing: 1.55, rattleSparks: 36, coinSpeed: 0.75 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
