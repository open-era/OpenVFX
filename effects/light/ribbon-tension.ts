import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';

function build(fx: Fx) {
  const { length, thickness, slack, pull, cinch, twist, sheen } = fx.p as Record<
    'length' | 'thickness' | 'slack' | 'pull' | 'cinch' | 'twist' | 'sheen', number>;
  const calm = fx.reduced;
  const bias = (fx.rand.next() - 0.5) * 0.32;
  const fold = 0.21 + fx.rand.next() * 0.1;
  const span = length / 2;
  const depth = slack * span;
  const breadth = thickness * Math.sqrt(fx.intensity);
  // The ends take up the slack quickly, then feed it back more slowly.
  const loose = (u: number) => {
    const v = u < cinch ? u / cinch : (1 - u) / (1 - cinch);
    const bend = 0.5 + 0.5 * Math.cos(Math.PI * v);
    return calm ? 0.44 + 0.2 * bend : bend * (0.7 + 0.3 * bend);
  };
  const path = (zOff: number) => (s: number, u: number): [number, number, number] => {
    const t = 2 * s - 1;
    const bow = loose(u);
    const drift = calm ? 0 : Math.sin(2 * Math.PI * u) * 0.15;
    const drop = (1 - t * t) * (1 + (bias + drift) * t);
    const breeze = calm ? 0 : Math.sin(Math.PI * t + 2 * Math.PI * u);
    const z = depth * (0.24 + 0.48 * bow) * (1 - t * t) * (0.78 + 0.35 * breeze) + zOff;
    return [span * t * (1 - pull * bow), depth * (0.38 - bow * drop), z];
  };
  // The hem rolls edge-on at two folds; all three faces share the same spine with subtle depth separation.
  const taper = (s: number) => 1 - twist * Math.sin(Math.PI * (2 * s + 0.5 - 2 * fold)) ** 8;
  const width = (u: number) => breadth * (0.86 + 0.14 * loose(u));
  const band = { taper, segments: 64, head: 1, tail: 0,
    close: {
      size: (v: number) => Math.max(0, 1 - v * 1.8) ** 1.35,
      alpha: (v: number) => Math.min(1, Math.max(0, (0.55 - v) * 4)),
    } };
  fx.ribbon({ ...band, path: path(-0.025), name: 'hem', width, color: 'secondary', glow: 0 });
  fx.ribbon({ ...band, path: path(0), name: 'silk', width: u => width(u) * 0.82,
    color: ['primary', 'core', 'primary', 'primary', 'core', 'primary'], glow: 0.08 });
  fx.ribbon({ ...band, path: path(0.025), name: 'sheen', width: u => width(u) * sheen * (1.12 - 0.42 * loose(u)),
    color: ['accent', 'core', 'core', 'core', 'accent', 'core', 'core', 'core', 'accent'], glow: 0.18 });
  fx.sound('hit', { at: cinch * fx.duration, volume: 0.12 });
}

export default defineEffect({
  id: 'light.ribbon-tension', title: 'Pale ribbon tension', category: 'light',
  use: 'Place between two grips to show a pale silk ribbon pulling taut and drooping again while power gathers.',
  find: {
    en: ['pale ribbon tightens and loosens', 'silk ribbon pulled taut then slack', 'repeating ribbon tension', 'sagging luminous band', 'stretch and relax a tether'],
    zh: ['浅色丝带一紧一松', '缎带反复拉紧放松', '绷直又下垂的丝带', '发光飘带松紧循环'],
  },
  events: ['charge.gather'], timing: 'loop', duration: 2, attack: 0.12, release: 0.4,
  extent: 2.6, extentMax: 3.6, kind: 'cord', objects: [], elemental: true,
  params: {
    length: { default: 4.6, min: 3, max: 6.4, about: 'Distance between the ends when pulled tight.' },
    thickness: { default: 0.49, min: 0.22, max: 0.62, about: 'Full width of the relaxed fabric in units.' },
    slack: { default: 0.7, min: 0.32, max: 0.94, about: 'Depth of the hanging bow relative to half the taut length.' },
    pull: { default: 0.22, min: 0.08, max: 0.35, about: 'Fraction of the span the ends give back as tension eases.' },
    cinch: { default: 0.39, min: 0.25, max: 0.68, about: 'Fraction of each cycle spent drawing the ends apart.' },
    twist: { default: 0.48, min: 0.1, max: 0.68, about: 'How far the satin turns edge on at each fold.' },
    sheen: { default: 0.53, min: 0.24, max: 0.69, about: 'Share of the ribbon width taken by its pearly highlight.' },
  },
  variants: {
    drawstring: { about: 'A fine cord snaps tight with only a little slack.', params: { thickness: 0.23, slack: 0.35, cinch: 0.26, twist: 0.12 }, speed: 1.35 },
    sash: { about: 'A broad ceremonial sash settles into a deep, slow drape.', params: { thickness: 0.58, slack: 0.91, pull: 0.31, cinch: 0.6 }, speed: 0.7 },
    shortLoop: { about: 'A short bright tie rolls sharply at its two folds.', params: { length: 3.1, twist: 0.66, sheen: 0.68, pull: 0.28 }, hue: 75 },
    wireBraid: { about: 'A thin twisted copper wire braid sags loose and then pulls tight again.', colors: { primary: '#9a5a2e', secondary: '#d99a5b', core: '#ffe2ba', accent: '#fff7e8' }, params: { length: 3.8, thickness: 0.34, slack: 0.84, pull: 0.3, cinch: 0.52, twist: 0.68, sheen: 0.4 }, speed: 0.9, glow: 0.85, brightness: 1.1 },
    dancerBraid: { about: 'A wide two-tone silk braid sways slowly between two grips with deep twists and a warm festival glow.', colors: { primary: '#d13c6e', secondary: '#e8891f', core: '#ffd8b0', accent: '#fff0d6' }, params: { length: 5.2, thickness: 0.52, slack: 0.86, pull: 0.12, cinch: 0.56, twist: 0.68, sheen: 0.58 }, speed: 0.78, glow: 0.3 },
  },
  build,
  reduced: build,
});
