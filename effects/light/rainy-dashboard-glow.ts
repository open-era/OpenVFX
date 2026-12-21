import { bump, defineEffect, keys, TAU } from '../../core/index.ts';
import { dashBrow, dashDials, dashRain } from '../../shapes/rainy-dashboard-glow.ts';

export default defineEffect({
  id: 'light.rainy-dashboard-glow',
  title: 'Rainy dashboard glow',
  category: 'light',
  use: 'Center on the windshield sill in a night driving view to reflect two illuminated gauges in rain-streaked glass.',
  find: {
    en: ['rainy windshield dashboard glow', 'dashboard reflection in wet glass', 'night driving cockpit', 'rain on windscreen', 'reflected speedometer', 'glowing instrument cluster'],
    zh: ['雨夜仪表盘倒影', '挡风玻璃雨痕', '车内仪表灯光', '雨天驾驶', '车速表反光'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 3, release: 0.6,
  kind: 'glow', objects: ['trim', 'gauges'],
  extent: 3.55, extentMax: 4.75,
  params: {
    radius: { default: 3, min: 2, max: 4, about: 'Half-width of the dashboard and glass in units.' },
    lanes: { default: 10, min: 6, max: 14, about: 'Rain channels across each half of the windshield.' },
    bead: { default: 0.016, min: 0.011, max: 0.021, about: 'Radius of a large drop as a fraction of the pane half-width.' },
    slant: { default: 0.14, min: -0.32, max: 0.42, about: 'Sideways lean of the water tracks on the glass.' },
    lift: { default: 0.35, min: 0.25, max: 0.48, about: 'Height of the reflected hubs above the sill in pane radii.' },
    sweep: { default: 0.85, min: 0.22, max: 1.35, about: 'Angular excursion of the two needles as the engine revs.' },
    weight: { default: 1.2, min: 0.78, max: 1.65, about: 'Thickness of the luminous tick marks, needles and trim.' },
    reflection: { default: 0.62, min: 0.34, max: 0.94, about: 'Strength of the second image reflected in the glass.' },
    rainRate: { default: 34, min: 12, max: 65, about: 'Fresh drops striking the windshield per second.' },
  },
  variants: {
    amberIdle: { about: 'Warm, nearly stationary gauges show through sparse drizzle at a stop.', colors: ['#ffa632', '#b43b13', '#ffe77c', '#fffbd7'], params: { sweep: 0.25, lanes: 6, rainRate: 14, reflection: 0.44 }, speed: 0.72 },
    downpour: { about: 'Dense rain cuts across a strong blue reflection on a fast bend.', colors: ['#3ae6ff', '#2266e2', '#ff6262', '#d7fffe'], params: { slant: 0.4, lanes: 13, rainRate: 62, bead: 0.02, reflection: 0.86 }, speed: 1.2 },
    glassOnly: { about: 'Keep just the rain and mirrored instruments over an existing cockpit.', parts: { trim: { off: true }, gauges: { off: true } }, params: { lift: 0.27, reflection: 0.9, weight: 1.5 } },
  },
  build(fx) {
    const { radius, lanes, bead, slant, lift, sweep, weight, reflection, rainRate } = fx.p as Record<
      'radius' | 'lanes' | 'bead' | 'slant' | 'lift' | 'sweep' | 'weight' | 'reflection' | 'rainRate', number>;
    const pane = radius * Math.sqrt(fx.intensity);
    // Leave the glow outside the pillars inside the drawing area.
    const size = pane * 1.18;
    const phase = fx.rand.next();
    const calm = fx.reduced;
    const glass = { lanes, bead, slant, phase, motion: calm ? 0 : 1 };
    const meters = { ...glass, lift, weight, reflection, sweep: (u: number) => sweep * (calm ? 0.12 : 1 + 0.14 * Math.cos(TAU * (u + phase))) };
    const close = fx.look.solid > 0 ? { size: keys([0, 1], [0.56, 0]) } : { alpha: keys([0, 1], [0.76, 0]) };
    fx.shape(dashBrow, { name: 'trim', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.3, p: { trim: weight }, close });
    fx.shape(dashDials, { name: 'gauges', size, color: 'primary', color2: 'accent', color3: 'core', glow: 0.65, p: meters, close });
    fx.shape(dashDials, { name: 'reflection', size, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.52, p: { ...meters, mirror: 1 }, close });
    fx.shape(dashRain, { name: 'channels', size, color: 'secondary', color2: 'primary', color3: 'core', glow: 0.37, p: glass, close });
    fx.sprites({
      name: 'rain', sprite: 'drop', rate: rainRate * fx.intensity, life: [0.28, 0.5],
      from: { shape: 'box', w: pane * 1.54, h: pane * 0.58, at: [0, pane * 0.5] },
      dir: -Math.PI / 2 - slant, spread: 0.12, speed: [0.14 * pane, 0.45 * pane],
      gravity: (calm ? 0.35 : 1.8) * pane, size: [bead * pane * 0.56, bead * pane * 1.18],
      aspect: [1.4, 3.6], sizeOver: bump(0.27), color: ['core', 'primary', 'accent'], glow: 0.56,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
    fx.sound('rain', { loop: true, volume: 0.29, pitch: 0.88 });
  },
});
