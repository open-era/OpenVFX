import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { shipCast } from '../../shapes/ship-shadow-dock.ts';

type Control = 'length' | 'beam' | 'boards' | 'softness' | 'shade' | 'sway' | 'drift' | 'lightAngle' | 'rigging';

const SCALE = 0.62;
const MARGIN = 1.35;
const bollard = {
  kind: 'lathe' as const,
  profile: [[0.32, 0], [0.30, 0.18], [0.24, 0.42], [0.32, 0.58], [0.37, 0.66], [0.33, 0.78]] as [number, number][],
  segments: 14,
};

function cast(fx: Fx<Control>, calm: boolean): void {
  const { length, beam, boards, softness, shade, sway, drift, lightAngle, rigging } = fx.p as Record<Control, number>;
  const L = length * Math.sqrt(fx.intensity);
  const SX = L * MARGIN;
  const SY = L * beam * MARGIN;
  const reach = 0.66 * SX + drift + softness;
  const pier = Math.max(L * 1.06, reach + 0.06) / 0.88;
  const phase = fx.rand.angle();
  const bearing = fx.rand.range(-0.05, 0.05);
  const motion = calm ? 0 : 1;
  const light = fx.look.backdrop === 'light';
  const soft = fx.look.edge > 0.2;
  const rock = (u: number) => motion * sway * Math.sin(TAU * u + phase);
  const pull = (u: number) => motion * drift * (0.5 + 0.5 * Math.sin(TAU * u + phase + 0.9));
  const angle = (u: number) => lightAngle + bearing + rock(u);
  const swayUv = (u: number) => pull(u) / SX;
  // The mooring post stands fixed on the pier while the ship tugs at its line.
  const bx = L * 0.76;
  const by = -L * 0.42;
  const anchor = (u: number) => {
    const ux = bx / SX - swayUv(u);
    const uy = by / SY;
    const a = angle(u);
    const c = Math.cos(a), s = Math.sin(a);
    return { x: (c * ux + s * uy) / SCALE, y: (-s * ux + c * uy) / SCALE };
  };
  const softened = softness / SX;
  const anchored = fx.partOff('bollard') ? 0 : 1;
  // The boards and shadow wipe away leftward, then the empty quads collapse shut.
  const close = {
    p: { open: keys([0, 1], [0.85, -1.05], [1, -1.05]) },
    size: keys([0, 1], [0.86, 1], [0.96, 0], [1, 0]),
  };
  const postClose = { size: keys([0, 1], [0.85, 0], [1, 0]) };
  const rows = Math.round(boards);

  // The receiving pier lies on the floor in ground space.
  fx.shape(shipCast, {
    name: 'pier', space: 'ground', size: [pier, pier], glow: 0, close,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { pass: 0, boards: rows, softness: softened },
  });

  // Penumbra, umbra and rigging: soft cast shadow parts on the same receiving floor.
  const passes = [
    { name: 'penumbra', pass: 1, k: 1.7 - 0.65 * shade },
    { name: 'shadow', pass: 2, k: 1.05 - 0.6 * shade },
    { name: 'rigging', pass: 3, k: 0.98 - 0.55 * shade },
  ] as const;
  for (const { name, pass, k } of passes) {
    const styled = fx.recoloured(name);
    const tone = styled ? 1 : (light ? 0.46 : soft ? 0.67 : 0.54) * k;
    const chroma = styled ? 1 : soft ? 0.61 : 0.27;
    fx.shape(shipCast, {
      name, space: 'ground', size: [SX, SY], glow: 0, close,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        pass, angle, drift: swayUv, boards: rows, softness: softened, tone, chroma,
        gauge: rigging, wave: calm ? 0.2 : (u: number) => Math.sin(TAU * u + phase),
        ropeX: (u: number) => anchor(u).x, ropeY: (u: number) => anchor(u).y, anchored,
      },
    });
  }

  if (!fx.partOff('bollard')) {
    fx.mesh({
      name: 'bollard', geometry: bollard, size: 0.86 * (L / 3), pos: [bx, by, 0], close: postClose,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.06, fallback: 'none',
    });
  }
  fx.sound('water', { loop: true, pitch: 0.55, volume: 0.065 });
}

export default defineEffect({
  id: 'shadow.ship-shadow-over-dock',
  title: 'Ship shadow over dock',
  category: 'shadow',
  kind: 'shadow',
  objects: ['pier', 'bollard'],
  use: 'Place on a sunlit pier beside a moored ship so its soft silhouette and rigging bob gently across the boards.',
  find: {
    en: ['soft ship shadow over dock', 'moored ship silhouette on pier', 'ship shadow across dock planks', 'harbor shadow on wooden pier'],
    zh: ['码头上柔和的船影', '停泊船只投在栈桥上的影子', '船影落在码头木板上', '泊船剪影'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 4,
  release: 1.3,
  extent: 3.5,
  extentMax: 4.4,
  params: {
    length: { default: 3, min: 1.9, max: 3.8, about: 'Half-width of the pier and the reach of the shadow in units.' },
    beam: { default: 0.56, min: 0.38, max: 0.78, about: 'Height of the ship silhouette relative to its length.' },
    boards: { default: 6, min: 3, max: 9, about: 'Number of pier planks across the depth.' },
    softness: { default: 0.55, min: 0.12, max: 0.64, about: 'Width of the soft penumbra around the shadow in units.' },
    shade: { default: 0.78, min: 0.46, max: 0.92, about: 'Darkness of the shadow core.' },
    sway: { default: 0.065, min: 0, max: 0.12, about: 'Rocking angle of the moored ship in radians, 0 for a still hull.' },
    drift: { default: 0.12, min: 0, max: 0.15, about: 'Sideways slide of the shadow as the ship tugs at her line, 0 for none.' },
    lightAngle: { default: -0.34, min: -0.56, max: 0.56, about: 'Direction of the cast shadow across the pier in radians.' },
    rigging: { default: 0.032, min: 0.02, max: 0.055, about: 'Thickness of the rigging, pennant and bow line shadows.' },
  },
  variants: {
    lowSun: {
      about: 'A long deep shadow reaches far across the pier under a low amber sun.',
      colors: ['#ffb15e', '#b56235', '#ffe0a8'], speed: 0.62,
      params: { length: 3.6, beam: 0.66, softness: 0.3, shade: 0.9, lightAngle: -0.5, sway: 0.04, drift: 0.1, rigging: 0.042 },
    },
    harbourFog: {
      about: 'A pale, very soft silhouette barely darkens fog-washed boards.',
      colors: ['#93aec4', '#7189a3', '#c6dcec'], speed: 0.8,
      params: { softness: 0.64, shade: 0.46, sway: 0.02, drift: 0.05 },
    },
    breezySwell: {
      about: 'The moored ship rocks and tugs at her line in a brisk swell.',
      speed: 1.7,
      params: { sway: 0.12, drift: 0.15, softness: 0.58, rigging: 0.048, boards: 4 },
    },
    skiff: {
      about: 'A small short skiff casts a tight shadow close to the bollard.',
      params: { length: 2, beam: 0.42, boards: 8, softness: 0.12, drift: 0.05, rigging: 0.022 },
    },
    bareShadow: {
      about: 'Only the soft ship shadow and its rigging, for a game that draws its own pier.',
      colors: ['#5b6b8c', '#3d4a66', '#93a4c4'],
      parts: { pier: { off: true }, bollard: { off: true } },
      params: { softness: 0.58, shade: 0.85 },
    },
  },
  build: fx => cast(fx, false),
  reduced: fx => cast(fx, true),
});
