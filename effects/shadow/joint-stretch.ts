import { defineEffect } from '../../core/index.ts';
import { jointCast, jointProfile } from '../../shapes/joint-stretch.ts';

const duration = 1.6;

function smooth(t: number) {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

function lift(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { reach, rise, depth, radius, travel, separation, vessel, drift } = fx.p as Record<'reach' | 'rise' | 'depth' | 'radius' | 'travel' | 'separation' | 'vessel' | 'drift', number>;
  const jar = Math.round(vessel);
  const closing = jar ? 0 : separation;
  const motion = calm ? 0.42 : 1;
  const scale = 1.7 * Math.sqrt(fx.intensity);
  const size = (u: number) => scale * smooth(u / 0.12) * smooth((1 - u) / 0.21);
  const raised = (u: number) => smooth((u - 0.1) / travel) * (1 - smooth((u - 0.69) / 0.24));
  const open = (u: number) => closing * (1 - smooth((u - 0.16) / (travel * 0.86)));
  const projected = (u: number) => raised(u - 0.025) * motion;
  const length = (u: number) => (jar ? 0.42 : 0.72) + open(u) + reach * projected(u);
  const offset = (u: number) => drift * projected(u);
  const contactLength = (u: number) => open(u) + (length(u) - open(u)) * (0.88 - 0.28 * projected(u));
  const castColor = fx.recoloured('shadow', true) ? 'primary' : 'secondary';

  fx.shape(jointCast, {
    name: 'shadow', space: 'ground', dur: duration, size, color: 'dark', color2: castColor, glow: 0,
    p: {
      reach: length, drift: offset, depth: u => depth * (1 + 0.24 * projected(u)),
      split: u => open(u) / length(u), vessel: jar, soft: u => 0.025 + 0.065 * projected(u),
    },
  });
  fx.shape(jointCast, {
    name: 'contact', space: 'ground', dur: duration, size, color: 'dark',
    color2: fx.recoloured('contact', true) ? 'primary' : 'dark', glow: 0,
    p: {
      reach: contactLength, drift: offset,
      depth: u => depth * (0.79 - 0.33 * projected(u)), split: u => open(u) / contactLength(u),
      vessel: jar, soft: 0.02,
    },
  });
  fx.shape(jointProfile, {
    name: 'fitting', dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      height: u => radius + 0.045 + rise * raised(u) * motion,
      gap: open, radius, vessel: jar, gleam: raised,
    },
  });
  fx.sound('whoosh', { at: duration * 0.1, volume: 0.28 });
  if (closing > 0) fx.sound('hit', { at: duration * (0.16 + travel * 0.86), volume: 0.32 });
}

export default defineEffect({
  id: 'shadow.joint-stretch',
  title: 'Stretching shadow under a joint',
  category: 'shadow',
  use: 'Place at floor level beneath a pipe coupling to show its shadow lengthening as the joint lifts and settles.',
  find: {
    en: ['stretching shadow under joint', 'pipe fitting cast shadow', 'coupling lift', 'elongating contact shadow'],
    zh: ['接头下拉长的影子', '管件投影', '抬起接头', '接触阴影伸展'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration,
  extent: 1.62, extentMax: 1.74,
  kind: 'shadow', objects: ['fitting'],
  params: {
    reach: { default: 0.55, min: 0.24, max: 0.64, about: 'Extra length cast onto the floor at full lift.' },
    rise: { default: 0.54, min: 0.18, max: 0.62, about: 'Height that the object lifts clear of its resting place.' },
    depth: { default: 0.24, min: 0.14, max: 0.35, about: 'Front-to-back depth of the cast silhouette.' },
    radius: { default: 0.31, min: 0.23, max: 0.36, about: 'Radius of the collar or jar body.' },
    travel: { default: 0.43, min: 0.26, max: 0.58, about: 'Fraction of the play spent lifting the object.' },
    separation: { default: 0.1, min: 0, max: 0.42, about: 'Opening on each side before the collars meet; 0 starts joined.' },
    drift: { default: 0.16, min: -0.21, max: 0.21, about: 'Sideways displacement of the far shadow as it stretches.' },
    vessel: { default: 0, min: 0, max: 1, about: 'Use a round jar instead of a pipe coupling at 1.' },
  },
  variants: {
    pipeClose: {
      about: 'Two copper pipe ends slide together and their separate shadows join under the seam.',
      colors: ['#ffc275', '#663551', '#e26e39'], params: { separation: 0.42, rise: 0.2, reach: 0.28, depth: 0.32, travel: 0.54 },
    },
    liftedJar: {
      about: 'A stoppered jar lifts high while its round shadow stretches out beneath it.',
      colors: ['#95f7d9', '#225685', '#f5ba53'], params: { vessel: 1, radius: 0.36, reach: 0.64, rise: 0.62, drift: -0.2 },
    },
    lowSun: {
      about: 'A long narrow shadow slides left as a slim brass fitting rises slowly.',
      colors: ['#ffe99a', '#723f65', '#ea8c42'], speed: 0.72,
      params: { reach: 0.64, drift: -0.21, radius: 0.23, depth: 0.16, travel: 0.55, separation: 0 },
    },
    lanternFade: {
      about: 'A round lantern dims to a low amber glow while its narrow shadow stretches long across the floor.',
      colors: ['#d99543', '#301d38', '#ff8036'], speed: 0.56,
      params: { vessel: 1, reach: 0.64, depth: 0.28, radius: 0.29, rise: 0.38, travel: 0.58, drift: 0 },
    },
    hoistHeavy: {
      about: 'A heavy round load is hoisted high on a steady pull while its long shadow stretches out across the floor.',
      colors: ['#c9d2da', '#2b3440', '#ffb03a'], speed: 0.82,
      params: { vessel: 1, radius: 0.35, rise: 0.62, reach: 0.64, depth: 0.2, travel: 0.3, separation: 0, drift: 0.16 },
    },
    risingBeam: {
      about: 'One unbroken bar-shaped fitting lifts straight up while a single narrow shadow lengthens across the floor beneath it.',
      colors: ['#d6ecff', '#2f3a5c', '#ffd166'], speed: 0.86,
      params: { vessel: 0, radius: 0.23, rise: 0.62, reach: 0.64, depth: 0.17, travel: 0.42, separation: 0, drift: 0 },
    },
    forwardStrike: {
      about: 'A broad low shadow lunges far forward with a fast blow and snaps back as the blow settles.',
      colors: ['#e8f1ff', '#1e2438', '#ff3b30'], speed: 1.35,
      params: { vessel: 0, radius: 0.3, rise: 0.34, reach: 0.64, depth: 0.34, travel: 0.26, separation: 0, drift: 0 },
    },
  },
  build(fx) { lift(fx, false); },
  reduced(fx) { lift(fx, true); },
});
