import { defineEffect } from '../../core/index.ts';

const duration = 2;
const pi = Math.PI;

// The front of the light arrives quickly; the reflection hangs on after it passes.
function crest(age: number, rise: number, decay: number) {
  if (age <= 0 || age >= rise + decay) return 0;
  if (age < rise) return Math.sin(0.5 * pi * age / rise);
  return Math.cos(0.5 * pi * (age - rise) / decay) ** 2;
}

function passage(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { bays, span, height, travel, weight, flameSize, flutter } = fx.p as Record<
      'bays' | 'span' | 'height' | 'travel' | 'weight' | 'flameSize' | 'flutter', number>;
    const phase = fx.rand.range(0, 2 * pi);
    const k = Math.sqrt(fx.intensity);
    const count = Math.round(bays);
    const flat = fx.look.solid > 0;
    const tremor = calm ? flutter * 0.12 : flutter;
    const wave = (u: number) => Math.sin(phase + 34 * u) + 0.45 * Math.sin(57 * u + 2 * phase);
    const burn = 1.72;
    const fire = (u: number) => crest(u * burn, 0.16, 1.56) * (1 + tremor * 0.16 * wave(u));
    const mouth = -0.79 * span;
    const foot = -0.22 * height;

    // Place successive vaults along a real receding corridor axis while keeping the exact 2D projection.
    const corridor = span * 1.15;
    const torchZ = 0.35 * corridor + 0.12;
    for (let i = 0; i < count; i++) {
      const depth = i / (count - 1);
      const scale = Math.pow(0.23, depth);
      const archZ = (0.35 - depth) * corridor;
      const radius = span * scale;
      const roof = height * scale;
      const x = span * 0.19 * (1 - scale);
      const y = height * (0.08 - 0.82 * scale);
      const spring = y + roof * 0.96;
      const delay = 0.045 + travel * depth * (calm ? 0.28 : 1);
      const lean = fx.rand.range(-0.045, 0.045);
      const width = weight * k * (0.32 + 0.68 * scale);
      const dur = (calm ? 1.49 : 0.865) + 0.09;
      const timing = { at: delay, dur };
      const light = (u: number, lag: number) => {
        const t = u * dur - lag;
        const pulse = crest(t, calm ? 0.34 : 0.14, calm ? 1.15 : 0.69);
        const echo = calm ? 0 : 0.46 * crest(t - 0.32, 0.125, 0.42);
        return (pulse + echo) * (1 + tremor * 0.09 * wave(u - 0.09 * depth));
      };
      const arch = (s: number, zOff = 0): [number, number, number] => {
        if (s < 0.23) return [x - radius, y + (spring - y) * s / 0.23, archZ + zOff];
        if (s > 0.77) return [x + radius, y + (spring - y) * (1 - s) / 0.23, archZ + zOff];
        const a = (s - 0.23) * pi / 0.54;
        return [x - radius * Math.cos(a), spring + 0.74 * roof * Math.sin(a), archZ + zOff];
      };
      // Grazing light along the stone reveals the depth between successive openings.
      for (const side of [-1, 1]) {
        const reach = 1 - Math.pow(0.23, 1 / (count - 1));
        fx.ribbon({ name: 'wallWash', segments: 4, ...timing,
          path: s => [x + side * radius + (0.19 - side) * radius * reach * (0.24 + lean),
            y + roof * (0.03 + 0.94 * s), archZ - 0.06 * span * scale],
          width: u => radius * reach * 0.58 * k * light(u, 0.035),
          taper: s => Math.sin(pi * s) ** 0.65 * (0.86 + 0.14 * Math.cos(9 * s)),
          color: ['secondary', 'primary', 'secondary'], alpha: flat ? 1 : 0.46, glow: 0.34 });
      }
      fx.ribbon({ name: 'vaultLight', path: s => arch(s), segments: 20, ...timing,
        width: u => 1.65 * width * light(u, 0), taper: s => 0.48 + 0.52 * Math.sin(pi * s),
        color: ['secondary', 'primary', 'secondary', 'accent', 'secondary'], glow: 0.38,
        alpha: flat ? 1 : 0.58 });
      fx.ribbon({ name: 'litEdges', path: s => arch(s, 0.025), segments: 20, ...timing,
        width: u => 0.59 * width * light(u, 0.055), taper: s => 0.35 + 0.65 * Math.sin(pi * s),
        color: ['accent', 'core', 'primary', 'accent'], glow: 0.82 });
      // Broken, bowed bars of reflected light on successive flagstones.
      for (const side of [-1, 1]) {
        fx.ribbon({ name: 'reflections', segments: 5, ...timing,
          path: s => [x + side * radius * (0.97 - s * (0.88 + lean)),
            y - roof * (0.025 + 0.11 * Math.sin(1.65 * s) + lean * s),
            archZ + 0.04 * span * scale + s * 0.05 * scale],
          width: u => width * 1.18 * light(u, 0.09), taper: s => Math.sin(pi * s) ** 0.6,
          color: ['secondary', 'accent', 'primary'], glow: 0.54 });
      }
    }

    fx.ribbon({ name: 'torch', dur: burn, segments: 3, path: (s, u) => [mouth - (1 - s) * 0.11 * fire(u), foot - (1 - s) * 0.72 * flameSize * fire(u), torchZ - (1 - s) * 0.06],
      width: u => 0.15 * flameSize * k * fire(u), taper: s => 0.49 + 0.51 * s,
      color: ['secondary', 'primary', 'secondary'], glow: 0 });
    fx.ribbon({ name: 'torch', dur: burn, segments: 3, path: s => [mouth + (s - 0.5) * 0.42 * flameSize, foot - 0.055 * flameSize, torchZ],
      width: u => 0.13 * flameSize * k * fire(u), taper: s => 0.68 + 0.32 * Math.sin(pi * s),
      color: ['secondary', 'accent', 'secondary'], glow: 0.14 });
    for (const tongue of [-1, 1, 0]) {
      const heart = tongue === 0;
      const h = (heart ? 0.74 : tongue < 0 ? 0.93 : 1.18) * flameSize;
      fx.ribbon({ name: 'flame', dur: burn, segments: 12,
        path: (s, u) => [mouth + flameSize * fire(u) * (tongue * 0.10 * Math.sin(pi * 0.8 * s)
          + tremor * s * (0.13 * Math.sin(7 * s - 27 * u + phase) + 0.09 * wave(u))),
          foot + h * s * fire(u),
          torchZ + flameSize * fire(u) * (tongue * 0.06 * Math.sin(pi * 0.8 * s)
            + tremor * s * 0.09 * Math.cos(7 * s - 27 * u + phase))],
        width: u => (heart ? 0.21 : 0.32) * flameSize * k * fire(u),
        taper: s => Math.sin(pi * Math.pow(s, 0.63)) ** 0.8,
        color: heart ? ['accent', 'core', 'accent'] : ['primary', 'primary', 'secondary'], glow: 0.8 });
    }
    fx.sound('hit', { volume: 0.12 });
  };
}

export default defineEffect({
  id: 'light.torch-passage',
  title: 'Torchlight rippling down a passage',
  category: 'light',
  use: 'Place at the centre of a corridor entrance as a torch flares and lights the vaults in succession.',
  find: {
    en: ['torch light ripple down passage', 'torchlight washing over corridor arches', 'dungeon hallway firelight', 'flickering tunnel illumination'],
    zh: ['火把光沿通道荡开', '火光逐段照亮拱廊', '地牢走廊火光', '隧道火光闪烁'],
  },
  events: ['spell.cast'],
  timing: 'once', duration, extent: 2.35, extentMax: 2.95,
  kind: 'glow', objects: ['torch'], elemental: true,
  params: {
    bays: { default: 5, min: 3, max: 7, about: 'Number of vaulted spans caught by the light.' },
    span: { default: 1.92, min: 1.35, max: 2.36, about: 'Half width of the nearest arch.' },
    height: { default: 1.92, min: 1.4, max: 2.35, about: 'Height of the vault above the line of sight.' },
    travel: { default: 0.74, min: 0.38, max: 0.94, about: 'Seconds for the light to reach the far arch.' },
    weight: { default: 0.16, min: 0.09, max: 0.23, about: 'Width of the illuminated stone edges and floor reflections.' },
    flameSize: { default: 1, min: 0.64, max: 1.25, about: 'Size of the torch and its rising flame.' },
    flutter: { default: 0.7, min: 0.18, max: 1, about: 'How far the flame bends and the light wavers.' },
  },
  variants: {
    catacomb: { about: 'A low, long run of close arches catches a slow amber wave.', colors: ['#ff962d', '#ac3926', '#ffdc71'], params: { bays: 7, height: 1.42, travel: 0.94 } },
    ghostFire: { about: 'A small blue flame sends a fine unsteady trace through a narrow vault.', colors: ['#53edff', '#6241cd', '#a4ffce'], params: { span: 1.4, weight: 0.1, flutter: 1, flameSize: 0.7 } },
    greatHall: { about: 'A tall bright flare lights three wide arches in quick succession.', params: { bays: 3, span: 2.3, height: 2.3, travel: 0.4, weight: 0.22, flameSize: 1.2 } },
  },
  build: passage(false),
  reduced: passage(true),
});
