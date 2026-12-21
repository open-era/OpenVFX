import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { diatomGlint, diatomValve } from '../../shapes/diatom.ts';

type Param = 'radius' | 'sectors' | 'striae' | 'rings' | 'turn' | 'shimmer' | 'pore' | 'motes' | 'spread';

/** Shared by the normal and reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, sectors, striae, rings, turn, shimmer, pore, motes, spread } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  // The valve pattern reaches about 0.93 of its quad's half-size; pad the quad so the disc matches `radius`.
  const size = radius * 1.05;
  const spin = turn * (calm ? 0.14 : 1);
  const twinkle = shimmer * (calm ? 0.45 : 1);
  const lattice = { sectors, striae, rings, turn: spin, shimmer: twinkle, pore };
  const shut = (u: number): number => 1 - Math.min(1, u * 1.35) ** 3;
  const close = { size: shut, alpha: (u: number) => 1 - u };

  // The raised central boss of the frustule: a low 3D dome standing on the plate.
  fx.mesh({
    name: 'hub',
    geometry: 'dome',
    size: 0.22 * radius,
    count: 1,
    radius: 0,
    pos: [0, 0, 0],
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.7,
    emissive: 0.3,
    close: { size: shut },
    fallback: 'none',
  });

  // The turning perforated valve itself, lying on the ground plane.
  fx.shape(diatomValve, {
    name: 'valve',
    space: 'ground',
    size,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.06,
    close,
    p: lattice,
  });

  // The shimmer: light glints in the pores, riding the same lattice and turn, mostly hot core light.
  fx.shape(diatomGlint, {
    name: 'glints',
    space: 'ground',
    size,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.6,
    close,
    p: lattice,
  });

  // Motes of caught light floating just above the pores and circling with the turn.
  fx.field({
    name: 'motes',
    sprite: 'mote',
    space: 'ground',
    rate: motes * fx.intensity,
    life: [0.5, 1.0],
    from3d: { shape: 'box', w: 2 * radius * spread, h: 2 * radius * spread, d: 0.14, at: [0, 0, 0.16] },
    orbit: spin,
    size: [0.028 * k, 0.062 * k],
    sizeOver: (u: number) => 0.7 + 0.3 * Math.sin(Math.PI * u),
    alphaOver: (u: number) => Math.sin(Math.PI * u) ** 0.7,
    color: ['core', 'primary', 'accent'],
    glow: 0.75,
    close: { size: shut },
  });

  fx.sound('shimmer', { loop: true, volume: 0.45 });
  fx.sound('chime', { when: 'stop', volume: 0.5 });
}

export default defineEffect({
  id: 'light.turning-diatom-shimmer',
  category: 'light',
  title: 'Turning diatom shimmer',
  timing: 'sustained',
  duration: 2,
  release: 0.6,
  attack: 0.18,
  extent: 1.5,
  extentMax: 2.1,
  use: 'Play as a glowing floor centrepiece or magic sigil: a finely perforated diatom valve turning in place while light shimmers across its pores.',
  kind: 'orbit',
  objects: [],
  events: ['ambient.fireflies', 'ambient.dust'],
  find: {
    en: ['turning diatom pattern shimmer', 'rotating diatom valve', 'perforated glass disc', 'pore pattern shimmer', 'kaleidoscope disc'],
    zh: ['旋转硅藻花纹微光', '旋转硅藻盘', '多孔圆盘微光'],
  },
  params: {
    radius: { default: 1.35, min: 0.75, max: 1.85, about: 'Radius of the diatom disc in units.' },
    sectors: { default: 12, min: 6, max: 24, about: 'Radial symmetry: the lobes and spokes around the disc.' },
    striae: { default: 24, min: 12, max: 44, about: 'Radial rows of pores running from the centre to the rim.' },
    rings: { default: 8, min: 4, max: 16, about: 'Concentric rings of pores.' },
    turn: { default: 0.85, min: 0.15, max: 2.4, about: 'Turn speed in radians per second.' },
    shimmer: { default: 3.4, min: 0.8, max: 7, about: 'How fast each pore twinkles as the light catches it.' },
    pore: { default: 0.62, min: 0.15, max: 1, about: 'Size of each pore inside its lattice cell.' },
    motes: { default: 16, min: 0, max: 60, about: 'Motes of caught light per second above the pores; 0 for none.' },
    spread: { default: 0.55, min: 0.25, max: 0.75, about: 'Half-width of the hovering mote cloud as a share of the disc.' },
  },
  variants: {
    mini: {
      about: 'A small handheld diatom charm turning quickly, for a HUD badge or pickup halo.',
      scale: 0.55,
      params: { radius: 0.8, turn: 1.5, motes: 8 },
    },
    slow: {
      about: 'A calm, stately turn with lazy twinkles, for a shrine or background motif.',
      params: { turn: 0.28, shimmer: 1.3, motes: 10 },
    },
    sunburst: {
      about: 'A dense golden disc with many fine rays and brisk twinkling, for a bright reveal.',
      colors: ['#fff1a8', '#ffae42', '#7a3a12'],
      params: { sectors: 20, striae: 40, rings: 12, shimmer: 5.2, pore: 0.8 },
    },
    grand: {
      about: 'A broad showpiece disc with a wide cloud of glints, for a centrepiece reveal.',
      scale: 1.2,
      params: { radius: 1.65, motes: 36, spread: 0.68, turn: 0.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
