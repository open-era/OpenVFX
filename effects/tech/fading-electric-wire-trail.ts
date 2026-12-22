import { defineEffect, fall } from '../../core/index.ts';

// The cable runs from the wake to the contact at the play point.
function cable(t: number, span: number, bend: number): [number, number] {
  return [(t - 1) * span, bend * Math.sin(Math.PI * t) * (1.35 * t - 1.12 + 0.52 * Math.cos(5 * t))];
}

export default defineEffect({
  id: 'tech.fading-electric-wire-trail',
  title: 'Fading electric wire trail',
  category: 'tech',
  use: 'Place at the impact of a charged dash to leave a bowed live wire that sparks at the tip and fades from the far end.',
  find: {
    en: ['fading electric wire trail', 'live cable afterimage', 'electric dash wake', 'sparking filament trail', 'receding voltage trace'],
    zh: ['渐隐电线拖尾', '带电导线残影', '电流冲刺尾迹', '电弧火花轨迹'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 0.92,
  extent: 2.05, extentMax: 3.25, center: [-1.6, 0],
  kind: 'trail', objects: [], elemental: true,
  params: {
    span: { default: 3.2, min: 1.9, max: 4.5, about: 'Length of the wire behind the contact.' },
    bend: { default: 0.68, min: 0.14, max: 1.25, about: 'Depth of the slack curve in the wire.' },
    gauge: { default: 0.155, min: 0.07, max: 0.21, about: 'Thickness of the charged conductor.' },
    arcHeight: { default: 0.26, min: 0.1, max: 0.47, about: 'How far the discharge jumps away from the wire.' },
    travel: { default: 0.42, min: 0.24, max: 0.58, about: 'Fraction of the play spent drawing the trail before the tip lands.' },
    sparks: { default: 9, min: 3, max: 18, about: 'Number of sparks shed at the contact.' },
  },
  variants: {
    fuse: { about: 'A short taut orange fuse burns through quickly.', colors: ['#ff8635', '#ba3829', '#ffe969'], speed: 1.35, params: { span: 2.2, bend: 0.16, travel: 0.27, sparks: 15 } },
    highVoltage: { about: 'A thick violet cable throws wide forks of current.', colors: ['#af78ff', '#6529db', '#4de3ff'], params: { gauge: 0.19, arcHeight: 0.46, bend: 0.96, sparks: 18 } },
    hairline: { about: 'A slender green signal wire lingers after a quiet sweep.', colors: ['#61ffbc', '#19897d', '#d4ff75'], speed: 0.8, params: { gauge: 0.115, span: 3.5, arcHeight: 0.18, sparks: 3 } },
    staticSlide: { about: 'A straight blue static trail tilts down a slope and lingers without sparks.', colors: ['#0080ff', '#1a49c9', '#a6e4ff'], speed: 0.68, glow: 1.1, params: { span: 3.45, bend: 0.14, gauge: 0.15, travel: 0.58, sparks: 3 }, parts: { arcs: { off: true }, sparks: { off: true }, sheath: { rotation: 0.16 }, wire: { rotation: 0.16 }, current: { rotation: 0.16 } } },
  },
  build(fx) {
    const { span, bend, gauge, arcHeight, travel, sparks } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const w = gauge * k * (flat ? 1.3 : 1);
    const ripple = fx.rand.range(0, 1);
    const front = (u: number) => 1 - Math.pow(1 - Math.min(1, u / travel), 1.4);
    const position = (s: number, u: number) => {
      const back = Math.pow(Math.max(0, (u - travel * 0.55) / (1 - travel * 0.55)), 1.55);
      return back + (front(u) - back) * s;
    };
    const path = (s: number, u: number) => cable(position(s, u), span, bend);
    const charge = (u: number) => Math.min(1, u * 15) * (1 - Math.pow(Math.max(0, (u - travel) / (1 - travel)), 1.1));
    const taper = (s: number) => Math.sqrt(s) * (1 - Math.pow(s, 24));
    fx.ribbon({
      name: 'sheath', dur: 0.87, path, taper, width: u => w * (flat ? 1.45 : 2.3) * charge(u),
      color: 'secondary', alpha: flat ? 1 : u => 0.54 * charge(u), glow: 0.48,
    });
    fx.ribbon({
      name: 'wire', dur: 0.87, path, taper, width: u => w * charge(u),
      color: ['secondary', 'primary', 'primary'], glow: 0.42,
    });
    fx.ribbon({
      name: 'current', dur: 0.87, path, taper: s => taper(s) * s, width: u => w * 0.46 * charge(u),
      color: ['primary', 'accent', 'core'], glow: 0.85,
    });
    // Each fork leaves and rejoins the same piece of conductor as the charge recedes.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'arcs', dur: 0.87,
        path: (s, u) => {
          const a = side > 0 ? 0.34 : 0.07;
          const [x, y] = path(a + s * (0.97 - a), u);
          const phase = s * (side > 0 ? 3.5 : 4.8) + 0.17 * Math.sin(s * 19 + side) + u * 1.9 + ripple;
          const tooth = 1 - 4 * Math.abs(phase % 1 - 0.5);
          const spanFade = Math.min(1, (front(u) - position(0, u)) * 2.8);
          return [x, y + side * arcHeight * spanFade * charge(u) * Math.sin(Math.PI * s) * (0.81 + 0.68 * tooth)];
        },
        taper: s => Math.sin(Math.PI * s) ** 0.32, width: u => w * (flat ? 0.57 : 0.51) * charge(u),
        color: ['secondary', 'accent', 'accent', 'core'], glow: 0.68,
      });
    }
    const at = travel * 0.87;
    fx.sprites({
      name: 'sparks', at, emit: 0.062, sprite: 'spark', count: sparks * fx.intensity, life: [0.18, 0.31],
      speed: [2.6, 5.4], dir: Math.PI, spread: 1.44, drag: 3.2, gravity: 4,
      size: [0.05 * k, 0.079 * k], aspect: [1.45, flat ? 2.25 : 3.5], sizeOver: fall(0.24),
      color: ['core', 'accent', 'primary'], glow: 0.8,
    });
    fx.sound('zap', { at });
  },
  reduced(fx) {
    const { span, bend, gauge, travel } = fx.p;
    const path = (s: number) => cable(s, span, bend);
    const width = (u: number) => gauge * Math.sqrt(fx.intensity) * Math.min(1, u * 6) * (1 - u * u);
    fx.ribbon({ name: 'sheath', dur: 0.82, path, width: u => 1.5 * width(u), taper: s => Math.sqrt(s), color: 'secondary' });
    fx.ribbon({ name: 'wire', dur: 0.82, path, width, taper: s => Math.sqrt(s), color: ['primary', 'accent', 'core'] });
    fx.sound('zap', { at: travel * 0.87 });
  },
});
