import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';

const round = (s: number) => Math.sqrt(Math.max(0, 4 * s * (1 - s)));

export default defineEffect({
  id: 'footstep.beetle-cobweb', title: 'Beetle tracks fading on a cobweb', category: 'footstep',
  use: 'Centre on a cobweb to reveal a beetle’s crossing as tiny forked prints that fade along the silk.',
  find: {
    en: ['beetle tracks fading on cobweb', 'tiny insect footsteps on spider silk', 'vanishing bug prints along web strands', 'beetle claw trail'],
    zh: ['蛛网上逐渐消失的甲虫足迹', '蜘蛛丝上的昆虫脚印', '小虫爬过蛛网', '甲虫爪痕'],
  },
  events: ['footstep'], timing: 'once', duration: 2.6, extent: 2.55, extentMax: 3.35,
  kind: 'trace', objects: ['spokes', 'silk'], elemental: true,
  params: {
    radius: { default: 2.2, min: 1.55, max: 2.95, about: 'Radius of the web in effect units.' },
    thread: { default: 0.066, min: 0.05, max: 0.087, about: 'Thickness of the main supporting threads.' },
    slack: { default: 0.095, min: 0.035, max: 0.165, about: 'Fraction of each arc pulled towards the hub between spokes.' },
    count: { default: 7, min: 5, max: 9, about: 'Number of alternating three-foot landings.' },
    print: { default: 0.111, min: 0.09, max: 0.135, about: 'Claw print half-length in web radii.' },
    fork: { default: 0.42, min: 0.23, max: 0.62, about: 'Distance each claw spreads from the centre of its pad.' },
    cross: { default: 1.35, min: 0.88, max: 1.6, about: 'Seconds between the first and last landings.' },
    linger: { default: 0.98, min: 0.64, max: 1.46, about: 'How long a step remains before the trail clears.' },
    drops: { default: 9, min: 3, max: 15, about: 'Dew beads caught in the web.' },
  },
  variants: {
    scurry: { about: 'Close-set green steps race along taut silk and vanish quickly.', speed: 1.35,
      params: { count: 9, print: 0.094, cross: 1.08, linger: 0.68, slack: 0.04 }, colors: ['#7ddac0', '#327a83', '#edff5a'] },
    heavyTread: { about: 'Five broad amber claw marks press into deep loops of silk.', speed: 0.84,
      params: { count: 5, print: 0.12, fork: 0.6, slack: 0.16, thread: 0.081, drops: 4 }, colors: ['#f09e46', '#985787', '#ffe589'] },
    frostTrace: { about: 'Long-lived ice blue tracks cross a wide web strung with frozen dew.',
      params: { radius: 2.8, thread: 0.05, linger: 1.46, drops: 15, cross: 1 }, colors: ['#81cdfe', '#5365ab', '#baffef'] },
    antTrail: { about: 'Tiny clay-brown ant prints march in a dense line over dry earth-toned soil contours and fade away.', speed: 0.84,
      params: { radius: 2.55, count: 9, print: 0.09, fork: 0.23, thread: 0.087, slack: 0.035, cross: 1.2, linger: 1.46, drops: 3 },
      parts: { dew: { off: true }, spokes: { off: true } }, colors: ['#a98560', '#6d5138', '#f5c98a', '#fff5d8'] },
  },
  build(fx) {
    const { radius, thread, slack, count, print, fork, cross, linger, drops } = fx.p as Record<
      'radius' | 'thread' | 'slack' | 'count' | 'print' | 'fork' | 'cross' | 'linger' | 'drops', number>;
    const k = Math.sqrt(fx.intensity), r = radius * k;
    const flat = fx.look.solid > 0;
    const tilt = fx.rand.range(-0.21, 0.21);
    const hub = fx.rand.range(-0.18, -0.08);
    const spokes: Vec2[] = [];
    for (let i = 0; i < 12; i++) {
      const angle = i * TAU / 12 + tilt + fx.rand.range(-0.065, 0.065);
      const reach = fx.rand.range(0.91, 1.04);
      spokes.push([reach * Math.cos(angle), reach * 0.86 * Math.sin(angle) - hub]);
    }
    // The cross threads and both rows of footprints use the same bowed 3D funnel spans over the ground.
    const silk = (index: number, ring: number): Vec3 => {
      const i = Math.floor(index), s = index - i;
      const [ax, ay] = spokes[i % 12]!;
      const [bx, by] = spokes[(i + 1) % 12]!;
      const sag = 4 * slack * s * (1 - s);
      const d = r * ring * (1 - sag);
      const z = r * (0.04 + 0.14 * Math.pow(ring, 1.35) - 0.045 * ring * sag);
      return [d * (ax + (bx - ax) * s), r * hub + d * (ay + (by - ay) * s), Math.max(0.015, z)];
    };
    const span = 2.48;
    const veil = (u: number) => ease.inOut(clamp01(u * 11)) * ease.inOut(clamp01((1 - u) * 4));
    const retract = (u: number) => fx.reduced ? 1 : ease.inOut(clamp01((1 - u) * 5.5));
    const line = thread * k * (fx.look.theme.pixel > 0 ? 1.32 : 1);
    for (let i = 0; i < 12; i++) {
      fx.ribbon({ name: 'spokes', space: 'ground', dur: span, segments: 6, head: retract, path: s => silk(i, s * 1.055),
        width: u => line * veil(u), taper: s => 1 - 0.72 * s ** 5,
        alpha: flat ? 1 : u => 0.82 * veil(u), color: ['secondary', 'primary', 'secondary'], glow: 0.06 });
    }
    for (const ring of [0.21, 0.39, 0.59, 0.81, 0.96]) {
      fx.ribbon({ name: 'silk', space: 'ground', dur: span, segments: ring < 0.5 ? 24 : 36, path: s => silk(s * 12, ring),
        width: u => line * (ring === 0.96 ? 0.58 : 0.84) * veil(u) * (fx.reduced ? 1 : clamp01((retract(u) - ring + 0.18) / 0.22)), taper: () => 1,
        alpha: flat ? 1 : u => 0.74 * veil(u), color: ring === 0.59 || ring === 0.81 ? 'primary' : 'secondary', glow: 0.04 });
    }
    for (let i = 0; i < Math.round(drops); i++) {
      const pos = silk(fx.rand.range(0, 12), [0.39, 0.96, 0.21, 0.81][i % 4]!);
      const bead = r * fx.rand.range(0.017, 0.037);
      const drop = (u: number) => bead * veil(u) * (fx.reduced ? 1 : retract(u) * (1 + 0.16 * Math.sin(9 * u + i)));
      fx.ribbon({ name: 'dew', space: 'ground', dur: span, segments: 4, color: ['primary', 'core', 'primary'], glow: 0.25,
        path: (s, u) => [pos[0] + (2 * s - 1) * drop(u), pos[1], pos[2] + drop(u) * 0.45], width: u => 2 * drop(u), taper: round });
    }
    const steps = Math.round(count), stride = 5.3 / (steps - 1);
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1), beat = 0.11 + cross * t;
      const centre = 5.65 - t * 5.3 + fx.rand.range(-0.035, 0.035);
      // Fore and hind feet on one strand, middle foot on the other; swap on the next beat.
      for (let leg = -1; leg <= 1; leg++) {
        const outer = (i % 2 === 0) !== (leg === 0);
        const index = centre - leg * Math.min(stride * 0.35, 0.31);
        const ring = outer ? 0.81 : 0.59;
        const pos = silk(index, ring);
        const rot = tilt + index * TAU / 12 - Math.PI / 2 + (outer ? 1 : -1) * (0.7 - leg * 0.37);
        const at = fx.reduced ? 0.1 : beat + (leg + 1) * 0.016;
        const dur = fx.reduced ? 2.32 : Math.min(2.46 - at, linger * fx.rand.range(0.94, 1.06));
        const spacing = Math.min(1, stride / 0.88) * (1 - slack * 0.55);
        const size = r * print * spacing * (outer ? 1.06 : 0.92) * fx.rand.range(0.94, 1.06);
        const fade = (u: number) => 1 - ease.inOut(clamp01((u - 0.32) / 0.68));
        const press = (u: number) => ease.outCubic(clamp01(u * dur / (fx.reduced ? 0.36 : 0.075)));
        const reach = (u: number) => size * press(u) * (flat ? fade(u) : 0.52 + 0.48 * fade(u));
        const dx = Math.cos(rot), dy = Math.sin(rot);
        const point = (x: number, y: number, u: number): Vec3 => [
          pos[0] + reach(u) * (x * dx - y * dy),
          pos[1] + reach(u) * (x * dy + y * dx),
          Math.max(0.01, pos[2] - 0.012 * press(u) * r),
        ];
        const contact = { name: outer ? 'outerClaws' : 'innerClaws', space: 'ground' as const, at, dur,
          alpha: flat ? 1 : fade, glow: 0.26, segments: 2 };
        fx.ribbon({ ...contact, segments: 4, path: (s, u) => point(s - 0.85, 0, u),
          width: u => 0.8 * reach(u), taper: round, color: ['accent', 'accent', 'core'] });
        for (const side of [-1, 1]) {
          fx.ribbon({ ...contact, path: (s, u) => point(s - 0.17, side * (0.08 + fork * s * (1.5 - 0.5 * s)), u),
            width: u => 0.39 * reach(u), taper: s => 1 - 0.82 * s * s, color: ['core', 'accent'] });
        }
      }
      fx.sound('step', { at: beat, volume: 0.095, pitch: fx.rand.range(1.6, 1.9) });
    }
  },
});
