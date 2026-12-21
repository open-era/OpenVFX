import { defineEffect } from '../../core/index.ts';
import { bentSleeve, sleeveSpill } from '../../shapes/bent-sleeve.ts';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.upper-arm-dimming', title: 'Light dimming down the upper arm', category: 'light',
  use: 'Place at the middle of the upper arm when suit power drains from shoulder to elbow.',
  find: {
    en: ['light dimming down upper arm', 'shoulder to elbow fade', 'bicep lights shutting off', 'armour sleeve losing power'],
    zh: ['上臂灯光逐渐变暗', '从肩膀到手肘熄灭', '手臂装甲断电'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.8, extent: 1.55, extentMax: 1.85,
  center: [.48, .06], kind: 'lamprow', objects: ['sleeve'], elemental: true,
  params: {
    bands: { default: 7, min: 4, max: 10, about: 'Number of luminous bands around the upper arm.' },
    girth: { default: 1, min: .78, max: 1.23, about: 'Thickness of the upper arm and the lights around it.' },
    length: { default: 1, min: .84, max: 1.16, about: 'Length of the arm from shoulder to elbow.' },
    thickness: { default: .55, min: .32, max: .78, about: 'Share of each band spacing filled with light.' },
    arc: { default: .1, min: .03, max: .19, about: 'Bowing of the bands around the bicep.' },
    travel: { default: .54, min: .33, max: .62, about: 'Fraction of the play between shoulder and elbow shutdown.' },
    falloff: { default: .48, min: .17, max: .73, about: 'How much dimmer the bands start near the elbow.' },
  },
  variants: {
    reserve: { about: 'Four thick amber bands shut down rapidly on low power.', colors: ['#ff972e','#60264c','#ffdb54'], params: { bands: 4, thickness: .75, travel: .35 }, speed: 1.25 },
    filament: { about: 'Fine violet threads wrap tightly around a narrow sleeve.', colors: ['#9474ff','#442780','#f4a0ff'], params: { bands: 10, thickness: .35, girth: .83, arc: .16 } },
    heavy: { about: 'A wide guard bleeds its charge slowly through broad green strips.', colors: ['#26df95','#165474','#c5ff83'], params: { girth: 1.22, falloff: .19, travel: .62, bands: 5 }, speed: .8 },
  },
  build(fx) {
    const { bands, girth, length, thickness, arc, travel, falloff } = fx.p as Record<'bands' | 'girth' | 'length' | 'thickness' | 'arc' | 'travel' | 'falloff', number>;
    const k = Math.sqrt(fx.intensity);
    const count = Math.round(bands);
    const flat = fx.look.solid > 0;
    const remain = (u: number) => 1 - smooth((u - .8) / .17);
    const body = (u: number) => k * (flat ? remain(u) : 1);
    fx.shape(bentSleeve, {
      name: 'sleeve', pos: u => [.16 * k + .32 * body(u),(-.81 * k + .87 * body(u)) * length],
      size: [u => 1.4 * body(u), u => 1.4 * length * body(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { girth, bands: count, bow: arc, weight: thickness }, alpha: flat ? 1 : remain,
    });
    // The bands share a sleeve axis but keep independent charge envelopes.
    for (let i = 0; i < count; i++) {
      const s = i / (count - 1);
      const t = .99 - .83 * s;
      const x = .16 - .32 * t;
      const y = -.81 + 1.62 * t;
      const radius = girth * (.241 + .125 * t + .046 * Math.sin(t * Math.PI));
      const start = .045 + travel * s;
      const charge = (u: number) => 1 - smooth((u - start) / .18);
      const strength = (1 - falloff * s) * (.91 + .09 * fx.rand.next());
      const gauge = 1.34 * length * k * thickness / (count - 1);
      const point = (a: number): [number, number] => [
        (x + a * radius) * k, (y + .198 * a * radius - arc * (1 - a * a)) * length * k,
      ];
      const end = start + .18;
      const power = (u: number) => charge(u * end);
      const band = (z: number) => point(2 * z - 1);
      fx.ribbon({ name: 'bands', dur: 1.8 * end, path: band, segments: 18, taper: z => .65 + .35 * Math.sin(Math.PI * z),
        width: u => gauge * Math.sqrt(strength) * power(u), color: ['secondary','primary','accent','core','accent','primary'],
        alpha: u => (flat ? 1 : strength) * power(u), glow: .48 });
    }
    fx.shape(sleeveSpill, {
      name: 'spill', size: [k, k * length], color: 'accent', color2: 'core', glow: .78,
      p: { girth, bands: count, bow: arc, weight: thickness, travel, loss: falloff, shift: -.27 + .32 * fx.rand.next() },
      dur: 1.8 * (travel + .225),
    });
    fx.sound('hit', { volume: .18, pitch: .71 });
  },
});
