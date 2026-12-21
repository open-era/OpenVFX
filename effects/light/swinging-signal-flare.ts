import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/types.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'light.swinging-signal-flare',
  title: 'Swinging signal flare',
  category: 'light',
  use: 'Place at the ignition point high above a distress call to let a burning parachute flare sway slowly down.',
  find: {
    en: ['swinging red flare falling slowly', 'parachute signal flare', 'swaying distress beacon', 'slow descending rescue light', 'aerial flare drifting down'],
    zh: ['缓慢摇摆下落的红色信号弹', '降落伞照明弹', '空中求救信号', '飘落的救援火光'],
  },
  events: ['enemy.alert'],
  timing: 'once', duration: 4.8, extent: 3, extentMax: 4.1, center: [0, -1],
  kind: 'glow', objects: ['canopy', 'lines'],
  params: {
    drop: { default: 3.3, min: 1.9, max: 4.1, about: 'Distance the light descends at normal gravity.' },
    swing: { default: 0.92, min: 0.35, max: 1.4, about: 'Sideways reach of each swing.' },
    cycles: { default: 1.85, min: 1.1, max: 2.4, about: 'Number of full swings during the descent.' },
    radius: { default: 0.32, min: 0.22, max: 0.42, about: 'Radius of the burning signal and its glare.' },
    canopy: { default: 0.64, min: 0.42, max: 0.83, about: 'Half span of the billowing parachute.' },
    tether: { default: 1, min: 0.74, max: 1.32, about: 'Length from the flare to the centre of the canopy skirt.' },
    smoke: { default: 0.18, min: 0.09, max: 0.26, about: 'Size of the backlit smoke curls in the wake.' },
    sparks: { default: 5, min: 2, max: 9, about: 'Sparks shed at each spit of the flare.' },
  },
  variants: {
    rescue: { about: 'A scarlet rescue beacon with a wide parachute and long hang time.', colors: ['#ff2520', '#aa1020', '#ffac50', '#fff4dc'], speed: 0.76, params: { canopy: 0.82, tether: 1.26, swing: 1.15 } },
    whiteStar: { about: 'A bright white illumination star falls almost vertically with a thick smoke trail.', colors: ['#f4faff', '#678bc4', '#72eaff', '#ffffff'], params: { swing: 0.4, radius: 0.41, smoke: 0.25, cycles: 1.2 } },
    freeDrift: { about: 'A loose green light drifts across a wide arc with no visible rigging.', objects: false, colors: ['#008c53', '#125644', '#78e860', '#ecffbf'], params: { swing: 1.35, sparks: 8, drop: 2.3, radius: 0.42, smoke: 0.24 } },
  },
  build(fx) {
    const { drop, swing, cycles, radius, canopy, tether, smoke, sparks } = fx.p as Record<
      'drop' | 'swing' | 'cycles' | 'radius' | 'canopy' | 'tether' | 'smoke' | 'sparks', number>;
    const calm = !!fx.reduced;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.24, 0.24);
    const hand = fx.rand.sign();
    const flicker = fx.rand.angle();
    const arc = swing * hand * (calm ? 0.28 : 1);
    const breeze = Math.tanh(fx.look.wind / 18);
    const angle = (u: number) => phase + u * TAU * cycles * (calm ? 0.6 : 1);
    // The rig starts at the ignition point. At each reversal the weight swings
    // up under the skirt while the canopy continues to sink at terminal speed.
    const sway = (u: number) => arc * (Math.sin(angle(u)) - Math.sin(phase));
    const lean = (u: number) => 0.48 * arc * Math.sin(angle(u)) - 0.12 * breeze;
    const pos = (u: number): Vec2 => [
      sway(u) + breeze * u,
      -drop * fx.look.gravity * (calm ? 0.59 : 1) * u + tether * (Math.cos(lean(0)) - Math.cos(lean(u))),
    ];
    const burn = (u: number) => ease.smooth(clamp01(u / 0.045)) * ease.smooth(clamp01((0.975 - u) / 0.145));
    const r = (u: number) => radius * k * burn(u) * (1 + (calm ? 0 : 0.065) * Math.sin(flicker + 47 * u));
    const signal = (name: string) => fx.recoloured(name) || fx.look.element ? 'primary' as const : 'bad' as const;

    // Each little cloud is left in space where the pellet was when it spat.
    // The pellet and lines use the XY projection; the wake rolls in depth.
    const steps = 24;
    for (let i = 0; i < steps; i++) {
      const u = 0.015 + i * 0.9 / steps;
      const at = u * fx.duration;
      const [x, y] = pos(u);
      const life = Math.min(0.85, fx.duration * (0.975 - u));
      const z = fx.rand.range(-0.07, 0.07) * k;
      const puff = smoke * k * burn(u);
      fx.field({ name: 'smoke', sprite: 'puff', at, count: 3 * fx.intensity,
        from3d: { shape: 'sphere', at: [x, y + 0.06, z], r: puff * 0.48 },
        life: [life * 0.7, life], speed: [0.1, 0.42], drag: 1.2, gravity: -1.65,
        flow: { strength: 0.14, z: 0.25, scale: 2.5 }, spin: [-2, 2],
        size: [puff * 0.66, puff * 1.35], sizeOver: v => 0.48 + v * 1.3,
        color: [signal('smoke'), 'secondary', 'secondary'], alpha: flat ? 0.38 : 0.58,
        alphaOver: v => (1 - v * v) ** 2 * burn(u + v * life / fx.duration) });
      fx.field({ name: 'sparks', sprite: 'spark', at, count: sparks * fx.intensity,
        from3d: { shape: 'sphere', at: [x, y, 0], r: radius * 0.27 * k },
        life: [life * 0.28, life * 0.66], speed: [0.72, 2.05], drag: 1.55, gravity: 3.6,
        size: [0.035 * k, 0.072 * k], aspect: [1.2, 2.6], sizeOver: v => (1 - v * v) * burn(u),
        color: ['core', 'accent', signal('sparks')], glow: 0.78 });
    }

    // Three scalloped gores bank into the swing. The lines meet the very same
    // skirt samples as the cloth so shortening the tether never opens a gap.
    const rig = (u: number, s: number, h: number): Vec2 => {
      const [x, y] = pos(u);
      const a = lean(u);
      const bank = a * 0.48;
      const w = canopy * burn(u);
      return [x - tether * burn(u) * Math.sin(a) + w * (s * Math.cos(bank) - h * Math.sin(bank)),
        y + tether * burn(u) * Math.cos(a) + w * (s * Math.sin(bank) + h * Math.cos(bank))];
    };
    const rigEnd = 0.975;
    const rigTiming = { dur: rigEnd * fx.duration, alpha: (v: number) => burn(v * rigEnd) };
    for (let j = 0; j <= 3; j++) {
      const edge = j * 2 / 3 - 1;
      fx.ribbon({ name: 'lines', ...rigTiming, segments: 4,
        color: fx.look.backdrop === 'light' ? ['secondary', 'accent'] : ['accent', 'primary', 'primary'],
        path: (s, v) => {
          const u = v * rigEnd;
          const [x, y] = pos(u);
          const [a, b] = rig(u, edge, 0);
          return [x + (a - x) * s, y + (b - y) * s];
        }, width: v => (j === 0 || j === 3 ? 0.051 : 0.032) * burn(v * rigEnd) * k, taper: () => 1 });
    }
    for (let j = 0; j < 3; j++) {
      const edge = j * 2 / 3 - 1;
      fx.ribbon({ name: 'canopy', ...rigTiming, segments: 14, color: j === 1 ? 'accent' : 'secondary',
        path: (s, v) => {
          const t = edge + s * 2 / 3;
          return rig(v * rigEnd, t, 0.28 * (1 - t * t) + 0.1 * Math.sin(Math.PI * s));
        }, width: v => 0.56 * canopy * burn(v * rigEnd),
        taper: s => 1 - (edge + s * 2 / 3) ** 2 + 0.08 });
    }

    fx.shape(glow, { name: 'aureole', pos, size: u => r(u) * (flat ? 2.1 : 4),
      color: signal('aureole'), alpha: flat ? 0.52 : 0.9, glow: 0.75, p: { power: 2.2 } });
    fx.shape(burst, { name: 'rays', pos, size: [u => 2.55 * r(u), u => 1.65 * r(u)],
      rot: u => 0.12 * lean(u), color: signal('rays'), color2: 'accent', glow: 0.45,
      p: { spikes: 4, sharp: 3.2, inner: 0.27, jitter: 0.05 } });
    fx.shape(disc, { name: 'pellet', pos, size: u => 1.48 * r(u), color: signal('pellet'), glow: 0.3,
      p: { radius: 0.55, hole: -0.1, bloom: 0.26 } });
    fx.shape(disc, { name: 'pellet', pos, size: u => 0.88 * r(u), color: 'core', glow: 0.94,
      p: { radius: 0.51, hole: -0.1, bloom: 0.32 } });
    fx.sound('whoosh', { volume: 0.42, pitch: 1.28 });
  },
});
