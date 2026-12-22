import { defineEffect, fall, keys, lerp } from '../../core/index.ts';

/** How long the whole play lasts, in seconds: the slowest swing, the longest hang and the longest thinning fit in it. */
const DUR = 1.2;
/** Seconds the crescent hangs at full length between the end of the swing and the start of its thinning. */
const HANG = 0.1;
const TURN = 2 * Math.PI;

export default defineEffect({
  id: 'impact.weapon-impacts',
  title: 'Wide sweep ribbon',
  category: 'impact',
  kind: 'trail',
  objects: [],
  use: 'A heavy two-handed weapon sweeps through the air. Place it on the attacker and point it the way they face; a pale crescent hangs in front, then thins away from its tip to a faint shimmer.',
  find: {
    en: ['wide sweep', 'crescent', 'two-handed swing', 'heavy swing', 'sword sweep', 'weapon wake', 'hanging slash', 'air cut'],
    zh: ['横扫', '月牙刀光', '双手挥击', '残影刀光', '重击挥舞'],
  },
  events: ['attack.heavy', 'attack.melee'],
  timing: 'once',
  duration: DUR,
  extent: 2,
  extentMax: 3.6,
  elemental: true,
  params: {
    arcWidth: { default: 2.9, min: 1.4, max: TURN, about: 'Angle the swing covers in radians, from a short chop to a full turn at 2π.' },
    reach: { default: 1.8, min: 1.1, max: 3.2, about: 'Radius of the crescent in units, from the wielder to the blade.' },
    thickness: { default: 0.75, min: 0.3, max: 1.3, about: 'Width at the middle in units; sharp tips on open sweeps meet in a narrow band on a full turn.' },
    bladeSpeed: { default: 1, min: 0.6, max: 2.2, about: 'How fast the blade crosses the arc: 0.6 a ponderous sweep, 2.2 a snap.' },
    fadeLength: { default: 0.5, min: 0.2, max: 0.7, about: 'Seconds the crescent takes to thin away from its tip once the swing is done.' },
    shimmer: { default: 30, min: 6, max: 60, about: 'How many motes of light hang where the blade passed, for a swing of the default angle and reach.' },
    tilt: { default: 0, min: -1.2, max: 1.2, about: 'Turns the whole swing about the wielder, in radians: 0 sweeps across the front, positive lifts it upward.' },
    drift: { default: 0.5, min: 0, max: 1.5, about: 'How fast the shimmer slides along the blade path, as a share of a radian per second; 0 for motes that hang still.' },
  },
  variants: {
    heavy: { about: 'A huge, slow, thick sweep that hangs a long time before it lets go.', scale: 1.25, speed: 0.8, params: { thickness: 1.2, bladeSpeed: 0.7, fadeLength: 0.7, shimmer: 50 } },
    flash: { about: 'A fast, thin slice that is gone almost at once, with only a few motes.', params: { arcWidth: 2.2, thickness: 0.35, bladeSpeed: 2.2, fadeLength: 0.25, shimmer: 8 } },
    ember: { about: 'A glowing orange sweep that leaves a rich cloud of embers.', colors: ['#ff8a2a', '#c8321a', '#ffd9a0', '#ff5a1a'], params: { shimmer: 56, drift: 1.2 } },
    frost: { about: 'A cold blue crescent whose shimmer hangs perfectly still.', colors: ['#9fdcff', '#4a8dff', '#ffffff', '#6fe8ff'], params: { drift: 0, shimmer: 44 }, parts: { haze: { off: true } } },
    reaper: { about: 'A full circle of pale violet light, as if swung round the wielder.', colors: ['#d4c2ff', '#6a3dff', '#ffffff', '#b04dff'], params: { arcWidth: TURN, reach: 2.2, bladeSpeed: 0.8 } },
  },
  source: 'weapon-impacts/wide-sweep-ribbon',
  build(fx) {
    const { arcWidth, reach, thickness, bladeSpeed, fadeLength, tilt } = fx.p;
    const swing = Math.min(0.4, 0.2 / bladeSpeed);
    const thin0 = swing + HANG;
    const total = Math.min(DUR - 0.02, thin0 + fadeLength);
    const a0 = tilt + arcWidth / 2;
    const a1 = tilt - arcWidth / 2;
    const soft = fx.look.edge > 0.2;
    const pixel = fx.look.theme.pixel > 0;
    
    // The outer rim of every part sits on one circle of the swing's radius and the body grows inward from it, as a
    // crescent does: its width is carried by the path (the radius is pulled in by half the band's width at each point).
    // A closed path needs matching nonzero widths and a smooth tangent where its ends meet.
    const closed = arcWidth === TURN;
    const horns = (s: number): number => closed
      ? 0.42 + 0.58 * Math.sin(Math.PI * s) ** 2
      : Math.sin(Math.PI * s) ** 0.8;
    const segments = closed ? 72 : 36;
    /** A path round the swing bowing forward in 3D so the crescent cleaves through space instead of lying flat. */
    const arc = (wide: (u: number) => number, gap: number, dz: number) => (s: number, u: number): [number, number, number] => {
      const a = lerp(a0, a1, s);
      const r = reach - gap - (wide(u) * horns(s)) / 2;
      const z = reach * 0.3 * Math.cos(a - tilt) + dz;
      return [Math.cos(a) * r, Math.sin(a) * r, z];
    };
    // The blade runs out to its full length in the swing, hangs, then its head draws back along the path: the crescent
    // thins from its tip inward. The width thins with it, so the last of it is a sliver, not a blunt stub.
    const head = keys([0, 0], [swing / total, 1], [thin0 / total, 1], [1, 0]);
    const grow = keys([0, 0.3], [swing / total, 1], [thin0 / total, 1], [1, 0.1]);
    const width = (w: number) => (u: number) => w * grow(u);

    const hazeW = width(thickness * 1.3);
    const bodyW = width(thickness);
    const edgeW = width(thickness * 0.14);
    fx.ribbon({
      name: 'haze', dur: total, path: arc(hazeW, 0.03, -0.012), head, tail: 0, width: hazeW, taper: horns,
      color: closed ? ['accent', 'secondary', 'accent'] : ['accent', 'secondary'], alpha: fall(0.6), glow: 0.8, segments,
    });
    fx.ribbon({
      name: 'crescent', dur: total, path: arc(bodyW, 0.02, 0), head, tail: 0, width: bodyW, taper: horns,
      color: closed ? ['primary', 'secondary', 'primary', 'core', 'primary'] : ['secondary', 'primary', 'core'], alpha: 1, glow: 0.8, segments,
    });
    fx.ribbon({
      name: 'edge', dur: total, path: arc(edgeW, 0, 0.012), head, tail: 0, width: edgeW, taper: horns,
      color: closed ? ['primary', 'core', 'primary'] : ['primary', 'core', 'core'], alpha: 1, glow: 1, segments,
    });

    // Shimmer: motes of light left along the path once the blade has passed. They come out as the crescent thins.
    const along = Math.max(0.4, (reach * arcWidth) / (1.8 * 2.9)) ** 0.8;
    const n = Math.max(3, Math.round(fx.p.shimmer * along));
    const at = swing * 0.8;
    const emit = Math.max(0.1, total - at - 0.05);
    fx.sprites({
      name: 'shimmer', sprite: 'flare', count: n * fx.intensity, at, emit, life: [0.3, Math.max(0.35, Math.min(0.6, DUR - 0.03 - at - emit * 0.5))],
      from: { shape: 'arc', r: reach, a0: a1, a1: a0 }, depthOffset: reach * 0.2, orbit: [-fx.p.drift * 0.4, fx.p.drift * 0.4],
      size: soft ? [0.1, 0.2] : pixel ? [0.06, 0.1] : [0.09, 0.15], sizeOver: keys([0, 0.3], [0.2, 1], [0.7, 0.8], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });

    fx.sound('whoosh');
  },
});
