import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bellFlare, chimeRing, floatingBell } from '../../shapes/floating-bells.ts';

type Param = 'bellCount' | 'radius' | 'bellSize' | 'bob' | 'sway' | 'flashSize' | 'ringReach' | 'ringWidth' | 'motes';

const DURATION = 2;
const RELEASE = 0.65;

function beat(slot: number): number {
  if (!(slot > 0) || slot >= 1) return 0;
  if (slot < 0.32) return ease.outCubic(slot / 0.32);
  const rest = (slot - 0.32) / 0.68;
  return (1 - rest) ** 1.7;
}

function loopSlot(u: number, center: number, count: number): number {
  let d = (u - center) % 1;
  if (d < 0) d += 1;
  if (d > 0.5) d -= 1;
  return d * count + 0.5;
}

function make(fx: Fx<Param>, calm: boolean): void {
  const { bellCount, radius, bellSize, bob, sway, flashSize, ringReach, ringWidth, motes } = fx.p;
  const n = Math.max(2, Math.round(bellCount));
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.18 : 1;
  const R = radius * k;
  const B = bellSize * k;
  const step = DURATION / n;
  const startAngle = Math.PI / 2 + fx.rand.range(-0.12, 0.12);
  const pix = fx.look.theme.pixel > 0;
  const closeBell = { size: keys([0, 1], [0.08, 1.03], [0.62, 0], [1, 0]) };
  const closeFlash = { size: keys([0, 1], [0.42, 0]) };
  const closeMote = { size: keys([0, 1], [0.36, 0]) };

  type Bell = {
    index: number;
    angle: number;
    depth: number;
    center: number;
    pos: (u: number) => [number, number];
    rot: (u: number) => number;
    clap: (u: number) => number;
  };

  const bells: Bell[] = [];
  for (let index = 0; index < n; index += 1) {
    const angle = startAngle - index * TAU / n;
    const radial = 0.94 + 0.12 * fx.rand.next();
    const depth = 0.94 + 0.12 * fx.rand.next();
    const bobPhase = fx.rand.range(0, TAU);
    const swayPhase = fx.rand.range(0, TAU);
    const center = (index + 0.5) / n;
    const pos = (u: number): [number, number] => {
      const wave = Math.sin(TAU * 2 * u + bobPhase) * motion;
      const breath = Math.cos(TAU * u + swayPhase) * motion;
      const r = R * radial * (1 + 0.035 * breath);
      return [r * Math.cos(angle), r * Math.sin(angle) + bob * k * wave];
    };
    const rot = (u: number): number => 0.85 * sway * motion * Math.sin(TAU * 2 * u + swayPhase);
    const clap = (u: number): number => 0.65 * motion * Math.sin(TAU * 2 * u + swayPhase + 0.8);
    bells.push({ index, angle, depth, center, pos, rot, clap });
  }

  for (const b of bells) {
    fx.shape(bellFlare, {
      name: 'flares',
      at: b.index * step,
      dur: DURATION,
      loop: true,
      size: (u) => B * b.depth * flashSize * (0.42 + 1.08 * beat(u * n)),
      pos: (u) => b.pos((u + b.index / n) % 1),
      rot: (u) => b.rot((u + b.index / n) % 1) * 0.6,
      color: 'accent',
      color2: 'core',
      color3: 'accent',
      alpha: (u) => beat(u * n),
      glow: 0.95,
      close: closeFlash,
      p: { radius: 0.78, spikes: 4, turn: 0.785, bloom: 0.95 },
    });
  }

  for (const b of bells) {
    fx.shape(chimeRing, {
      name: 'chimes',
      at: b.index * step,
      dur: DURATION,
      loop: true,
      size: (u) => B * b.depth * ringReach * (0.78 + 0.94 * ease.outCubic(clamp01(u * n))),
      pos: (u) => b.pos((u + b.index / n) % 1),
      rot: (u) => b.rot((u + b.index / n) % 1) * 0.35,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      alpha: (u) => {
        const q = u * n;
        if (q >= 1) return 0;
        return Math.min(1, q * 10) * Math.pow(1 - q, 0.72);
      },
      glow: 0.72,
      close: closeFlash,
      p: {
        radius: (u) => 0.24 + 0.52 * ease.outCubic(clamp01(u * n)),
        width: (u) => ringWidth * (0.18 * Math.pow(1 - clamp01(u * n), 1.0) + 0.017),
        echo: (u) => 0.16 * (1 - 0.45 * clamp01(u * n)),
        bloom: 0.9,
      },
    });
  }

  for (const b of bells) {
    fx.shape(floatingBell, {
      name: 'bells',
      size: B * b.depth,
      pos: b.pos,
      rot: b.rot,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: 0.45,
      close: closeBell,
      p: {
        lit: (u) => beat(loopSlot(u, b.center, n)),
        flare: 1,
        clap: (u) => b.clap(u) * (0.35 + 0.65 * beat(loopSlot(u, b.center, n))),
        bloom: 0.85,
      },
    });
  }

  if (motes > 0) {
    for (const b of bells) {
      const spawn = b.pos(((b.index + 0.22) % n) / n);
      fx.sprites({
        name: 'motes',
        at: b.index * step + step * 0.22,
        dur: DURATION,
        loop: true,
        sprite: 'mote',
        count: motes * fx.intensity,
        emit: step * 0.24,
        life: [step * 0.3, step * 0.46],
        from: { shape: 'point', at: spawn },
        dir: b.angle,
        spread: 2.2,
        speed: [0.28 * k, 0.95 * k],
        gravity: -1.05,
        drag: 2.4,
        wobble: calm ? undefined : { amp: 0.07, freq: 4.2 },
        size: [0.08 * k, 0.14 * k],
        aspect: [1, 1.3],
        sizeOver: keys([0, 0.6], [0.18, 1], [0.7, 0.85], [1, 0]),
        color: ['core', 'accent', 'primary'],
        alphaOver: pix ? undefined : fade(0.04, 0.35),
        glow: 0.95,
        close: closeMote,
      });
    }
  }

  fx.sound('chime', { loop: true, volume: 0.44, pitch: 1.06 });
  fx.sound('sparkle', { when: 'stop', volume: 0.32, pitch: 1.18 });
}

export default defineEffect({
  id: 'arcane.floating-bells',
  title: 'Floating bells in sequence',
  category: 'arcane',
  use: 'Raise a hovering ring of bell-shaped lamps that bob in the air and flare one after another in a steady loop; place it over a shrine, spell circle or enchanted stage.',
  find: {
    en: ['floating bells flash violet sequentially', 'floating bells', 'violet bells in sequence', 'bell-shaped lamps', 'ring of floating bells', 'sequential chime lights'],
    zh: ['漂浮的铃铛依次闪烁', '紫色铃灯', '悬浮铃铛灯', '环形铃铛闪光'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.4,
  extentMax: 3.7,
  kind: 'lamprow',
  objects: ['bells'],
  elemental: true,
  params: {
    bellCount: { default: 4, min: 2, max: 6, about: 'Number of floating bell lamps around the ring, rounded to a whole number.' },
    radius: { default: 1.28, min: 0.9, max: 1.65, about: 'Radius of the hovering ring of bells in effect units.' },
    bellSize: { default: 0.62, min: 0.46, max: 0.78, about: 'Half-size of each bell-shaped lamp and its crown loop.' },
    bob: { default: 0.12, min: 0, max: 0.26, about: 'How far each bell floats up and down in units; 0 keeps them level.' },
    sway: { default: 0.14, min: 0, max: 0.3, about: 'Gentle tilt of each floating bell and swing of its clapper; 0 holds them upright.' },
    flashSize: { default: 1, min: 0.65, max: 1.45, about: 'Size of the flare star and halo behind the flashing bell.' },
    ringReach: { default: 1, min: 0.6, max: 1.5, about: 'Reach of the expanding chime ring released by each flashing bell.' },
    ringWidth: { default: 1.1, min: 0.55, max: 1.6, about: 'Thickness of each expanding chime ring and its inner echo.' },
    motes: { default: 8, min: 0, max: 18, about: 'Sparkling motes released by each flashing bell per cycle; 0 for none.' },
  },
  variants: {
    violetChime: {
      about: 'A pure violet ritual: amethyst bells with luminous violet flashes ring in a close circle and throw white-violet chimes.',
      colors: ['#e0ccff', '#7a3be8', '#c184ff', '#fbf2ff'],
      speed: 0.86,
      params: { bellCount: 4, radius: 1.2, bellSize: 0.66, flashSize: 1.15, ringReach: 0.95, motes: 10 },
    },
    goldenToll: {
      about: 'Three large amber bells sway slowly and throw broad golden rings and warm ivory flares.',
      colors: ['#ffc857', '#9b3d12', '#fff0a8', '#fffbe8'],
      speed: 0.78,
      params: { bellCount: 3, radius: 1.35, bellSize: 0.75, bob: 0.16, flashSize: 1.3, ringReach: 1.2, motes: 12 },
    },
    sixfold: {
      about: 'Six small aqua bells circle tightly and flash quickly with short, crisp lavender rings.',
      colors: ['#78f0ff', '#294a9e', '#d6c8ff', '#ffffff'],
      speed: 1.16,
      params: { bellCount: 6, radius: 1.05, bellSize: 0.47, flashSize: 0.85, ringReach: 0.75, ringWidth: 0.7, sway: 0.2, motes: 6 },
    },
    moonlit: {
      about: 'Five pale silver-blue bells hover widely with thin icy rings, soft flashes and sparse lantern motes.',
      colors: ['#d7e8ff', '#455a8e', '#b5ecff', '#ffffff'],
      speed: 0.9,
      params: { bellCount: 5, radius: 1.45, bellSize: 0.55, flashSize: 0.8, ringReach: 1.15, ringWidth: 0.65, bob: 0.18, sway: 0.08, motes: 10 },
    },
    fireflyVigil: {
      about: 'Tall dark wooden bells stand still in a wide ring while green-gold firefly flashes light each one in turn.',
      colors: ['#d8e86a', '#3a2a1a', '#e6ff6a', '#fffce0'],
      speed: 0.72,
      intensity: 1.5,
      glow: 1.6,
      params: { bellCount: 6, radius: 1.5, bellSize: 0.7, bob: 0.03, sway: 0.03, flashSize: 0.65, ringReach: 0.85, ringWidth: 0.6, motes: 18 },
      parts: {
        chimes: { off: true },
        bells: { colors: { secondary: '#1c140e', primary: '#4a3620', accent: '#e8ff7e' }, stretch: [0.64, 1.42] },
        flares: { colors: { accent: '#c8ff4a', core: '#fffbd0' }, size: 0.85 },
        motes: { size: 1.1, colors: ['#9adc32', '#c8ff4a', '#f4ffb0'] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
