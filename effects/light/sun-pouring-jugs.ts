import {
  defineEffect,
  ease,
  fade,
  fall,
  keys,
  ramp,
  type Role,
} from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import {
  clayJug,
  sunlightPour,
  sunPool,
} from '../../shapes/light-sun-pouring-jugs.ts';

const DUR = 2.2;
const ROOM = 1.38;

export default defineEffect({
  id: 'light.sun-pouring-jugs',
  title: 'Sun Pouring Jugs',
  category: 'light',
  kind: 'liquid',
  objects: ['jug'],
  source: 'sun-pouring-jugs/tilted-clay-jug-lip',
  use: 'A squat glazed clay jug tips and pours a curved ribbon of golden liquid sunlight into a rippling pool below; place centred over the target sill or basin.',
  find: {
    en: ['sun pouring jug', 'clay pitcher', 'liquid light', 'golden pour', 'sunlight stream', 'splash pool', 'ripples'],
    zh: ['倾光陶罐', '流光', '金色水柱', '光池涟漪', '倒阳光', '陶壶'],
  },
  events: ['water.splash', 'chest.open'],
  timing: 'once',
  duration: DUR,
  extent: 1.9,
  extentMax: 3.15,
  params: {
    pourRate: {
      default: 1.0,
      min: 0.45,
      max: 1.85,
      about: 'Flow speed of the poured light stream, splash energy and ripple tempo.',
    },
    streamWidth: {
      default: 1.0,
      min: 0.45,
      max: 1.75,
      about: 'Thickness of the curved ribbon of poured sunlight leaving the jug lip.',
    },
    jugTilt: {
      default: 0.78,
      min: 0.42,
      max: 1.15,
      about: 'How far the squat clay jug tips forward in radians during the pour.',
    },
    jugSize: {
      default: 1.0,
      min: 0.6,
      max: 1.4,
      about: 'Scale of the glazed clay jug tipping on the sunlit sill.',
    },
    poolReach: {
      default: 1.0,
      min: 0.55,
      max: 1.5,
      about: 'Spread of the glowing sunlit pool and concentric ground ripples below.',
    },
    fallSpan: {
      default: 1.0,
      min: 0.65,
      max: 1.4,
      about: 'Vertical drop distance between the tilted jug lip and the landing pool.',
    },
    drops: {
      default: 22,
      min: 0,
      max: 44,
      about: 'Splashing light droplets and trailing beads falling from the lip; 0 for none.',
    },
    sunMotes: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Warm sunlit mist motes lifting gently off the glowing pool; 0 for none.',
    },
  },
  variants: {
    honeyTerracotta: {
      about: 'Warm glazed terracotta pitcher pouring thick honey-gold sunlight onto a bright stone sill.',
      colors: ['#ffd86b', '#b8542e', '#fff5b8'],
      params: { streamWidth: 1.35, jugTilt: 0.9, poolReach: 1.25 },
    },
    moonlightPitcher: {
      about: 'Cool midnight-cobalt glaze pouring silver-cyan moonshine light with delicate ripples.',
      colors: ['#9be8ff', '#314485', '#eaf9ff'],
      params: { pourRate: 0.72, streamWidth: 0.8, sunMotes: 28, drops: 14 },
    },
    dawnAmber: {
      about: 'Deep copper-rose sunrise pour cascading fast with a wide splash crown and lively droplets.',
      colors: ['#ff9d4d', '#8c3446', '#ffe38a'],
      params: { pourRate: 1.6, streamWidth: 1.25, jugTilt: 1.05, drops: 38, poolReach: 1.35 },
    },
    quietTrickle: {
      about: 'Gentle minimal clay jug tipping slightly to pour a slim calm thread with no droplets or motes.',
      scale: 0.85,
      params: { pourRate: 0.55, streamWidth: 0.55, jugTilt: 0.48, drops: 0, sunMotes: 0 },
    },
    solsticeFlood: {
      about: 'Tall dramatic pour tipping steep with a bold broad cataract of liquid light and wide ripples.',
      intensity: 1.2,
      params: {
        pourRate: 1.55,
        streamWidth: 1.6,
        jugTilt: 1.1,
        jugSize: 1.25,
        fallSpan: 1.25,
        poolReach: 1.4,
        drops: 36,
      },
    },
  },
  build(fx) {
    const rate = fx.p.pourRate;
    const width = fx.p.streamWidth;
    const tilt = fx.p.jugTilt;
    const jugScale = fx.p.jugSize;
    const poolScale = fx.p.poolReach;
    const fallSpan = fx.p.fallSpan;
    const dropCount = Math.round(fx.p.drops * fx.intensity);
    const moteCount = Math.round(fx.p.sunMotes * fx.intensity);

    const own = (part: string) => fx.recoloured(part, true);
    const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

    // Exact jug-to-lip-to-pool geometry so the liquid ribbon stays glued to the clay spout.
    const jugPos: [number, number] = [-0.56, 0.54 * fallSpan];
    const jugHalf = 0.72 * jugScale;
    const cosT = Math.cos(-tilt);
    const sinT = Math.sin(-tilt);
    const lipX = jugPos[0] + (0.33 * cosT - 0.46 * sinT) * jugHalf;
    const lipY = jugPos[1] + (0.33 * sinT + 0.46 * cosT) * jugHalf;

    const poolX = lipX + 0.56 * (0.72 + 0.28 * rate);
    const poolY = -0.76 * fallSpan;
    const poolPos: [number, number] = [poolX, poolY];

    // Affine fit mapping sunlightPour curve (-0.54, +0.72) -> (lipX, lipY) and (+0.52, -0.74) -> (poolX, poolY).
    const streamHalfW = Math.max(0.46, (poolX - lipX) / 1.06);
    const streamHalfH = Math.max(0.56, (lipY - poolY) / 1.46);
    const streamPos: [number, number] = [
      lipX + 0.54 * streamHalfW,
      lipY - 0.72 * streamHalfH,
    ];

    // 1. Ground-plane sunlit pool swelling and rippling where the stream strikes.
    const poolW = 1.15 * poolScale;
    const poolH = 0.5 * poolScale;
    fx.shape(sunPool, {
      name: 'pool',
      space: 'ground',
      at: 0.34,
      dur: 1.74,
      pos: poolPos,
      size: [
        (u) => poolW * keys([0, 0.18], [0.16, 1], [0.74, 1], [0.94, 0])(u),
        (u) => poolH * keys([0, 0.18], [0.16, 1], [0.74, 1], [0.94, 0])(u),
      ],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: keys([0, 0], [0.08, 0.96], [0.76, 0.9], [0.95, 0]),
      glow: 0.56,
      p: {
        fill: keys([0, 0.12], [0.18, 1], [0.74, 0.95], [0.94, 0.05]),
        flow: (u) => u * 3.8 * rate,
        splash: keys([0, 0.4], [0.12, 1], [0.62, 0.85], [0.84, 0.12], [1, 0]),
      },
    });

    // 2. Concentric splash ripple rings spreading across the sill/ground.
    const ripW = 1.18 * poolScale * ROOM;
    const ripH = 0.52 * poolScale * ROOM;
    fx.shape(ring, {
      name: 'ripples',
      space: 'ground',
      at: 0.36,
      dur: 0.92,
      pos: poolPos,
      size: [ripW, ripH],
      color: 'accent',
      color2: hot('ripples'),
      alpha: keys([0, 0], [0.1, 0.9], [0.65, 0.42], [0.96, 0]),
      glow: 0.82,
      p: {
        radius: ramp(0.14 / ROOM, 0.92 / ROOM, ease.outCubic),
        width: ramp(0.08 / ROOM, 0.018 / ROOM, ease.out),
      },
    });
    fx.shape(ring, {
      name: 'ripples',
      space: 'ground',
      at: 0.98,
      dur: 0.92,
      pos: poolPos,
      size: [ripW * 0.92, ripH * 0.92],
      color: 'primary',
      color2: 'accent',
      alpha: keys([0, 0], [0.12, 0.78], [0.68, 0.34], [0.96, 0]),
      glow: 0.68,
      p: {
        radius: ramp(0.16 / ROOM, 0.86 / ROOM, ease.outCubic),
        width: ramp(0.065 / ROOM, 0.015 / ROOM, ease.out),
      },
    });

    // 3. Curved parabolic ribbon of golden liquid sunlight leaving the lip and thinning to drops.
    fx.shape(sunlightPour, {
      name: 'stream',
      at: 0.24,
      dur: 1.56,
      pos: streamPos,
      size: [streamHalfW, streamHalfH],
      color: hot('stream'),
      color2: 'primary',
      color3: 'accent',
      alpha: keys([0, 0], [0.05, 0.98], [0.82, 0.94], [0.97, 0]),
      glow: 0.86,
      p: {
        head: keys([0, 0.04], [0.14, 1], [1, 1]),
        tail: keys([0, 0], [0.66, 0], [0.96, 1], [1, 1]),
        width: (u) => width * keys([0, 0.74], [0.14, 1], [0.64, 1], [0.88, 0.45], [0.98, 0.25])(u),
        flow: (u) => u * 4.6 * rate,
        bend: 0.75 + 0.25 * rate,
      },
    });

    // 4. Squat glazed clay jug tipping forward, pouring, and coming gracefully upright again.
    const jugTiltCurve = (u: number) => {
      if (u < 0.14) return -tilt * ease.inOut(u / 0.14);
      if (u < 0.62) return -tilt - 0.035 * Math.sin(((u - 0.14) / 0.48) * Math.PI);
      if (u < 0.84) return -tilt * (1 - ease.inOut((u - 0.62) / 0.22));
      return 0;
    };
    const jugPopCurve = keys([0, 0.62], [0.08, 1], [0.82, 1], [0.92, 0]);
    fx.shape(clayJug, {
      name: 'jug',
      at: 0,
      dur: 2.08,
      pos: jugPos,
      size: [(u) => jugHalf * jugPopCurve(u), (u) => jugHalf * jugPopCurve(u)],
      rot: jugTiltCurve,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: keys([0, 0], [0.06, 1], [0.83, 1], [0.93, 0]),
      glow: 0.34,
      p: {
        brim: keys([0, 0.65], [0.22, 1.1], [0.64, 1.05], [0.86, 0.35], [1, 0.15]),
        sheen: 0.85 + 0.25 * rate,
      },
    });

    // 5. Splashing droplets leaping from the landing pool + final slow beads dropping off the lip.
    if (dropCount > 0) {
      const splashN = Math.max(2, Math.round(dropCount * 0.72));
      const dripN = Math.max(1, dropCount - splashN);

      fx.sprites({
        name: 'drops',
        at: 0.36,
        dur: 1.5,
        sprite: 'shard',
        count: splashN,
        emit: 0.92,
        life: [0.34, 0.54],
        from: { shape: 'disc', r: 0.14 * poolScale, at: poolPos },
        dir: Math.PI * 0.5,
        spread: 1.55,
        speed: [0.9 + 0.45 * rate, 1.7 + 0.65 * rate],
        gravity: 8.6,
        drag: 1.15,
        size: [0.048 * (0.75 + 0.25 * width), 0.095 * (0.75 + 0.25 * width)],
        sizeOver: fade(0.08, 0.35),
        rot: 'velocity',
        aspect: [1.3, 2.2],
        color: [hot('drops'), 'primary', 'accent'],
        alpha: 0.94,
        alphaOver: fade(0.08, 0.35),
        glow: 0.75,
      });

      fx.sprites({
        name: 'drops',
        at: 1.24,
        dur: 0.84,
        sprite: 'mote',
        count: dripN,
        emit: 0.32,
        life: [0.32, 0.48],
        from: { shape: 'disc', r: 0.05, at: [lipX, lipY] },
        dir: -Math.PI * 0.38,
        spread: 0.32,
        speed: [0.45, 0.95],
        gravity: 9.2,
        drag: 0.6,
        size: [0.055, 0.095],
        sizeOver: fall(0.22),
        color: [hot('drops'), 'accent', 'primary'],
        alpha: 0.95,
        alphaOver: fall(0.22),
        glow: 0.85,
      });
    }

    // 6. Warm sunlit mist motes lifting gently above the glowing pool.
    if (moteCount > 0) {
      fx.sprites({
        name: 'motes',
        at: 0.38,
        dur: 1.68,
        sprite: 'mote',
        count: moteCount,
        emit: 0.88,
        life: [0.45, 0.76],
        from: { shape: 'disc', r: 0.44 * poolScale, at: poolPos },
        dir: Math.PI * 0.5,
        spread: 0.9,
        speed: [0.32, 0.78],
        gravity: -1.15,
        drag: 1.5,
        wobble: { amp: 0.08, freq: 4.5 },
        size: [0.042, 0.088],
        sizeOver: fade(0.14, 0.42),
        color: [hot('motes'), 'accent', 'primary'],
        alpha: 0.88,
        alphaOver: fade(0.14, 0.42),
        glow: 0.88,
      });
    }

    // 7. Warm sunlit glow over the splash pool.
    fx.light({
      name: 'light',
      at: 0.14,
      dur: 1.98,
      pos: poolPos,
      radius: 1.55 * poolScale,
      color: 'accent',
      intensity: (u) => keys([0, 0], [0.16, 0.58], [0.68, 0.52], [0.96, 0])(u) * fx.intensity,
    });

    // Audio & subtle pour splash feel.
    fx.sound('whoosh', { at: 0.16, volume: 0.34, pitch: 0.82 + 0.16 * rate });
    fx.sound('sparkle', { at: 0.36, volume: 0.42, pitch: 0.88 + 0.12 * rate });
    fx.sound('pop', { at: 1.38, volume: 0.26, pitch: 1.08 });
    fx.feel({ shake: 0.08 * fx.intensity });
  },
  reduced(fx) {
    const rate = fx.p.pourRate;
    const width = fx.p.streamWidth;
    const tilt = fx.p.jugTilt;
    const jugScale = fx.p.jugSize;
    const poolScale = fx.p.poolReach;
    const fallSpan = fx.p.fallSpan;

    const own = (part: string) => fx.recoloured(part, true);
    const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

    const jugPos: [number, number] = [-0.56, 0.54 * fallSpan];
    const jugHalf = 0.72 * jugScale;
    const cosT = Math.cos(-tilt);
    const sinT = Math.sin(-tilt);
    const lipX = jugPos[0] + (0.33 * cosT - 0.46 * sinT) * jugHalf;
    const lipY = jugPos[1] + (0.33 * sinT + 0.46 * cosT) * jugHalf;
    const poolX = lipX + 0.56 * (0.72 + 0.28 * rate);
    const poolY = -0.76 * fallSpan;
    const poolPos: [number, number] = [poolX, poolY];

    const streamHalfW = Math.max(0.46, (poolX - lipX) / 1.06);
    const streamHalfH = Math.max(0.56, (lipY - poolY) / 1.46);
    const streamPos: [number, number] = [
      lipX + 0.54 * streamHalfW,
      lipY - 0.72 * streamHalfH,
    ];

    const poolW = 1.15 * poolScale;
    const poolH = 0.5 * poolScale;
    fx.shape(sunPool, {
      name: 'pool',
      space: 'ground',
      at: 0.32,
      dur: 1.78,
      pos: poolPos,
      size: [
        (u) => poolW * keys([0, 0.2], [0.18, 1], [0.76, 1], [0.96, 0])(u),
        (u) => poolH * keys([0, 0.2], [0.18, 1], [0.76, 1], [0.96, 0])(u),
      ],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: keys([0, 0], [0.1, 0.92], [0.78, 0.86], [0.96, 0]),
      glow: 0.42,
      p: {
        fill: keys([0, 0.2], [0.2, 1], [0.76, 0.92], [0.96, 0.05]),
        flow: (u) => u * 1.4 * rate,
        splash: keys([0, 0.3], [0.2, 0.8], [0.72, 0.6], [1, 0]),
      },
    });

    fx.shape(ring, {
      name: 'ripples',
      space: 'ground',
      at: 0.36,
      dur: 1.1,
      pos: poolPos,
      size: [0.92 * poolScale * ROOM, 0.42 * poolScale * ROOM],
      color: 'accent',
      color2: hot('ripples'),
      alpha: keys([0, 0], [0.15, 0.65], [0.75, 0.3], [0.96, 0]),
      glow: 0.5,
      p: {
        radius: ramp(0.24 / ROOM, 0.86 / ROOM, ease.out),
        width: 0.045 / ROOM,
      },
    });

    fx.shape(sunlightPour, {
      name: 'stream',
      at: 0.16,
      dur: 1.66,
      pos: streamPos,
      size: [streamHalfW, streamHalfH],
      color: hot('stream'),
      color2: 'primary',
      color3: 'accent',
      alpha: keys([0, 0], [0.08, 0.94], [0.8, 0.88], [0.96, 0]),
      glow: 0.62,
      p: {
        head: keys([0, 0.05], [0.16, 1], [1, 1]),
        tail: keys([0, 0], [0.68, 0], [0.96, 1], [1, 1]),
        width: (u) => width * keys([0, 0.75], [0.16, 1], [0.66, 1], [0.92, 0.35], [1, 0.25])(u),
        flow: (u) => u * 1.5 * rate,
        bend: 0.75 + 0.25 * rate,
      },
    });

    const jugPopCurve = keys([0, 0.62], [0.08, 1], [0.82, 1], [0.92, 0]);
    fx.shape(clayJug, {
      name: 'jug',
      at: 0,
      dur: 2.08,
      pos: jugPos,
      size: [(u) => jugHalf * jugPopCurve(u), (u) => jugHalf * jugPopCurve(u)],
      rot: -tilt * 0.85,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: keys([0, 0], [0.06, 1], [0.83, 1], [0.93, 0]),
      glow: 0.24,
      p: { brim: 0.9, sheen: 0.9 },
    });

    if (fx.p.drops > 0) {
      fx.sprites({
        name: 'drops',
        at: 0.38,
        dur: 1.4,
        sprite: 'mote',
        count: Math.max(2, Math.round(fx.p.drops * 0.32 * fx.intensity)),
        emit: 0.75,
        life: [0.35, 0.55],
        from: { shape: 'disc', r: 0.14 * poolScale, at: poolPos },
        dir: Math.PI * 0.5,
        spread: 1.1,
        speed: [0.55, 1.05],
        gravity: 6.4,
        drag: 1.3,
        size: [0.045, 0.082],
        sizeOver: fade(0.1, 0.38),
        color: [hot('drops'), 'primary', 'accent'],
        alpha: 0.86,
        alphaOver: fade(0.1, 0.38),
        glow: 0.55,
      });
    }

    if (fx.p.sunMotes > 0) {
      fx.sprites({
        name: 'motes',
        at: 0.4,
        dur: 1.6,
        sprite: 'mote',
        count: Math.max(2, Math.round(fx.p.sunMotes * 0.35 * fx.intensity)),
        emit: 0.8,
        life: [0.45, 0.7],
        from: { shape: 'disc', r: 0.4 * poolScale, at: poolPos },
        dir: Math.PI * 0.5,
        spread: 0.7,
        speed: [0.24, 0.52],
        gravity: -0.9,
        drag: 1.6,
        size: [0.04, 0.075],
        sizeOver: fade(0.16, 0.42),
        color: [hot('motes'), 'accent', 'primary'],
        alpha: 0.8,
        alphaOver: fade(0.16, 0.42),
        glow: 0.6,
      });
    }

    fx.light({
      name: 'light',
      at: 0.16,
      dur: 1.94,
      pos: poolPos,
      radius: 1.4 * poolScale,
      color: 'accent',
      intensity: (u) => keys([0, 0], [0.2, 0.42], [0.7, 0.38], [0.96, 0])(u) * fx.intensity,
    });

    fx.sound('whoosh', { at: 0.16, volume: 0.24, pitch: 0.85 });
    fx.sound('sparkle', { at: 0.36, volume: 0.3, pitch: 0.92 });
    fx.sound('pop', { at: 1.38, volume: 0.2, pitch: 1.05 });
  },
});
