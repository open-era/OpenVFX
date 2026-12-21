import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { brokenSlate, siltBlot } from '../../shapes/muddy-rock-drops.ts';

export default defineEffect({
  id: 'earth.muddy-rock-drops',
  title: 'Muddy drops staining rock',
  category: 'earth',
  use: 'Play on a stone surface when dirty runoff drips onto it, leaving separate damp stains.',
  find: {
    en: ['muddy drops staining rock', 'mud dripping onto stone', 'dirty water spots', 'silt splashing on slate', 'wet clay stains'],
    zh: ['泥水滴在岩石上', '泥滴溅落', '石面泥渍', '泥浆污点'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.4, extent: 2.08, extentMax: 2.58, center: [0, 0.61],
  kind: 'drops', objects: ['rock'],
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of drops falling in succession.' },
    width: { default: 1.96, min: 1.58, max: 2.32, about: 'Half width of the chipped rock and its landing area.' },
    height: { default: 2, min: 1.3, max: 2.45, about: 'Height above the rock where each bead separates.' },
    radius: { default: 0.135, min: 0.09, max: 0.18, about: 'Radius of a falling bead of mud.' },
    spread: { default: 0.48, min: 0.27, max: 0.61, about: 'How far the mud seeps into the grain around each impact.' },
    interval: { default: 1.02, min: 0.55, max: 1.22, about: 'Time in seconds between the first and last release.' },
    spray: { default: 6, min: 2, max: 12, about: 'Small grains of wet clay kicked up per impact.' },
  },
  variants: {
    drizzle: { about: 'Thin runoff leaves a fine scatter of small stains.', params: { count: 8, radius: 0.09, spread: 0.28, spray: 3 } },
    sludge: { about: 'Three heavy clots fall slowly and spread into large patches.', params: { count: 3, radius: 0.18, spread: 0.61, interval: 1.19 }, speed: 0.84 },
    redClay: { about: 'A quick shower of red clay spatters pale sandstone.', colors: ['#b75730', '#6f3425', '#e2c49b', '#fff0d4'], params: { interval: 0.58, spray: 11, height: 1.5 } },
  },
  build(fx) {
    const { count, width, height, radius, spread, interval, spray } = fx.p as Record<'count' | 'width' | 'height' | 'radius' | 'spread' | 'interval' | 'spray', number>;
    const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
    const settle = (t: number) => 1 - ease.smooth(clamp01((t - 1.94) / 0.39));
    const gravity = 21;
    const pull = gravity * fx.look.gravity - fx.look.lift;
    const calm = fx.reduced ? 0.57 : 1;
    const phase = fx.rand.angle();
    fx.shape(brokenSlate, {
      name: 'rock', space: 'ground', size: u => width * settle(u * fx.duration),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: {
        mineral: fx.recoloured('rock') ? 0.23 : 0.89,
        exposure: fx.look.backdrop === 'light' && fx.look.edge > 0.2 && !fx.recoloured('rock') ? 1.65 : 1,
      },
    });

    // Successive drops alternate between near and far on the same piece of stone.
    for (let i = 0; i < n; i++) {
      const angle = phase + i * 2.4;
      const distance = i === 2 ? 0.23 : 1;
      const x = width * Math.cos(angle) * fx.rand.range(0.27, 0.52) * distance;
      const away = width * Math.sin(angle) * fx.rand.range(0.14, 0.29) * distance;
      const release = interval * i / (n - 1);
      const h = height * calm * fx.rand.range(0.84, 1.04);
      const weight = fx.rand.range(0.78, 1.12);
      const r = radius * weight;
      const flight = pull > 0 ? Math.sqrt(2 * h / pull) : Infinity;
      const life = Math.min(flight, 1.94 - release);
      const land = release + flight;
      const impact = x + 0.5 * fx.look.wind * life * life;
      const soil = fx.recoloured('drops') || fx.look.element ? 'primary' : 'gold';
      fx.sprites({
        name: 'drops', sprite: 'drop', at: release, count: 1, life,
        from: { shape: 'point', at: [x, h + away] },
        flight: { from3d: { shape: 'sphere', at: [x, h, -away], r: 0.008 }, tilt: 0 },
        gravity, speed: 0, dir: -Math.PI / 2, spread: 0,
        size: r * 1.36, aspect: 1.4, rot: -Math.PI / 2, color: soil, glow: 0,
        sizeOver: keys([0, 0.38], [0.22, 1], [0.89, 1], [1, land <= 1.94 ? 0.76 : 0]),
        each(p) {
          p.aspect *= 0.72 + p.u * 0.5;
          if (soil === 'gold') p.rgb = [p.rgb[0] * 0.51, p.rgb[1] * 0.51, p.rgb[2] * 0.51];
        },
      });
      if (land <= 1.94 && Math.abs(impact) <= 0.76 * width && (fx.look.floor?.y ?? 0) <= 0) {
        const wet = fx.recoloured('stains') || fx.look.element;
        const dur = fx.duration - land;
        const patch = Math.min(spread * weight, width * 0.32);
        fx.shape(siltBlot, {
          name: 'stains', at: land, dur, space: 'ground', rot: fx.rand.angle(), glow: 0,
          pos: u => [impact * settle(land + dur * u), away * settle(land + dur * u)],
          size: u => patch * settle(land + dur * u) * (0.24 + 0.55 * ease.outCubic(clamp01(u * dur / 0.12)) + 0.21 * ease.out(clamp01(u * dur / 0.58))),
          color: wet ? 'primary' : 'gold', color2: 'secondary', color3: 'core',
          p: { wet: u => 1 - ease.out(clamp01(u * dur / 0.52)), ochre: wet ? 0 : 1 },
        });
        fx.sprites({
          name: 'spatter', at: land, count: spray * fx.intensity, life: [0.12, 0.24], sprite: 'disc',
          from: { shape: 'disc', r: r * 0.56, at: [impact, away] },
          flight: { from3d: { shape: 'sphere', at: [impact, 0.035, -away], r: r * 0.5 }, flowZ: 0.8 },
          dir: Math.PI / 2, spread: 2.5, speed: [1.6 * calm, 3.4 * calm], gravity: 22, depth: 0.14,
          size: [r * 0.32, r * 0.69], sizeOver: u => 1 - u ** 3, glow: 0,
          color: fx.recoloured('spatter') || fx.look.element ? ['primary', 'secondary'] : 'gold',
          each(p) {
            const shade = 0.74 - 0.34 * p.u;
            p.rgb = [p.rgb[0] * shade, p.rgb[1] * shade, p.rgb[2] * shade];
          },
        });
        fx.sound('hit', { at: land, volume: 0.13 * weight, pitch: 0.72 / weight });
      }
    }
  },
});
