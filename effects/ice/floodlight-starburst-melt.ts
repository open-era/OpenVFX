import { clamp01, defineEffect, ease, fall, fade, keys, ramp, TAU, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { floodLamp, iceRays } from '../../shapes/floodlight-starburst-melt.ts';

type Params = 'radius' | 'spikes' | 'inner' | 'width' | 'jag' | 'thaw' | 'drops' | 'dropSize' | 'chips' | 'flare';

const DUR = 2.4;

function draw(fx: Fx<Params>) {
  const { radius, spikes, inner, width, jag, thaw, drops, dropSize, chips, flare } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const size = radius * k;
  const turn = fx.rand.next();
  const roll = fx.rand.angle();
  const meltStart = DUR * thaw;
  const pop = keys([0, 0.28], [0.06, 1], [0.16, 1]);
  const thawed = (u: number) => 1 - ease.inOut(clamp01((u - thaw) / (0.955 - thaw)));
  const reach = (u: number) => pop(u) * thawed(u);
  const flarePop = keys([0, 0.5], [0.055, 1.15], [0.16, 1]);
  const flit = (u: number) => 1 + 0.045 * Math.sin(u * TAU * 3);
  const lampSize = (u: number) => 0.365 * size * pop(u) * thawed(u);
  const flareSize = (u: number) => 1.29 * flare * size * flarePop(u) * flit(u) * thawed(u);
  const rayFade = (u: number) => clamp01((thawed(u) - 0.25) / 0.35);
  const partFade = (u: number) => clamp01((thawed(u) - 0.15) / 0.3);
  const flareFade = (u: number) => keys([0, 0.6], [0.055, 1], [0.65, 0.9])(u) * clamp01((thawed(u) - 0.1) / 0.3);
  const arcR = (sec: number) => Math.max(0.05 * size, size * 0.92 * 0.74 * reach(clamp01(sec / DUR)));

  // The frozen starburst: crystalline rays around the ice hub, popping open, holding, then shrinking as they thaw.
  fx.shape(iceRays, {
    name: 'rays', dur: DUR, size: u => size * reach(u), rot: u => roll + 0.2 * u,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3, alpha: rayFade,
    p: { radius: 0.92, spikes: Math.round(spikes), inner, width, jag, turn },
  });
  // The floodlight head in front of the ray roots, and the bright lens flare inside its ring.
  fx.shape(floodLamp, {
    name: 'lamp', dur: DUR, size: lampSize, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1, alpha: partFade,
  });
  fx.shape(disc, {
    name: 'flare', dur: DUR, size: flareSize, color: 'accent', color2: 'core', glow: 0.7,
    alpha: flareFade,
    p: { radius: 0.62, hole: -0.1, bloom: 1 },
  });

  // Ice chips crack off as the star opens and again when the thaw sets in, then fall away.
  const chipCount = Math.max(2, Math.round(chips * fx.intensity));
  for (const [at, share] of [[0.02, 0.45], [meltStart - 0.02, 0.55]] as const) {
    fx.sprites({
      name: 'iceChips', sprite: 'shard', at, emit: 0.09, count: Math.max(1, Math.round(chipCount * share)),
      from: { shape: 'disc', r: size * inner * 0.8 }, life: [0.32, 0.58], speed: [2.2, 4.4],
      gravity: 4.2, drag: 1.5, rot: [0, TAU], spin: [-9, 9], size: [0.065, 0.125], aspect: [1.2, 2.2],
      sizeOver: fall(0.35), alphaOver: fall(0.35, ease.out), color: ['core', 'accent', 'primary', 'secondary'], glow: 0.35,
    });
  }

  // Meltwater: three cohorts drip from the lower rays as the rim shrinks inward.
  const dropCount = Math.max(3, Math.round(drops * fx.intensity));
  for (const [at, share] of [
    [Math.max(0.02, meltStart - 0.1), 0.4],
    [meltStart + 0.22, 0.35],
    [meltStart + 0.52, 0.25],
  ] as const) {
    fx.sprites({
      name: 'drips', sprite: 'mote', at, emit: 0.12, count: Math.max(1, Math.round(dropCount * share)),
      from: { shape: 'arc', r: arcR(at + 0.06), a0: Math.PI + 0.18, a1: TAU - 0.18 },
      life: [0.28, 0.46], dir: -Math.PI / 2, spread: 0.6, speed: [0.2, 0.8],
      gravity: 3.8, drag: 0.25, velocityStretch: { amount: 0.45, max: 3 },
      size: [dropSize * 0.65, dropSize], sizeOver: fall(0.5), color: ['core', 'primary', 'secondary'], glow: 0.35,
    });
  }

  // Cold vapour lifts off the shrinking top rim of the star and fades out.
  fx.sprites({
    name: 'vapour', sprite: 'puff', at: meltStart + 0.15, emit: 0.45, count: Math.max(2, Math.round(7 * fx.intensity)),
    from: { shape: 'arc', r: arcR(meltStart + 0.4), a0: -Math.PI * 0.85, a1: -Math.PI * 0.15 },
    life: [0.32, 0.5], dir: Math.PI / 2, spread: 1.0, speed: [0.35, 0.95],
    gravity: -0.4, drag: 1.4, size: [0.13 * k, 0.22 * k], sizeOver: ramp(0.65, 1.45), alphaOver: fade(0.12, 0.5),
    color: ['core', 'accent', 'primary'], glow: 0.45,
  });

  fx.sound('sparkle', { at: 0.02, pitch: 1.25, volume: 0.32 });
  fx.sound('hiss', { at: meltStart + 0.08, pitch: 1.5, volume: 0.16 });
  fx.sound('drip', { at: meltStart + 0.2, pitch: 1.2, volume: 0.3 });
}

export default defineEffect({
  id: 'ice.floodlight-starburst-melt',
  title: 'Icy floodlight starburst melting away',
  category: 'ice',
  use: 'Place on a frozen floodlight when its icy starburst of rays thaws, shrinks and drips away.',
  find: {
    en: ['icy floodlight starburst melting away', 'frozen floodlight thaw', 'ice rays melting into drips', 'starburst light melting', 'icy spotlight thaw'],
    zh: ['冰封泛光灯星芒融化', '冰光星芒滴水消融', '泛光灯冰芒融化', '冰灯星芒融化'],
  },
  events: ['debuff.clear', 'spell.cast', 'hit.light'],
  timing: 'once',
  duration: DUR,
  extent: 2.55,
  extentMax: 3.2,
  center: [0, -0.2],
  kind: 'glow',
  objects: ['lamp'],
  elemental: true,
  params: {
    radius: { default: 2, min: 1.4, max: 2.7, about: 'Reach of the icy starburst rays in units.' },
    spikes: { default: 12, min: 6, max: 20, about: 'Number of crystalline rays around the lamp.' },
    inner: { default: 0.3, min: 0.18, max: 0.44, about: 'Size of the frozen crystal hub as a share of the ray reach.' },
    width: { default: 0.24, min: 0.12, max: 0.38, about: 'Width of each icy ray as a share of its length.' },
    jag: { default: 0.45, min: 0.15, max: 0.8, about: 'Roughness of the icicle facets along the rays.' },
    thaw: { default: 0.38, min: 0.18, max: 0.5, about: 'Share of the play before the starburst starts thawing.' },
    drops: { default: 24, min: 10, max: 44, about: 'Meltwater droplets that drip during the thaw.' },
    dropSize: { default: 0.12, min: 0.08, max: 0.15, about: 'Size of the widest meltwater droplets.' },
    chips: { default: 18, min: 6, max: 30, about: 'Ice chips flung off as the rays crack.' },
    flare: { default: 0.18, min: 0.12, max: 0.28, about: 'Size of the bright lens flare as a share of the ray reach.' },
  },
  variants: {
    whiteout: {
      about: 'A glaring white starburst with many thin rays and a huge lens flare that thaws fast.',
      colors: ['#f2fbff', '#9fd0ee', '#ffffff'], speed: 1.35,
      params: { spikes: 18, width: 0.16, flare: 0.26, radius: 2.3, drops: 16, jag: 0.3 },
    },
    blackIce: {
      about: 'Deep blue slow ice with a heavy crystal hub and long jagged rays that drip for ages.',
      colors: ['#4aa8d8', '#172b52', '#a8dcff'], speed: 0.72,
      params: { radius: 2.5, inner: 0.38, width: 0.32, jag: 0.72, drops: 14, dropSize: 0.13, thaw: 0.3 },
    },
    sodium: {
      about: 'A warm amber lamp head burns through a thin frost star with few heavy drips.',
      colors: ['#ffc45e', '#c85f12', '#fff0b8'],
      params: { spikes: 8, width: 0.3, radius: 1.8, flare: 0.27, drops: 10, chips: 8 },
    },
    shatter: {
      about: 'A dense twenty-ray freeze cracks all at once, throwing many chips and a quick shower of droplets.',
      speed: 1.2,
      params: { spikes: 20, width: 0.15, inner: 0.2, chips: 28, drops: 42, thaw: 0.24, dropSize: 0.085 },
    },
  },
  build(fx) { draw(fx); },
});
