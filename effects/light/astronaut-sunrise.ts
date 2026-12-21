import { defineEffect, ease, clamp01, TAU } from '../../core/index.ts';
import { pressureSuit, solarWindow, threshold } from '../../shapes/astronaut-sunrise.ts';

export default defineEffect({
  id: 'light.astronaut-sunrise', title: 'Astronaut entering sunlight', category: 'light',
  use: 'Place at the landing point of an astronaut stepping out of an airlock into a rising backlight.',
  find: {
    en: ['backlit astronaut entering warm light', 'spacesuit silhouette at sunrise', 'astronaut stepping into sunlight', 'golden visor reflection', 'airlock exit'],
    zh: ['宇航员走进暖光', '逆光宇航员', '太空服剪影', '日出时走出气闸', '金色面罩反光'],
  },
  events: ['spawn'], timing: 'once', duration: 3.2, extent: 1.94, extentMax: 2.4, center: [0, 1.04],
  kind: 'figure', objects: ['suit'],
  params: {
    height: { default: 2, min: 1.55, max: 2.38, about: 'Height of the pressure suit from boot sole to helmet.' },
    approach: { default: 0.95, min: 0.42, max: 1.23, about: 'Distance walked from the shaded side of the hatch.' },
    crossing: { default: 0.68, min: 0.46, max: 0.8, about: 'Fraction of the scene taken by the two steps.' },
    radius: { default: 1.52, min: 1.08, max: 1.83, about: 'Reach of sunlight around the helmet.' },
    rays: { default: 13, min: 6, max: 21, about: 'Number of shafts breaking out from the sun.' },
    beam: { default: 0.84, min: 0.32, max: 1.2, about: 'Length of the shafts and thickness of the horizontal flare.' },
    rim: { default: 0.035, min: 0.018, max: 0.062, about: 'Width of the lit edge on the pressure suit.' },
    visor: { default: 1, min: 0.76, max: 1.07, about: 'Size of the mirror on the helmet.' },
    count: { default: 46, min: 12, max: 96, about: 'Dust grains crossing the light behind the astronaut.' },
    pool: { default: 1.22, min: 0.8, max: 1.6, about: 'Half width of the illuminated deck.' },
  },
  variants: {
    firstLight: { about: 'A long first step into a narrow red sunrise.', colors: ['#ffa842', '#552342', '#ee5233', '#fff7bd'], params: { approach: 1.22, crossing: 0.79, rays: 7, radius: 1.17, rim: 0.056 } },
    blueMoon: { about: 'A pale lunar reflection on a tall suit with almost no drifting dust.', colors: ['#72cbff', '#223059', '#658aff', '#edffff'], params: { height: 2.34, count: 14, beam: 0.34, visor: 1.07 }, speed: 0.81 },
    dustStorm: { about: 'A small explorer surrounded by long amber rays and suspended grit.', params: { height: 1.57, count: 95, rays: 21, radius: 1.8, pool: 1.52, beam: 1.17 }, speed: 1.25 },
  },
  build(fx) {
    const { height, approach, crossing, radius, rays, beam, rim, visor, count, pool } = fx.p as Record<
      'height' | 'approach' | 'crossing' | 'radius' | 'rays' | 'beam' | 'rim' | 'visor' | 'count' | 'pool', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const sunX = fx.rand.range(0.15, 0.29);
    const sunY = 0.65 * height;
    const soft = fx.look.edge > 0.2;
    const walk = (u: number) => ease.smooth(clamp01(u / crossing));
    const x = (u: number) => -approach * (calm ? 0.26 : 1) * (1 - walk(u));
    const envelope = (u: number) => ease.smooth(clamp01(u / 0.115)) * ease.smooth(clamp01((0.97 - u) / 0.2));
    const exposure = (u: number) => 0.26 + 0.74 * ease.smooth(clamp01((walk(u)-0.1)/0.86));
    const stride = (u: number) => (calm ? 0.23 : 1) * Math.sin(TAU * walk(u));
    const lift = (u: number) => stride(u) * Math.abs(stride(u));
    const half = (u: number) => height / 1.825 * (1.08 - 0.08*walk(u)) * envelope(u);
    const y = (u: number) => (0.948 + 0.045*Math.abs(lift(u))) * half(u);
    const sunlight = (u: number) => radius * (0.55 + 0.45*exposure(u)) * envelope(u);
    fx.shape(solarWindow, {
      name: 'sun', pos: [sunX, sunY], size: sunlight, color: 'gold', color2: 'core', color3: 'accent',
      glow: soft ? 0.49 : 0.04, p: { phase, rays: Math.round(rays), beam, open: exposure },
    });
    fx.light({ name: 'sun', color: 'gold', pos: [sunX, sunY], radius: 1.5 * radius,
      intensity: u => 1.6 * exposure(u) * envelope(u) * fx.intensity });
    fx.shape(threshold, {
      name: 'deckLight', space: 'ground', pos: [0, 0], size: [u => pool*envelope(u), u => 0.6*pool*envelope(u)],
      color: 'gold', color2: 'primary', color3: 'secondary', glow: 0.09,
      p: { foot: u => x(u)/pool, shadow: fx.partOff('suit') ? 0 : 1 },
    });
    fx.field({
      name: 'dust', at: 0.16, count: count * fx.intensity, emit: 1.58, life: [0.62, 1.15], sprite: 'mote',
      from3d: { shape: 'box', w: 1.65*radius, h: 1.65, d: 1.46, at: [0, 1.14, -0.24] },
      speed: [0.025, calm ? 0.055 : 0.16], gravity: 0.13, drag: 0.85, dragZ: 0.75,
      flow: { strength: calm ? 0.01 : 0.09, scale: 0.4, z: 0.13 }, size: [0.019, 0.051],
      sizeOver: u => Math.sin(Math.PI*u), color: ['secondary','gold','core','accent'], glow: 0.55,
    });

    // The cylinder and its harness sit aft of the suit; shoulder seals turn with the step.
    // The joint centres follow the same stride as the drawn thermal cover.
    const dur = fx.duration;
    fx.sim({
      name: 'suit', space: 'ground', init: () => ({ gait: 0 }),
      step(state, dt, t) { state.gait = stride((t + dt) / dur); },
      draw(state, pen, t, io) {
        const u = t/dur;
        const h = half(u);
        if (h <= 0) return;
        const floor = Math.max(0, io.floor?.y ?? 0);
        const mark = (dx: number, dy: number, dz: number, r: number, aspect: number, color: 'secondary' | 'gold' | 'accent', square = false) => {
          pen.mark({ x: x(u)+dx*h, y: -dz*h, z: floor+y(u)+dy*h, size: r*h, aspect, rot: Math.PI/2, sprite: square ? 'square' : 'disc', color, glow: 0 });
        };
        mark(-0.305, 0.124, -0.29, 0.129, 2.6, 'secondary', true);
        mark(-0.387, 0.135, -0.305, 0.082, 3.45, 'accent');
        mark(-0.389, 0.22, -0.31, 0.082, 0.39, 'gold', true);
        for (const s of [-1,1]) {
          const swing = s*state.gait;
          const depth = 0.18*s - 0.08*swing;
          mark(0.255*s,0.178,depth,0.13,1.02,'gold');
          mark(0.248*s,0.157,depth,0.112,1.04,'secondary');
        }
      },
    });
    fx.shape(pressureSuit, {
      name: 'suit', pos: u => [x(u),y(u)], size: half, color: 'secondary', color2: 'gold', color3: 'core',
      glow: 0, p: { step: stride, lift, rim, visor, light: exposure },
    });
    fx.sound('chime', { at: crossing * dur * 0.82, volume: 0.32, pitch: 0.78 });
  },
});
