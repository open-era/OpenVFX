import { defineEffect, ease, fall, keys, pulse } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { panelShell } from '../../shapes/ambient-panelshell.ts';

/** Seconds the shell takes to go up at the default assembly rate. */
const ASSEMBLY = 2.4;
/** One slow breath of the star and sweep of starlight. A whole number of seconds, so every stepped theme loops exactly. */
const PERIOD = 3;
const RELEASE = 0.6;
/** How far `fill` runs: the last panel of the last ring locks at 1.24 and needs half a unit more to settle. */
const FILL_END = 1.8;
const STAR_GROW = 0.5;

/** The shell closes up toward the star over the release, solid all the way. */
const closeIn = (e: number): number => 1 - ease.in(Math.min(1, e / 0.85));

export default defineEffect({
  id: 'ambient.megastructures',
  title: 'Panel lattice around a star',
  category: 'ambient',
  kind: 'growth',
  objects: ['shell', 'builder'],
  use: 'A star ringed by a growing shell of panels: a megastructure being built, a station sphere or a sci-fi map landmark. Play it at the star and stop it when the structure is gone.',
  find: {
    en: ['megastructure', 'dyson swarm', 'dyson sphere', 'panel lattice', 'solar shell', 'star shell', 'orbital panels', 'space station', 'terraforming', 'construction'],
    zh: ['巨型结构', '戴森球', '面板阵列', '恒星外壳', '太空建造', '轨道平台'],
  },
  events: ['objective', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ASSEMBLY,
  extent: 2.6,
  // Three rings of the widest, most widely spaced panels round the largest shell, with the star's light past them.
  extentMax: 5,
  params: {
    radius: { default: 1.6, min: 1, max: 2.4, about: 'Radius of the innermost ring of panels, in units.' },
    panels: { default: 18, min: 8, max: 32, about: 'Panels in the innermost ring; each ring outside has four more. Rounded to a whole number.' },
    rings: { default: 2, min: 1, max: 3, about: 'Rings of panels, one outside the other. Rounded to a whole number.' },
    spacing: { default: 0.65, min: 0.5, max: 0.9, about: 'Gap between one ring and the next, in units.' },
    assembly: { default: 1, min: 1, max: 3, about: 'How fast the shell goes up: 1 takes the full opening, 3 a third of it.' },
    dim: { default: 0.8, min: 0, max: 1, about: 'How dark the finished shell goes and how far its windows open: 0 leaves bright panels, 1 a dark perforated shell.' },
    flash: { default: 1, min: 0, max: 2, about: 'How brightly each panel flashes as it locks; 0 for none.' },
    starSize: { default: 1, min: 0.5, max: 1.6, about: 'Size of the star the shell is built round.' },
    starlight: { default: 9, min: 0, max: 24, about: 'Beams of light per second that run out from the star through the shell; 0 for none.' },
  },
  variants: {
    blueStar: {
      about: 'A hot blue star with a bright, barely dimmed shell and many fast beams of light.',
      colors: ['#7cc6ff', '#c8e6ff', '#3a6bff'], params: { dim: 0.25, starlight: 20, starSize: 1.3, flash: 1.6 },
    },
    scaffold: {
      about: 'A bare frame: a single ring of few panels that stays bright, with no starlight.',
      params: { rings: 1, panels: 10, dim: 0.1, starlight: 0, assembly: 1.6 },
    },
    swarm: {
      about: 'A dense swarm: three tight rings of many small panels that go up quickly.',
      params: { rings: 3, panels: 30, spacing: 0.5, assembly: 2.4, radius: 2, dim: 0.9 },
    },
    dusk: {
      about: 'A red dwarf at dusk: a small dim star behind a dark, fully perforated shell with slow starlight.',
      colors: ['#ff7a3c', '#ffb878', '#d83c2a'], params: { dim: 1, starSize: 0.7, starlight: 4, flash: 0.5 },
    },
    crystalRing: {
      about: 'A pale winter sun encircled by a luminous icy crystal ring with a soft travelling glint.',
      colors: ['#ffe8a3', '#9ce4ff', '#6ed2ff'],
      glow: 1.35,
      params: { rings: 1, panels: 8, radius: 1.65, dim: 0, assembly: 3, flash: 0.5, starSize: 1.15, starlight: 0 },
      parts: {
        builder: { off: true },
        shell: { saturation: 1.2 },
      },
    },
    fleetRings: {
      about: 'A faint ember star ringed by three dense formations of small bright craft, with no starlight beams.',
      colors: ['#7a321c', '#8fe6ff', '#3a7bff', '#ffffff'],
      params: { radius: 1.2, panels: 12, rings: 3, spacing: 0.5, assembly: 2.2, dim: 0, flash: 0.8, starSize: 0.5, starlight: 0 },
      parts: {
        star: { colors: ['#5c2414', '#b5562c'], size: 0.8 },
        builder: { size: 1.1 },
      },
    },
  },
  build(fx) {
    const R = fx.p.radius;
    const rings = Math.max(1, Math.round(fx.p.rings));
    const count = Math.round(fx.p.panels);
    const spacing = fx.p.spacing;
    const rate = fx.p.assembly;
    const n = fx.intensity;
    const S = 0.55 * fx.p.starSize;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    // The square that holds the shell reaches past its outer ring, so the glow and the panel corners are never cut.
    const outer = R + (rings - 1) * spacing;
    const Q = outer + 0.5;
    // Soft styles blur a thin panel into a faint smear, so there the panels are thicker.
    const thick = 0.2 + 0.06 * fx.look.edge;
    const shell = {
      radius: R / Q, spacing: spacing / Q, thick: thick / Q, count, rows: rings, gap: 0.14, hole: 0.8 - 0.25 * fx.look.edge, dark: 0.65 - 0.05 * fx.look.edge, flash: fx.p.flash,
    };
    const breathe = pulse(1);

    // How far the building has gone over the opening: a steady climb to FILL_END, as fast as `assembly` says.
    const fillAt = (u: number): number => FILL_END * Math.min(1, (u * ASSEMBLY * rate) / ASSEMBLY);

    // ---- the star

    // The star swells up first, then breathes.
    fx.shape(disc, {
      name: 'star', loop: false, dur: STAR_GROW, size: (u) => S * (0.3 + 0.7 * ease.outBack(u)), color: 'primary', color2: 'core', glow: 0.9,
      p: { radius: 0.8, hole: 0 },
    });
    fx.shape(disc, {
      name: 'star', at: STAR_GROW, size: (u) => S * (1 + 0.05 * breathe(u)), color: 'primary', color2: 'core', glow: 0.9,
      p: { radius: 0.8, hole: 0 }, close: { size: closeIn },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'star', loop: false, dur: STAR_GROW, size: (u) => 2.2 * S * ease.out(u), color: 'accent', color2: 'primary', glow: 1,
        alpha: (u) => 0.45 * ease.out(u), p: { power: 1.6 },
      });
      fx.shape(glow, {
        name: 'star', at: STAR_GROW, size: (u) => 2.2 * S * (1 + 0.06 * breathe(u)), color: 'accent', color2: 'primary', glow: 1,
        alpha: (u) => 0.45 + 0.1 * breathe(u), p: { power: 1.6 }, close: { size: closeIn },
      });
    }

    // ---- the shell: three crossed orbital rings go up panel by panel, then hold, dimmed, with a travelling glint

    const orbits = [
      { facing: 'upright' as const, alpha: 1 },
      { facing: 'floor' as const, alpha: 0.85 },
      { facing: [0.82, 0.26, 0.51] as [number, number, number], alpha: 0.85 },
    ];
    for (const { facing, alpha } of orbits) {
      fx.shape(panelShell, {
        name: 'shell', loop: false, dur: ASSEMBLY, size: Q, facing, alpha, color: 'secondary', color2: 'core', color3: 'accent', glow: 1,
        p: { ...shell, fill: fillAt, dim: fx.p.dim, sweep: -1 },
      });
      fx.shape(panelShell, {
        name: 'shell', at: ASSEMBLY, size: Q, facing, alpha, color: 'secondary', color2: 'core', color3: 'accent', glow: 1,
        p: { ...shell, fill: 3, dim: fx.p.dim, sweep: (u) => u }, close: { size: closeIn },
      });
    }

    // The builder: the bright point the panels unfold from, riding the innermost upright ring as it closes.
    fx.shape(disc, {
      name: 'builder', loop: false, dur: ASSEMBLY / rate, pos: (u) => {
        const a = 6.2831853 * Math.min(1, FILL_END * u);
        return [R * Math.cos(a), R * Math.sin(a), 0];
      },
      size: keys([0, 0.1], [0.05, 0.12], [0.5, 0.12], [0.55, 0], [1, 0]), color: 'core', color2: 'accent', glow: 1, p: { radius: 0.8, hole: 0 },
    });

    // ---- starlight running out through the perforated shell

    fx.sprites({
      name: 'starlight', sprite: 'spark', rate: fx.p.starlight * n, life: [0.7, 1], from: { shape: 'disc', r: 0.25 * S },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.25 * S } },
      speed: [R * 0.9, R * 1.35], drag: 0, size: [0.05, 0.1], sizeOver: fall(0.5), aspect: [2, 3.5],
      alphaOver: pix ? undefined : keys([0, 0], [0.15, 1], [0.8, 0.7], [1, 0]), color: ['core', 'primary', 'accent'], glow: 1,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    fx.light({
      name: 'light', color: 'primary', radius: 2.6 * outer + 1, intensity: (u) => 0.7 + 0.2 * breathe(u),
    });

    fx.sound('rise', { volume: 0.5 });
    fx.sound('sparkle', { when: 'stop', volume: 0.4 });
  },
});
