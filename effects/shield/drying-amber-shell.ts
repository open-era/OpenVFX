import { defineEffect, clamp01, ease } from '../../core/index.ts';
import { amberSkin, buildAmberDomeSolid, resinBead } from '../../shapes/drying-amber-shell.ts';

const duration = 2.2;
type Parameter = 'radius' | 'height' | 'cure' | 'rim' | 'gloss' | 'beads' | 'beadSize' | 'ripples';

export default defineEffect({
  id: 'shield.drying-amber-shell',
  title: 'Drying glossy amber shell',
  category: 'shield',
  use: 'Centre on a target as liquid resin seals it in a hard amber coating.',
  find: {
    en: ['drying glossy amber shell', 'resin hardening', 'wet sap coating', 'amber encasement', 'glaze setting', 'lacquer drying'],
    zh: ['琥珀外壳干燥', '树脂凝固', '光亮的琥珀护盾', '树液包裹', '漆膜硬化'],
  },
  events: ['spell.cast'],
  timing: 'once', duration, extent: 1.65, extentMax: 2.5,
  kind: 'creep', objects: [],
  params: {
    radius: { default: 1.24, min: 0.75, max: 1.7, about: 'Half width of the resin shell in units.' },
    height: { default: 1.13, min: 0.78, max: 1.28, about: 'Height relative to width, from a low blister to a tall cocoon.' },
    cure: { default: 0.61, min: 0.32, max: 0.69, about: 'Fraction of the play taken by the drying front.' },
    rim: { default: 0.13, min: 0.06, max: 0.25, about: 'Thickness of the rolled outer lip in shell radii.' },
    gloss: { default: 1, min: 0.5, max: 1.35, about: 'Breadth of reflected light on the wet glaze.' },
    beads: { default: 9, min: 3, max: 16, about: 'Number of liquid beads caught on the surface.' },
    beadSize: { default: 0.068, min: 0.04, max: 0.105, about: 'Radius of the largest bead relative to the shell.' },
    ripples: { default: 0.62, min: 0.12, max: 1, about: 'Depth of the scallops along the drying edge.' },
  },
  variants: {
    honey: { about: 'A squat pool of thick honey sets slowly with fat beads.', params: { height: 0.8, beadSize: 0.1, cure: 0.69, gloss: 1.3, rim: 0.21 }, speed: 0.78 },
    jade: { about: 'A tall green lacquer cocoon hardens quickly around a target.', colors: ['#34db9c', '#09423f', '#a8ffd3'], params: { height: 1.27, cure: 0.36, beads: 4, rim: 0.08 } },
    garnet: { about: 'A deep red resin seal with a rippled edge traps many fine droplets.', colors: ['#ee4723', '#550b24', '#ffad52'], params: { beads: 16, beadSize: 0.045, ripples: 1, radius: 1.5 } },
    waxSeal: { about: 'A broad amber wax coat hardens quickly into a satin shell with a fat rolled rim.', colors: ['#ffbf00', '#7a3e00', '#ffe3a0'], params: { radius: 1.42, height: 0.92, cure: 0.45, rim: 0.25, gloss: 0.7, beads: 5, beadSize: 0.085, ripples: 0.4 } },
  },
  build(fx) {
    const { radius, height, cure, rim, gloss, beads, beadSize, ripples } = fx.p as Record<Parameter, number>;
    const phase = fx.rand.range(0, 6.28);
    const r = radius * Math.sqrt(fx.intensity);
    const dry = (u: number) => clamp01((u - 0.075) / cure);
    const scale = (u: number) => r * (0.35 + 0.65 * ease.outCubic(clamp01(u / 0.17)))
      * (1 - ease.smooth(clamp01((u - 0.76) / 0.21)));
    const half = (u: number) => scale(u) / 0.88;
    const surface = { dur: duration, facing: 'upright' as const, size: [half, (u: number) => height * half(u)] as const, glow: 0 };
    const skin = { dry, rim, phase, ripples, gloss, drift: fx.reduced ? 0 : 1 };
    fx.mesh({
      name: 'resin', dur: duration, size: half, rot: 0, variation: 0,
      geometry: buildAmberDomeSolid(height),
      color: fx.recoloured('resin') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
      rim: 0.4, emissive: 0.06, fallback: 'none',
    });
    fx.shape(amberSkin, {
      ...surface, name: 'resin', pos: [0, 0, 0], color: fx.recoloured('resin') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
      p: { ...skin, layer: 0, tinted: fx.recoloured('resin') ? 1 : 0 },
    });
    fx.shape(amberSkin, {
      ...surface, name: 'meniscus', pos: [0, 0, 0.025], color: 'gold', color2: 'secondary', color3: 'core',
      p: { ...skin, layer: 1, tinted: fx.recoloured('meniscus') ? 1 : 0 },
    });
    fx.shape(amberSkin, {
      ...surface, name: 'gloss', pos: [0, 0, 0.05], color: fx.recoloured('gloss') ? 'primary' : 'gold', color2: 'gold', color3: 'core',
      p: { ...skin, layer: 2, tinted: fx.recoloured('gloss') ? 1 : 0 }, glow: 0.12 * fx.look.glow,
    });

    // Drops share the shell's coordinates, so they stay pinned even as the shell contracts.
    const count = Math.round(beads * Math.sqrt(fx.intensity));
    for (let start = 0; start < count; start += 8) {
      fx.shape(resinBead, {
        ...surface, name: 'beads', pos: [0, 0, 0.075 + (start / 8) * 0.01], color: fx.recoloured('beads') ? 'primary' : 'gold',
        p: { start, count, phase, dry, beadSize, height },
      });
    }
    fx.sound('shield', { volume: 0.38 });
    fx.sound('pop', { at: (0.075 + cure) * duration, volume: 0.22 });
  },
});
