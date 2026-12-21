import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { owlMask, owlWings } from '../../shapes/owl-pale-trail.ts';

const smooth = (u: number) => ease.smooth(Math.min(1, Math.max(0, u)));

export default defineEffect({
  id: 'nature.owl-pale-trail',
  title: 'Owl flying with a pale trail',
  category: 'nature',
  use: 'Place at the midpoint of a spirit owl’s flight as it swoops right and leaves ribbons of moonlight behind.',
  find: {
    en: ['owl flying with pale trail', 'spirit owl flyby', 'owl swooping with a luminous wake', 'moonlit owl flight'],
    zh: ['猫头鹰飞过留下淡色拖尾', '灵枭掠过', '月光猫头鹰', '飞行的猫头鹰光迹'],
  },
  events: ['spell.cast', 'dash'],
  timing: 'once', duration: 1.9, extent: 3.55, extentMax: 4.45,
  elemental: true, kind: 'trail', objects: ['wings', 'owl'],
  params: {
    size: { default: 1.58, min: 1.16, max: 1.94, about: 'Half span of the owl in flight.' },
    distance: { default: 4.5, min: 3.3, max: 5.6, about: 'Distance flown from left to right.' },
    dip: { default: 0.88, min: 0.24, max: 1.45, about: 'Depth of the swoop below the entry height.' },
    beats: { default: 2.7, min: 1.2, max: 4.1, about: 'Wingbeats during the crossing.' },
    length: { default: 0.65, min: 0.38, max: 0.82, about: 'Fraction of the flight traced by the pale wake.' },
    width: { default: 0.32, min: 0.14, max: 0.47, about: 'Width of the luminous centre of the trail.' },
    threads: { default: 3, min: 1, max: 6, about: 'Number of finer strands twisting around the wake.' },
  },
  variants: {
    snowGlide: { about: 'A large snowy owl glides slowly on a long silver wake.', speed: 0.78,
      colors: ['#87b5db', '#313968', '#e7fbff', '#fffaff'], params: { size: 1.91, beats: 1.25, dip: 0.32, length: 0.75 } },
    swiftScout: { about: 'A small scout crosses quickly with a single narrow streamer.', speed: 1.32,
      params: { size: 1.2, distance: 5.5, width: 0.14, length: 0.38, threads: 1, beats: 3.7 } },
    duskDive: { about: 'A violet owl dips low and draws a broad fan of sunset light.',
      colors: ['#c184ec', '#49206b', '#ffbc76', '#fff4cf'], params: { dip: 1.44, width: 0.4, threads: 6, distance: 3.8 } },
  },
  build(fx) {
    const { size, distance, dip, beats, length, width, threads } = fx.p as Record<
      'size' | 'distance' | 'dip' | 'beats' | 'length' | 'width' | 'threads', number>;
    const calm = fx.reduced;
    const phase = fx.rand.range(-0.6, 0.6);
    const tilt = fx.rand.range(-0.24, 0.24);
    const drift = fx.rand.range(0, TAU);
    const span = size * Math.pow(fx.intensity, 0.18);
    const beat = (u: number) => phase + TAU * beats * u * (calm ? 0.32 : 1);
    const flight = (u: number): Vec2 => {
      const x = (u - 0.5 - 0.034 * Math.sin(TAU * u)) * distance * (calm ? 0.54 : 1);
      const y = dip * (0.62 - Math.sin(Math.PI * u)) + tilt * (u - 0.5) - 0.06 * Math.sin(beat(u));
      return [x, y * (calm ? 0.32 : 1)];
    };
    const scale = (u: number) => span * smooth(u / 0.14) * smooth((0.90 - u) / 0.16);
    const dissolve = (u: number) => smooth((0.955 - u) / 0.15);
    const wake = (u: number) => width * Math.sqrt(fx.intensity) * smooth(u / 0.25) * smooth((0.955 - u) / 0.22);
    // Sample the earlier flight, then let the tail catch up as the bird slips away.
    const track = (s: number, u: number, offset: number): Vec2 => {
      const age = Math.min(u, length) * (1 - s) * smooth((0.99 - u) / 0.28);
      const [x, y] = flight(u - age);
      const plume = scale(u) * (0.15 + (calm ? 0.61 : 0.40) * (1 - s));
      return [x - plume, y - scale(u)*0.085 + offset];
    };
    fx.ribbon({ name: 'wake', dur: fx.duration, alpha: dissolve, segments: 36,
      path: (s, u) => track(s, u, 0), width: wake, taper: s => Math.sqrt(s) * (1.46 - 0.66*s),
      color: ['primary', 'core', 'core'], glow: 0.36 });
    const count = Math.max(1, Math.round(threads * Math.sqrt(fx.intensity)));
    for (let i = 0; i < count; i++) {
      const twist = drift + TAU*i/count;
      const spread = fx.rand.range(0.78, 1.24);
      fx.ribbon({ name: 'wisps', dur: fx.duration, alpha: dissolve, segments: 32,
        path: (s, u) => track(s, u, spread * wake(u) * (1-s) * 1.85 * Math.sin(twist + 4.5*s - u*(calm ? 0.7 : 3))),
        width: u => wake(u) * 0.27, taper: s => Math.sin(Math.PI*s) ** 0.7,
        color: i % 2 ? ['primary', 'core'] : ['accent', 'core'], glow: 0.38 });
    }
    fx.shape(owlWings, { name: 'wings', dur: fx.duration, pos: flight, size: scale,
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { beat: u => Math.sin(beat(u)) * (calm ? 0.28 : 1), curl: u => -Math.cos(beat(u)) * (calm ? 0.2 : 1) } });
    fx.shape(owlMask, { name: 'owl', dur: fx.duration, pos: flight, size: u => scale(u)*0.60,
      color: 'secondary', color2: 'accent', color3: fx.look.backdrop === 'light' ? 'primary' : 'core', glow: 0,
      p: { gaze: u => 0.025 + 0.014*Math.sin(TAU*u + phase) } });
    fx.sound('whoosh', { at: 0.12, pitch: 0.82, volume: 0.38 });
    fx.sound('sweep', { at: 0.82, pitch: 1.18, volume: 0.26 });
  },
});
