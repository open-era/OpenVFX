import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { woodDent } from '../../shapes/wood-dent.ts';

type Settings = 'radius' | 'depth' | 'crater' | 'grain' | 'settle' | 'spring' | 'shine' | 'ripples' | 'motes' | 'flecks';

function mend(fx: Fx<Settings>, calm: boolean) {
  const { radius, depth, crater, grain, settle, spring, shine, ripples, motes, flecks } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const S = radius * k;
  const q = S / 1.8;
  const turn = fx.rand.range(-0.05, 0.05);
  const phase = fx.rand.next();
  const bounce = calm ? 0 : spring;
  // The dent holds for a beat, springs flat by `settle`, then overshoots and rings down.
  const out = (u: number) => {
    const x = clamp01((u - 0.07) / Math.max(0.05, settle - 0.07));
    const base = 1 - ease.outCubic(x);
    const t = Math.max(0, u - settle);
    return base - bounce * 0.34 * Math.exp(-t * 13) * Math.sin(t * 17);
  };
  const heat = keys([0, 0.75], [0.055, 1], [0.24, 0.92], [Math.max(0.3, settle * 0.8), 0.66],
    [Math.min(0.9, settle + 0.12), 0.28], [Math.min(1, settle + 0.28), 0]);
  const shrink = (u: number) => 1 - ease.smooth(clamp01((u - 0.77) / 0.23));
  const reach = 0.62 + 0.38 * shine;
  const flat = fx.look.solid > 0;

  fx.shape(woodDent, {
    name: 'timber', dur: D, size: u => S * shrink(u), rot: turn,
    color: 'gold', color2: 'secondary', color3: 'accent', glow: 0,
    p: { dent: u => depth * out(u), crater, grain, phase, heat: u => clamp01(heat(u) * (0.55 + 0.45 * shine)) },
  });

  fx.shape(glow, {
    name: 'healLight', dur: D,
    size: [S * 0.68 * reach, S * 0.42 * reach],
    color: 'accent', color2: 'core', glow: 0.8,
    alpha: u => clamp01(heat(u) * (0.42 + 0.28 * shine)),
    p: { radius: 0.94, power: 2.4 },
  });

  const count = calm ? 1 : Math.round(ripples);
  for (let i = 0; i < count; i += 1) {
    const at = Math.min(D - 0.2, 0.1 + i * 0.085 * (settle / 0.55));
    fx.shape(ring, {
      name: 'ripples', at, dur: calm ? 0.9 : 0.66,
      size: [S * 1.08, S * 0.68], color: 'accent', color2: 'core', glow: 0.8,
      alpha: calm ? keys([0, 0], [0.14, 0.9], [0.7, 0.6], [1, 0]) : keys([0, 0], [0.07, 1], [0.62, 0.8], [0.9, 0.25], [1, 0]),
      p: {
        radius: calm ? ramp(0.24, 0.55, ease.out) : ramp(0.14, flat ? 0.82 : 0.77, ease.outCubic),
        width: flat
          ? (calm ? keys([0, 0.05], [0.6, 0.045], [1, 0]) : keys([0, 0], [0.08, 0.115], [0.55, 0.085], [1, 0]))
          : (calm ? keys([0, 0.04], [0.6, 0.035], [1, 0]) : keys([0, 0], [0.08, 0.075], [0.55, 0.05], [1, 0])),
        bloom: 1.1,
      },
    });
  }

  const release = Math.min(0.92, settle * 0.9);
  const peak = keys([0, 0], [0.16, 1], [0.55, 0.62], [1, 0]);
  const gr = S * 0.42 * (0.55 + 0.45 * shine);
  fx.shape(burst, {
    name: 'glint', at: D * release, dur: 0.34,
    size: [u => gr * peak(u), u => gr * 0.62 * peak(u)],
    color: 'accent', color2: 'core', glow: 0.78,
    p: { spikes: 4, sharp: 2.6, inner: 0.14, jitter: 0.5 },
  });

  fx.sprites({
    name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity), at: 0.05,
    emit: Math.min(D * 0.45, D * settle * 0.7),
    from: { shape: 'disc', r: crater * S * 0.55 },
    life: [0.5, 0.95], speed: [0.4 * q, 1.2 * q], drag: 1.8,
    gravity: -(calm ? 1.4 : 2.6) * q, size: [0.05 * q, 0.095 * q],
    sizeOver: fall(0.2, ease.out), alphaOver: fade(0.1, 0.4),
    color: ['core', 'accent', 'gold'], glow: 0.85,
  });

  const chips = Math.round(flecks * fx.intensity);
  if (chips > 0) {
    fx.sprites({
      name: 'flecks', sprite: 'shard', count: chips, at: 0.06,
      emit: Math.max(0.05, D * settle * 0.6),
      from: { shape: 'ring', r: crater * S * 0.75 },
      life: [0.3, 0.58], speed: [1.4 * q, 3.5 * q], drag: 1.6, gravity: 4.8 * q,
      size: [0.035 * q, 0.075 * q], aspect: [1.4, 2.5], rot: 'velocity', spin: [-5, 5],
      sizeOver: fall(0.2, ease.out), alphaOver: fade(0.04, 0.35),
      color: ['core', 'accent', 'gold'], glow: 0.45,
    });
  }

  fx.sound('heal', { volume: 0.55 });
  fx.sound('sparkle', { at: D * release, pitch: 1.15, volume: 0.32 });
}

export default defineEffect({
  id: 'heal.wood-dent-mend',
  title: 'Glowing wood dent healing',
  category: 'heal',
  use: 'Centre on a dented wooden surface to show the dent glow amber and spring back until the grain is smooth again.',
  find: {
    en: ['glowing wood dent healing', 'healing dent in wood', 'wood dent springs back', 'timber dent mend',
      'glowing dent in plank', 'self healing wood dent'],
    zh: ['发光木凹痕愈合', '木头凹痕复原', '木面凹坑发光修复', '木材凹陷自愈'],
  },
  events: ['pickup.health'],
  timing: 'once',
  duration: 1.8,
  extent: 2.05,
  extentMax: 2.6,
  kind: 'deform',
  objects: ['timber'],
  params: {
    radius: { default: 1.8, min: 1.35, max: 2.25, about: 'Half the width of the timber board in units.' },
    depth: { default: 0.9, min: 0.35, max: 1.15, about: 'How deep the dent presses the grain in.' },
    crater: { default: 0.36, min: 0.22, max: 0.46, about: 'Radius of the dent across the board.' },
    grain: { default: 9, min: 5, max: 15, about: 'Number of grain lines across the board.' },
    settle: { default: 0.55, min: 0.32, max: 0.74, about: 'Fraction of the play by which the dent has sprung flat.' },
    spring: { default: 1, min: 0, max: 1.6, about: 'How hard the timber springs past flat before settling; 0 for a straight recovery.' },
    shine: { default: 1, min: 0.5, max: 1.5, about: 'Reach and brightness of the healing glow.' },
    ripples: { default: 3, min: 1, max: 5, about: 'Number of healing rings that sweep out across the grain.' },
    motes: { default: 14, min: 4, max: 30, about: 'Glowing motes that lift off the healing wood.' },
    flecks: { default: 8, min: 0, max: 18, about: 'Tiny wood chips that pop off the rim; 0 for none.' },
  },
  variants: {
    quickKnock: {
      about: 'A small shallow dent springs straight back in a fast glow with a few chips.',
      colors: ['#ffd36b', '#8f4a18', '#fff3c4'], speed: 1.4,
      params: { depth: 0.55, crater: 0.22, grain: 11, settle: 0.42, spring: 0.6, motes: 8, flecks: 4 },
    },
    deepSap: {
      about: 'A broad glowing dent heals slowly and seeps amber light along the grain.',
      colors: ['#ffb347', '#7d2e12', '#ffe9a0'], speed: 0.82,
      params: { depth: 1.12, crater: 0.41, grain: 7, settle: 0.7, spring: 1.5, shine: 1.45, ripples: 5, motes: 28, flecks: 0 },
    },
    ironwood: {
      about: 'Pale tight-grained ironwood takes a shallow, slow, cold mend with many chips.',
      colors: ['#cfe3f2', '#3f4f6b', '#f4fbff'], speed: 0.75,
      params: { depth: 0.6, crater: 0.26, grain: 14, settle: 0.72, spring: 0.35, shine: 0.7, ripples: 2, motes: 8, flecks: 14 },
    },
    sapBurst: {
      about: 'A bright amber sap glow bursts out of a deep dent that overshoots and rings down.',
      colors: ['#ffe07a', '#9a4d12', '#fffbe0'], speed: 1.15,
      params: { depth: 1.1, crater: 0.36, grain: 8, settle: 0.48, spring: 1.55, shine: 1.35, ripples: 4, motes: 30, flecks: 16 },
    },
    armorDent: {
      about: 'A broad dent in steel armor plate springs smoothly out in a warm ember glow, with no chips.',
      colors: ['#9fb0c2', '#414c5a', '#ff9a4d'], speed: 1.08,
      params: { depth: 1.05, crater: 0.4, grain: 5, settle: 0.5, spring: 1.5, shine: 1.2, ripples: 4, motes: 16, flecks: 0 },
    },
  },
  build(fx) { mend(fx, false); },
  reduced(fx) { mend(fx, true); },
});
