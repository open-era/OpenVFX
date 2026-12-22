import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { crestedProfile, crownPlume } from '../../shapes/bird-crest-fan.ts';

function smooth(t: number) {
  return ease.smooth(Math.min(1, Math.max(0, t)));
}

function display(calm: boolean) {
  return (fx: Fx) => {
    const { count, length, width, spread, opening, lean, cap, bill } = fx.p as Record<
      'count' | 'length' | 'width' | 'spread' | 'opening' | 'lean' | 'cap' | 'bill', number>;
    const n = Math.round(count);
    const energy = Math.min(1.16, Math.sqrt(fx.intensity));
    const show = (u: number) => smooth(u / 0.12) * smooth((0.972 - u) / 0.185);
    const alpha = fx.look.solid > 0 ? 1 : (u: number) => smooth(show(u) / 0.44);
    const blink = fx.rand.range(0.136, 0.19);
    // The leading feather lifts first. The tips flex past the stop and settle in sequence.
    for (let i = 0; i < n; i++) {
      const lane = i / (n - 1);
      const side = 1 - 2 * lane;
      const root = -0.06 - side * 0.205;
      const foot = -0.096 - side * side * 0.055;
      const half = 0.5 * length * (1 - 0.21 * side * side) * fx.rand.range(0.959, 1.04);
      const span = width * Math.sqrt(9 / n) * fx.rand.range(0.93, 1.055);
      const delay = 0.135 + (1 - lane) * 0.095 + fx.rand.range(-0.009, 0.009);
      const start = 1.34 + side * 0.15;
      // A wide display uses the extra angle at the brow, not below the nape.
      const arc = spread * 0.5 * (0.8 + 0.2 * energy);
      const stop = Math.min(lean, 1.51 - arc) + side * arc;
      const lift = (u: number) => smooth((u - delay) / opening);
      const turn = (u: number) => {
        const t = (u - delay) / opening;
        if (calm) return stop + (start - stop) * 0.24 * (1 - lift(u));
        const flex = 0.1 * energy * Math.sin(6.4 * (t - 0.63)) * smooth((t - 0.63) / 0.28) * smooth((1.61 - t) / 0.72);
        return start + (stop - start) * (lift(u) + flex);
      };
      const reach = (u: number) => half * (calm ? 1 : 0.71 + 0.29 * lift(u));
      // Layer alternating plumes and coverts tightly behind the crown so they hug the skull at 45 degrees.
      const depthZ = (i % 2 === 0 ? -0.07 : 0.01) - 0.07 * side * side + 0.03 * side;
      const yaw = -side * 0.3;
      fx.shape(crownPlume, {
        name: i % 2 === 0 ? 'plumes' : 'coverts', glow: 0, alpha,
        facing: [Math.sin(yaw), 0, Math.cos(yaw)],
        color: i % 2 === 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        pos: u => [show(u) * (root - Math.sin(turn(u)) * reach(u)), show(u) * (foot + Math.cos(turn(u)) * reach(u)), show(u) * depthZ],
        size: [u => span * show(u), u => reach(u) * show(u) / 0.92], rot: turn,
        p: { bow: fx.rand.range(0.105, 0.245), cap: cap + fx.rand.range(-0.016, 0.016) },
      });
    }
    fx.shape(crestedProfile, {
      name: 'head', facing: 'upright', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha,
      size: u => 1.1 * show(u), pos: u => [0, -0.47 * show(u), 0.04 * show(u)],
      p: { bill, lid: u => calm ? 1 : 1 - 0.84 * smooth(1 - Math.abs(u - blink) / 0.049) },
    });
    fx.sound('whoosh', { at: 1.65 * (0.145 + 0.21 * opening), volume: 0.24 });
  };
}

export default defineEffect({
  id: 'nature.bird-crest-fan', category: 'nature', title: 'Bird crest opening',
  use: 'Play at the crown of an alert bird to fan its head feathers open, hiding the head when using your own sprite.',
  find: {
    en: ['bird head feathers opening', 'bird crest fanning open', 'cockatoo raising its crest', 'hoopoe display', 'alert bird spreading crown feathers'],
    zh: ['鸟头羽毛展开', '鸟冠羽张开', '凤头鹦鹉竖起冠羽', '戴胜开冠', '鸟头顶羽毛扇形展开'],
  },
  timing: 'once', duration: 1.65, events: ['spawn'], kind: 'figure', objects: ['head'],
  extent: 1.47, extentMax: 1.88, center: [0, 0.08],
  params: {
    count: { default: 9, min: 5, max: 11, about: 'Number of feathers in the crest, rounded to a whole number.' },
    length: { default: 1.44, min: 1.06, max: 1.78, about: 'Length of the tallest upright feather.' },
    width: { default: 0.226, min: 0.16, max: 0.29, about: 'Breadth of the vanes on each side of the quill.' },
    spread: { default: 1.95, min: 1.12, max: 2.52, about: 'Angle in radians between the two outer quills when open.' },
    opening: { default: 0.29, min: 0.17, max: 0.45, about: 'Fraction of the play it takes each feather to rise.' },
    lean: { default: 0.24, min: 0.04, max: 0.52, about: 'Rearward tilt of the open crest in radians.' },
    cap: { default: 0.72, min: 0.54, max: 0.83, about: 'Position of the contrasting stripe along the feather.' },
    bill: { default: 1, min: 0.62, max: 1.28, about: 'Length of the curved beak relative to the head.' },
  },
  variants: {
    hoopoe: { about: 'A broad copper fan with dark tips and a long bill for a courtship display.', colors: ['#ed9239', '#382539', '#ffc479', '#fff0cd'], params: { count: 11, spread: 2.47, bill: 1.28, lean: 0.12, cap: 0.64 } },
    cockatoo: { about: 'Five long, swept sulphur plumes lift slowly above a short beak.', colors: ['#ffe25a', '#594948', '#fff3cd', '#ffac34'], speed: 0.81, params: { count: 5, length: 1.72, width: 0.26, lean: 0.49, spread: 1.17, bill: 0.66 } },
    alarm: { about: 'A compact crest snaps straight up in a quick warning.', speed: 1.32, params: { length: 1.11, lean: 0.055, count: 7, opening: 0.17, width: 0.185 } },
    helmetPlume: { about: 'A wide upright fan of crimson and gold plumes opens with the head hidden, ready to crown a helmet.', colors: ['#d33a2c', '#3a2630', '#ffd24a', '#fff1c2'], params: { count: 11, length: 1.56, width: 0.215, spread: 2.42, opening: 0.31, lean: 0.08, cap: 0.7 }, parts: { head: { off: true } } },
  },
  build: display(false), reduced: display(true),
});
