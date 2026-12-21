import { bump, defineEffect, ease, fall, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { shockDiamonds } from '../../shapes/portal-plume.ts';
import { plumeJetDepth } from '../../shapes/portal-starflight-depth.ts';

const DOWN = -Math.PI / 2;
const UP = Math.PI / 2;
/** One second a period: a whole number of drawings at both 12 fps (pixel) and 15 fps (toon) is 1/3 s, so 1 s closes. */
const PERIOD = 1;
// Seconds the climb takes after stop(): the diamonds stretch, slide apart and fade into a pale glow.
const RELEASE = 0.9;
// Extra quad past the plume's end, so the glow there is not cut into a flat side.
const MARGIN = 0.4;
// Quad above the nozzle exit, so the flat top of the jet is never cut by the quad's own edge.
const TOP = 0.6;

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export default defineEffect({
  id: 'portal.starflight',
  title: 'Starflight',
  category: 'portal',
  objects: [],
  use: 'A rocket, shuttle or drop ship is burning its engine over a launch pad. Play it at the nozzle exit, pointing straight down, and stop it when the craft climbs away.',
  find: {
    en: ['rocket plume', 'rocket exhaust', 'diamond shocks', 'shock diamonds', 'launch pad', 'engine burn', 'thruster', 'liftoff', 'rocket launch', 'starflight'],
    zh: ['火箭尾焰', '火箭喷焰', '激波钻石', '发射台', '引擎喷射', '起飞', '推进器'],
  },
  events: ['buff.speed'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  // The plume hangs below the nozzle, so the square that holds it sits below the origin.
  extent: 3.1,
  center: [0, -2.6],
  // Plume length 9 reaches 9.4 units down, and a wide flared plume is about 3.7 units to a side: both inside 7 of the centre.
  extentMax: 7.2,
  params: {
    length: { default: 5.2, min: 1.8, max: 9, about: 'How far the plume pours below the nozzle, in units.' },
    nozzle: { default: 0.55, min: 0.25, max: 1, about: 'Half-width of the jet at the nozzle exit, in units; the diamonds and the spacing between them grow with it.' },
    flare: { default: 0.9, min: 0, max: 1.2, about: 'How far the plume spreads as it falls: 0 a straight column, 1.2 a wide bell.' },
    diamonds: { default: 5, min: 2, max: 8, about: 'How many bright shock diamonds stand in the plume. Rounded to a whole number.' },
    spacing: { default: 1, min: 0.6, max: 1.5, about: 'Distance between the diamonds, as a share of the usual: close together or far apart.' },
    shockSize: { default: 1, min: 0.5, max: 1.1, about: 'Width of the diamonds against the plume: small beads or nearly the whole jet.' },
    flicker: { default: 1, min: 0, max: 2, about: 'How hard the plume ripples and sways; 0 holds it steady.' },
    sparks: { default: 14, min: 0, max: 40, about: 'Sparks thrown down the plume per second; 0 for none.' },
    splash: { default: 10, min: 0, max: 30, about: 'Hot flecks sprayed up and out where the plume meets the pad, per second; 0 for none.' },
  },
  variants: {
    ion: {
      about: 'A cool blue ion drive: a thin straight plume with many tight diamonds and no spray.',
      colors: ['#58b6ff', '#2a56ff', '#c8ecff', '#ffffff'], params: { nozzle: 0.3, flare: 0.15, diamonds: 8, spacing: 0.7, sparks: 4, splash: 0 },
    },
    booster: {
      about: 'A heavy booster: a broad plume with a wide bell, few huge diamonds and a roaring splash.',
      params: { nozzle: 1, flare: 1, diamonds: 3, spacing: 1.4, shockSize: 1.1, sparks: 30, splash: 26, length: 7 }, shake: 0.4,
    },
    toxic: {
      about: 'A green chemical burn that ripples hard and leaves its diamonds tiny.',
      colors: { primary: '#8dff3a', secondary: '#2f9f2a', accent: '#e6ff9a', core: '#f6ffe0' }, params: { flicker: 2, shockSize: 0.55 },
    },
    idle: {
      about: 'A low idle burn: a short, steady plume with no spray, for a craft waiting on the pad.',
      params: { length: 2.4, nozzle: 0.4, diamonds: 3, flicker: 0.3, sparks: 0, splash: 4 }, intensity: 0.8,
    },
  },
  build(fx) {
    const n = fx.intensity;
    const L = fx.p.length;
    const w0 = fx.p.nozzle;
    const flare = fx.p.flare;
    const count = Math.round(fx.p.diamonds);
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    // The quad is as wide as the plume at its widest, with room for the glow beside it, and as long as the plume.
    const half = 1.15 * w0 * (1 + 1.6 * flare) + 0.35;
    const long = (L + MARGIN + TOP) / 2;
    const gap = 1.1 * w0 * fx.p.spacing;
    // The jet lies in the top of its quad, which starts at the nozzle exit (the origin) and hangs below it.
    const quad = { pos: [0, TOP - long] as [number, number], size: [half, long] as [number, number] };
    const shared = { len: L, w0, flare, top: TOP };
    // The plume pulls back up toward the nozzle as the craft leaves: shut from the bottom, gone before the release ends.
    const pull = (e: number): number => 1 - ease.in(clamp01((e - 0.15) / 0.6));
    // The diamonds stretch long, slide apart down the jet and shrink to nothing.
    const climb = {
      slide: (e: number) => 1 + 0.9 * ease.out(e),
      stretch: (e: number) => 1 + 1.6 * ease.out(e),
      shrink: (e: number) => 1 - ease.smooth(clamp01(e / 0.7)),
    };
    const shrinkOut = { size: keys([0, 1], [0.3, 0]) };

    // A soft haze that follows the jet, for themes that can draw soft light.
    if (soft) {
      fx.shape(glow, {
        name: 'haze', pos: [0, -0.5 * L], size: [1.25 * half, 0.52 * L], color: 'secondary', color2: 'primary', glow: 1,
        alpha: (u) => 0.18 + 0.05 * fx.p.flicker * Math.sin(6.2831853 * u * 2), p: { power: 1.7 },
        close: { alpha: (e) => 1 - ease.smooth(clamp01(e / 0.6)) },
      });
    }

    // The jet itself: a ray-marched fire volume in space, with the original jet drawing as its flat fallback.
    fx.volume({
      name: 'plume', material: 'fire', fallback: plumeJetDepth, ...quad, color: 'core', color2: 'primary', color3: 'secondary', glow: 0.35,
      alpha: 0.88, thickness: 0.52, density: 1, turbulence: 0.4 + 0.24 * fx.p.flicker, flow: 1.05,
      p: { ...shared, flick: fx.p.flicker, hot: 0.6 },
      close: { p: { len: pull }, alpha: keys([0, 1], [0.7, 1], [0.78, 0]) },
    });

    // The shock diamonds standing in it as an upright sheet in the jet's centre.
    fx.shape(shockDiamonds, {
      name: 'shocks', ...quad, facing: 'upright', color: 'accent', color2: 'core', color3: 'primary', glow: 0.6,
      p: {
        ...shared, count, first: 0.82 * w0, gap, tall: 0.95, wide: 0.9 * fx.p.shockSize, slide: 1, stretch: 1, shrink: 1, pulse: fx.p.flicker,
      },
      close: { p: climb, alpha: keys([0, 1], [0.7, 1], [0.78, 0]) },
    });

    // Sparks thrown down the jet. Real gravity, so a game's own pull reaches them.
    if (fx.p.sparks > 0) {
      fx.sprites({
        name: 'sparks', sprite: 'spark', rate: fx.p.sparks * n, life: [0.45, 1], from: { shape: 'box', w: 0.8 * w0, h: 0.15, at: [0, -0.2] },
        flight: { from3d: { shape: 'sphere', at: [0, -0.2, 0], r: 0.42 * w0 }, dragZ: 1.6 },
        dir: DOWN, spread: 0.35 + 0.3 * flare, speed: [0.8 * L, 1.7 * L], gravity: 2.5, drag: 1.6,
        depthOffset: (p) => (p.r[2] - 0.5) * 0.9 * w0,
        size: [0.05, 0.1], aspect: [2.5, 4.5], sizeOver: fall(0.4), alphaOver: pix ? undefined : fall(0.5),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 1, close: shrinkOut,
      });
    }

    // Where the plume meets the pad: a flat bloom and flecks flung up and out.
    if (soft) {
      fx.shape(glow, {
        name: 'splash', pos: [0, -L], size: [1.5 * half, 0.5 + 0.3 * w0], color: 'primary', color2: 'core', glow: 1,
        alpha: (u) => 0.3 + 0.08 * fx.p.flicker * Math.sin(6.2831853 * u * 3), p: { power: 1.5 },
        close: { alpha: (e) => 1 - ease.smooth(clamp01(e / 0.5)) },
      });
    }
    if (fx.p.splash > 0) {
      fx.sprites({
        name: 'splash', sprite: 'mote', rate: fx.p.splash * n, life: [0.4, 0.9], from: { shape: 'point', at: [0, -L + 0.05] },
        flight: { from3d: { shape: 'sphere', at: [0, -L + 0.05, 0], r: 0.18 + 0.25 * w0 }, dragZ: 1.2 },
        dir: UP, spread: 2.5, speed: [1.5 + 2 * w0, 3.5 + 4 * w0], gravity: 6, drag: 1.2,
        depthOffset: (p) => (p.r[2] - 0.5) * (0.5 + 0.5 * w0),
        size: [0.06, 0.11], sizeOver: fall(0.5), alphaOver: pix ? undefined : fall(0.4), color: ['primary', 'accent', 'secondary'], glow: 1,
        close: shrinkOut,
      });
    }

    fx.light({
      name: 'light', pos: [0, -0.4 * L], color: 'primary', radius: 3 + 0.5 * L + 2 * w0,
      intensity: (u) => 0.8 + 0.15 * fx.p.flicker * Math.sin(6.2831853 * u * 3),
    });

    // The ending: the diamonds melt into one pale glow along the jet as the craft leaves.
    if (soft) {
      fx.shape(glow, {
        name: 'afterglow', when: 'stop', dur: RELEASE, pos: (u) => [0, -(0.45 + 0.1 * ease.out(u)) * L], size: [0.9 * half, 0.45 * L], color: 'core',
        color2: 'primary', glow: 1, alpha: (u) => 0.5 * bump(0.3)(u), p: { power: 1.4 },
      });
    }

    fx.sound('whoosh', { loop: true, volume: 0.5 });
  },
});
