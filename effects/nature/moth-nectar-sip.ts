import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { sipBloom, sipWing } from '../../shapes/moth-nectar-sip.ts';

const phase = (u: number, a: number, b: number) => ease.smooth(Math.max(0, Math.min(1, (u - a) / (b - a))));

export default defineEffect({
  id: 'nature.moth-nectar-sip', title: 'Moth unrolls its tongue into a flower', category: 'nature',
  use: 'Play midway between a hovering moth and a flower when the moth reaches into the bloom to sip nectar.',
  find: {
    en: ['moth tongue reaching into flower', 'moth uncoils proboscis', 'hawkmoth sipping nectar', 'moth feeding on a blossom', 'insect tongue curls back up'],
    zh: ['飞蛾伸舌探入花心', '天蛾吸食花蜜', '飞蛾展开卷吸式口器', '悬停采蜜', '吸管卷起'],
  },
  timing: 'once', duration: 2.8, extent: 2.48, extentMax: 2.95,
  events: ['pickup.health'], kind: 'cord', objects: ['moth', 'wings', 'flower', 'stem'], elemental: true,
  params: {
    span: { default: 1, min: 0.72, max: 1.22, about: 'Length of the wing fan relative to the body.' },
    flutter: { default: 3.1, min: 1.3, max: 4.8, about: 'Hovering wing beats per second.' },
    bloom: { default: 1.05, min: 0.76, max: 1.32, about: 'Radius of the open flower in units.' },
    petals: { default: 6, min: 4, max: 9, about: 'Number of notched petals around the nectar well.' },
    coil: { default: 0.29, min: 0.21, max: 0.39, about: 'Outside radius of the curled tongue in units.' },
    width: { default: 0.095, min: 0.065, max: 0.145, about: 'Thickness of the feeding tube at the mouth.' },
    reach: { default: 0.46, min: 0.32, max: 0.57, about: 'Point in the play when the tongue reaches the nectar.' },
    pollen: { default: 13, min: 5, max: 26, about: 'Pollen grains disturbed by contact with the flower.' },
  },
  variants: {
    dusk: { about: 'A broad indigo moth drinks slowly from a pale evening flower.', speed: 0.81,
      colors: ['#8785ef', '#523675', '#ffbd8c', '#fff8d6'], params: { span: 1.21, flutter: 1.6, bloom: 1.18, petals: 5, reach: 0.55 } },
    hawkmoth: { about: 'A swift narrow-winged visitor makes a quick sip from a small trumpet bloom.', speed: 1.22,
      colors: ['#ed9230', '#803e3c', '#f35476', '#fff1b7'], params: { span: 0.8, flutter: 4.5, bloom: 0.8, coil: 0.22, reach: 0.34, pollen: 7 } },
    pollenShower: { about: 'A large many-petalled blossom sheds a thick cloud of pollen as the tongue enters.',
      colors: ['#67c894', '#235978', '#e593d9', '#fff695'], params: { petals: 9, bloom: 1.32, pollen: 26, width: 0.13, coil: 0.38 } },
  },
  build(fx) {
    const { span, flutter, bloom, petals, coil, width, reach, pollen } = fx.p as Record<
      'span' | 'flutter' | 'bloom' | 'petals' | 'coil' | 'width' | 'reach' | 'pollen', number>;
    const calm = fx.reduced === true;
    const k = Math.sqrt(fx.intensity);
    const beat = fx.rand.angle();
    const turn = fx.rand.angle();
    const spot = 0.17 + 0.12 * Math.cos(turn);
    const opening = (u: number) => phase(u, 0, 0.125) * (1 - phase(u, 0.81, 0.985));
    const feed = (u: number) => phase(u, 0.14, reach) * (1 - phase(u, 0.67, 0.86));
    const probe = (u: number) => calm ? 0.78 + 0.22 * feed(u) : feed(u);
    const ribbonAlpha = (u: number) => 1 - phase(u, 0.93, 0.985);
    const pose = (u: number) => k * opening(u);
    const point = (u: number, x: number, y: number): Vec2 => [pose(u) * x, pose(u) * y];
    const pulse = (u: number) => phase(u, reach - 0.02, reach + 0.05) * (1 - phase(u, reach + 0.05, reach + 0.17));
    const bx = 1.16, by = -0.53;
    const headX = (u: number) => -0.59 - (calm ? 0 : 0.22 * (1 - feed(u)));
    const headY = (u: number) => 0.32 + (calm ? 0 : 0.16 * (1 - feed(u)) + 0.052 * Math.sin(beat + 4 * TAU * u));
    const local = (u: number, x: number, y: number) => point(u, headX(u) + x, headY(u) + y);

    fx.ribbon({ alpha: ribbonAlpha, name: 'stem', color: ['secondary', 'primary'], width: u => pose(u) * 0.13, taper: s => 1.1 - 0.38*s,
      path: (s, u) => point(u, bx + 0.58 * (1 - s*s), by - 1.69 * (1 - s)) });
    for (const side of [-1, 1]) {
      fx.ribbon({ alpha: ribbonAlpha, name: 'stem', color: ['secondary', 'primary', 'secondary'], width: u => pose(u) * (side < 0 ? 0.41 : 0.3),
        taper: s => Math.sin(Math.PI*s) ** 0.82, path: (s, u) => point(u, 1.68 + side * s * (side < 0 ? 1.06 : 0.66),
          -1.94 + 0.56*s + 0.12*Math.sin(Math.PI*s) + side*0.07) });
    }
    fx.shape(sipBloom, { name: 'flower', pos: u => point(u, bx, by), rot: u => turn + 0.08*pulse(u),
      size: u => bloom * pose(u) * (1 + 0.055*pulse(u)), color: 'accent', color2: 'secondary', color3: 'core', p: { petals: Math.round(petals) } });

    // Lift the far wing almost vertically and sweep the near pair back about the same hinge.
    const flap = (u: number) => calm ? 0.48 : 0.5 + 0.5 * Math.cos(beat + TAU * flutter * fx.duration * u);
    for (const [dx, dy, sweep, far] of [[-0.26, 1.55, 0.46, true], [-1.18, 0.58, 0.32, true], [-1.04, 1.39, 0.68, false]] as const) {
      const x = (u: number) => (dx - 0.24 * sweep * flap(u)) * span;
      const y = (u: number) => dy * (1 - sweep * flap(u)) * span;
      fx.shape(sipWing, { name: 'wings', pos: u => local(u, -0.41 + x(u)/2, 0.06 + y(u)/2),
        size: u => pose(u) * 1.24 * Math.hypot(x(u), y(u)) / 2.34, rot: u => Math.atan2(y(u), x(u)) - 3*Math.PI/4,
        color: far ? 'accent' : 'primary', color2: 'secondary', color3: far ? 'primary' : 'core', p: { spot } });
    }
    fx.ribbon({ alpha: ribbonAlpha, name: 'moth', width: u => 0.34 * pose(u), color: ['secondary', 'primary', 'secondary', 'primary', 'secondary'],
      path: (s, u) => local(u, -1.34 + 1.3*s, -0.15 + 0.2*s + 0.09*Math.sin(s*Math.PI)), taper: s => Math.sin(s*Math.PI) ** 0.58 });
    for (const side of [-1, 1]) {
      fx.ribbon({ alpha: ribbonAlpha, name: 'moth', color: ['secondary', 'primary'], width: u => pose(u) * 0.065,
        path: (s, u) => local(u, 0.04 + s*(0.39 + 0.17*side), 0.1 + s*(0.55 - 0.13*side) + 0.15*Math.sin(Math.PI*s)),
        taper: s => 0.95 - 0.6*s + 0.65*Math.sin(Math.PI*s)**2 });
      fx.ribbon({ alpha: ribbonAlpha, name: 'moth', color: 'secondary', width: u => pose(u) * 0.05,
        path: (s, u) => local(u, -0.41 + 0.19*side + 0.2*s - 0.12*Math.sin(Math.PI*s), -0.04 - 0.37*s), taper: s => 1 - 0.58*s });
    }

    // The unfurled length follows a curved guide. Its free end carries the remaining
    // spiral in the guide's tangent frame, so the coil unwinds from the mouth out.
    const tube = (s: number, u: number): Vec2 => {
      const t = Math.min(s, probe(u));
      const x0 = headX(u) + 0.1, y0 = headY(u) - 0.1;
      const x = x0 + (bx - x0)*t, y = y0 + (by - y0)*t + 0.19*Math.sin(Math.PI*t);
      const tangent = Math.atan2(by - y0 + 0.19*Math.PI*Math.cos(Math.PI*t), bx - x0);
      const roll = s - t, a = roll * TAU * 1.41;
      const r = coil * (1 - 0.72*roll);
      const dx = r*Math.sin(a), dy = r*Math.cos(a) - coil;
      return point(u, x + dx*Math.cos(tangent) - dy*Math.sin(tangent), y + dx*Math.sin(tangent) + dy*Math.cos(tangent));
    };
    for (const rim of [true, false]) {
      fx.ribbon({ alpha: ribbonAlpha, name: 'tongue', path: tube, segments: 44, color: rim ? 'secondary' : 'core',
        width: u => pose(u) * width * (rim ? 1.56 : 0.82), taper: s => 1 - 0.29*s - 0.17*phase(s, 0.72, 1) });
    }
    fx.shape(disc, { name: 'moth', pos: u => local(u, -0.35, 0.05), size: u => pose(u)*0.34,
      color: 'secondary', color2: 'primary', p: { hole: -0.1, bloom: 0 } });
    fx.shape(disc, { name: 'moth', pos: u => local(u, 0, 0), size: u => pose(u)*0.265,
      color: 'primary', color2: 'accent', p: { hole: -0.1, bloom: 0 } });
    fx.shape(disc, { name: 'moth', pos: u => local(u, 0.08, 0.04), size: u => pose(u)*0.145,
      color: 'secondary', color2: 'secondary', p: { hole: -0.1, bloom: 0 } });
    fx.shape(disc, { name: 'moth', pos: u => local(u, 0.11, 0.07), size: u => pose(u)*0.055,
      color: 'core', color2: 'core', p: { hole: -0.1, bloom: 0 } });
    fx.shape(disc, { name: 'nectar', pos: u => tube(1 - phase(u, reach, 0.67), u),
      size: u => pose(u) * 0.24 * phase(u, reach - 0.035, reach + 0.015) * (1 - phase(u, 0.64, 0.68)),
      color: 'primary', color2: 'core', p: { hole: -0.1, radius: 0.65, bloom: 0 }, glow: 0.18 });
    fx.sprites({ name: 'pollen', sprite: 'mote', at: reach*fx.duration, emit: 0.12, count: pollen*fx.intensity,
      from: { shape: 'disc', at: [bx*k, by*k], r: 0.16*bloom*k }, life: [0.32, 0.61], gravity: 2.3*k,
      dir: 1.54, spread: 0.95, speed: [1.65*k, (calm ? 1.9 : 4.1)*k], drag: 1.2,
      size: [0.048*k, 0.085*k], sizeOver: u => 1 - u*u, color: ['core', 'accent', 'primary'], glow: 0.28 });
    fx.sound('sparkle', { at: reach*fx.duration, pitch: 1.25, volume: 0.17 });
  },
});
