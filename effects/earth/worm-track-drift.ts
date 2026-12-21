import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wormTrackDrift } from '../../shapes/worm-track-drift.ts';

function smooth(t: number) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

function sweep(fx: Fx, calm: boolean) {
  const { radius, bend, turns, width, beads, travel, curl, ripples, grains, size, dust } = fx.p as Record<
    'radius' | 'bend' | 'turns' | 'width' | 'beads' | 'travel' | 'curl' | 'ripples' | 'grains' | 'size' | 'dust',
    number
  >;
  const k = Math.sqrt(fx.intensity);
  const scale = radius * k;
  const phase = fx.rand.angle();
  const dur = 2.7;
  const t0 = 0.16;
  const frontAt = (t: number) => -1.4 + 2.9 * smooth((t - t0) / travel);
  const open = calm
    ? (u: number) => smooth(u / 0.15) * (1 - smooth((u - 0.83) / 0.155))
    : (u: number) => smooth(u / 0.055) * (1 - smooth((u - 0.90) / 0.085));
  const sizeCurve = (u: number) => scale * open(u);
  const sizeAt = (t: number) => scale * open(t / dur);
  const lip = (t: number) => frontAt(t) * sizeAt(t);
  const flat = fx.look.solid > 0;
  const drift = calm ? 0.55 : 1;
  const field = {
    bend, turns, width, beads, ripples, phase, curl,
    front: (u: number) => frontAt(u * dur),
  };

  // The winding groove and its sand bed.
  fx.shape(wormTrackDrift, {
    name: 'tracks', space: 'ground', dur, size: sizeCurve, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0, p: { ...field, coat: 0 },
  });
  // The rippled drift sheet that advances over it and fills the groove.
  fx.shape(wormTrackDrift, {
    name: 'drift', space: 'ground', dur, size: sizeCurve, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0, p: { ...field, coat: 1 },
  });

  // Loose grains and dust puffs released along the advancing lip, always kept inside the patch.
  const puffs = 46 * dust * fx.intensity;
  const pScale = (0.72 + 0.42 * dust) * k;
  for (let i = 0; i < 9; i++) {
    const f = 0.27 + i * 0.045;
    const t = t0 + f * travel;
    const sizeNow = sizeAt(t);
    const x = Math.min(0.78 * sizeNow, Math.max(-0.78 * sizeNow, lip(t)));
    const room = Math.max(0.16 * sizeNow, 0.88 * sizeNow - x);
    const skew = (0.075 + 0.03 * Math.sin(phase + i * 1.7)) * sizeNow;
    const half = 0.68 * sizeNow;
    const speed = Math.min(sizeNow * 1.24 * drift, room * 3.4);
    const puffSpeed = Math.min(sizeNow * 0.82 * drift, room * 2.2);
    fx.sprites({
      name: 'grains', sprite: 'mote', space: 'ground', at: t, emit: travel * 0.09,
      from: { shape: 'line', from: [x - skew, -half], to: [x + skew, half] },
      count: (grains * fx.intensity) / 9, life: [0.18, 0.34], dir: 0, spread: 0.52,
      speed: [speed * 0.22, speed], gravity: 2.1 * sizeNow * drift, drag: 1.9,
      size: [size * 0.56, size * 1.15], sizeOver: keys([0, 0], [0.16, 1], [0.66, 0.8], [1, 0]),
      aspect: [1, 1.75], color: ['primary', 'accent', 'core', 'secondary'], glow: 0.1,
    });
    fx.sprites({
      name: 'puffs', sprite: 'puff', space: 'ground', at: t + 0.012, emit: travel * 0.12,
      from: { shape: 'line', from: [x - skew * 0.9, -half * 0.74], to: [x + skew * 0.9, half * 0.74] },
      count: puffs / 9, life: [0.46, 0.82], dir: 0.05, spread: 0.8,
      speed: [Math.min(sizeNow * 0.3 * drift, room * 2.2), puffSpeed],
      gravity: -0.55 * sizeNow * drift, drag: 1.85, rot: [-0.22, 0.22], spin: [-0.8, 0.8],
      size: [0.1 * pScale, 0.23 * pScale], aspect: [1.2, 2.0],
      sizeOver: keys([0, 0], [0.3, 1], [0.68, 0.86], [1, 0]),
      alpha: flat ? 0.62 : 0.8, alphaOver: flat ? 1 : fade(0.1, 0.54),
      color: ['primary', 'core', 'secondary'], glow: 0,
    });
  }

  // Thin wind streamers carried over the lip.
  if (!calm) {
    for (let i = 0; i < 3; i++) {
      const f = 0.12 + i * 0.22;
      const t = t0 + f * travel;
      const sizeNow = sizeAt(t + 0.12);
      const x0 = Math.min(0.68 * sizeNow, Math.max(-0.68 * sizeNow, lip(t + 0.12)));
      const room = Math.max(0.35 * sizeNow, 0.88 * sizeNow - x0);
      const reach = Math.min(fx.rand.range(1.0, 1.45) * sizeNow, room);
      const y0 = fx.rand.range(-0.55, 0.55) * sizeNow;
      const lift = fx.rand.range(-0.12, 0.12) * sizeNow;
      const wob = fx.rand.range(0.07, 0.14) * sizeNow;
      const turn = fx.rand.angle();
      fx.ribbon({
        name: 'gust', space: 'ground', at: t, dur: 0.78, color: ['primary', 'core', 'accent'],
        glow: flat ? 0 : 0.45,
        path: (s, u) => [
          x0 + reach * s,
          y0 + lift * s + wob * Math.sin(3.8 * s + phase + i * 1.9) * Math.sin(Math.PI * s)
            + 0.06 * scale * Math.sin(8 * s - turn) * u,
        ],
        head: ramp(0, 1, ease.out), tail: (u: number) => Math.max(0, (u - 0.45) / 0.55),
        width: keys([0, 0], [0.2, 0.15 * k], [0.6, 0.1 * k], [1, 0]),
        taper: (s: number) => Math.sin(Math.PI * s),
        alpha: flat ? 1 : 0.6,
      });
    }
  }

  fx.sound('wind', { at: 0.02, pitch: 0.74, volume: 0.34 });
  fx.sound('whoosh', { at: t0 + travel * 0.42, pitch: 0.86, volume: 0.26 });
}

export default defineEffect({
  id: 'earth.worm-track-drift',
  title: 'Blowing sand erases worm tracks',
  category: 'earth',
  use: 'Place on bare sand where a worm has left a winding groove, to let a gust sweep a rippled sand sheet across the patch and fill the track.',
  find: {
    en: ['blowing sand erases worm tracks', 'wind filling a winding sand groove', 'sand drift covering a worm trail', 'gust erasing a serpentine track in sand'],
    zh: ['风吹沙填平虫爬痕迹', '风沙抹去沙地虫轨', '吹沙掩埋蜿蜒沟痕', '流沙覆盖虫道'],
  },
  events: ['dash'],
  timing: 'once', duration: 2.7, extent: 2.8, extentMax: 3.6,
  kind: 'grains', objects: ['tracks'], elemental: true,
  params: {
    radius: { default: 2.5, min: 1.6, max: 3.2, about: 'Half span of the sandy patch in game units.' },
    bend: { default: 0.38, min: 0.25, max: 0.46, about: 'Sideways swing of the winding groove in patch radii.' },
    turns: { default: 1.35, min: 0.85, max: 1.65, about: 'Number of bends in the winding groove across the patch.' },
    width: { default: 0.075, min: 0.05, max: 0.11, about: 'Half width of the groove in patch radii.' },
    beads: { default: 18, min: 8, max: 34, about: 'Number of transverse drag ridges pressed into the groove.' },
    travel: { default: 1.65, min: 1.15, max: 2.05, about: 'Seconds for the sand front to cross the patch.' },
    curl: { default: 0.115, min: 0.04, max: 0.2, about: 'Depth of the wind scallops along the advancing sand lip.' },
    ripples: { default: 5, min: 2, max: 9, about: 'Number of wind ridges per patch radius in the fresh drift.' },
    grains: { default: 210, min: 70, max: 360, about: 'Loose grains skittering ahead of the sand lip.' },
    size: { default: 0.055, min: 0.035, max: 0.085, about: 'Radius of the largest airborne grain in game units.' },
    dust: { default: 1, min: 0.35, max: 1.7, about: 'Amount and size of the rolling dust puffs.' },
  },
  variants: {
    smoothRakedSand: {
      about: 'Lay over smooth sand to show parallel rake grooves flattening from right to left.',
      reverse: true,
      colors: ['#dfb877', '#603a1d', '#fff2c8', '#fff5d8'],
      params: { ripples: 7, curl: 0.04, travel: 1.97 },
      parts: {
        drift: { opacity: 0.62 }, tracks: { off: true },
        gust: { off: true }, grains: { off: true }, puffs: { off: true },
      },
    },
    desertGust: {
      about: 'A fast ochre squall fills the winding furrow with warm rippled sand in under a second.',
      colors: ['#e0a154', '#6e3f25', '#ffe2a0', '#fff4d4'],
      params: { travel: 1.2, curl: 0.18, grains: 350, width: 0.098, ripples: 6, dust: 1.4, bend: 0.43 },
    },
    snowDrift: {
      about: 'A slow cold wind lays pale powdery snow and fine spindrift over the groove.',
      colors: ['#eef7ff', '#7997be', '#ffffff', '#e2f0ff'],
      params: { travel: 1.95, curl: 0.055, ripples: 3, dust: 1.55, grains: 130, size: 0.064, beads: 26, width: 0.086 },
    },
    slowSettle: {
      about: 'A gentle long breeze floods the groove behind a soft wide front and leaves thin quiet ripples.',
      params: { travel: 2.02, curl: 0.052, ripples: 8, beads: 30, grains: 90, dust: 0.45, width: 0.09, bend: 0.33 },
    },
    ironGrit: {
      about: 'Coarse dark grit storming sideways buries a tight, deep winding track under heavy ripples.',
      colors: ['#6c7888', '#242c39', '#e8f2ff', '#f6faff'],
      params: { turns: 1.62, bend: 0.44, width: 0.058, beads: 11, grains: 340, size: 0.08, curl: 0.175, dust: 1.65, travel: 1.3, ripples: 7 },
    },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});
