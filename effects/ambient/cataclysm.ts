import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dustShell } from '../../shapes/ambient-cataclysm.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Param = 'coreMass' | 'flashRadius' | 'shellSpeed' | 'shellWidth' | 'ragged' | 'dust' | 'filaments' | 'nebula';

/** Seconds the core takes to give way. At the end of them it bounces and everything is thrown outward. */
const COLLAPSE = 0.7;
/** The shell's ring is drawn at this share of its quad, so its ragged edge, its width and its glow never meet the quad's edge. */
const SHELL_ROOM = 0.72;

/**
 * The iron-core collapse of a massive star. Dust and gas fall in, the core shrinks to a point and gives way, and the
 * bounce throws a glowing shell outward that lights every filament of dust it crosses. `calm` is the reduced-motion
 * version: the same fall and the same shell, without the star burst of the flash, the thrown filaments or the camera.
 */
function collapse(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const { coreMass: C, flashRadius: F, shellSpeed, shellWidth: width, ragged, dust, filaments, nebula } = fx.p as Record<Param, number>;
  // How far the shell's front reaches, in units, and the half-size of the quad that holds it.
  const reach = 2.8 * shellSpeed;
  const Q = reach / SHELL_ROOM;
  const pix = fx.look.theme.pixel > 0;
  const flat = fx.look.solid > 0;
  // Dust and gas are large; the theme's chunk enlarges every particle so small marks read, which would make them
  // swallow the shell. Keep part of it.
  const K = 1 / Math.sqrt(fx.look.chunk);
  const shellTime = calm ? 1.4 : 1.0;

  // ---- the fall: the outer layers of the star rush inward

  // A shell of the star's outer layers, caving in on the core: it thickens and brightens as it shrinks.
  fx.shape(ring, {
    name: 'shell', dur: COLLAPSE, size: 2.6 * C, color: 'accent', color2: 'primary',
    pos: [0, 0, 0], facing: [0, 0.35, 1],
    alpha: keys([0, 0], [0.25, 0.7], [0.9, 1], [1, 0]), glow: 0.8,
    p: { radius: ramp(0.95, 0.08, ease.in), width: ramp(0.04, 0.2, ease.in), bloom: 0.8 },
  });

  // Dust and gas drawn in from all round, swirling a little as the pull tightens.
  if (dust >= 1) {
    fx.sprites({
      name: 'dust', sprite: 'mote', count: dust * n, emit: COLLAPSE * 0.45, life: [0.5, 0.62],
      depthOffset: p => (p.r[3] - 0.5) * 1.25 * Math.hypot(p.x, p.y) - 0.35 * p.y,
      from: { shape: 'ring', r: 2.6 * C }, speed: 0, orbit: [0.6, 1.4], pull: { to: [0, 0], over: ease.in },
      size: [0.07, 0.13], sizeOver: ramp(1, 0.2, ease.in), alphaOver: pix ? undefined : fade(0.15, 0.2),
      color: ['secondary', 'accent', 'primary', 'core'], glow: 0.9,
    });
  }

  // The core: a hot sphere crushed to a point, brightening as it goes.
  fx.shape(disc, {
    name: 'core', dur: COLLAPSE, size: ramp(0.95 * C, 0.14 * C, ease.in), color: 'core', color2: 'accent', glow: 1,
    alpha: keys([0, 0.5], [0.8, 1], [1, 1]), p: { radius: 0.55, bloom: 0.6 },
  });
  if (fx.look.edge > 0.2) {
    fx.shape(glow, {
      name: 'core', dur: COLLAPSE, size: ramp(1.2 * C, 0.5 * C, ease.in), color: 'primary', color2: 'core', glow: 1,
      alpha: keys([0, 0], [0.5, 0.35], [1, 0.8]), p: { power: 1.8 },
    });
  }

  // ---- the bounce: one hard flash, then a shell thrown outward

  // The flash: a hot point that blooms for a few frames, then a ring of spikes where the core was.
  fx.shape(glow, {
    name: 'flash', at: COLLAPSE, dur: calm ? 0.5 : 0.3, size: ramp(0.8 * F, 3 * F, ease.outExpo), color: 'core', color2: 'accent',
    alpha: calm ? keys([0, 0], [0.25, 0.6], [1, 0]) : fall(0.3, ease.out), glow: 1, p: { power: 1.5 },
  });
  if (!calm) {
    fx.shape(burst, {
      name: 'flash', at: COLLAPSE, dur: 0.16, size: ramp(1.3 * F, 2.4 * F, ease.outExpo), rot: fx.rand.angle(), color: 'primary', color2: 'core',
      alpha: fall(0.4), glow: 0.9, p: { spikes: 12, sharp: 1.8, inner: ramp(0.35, 0.1), jitter: 0.55 },
    });
  }

  // The shell: a ragged front racing out, hot on its inner edge, with a wake of lit dust behind it in soft light.
  // The two fronts split along the tilted star axis as the ejecta expand.
  const advance = (u: number) => reach * ease.outCubic(u);
  const thin = Math.max(0.03 * width, pix ? 0.1 / (SHELL_ROOM * reach) : 0);
  fx.shape(dustShell, {
    name: 'shell', at: COLLAPSE, dur: shellTime, size: Q, color: 'core', color2: 'primary', color3: 'secondary',
    pos: u => [0, 0, 0.14 * advance(u)], facing: [0, 0.35, 1],
    alpha: calm ? keys([0, 0], [0.12, 1], [1, 0]) : keys([0, 1], [0.55, 0.9], [1, 0]), glow: 1,
    p: {
      radius: ramp(0.08, SHELL_ROOM, ease.outCubic), width: ramp((flat ? 0.17 : 0.1) * width * Math.sqrt(fx.look.chunk), flat ? 1.8 * thin : thin, ease.out), wake: 1.4,
      fray: ragged, lobes: 4,
    },
  });
  // A second, broader front that trails the first: the cooler gas the bounce shoves along.
  fx.shape(ring, {
    name: 'shell', at: COLLAPSE + 0.05, dur: shellTime, size: Q, color: 'secondary', color2: 'accent',
    pos: u => [0, 0, -0.32 * advance(u)], facing: [0, -0.16, 1],
    alpha: calm ? keys([0, 0], [0.2, 0.6], [1, 0]) : fall(0.2, ease.out), glow: 0.6,
    p: { radius: ramp(0.04, SHELL_ROOM * 0.9, ease.outCubic), width: ramp(0.16 * width * Math.sqrt(fx.look.chunk), 0.04, ease.out), bloom: 0.6 },
  });

  // Filaments of dust in the shell's path, each streaking outward as the front reaches it and fading behind it.
  if (!calm && filaments >= 1) {
    fx.sprites({
      name: 'filaments', sprite: 'spark', at: COLLAPSE + 0.03, count: filaments * n, emit: 0.06, life: [0.7, 1],
      depthOffset: p => (p.r[3] - 0.5) * 1.3 * Math.hypot(p.x, p.y) - 0.35 * p.y,
      from: { shape: 'disc', r: 0.15 }, speed: [1.2 * reach, 2.4 * reach], drag: 2.2, rot: 'radial',
      size: [0.04, 0.08], aspect: [5, 11], sizeOver: keys([0, 0.4], [0.2, 1], [0.7, 0.8], [1, 0]),
      alphaOver: pix ? undefined : keys([0, 0.3], [0.25, 1], [0.7, 0.7], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary', 'secondary'], glow: 1,
    });
  }

  // What the star leaves behind: a bright remnant at the middle that cools away.
  fx.shape(disc, {
    name: 'core', at: COLLAPSE, dur: 0.7, size: ramp(0.4 * C, 0.14 * C, ease.out), color: 'core', color2: 'accent', glow: 1,
    alpha: fall(0.45), p: { radius: 0.55, bloom: 0.6 },
  });

  // The nebula: puffs of gas the blast heated, drifting out behind the front and cooling away.
  if (nebula >= 1) {
    fx.sprites({
      name: 'nebula', sprite: 'puff', at: COLLAPSE + 0.1, count: nebula * n, emit: 0.25, life: [0.7, 1],
      depthOffset: p => (p.r[3] - 0.5) * reach * (0.3 + 0.85 * ease.out(p.u)),
      from: { shape: 'disc', r: 0.15 * reach }, speed: [0.45 * reach, 0.95 * reach], drag: 1.6,
      size: [0.14 * reach * K, 0.24 * reach * K], sizeOver: ramp(0.6, 1.4), rot: [0, 6.28], spin: [-0.5, 0.5],
      alpha: 0.7, alphaOver: bump(0.3), color: ['secondary', 'accent', 'primary', 'secondary'], glow: flat ? 0.3 : 0.5,
    });
  }

  fx.light({
    name: 'light', dur: COLLAPSE, color: 'accent', radius: 4 * C + 1, intensity: keys([0, 0.2], [1, 1.6]),
  });
  fx.light({
    name: 'light', at: COLLAPSE, dur: 1.1, color: 'primary', radius: 2.6 * reach,
    intensity: calm ? keys([0, 0], [0.2, 1.4], [1, 0]) : keys([0, 3], [0.15, 2], [1, 0]),
  });
  fx.sound('charge', { volume: 0.7 });
  fx.sound('explosion', { at: COLLAPSE });
  fx.feel(calm ? { at: COLLAPSE, hitstop: 40 } : { at: COLLAPSE, shake: 0.55, hitstop: 50, zoom: 0.04 });
}

export default defineEffect({
  id: 'ambient.cataclysm',
  title: 'Core collapse',
  kind: 'rings',
  category: 'ambient',
  objects: [],
  use: 'A star dies or a world is torn open: a boss with a sun for a heart, a cutscene supernova, a last-wave super weapon. Play it at the centre of the thing that gives way.',
  find: {
    en: ['supernova', 'core collapse', 'star explosion', 'stellar death', 'cosmic blast', 'implosion', 'shockwave shell', 'cataclysm', 'big bang', 'nova'],
    zh: ['超新星', '核心坍缩', '恒星爆炸', '内爆', '宇宙大爆炸', '星云冲击波'],
  },
  events: ['explode.large', 'death.boss'],
  timing: 'once',
  duration: 2,
  extent: 4,
  // At shellSpeed 1.8 the shell's quad is 7 units across its half-size; the flash and the infall at coreMass 1.8 stay inside it.
  extentMax: 7.1,
  source: 'cataclysm/iron-core-collapse',
  elemental: true,
  params: {
    coreMass: { default: 1, min: 0.6, max: 1.8, about: 'Mass of the dying core: the size of the infalling shell, the dust it draws in and the hot sphere it crushes.' },
    flashRadius: { default: 1, min: 0.5, max: 2, about: 'How far the white flash of the bounce blooms and how long its spikes are.' },
    shellSpeed: { default: 1, min: 0.6, max: 1.8, about: 'How fast the shell is thrown out, so how far it reaches in its second: 1 reaches about three units.' },
    shellWidth: { default: 1, min: 0.5, max: 2, about: 'Width of the shell\'s glowing front and of the broader gas front behind it.' },
    ragged: { default: 0.3, min: 0, max: 0.5, about: 'How ragged the shell\'s edge is: 0 a smooth ring, 0.5 a torn and lobed front.' },
    dust: { default: 26, min: 0, max: 60, about: 'How much dust and gas is drawn in as the core gives way; 0 for none.' },
    filaments: { default: 36, min: 8, max: 90, about: 'How many filaments of dust the bounce lights as the shell crosses them.' },
    nebula: { default: 16, min: 0, max: 28, about: 'How many puffs of heated gas hang behind the shell and cool away; 0 for none.' },
  },
  variants: {
    nova: {
      about: 'A blue-white nova: a hotter, faster shell and a wide flash with a crowd of thin filaments.',
      colors: ['#8fc4ff', '#3d5bff', '#d6f1ff', '#ffffff'], params: { shellSpeed: 1.5, flashRadius: 1.6, filaments: 70, nebula: 6 },
    },
    ember: {
      about: 'A red giant dying: a slow, ragged shell of orange fire and a thick cloud of cooling gas.',
      colors: ['#ff6b2c', '#a3200d', '#ffc56e', '#fff0cc'], params: { shellSpeed: 0.8, ragged: 0.5, nebula: 26, shellWidth: 1.6 },
    },
    mini: {
      about: 'A small collapse for a minor boss or a toy sun: a tight core, a short shell and few filaments.',
      scale: 0.6, params: { dust: 10, filaments: 16, nebula: 5 },
    },
    slow: {
      about: 'The collapse in slow motion, for a cutscene: every phase held longer.',
      speed: 0.5,
    },
    void: {
      about: 'A violet void: a dark-hearted collapse with no gas cloud, a thin ragged shell and long filaments.',
      colors: ['#b56bff', '#4f1dcc', '#7dfcff', '#f2e6ff'], params: { shellWidth: 0.6, ragged: 0.5, filaments: 60, coreMass: 1.4 },
      parts: { nebula: { off: true } },
    },
    inwardFlare: {
      about: 'A hollow cosmic shell caving inward and breaking apart in a blinding starlight flare with torn astral walls.',
      colors: ['#4fd2ff', '#2a2485', '#e08aff', '#fffaf0'],
      params: { coreMass: 1.5, flashRadius: 1.75, shellSpeed: 0.85, shellWidth: 1.35, ragged: 0.5, dust: 55, filaments: 65, nebula: 0 },
      parts: {
        core: { off: true },
        nebula: { off: true },
        flash: { colors: ['#fff0b8', '#78c8ff', '#ffe29a', '#ffffff'], speed: 0.45 },
      },
    },
  },
  build(fx) {
    collapse(fx, false);
  },
  reduced(fx) {
    collapse(fx, true);
  },
});
