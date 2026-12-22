import { clamp01, defineEffect, ease, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { carouselPoles, carouselRiders, carouselRoof, PLATFORM, recordPlatform } from '../../shapes/ambient-cinema.ts';

type Param =
  | 'radius' | 'turnRate' | 'panels' | 'poles' | 'roofHeight' | 'label' | 'tilt' | 'riders' | 'bob' | 'downbeat'
  | 'notes' | 'grooves' | 'glints';

/** Seconds from the record's first turn to its last. */
const D = 2.8;
/** The poles' height and the platform's thick edge, as shares of the scene quad's half-size; the cone's height is CONE x roofHeight. */
const HP = 0.62;
const CONE = 0.36;
const THICK = 0.055;

/**
 * A record turns on screen, tilts away and stands up as a carousel. One builder for `build` and `reduced`; `calm` is the
 * reduced-motion version: the same record and the same carousel, but the platform holds still and nothing bobs.
 *
 * Timeline, in shares of the duration: the record pops in (0 to 0.1), turns flat to the camera, and at the downbeat
 * (`downbeat`) its label lifts off while the view tilts, so that the label's rim widens into the roof's hem, its
 * centre climbs into a cone and the platform's edge turns into the poles' ring. Nothing about the turn changes: one
 * angle, running from the first drawing to the last, drives the record, the poles, the riders and the roof's panels.
 * Then the carousel shrinks away over the last fifth.
 */
function scene(fx: Fx<Param>, calm: boolean): void {
  const { radius, downbeat, notes, glints } = fx.p;
  const quad = radius / PLATFORM;
  const panels = Math.round(fx.p.panels);
  const poles = Math.round(fx.p.poles);
  const tiltEnd = (fx.p.tilt * Math.PI) / 180;
  const ch = CONE * fx.p.roofHeight;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // ---- The scene at share `u` of the whole effect.
  const tilt = (u: number): number => lerp(Math.PI / 2, tiltEnd, ease.smooth(clamp01((u - (downbeat - 0.06)) / 0.24)));
  const F = (u: number): number => Math.sin(tilt(u));
  const C = (u: number): number => Math.cos(tilt(u));
  const lift = (u: number): number => {
    const x = clamp01((u - downbeat) / 0.26);
    return calm ? ease.smooth(x) : ease.outBack(x);
  };
  /** Centre the whole drawing: what stands above the platform's centre against what lies below it. */
  const Y0 = (u: number): number => {
    const f = F(u);
    const up = Math.max(PLATFORM * f, (HP + ch) * C(u) * Math.max(lift(u), 0));
    const down = PLATFORM * f + THICK * C(u);
    return (down - up) / 2;
  };
  const turnRate = calm ? 0 : fx.p.turnRate;
  const turn = (u: number): number => 2 * Math.PI * turnRate * D * u;
  const size = (u: number): number => quad * ease.outBack(clamp01(u / 0.1)) * (1 - ease.smooth(clamp01((u - 0.8) / 0.2)));
  const geo = { f: F, c: C, y0: Y0, turn };
  const standing = { ...geo, lift, hp: HP };

  // ---- The platform, the poles, the riders and the roof, in that order: layered tightly in upright 3D depth so the match cut turns cleanly from side angles.
  const zUnit = 0.045 * quad;
  for (const [zStep, rGlow] of [[-1.1, 0], [0, 0.5]] as const) {
    fx.shape(recordPlatform, {
      name: 'record', pos: [0, 0, zStep * zUnit], facing: 'upright', size, glow: rGlow,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...geo, th: (u) => THICK * C(u), grooves: fx.p.grooves, label: fx.p.label },
    });
  }
  fx.shape(carouselPoles, {
    name: 'poles', pos: [0, 0, 0.3 * zUnit], facing: 'upright', size,
    color: 'core', color2: 'secondary', p: { ...standing, n: poles },
  });
  fx.shape(carouselRiders, {
    name: 'riders', pos: [0, 0, 0.65 * zUnit], facing: 'upright', size,
    color: 'accent', color2: 'primary',
    p: { ...standing, n: poles, size: fx.p.riders, bob: calm ? 0 : fx.p.bob },
  });
  fx.shape(carouselRoof, {
    name: 'roof', pos: [0, 0, 0.85 * zUnit], facing: 'upright', size,
    color: 'primary', color2: 'accent', color3: 'core',
    p: { ...standing, ch, label: fx.p.label, panels },
  });

  // ---- The downbeat: a ring runs out across the platform, sparks leave the lifting label, and the light blinks.
  const hit = downbeat - 0.02 / D;
  const hitDur = 0.42;
  const globalU = (lu: number): number => hit + (lu * hitDur) / D;
  const span = quad * PLATFORM * 1.2;
  const pulseSize = [() => span, (lu: number) => span * F(globalU(lu))] as const;
  const pulsePos = (lu: number): [number, number, number] => [0, Y0(globalU(lu)) * quad, 0];
  if (flat) {
    fx.shape(solidRing, {
      name: 'pulse', at: hit * D, dur: hitDur, facing: 'floor', size: pulseSize, pos: pulsePos, color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.12, 0.92, ease.outCubic), width: ramp(0.16, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'pulse', at: hit * D, dur: hitDur, facing: 'floor', size: pulseSize, pos: pulsePos, color: 'accent', color2: 'core', glow: 1,
      alpha: fall(0.15, ease.out), p: { radius: ramp(0.12, 0.92, ease.outCubic), width: ramp(0.16, 0.05, ease.out) },
    });
  }
  const labelAt: [number, number] = [0, Y0(downbeat) * quad];
  fx.sprites({
    name: 'glints', at: downbeat * D, sprite: 'spark', count: glints * k, life: [0.25, 0.5], from: { shape: 'disc', r: quad * PLATFORM * fx.p.label, at: labelAt },
    speed: [2.5, 5.5], drag: 4, size: [0.05, 0.09], aspect: [2.5, 4.5], sizeOver: fall(0.3), color: ['core', 'accent', 'primary'], glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * (0.85 * radius + 1.55 * ease.out(p.u)),
  });
  fx.light({
    name: 'light', at: downbeat * D, dur: 0.5, color: 'accent', intensity: ramp(1.2, 0, ease.out), radius: quad * 1.6,
  });

  // ---- Music rising out of the roof once it stands: small marks that drift up and thin out.
  const roofTop: [number, number] = [0, (Y0(1 - 0.2) + (HP + ch) * C(1 - 0.2)) * quad * 0.9];
  const start = (downbeat + 0.24) * D;
  fx.sprites({
    name: 'notes', at: start, dur: Math.max(0.2, 0.76 * D - start), sprite: 'mote', rate: notes * fx.intensity, life: [0.35, 0.55],
    from: { shape: 'disc', r: quad * PLATFORM * 0.45, at: roofTop }, dir: Math.PI / 2, spread: 1.1, speed: [0.5, 1.1], gravity: -1.2,
    size: [0.05, 0.1], sizeOver: pix ? keys([0, 0.4], [0.2, 1], [1, 0]) : keys([0, 0.1], [0.2, 1], [1, 0.2]),
    alphaOver: soft ? fade03 : undefined, color: ['core', 'primary', 'accent'], glow: 1, wobble: { amp: 0.15, freq: 5 },
    depthOffset: (p) => (p.r[3] - 0.5) * (0.75 * radius + 0.6 * ease.out(p.u)),
  });

  fx.feel({ at: downbeat * D, shake: 0.05 });
  fx.sound('whoosh', { volume: 0.5 });
  fx.sound('rise', { at: downbeat * D });
  fx.sound('sparkle', { at: start, volume: 0.6 });
}

/** A particle's fade: in over its first tenth, out over its last third. */
const fade03 = (u: number): number => Math.min(clamp01(u / 0.1), clamp01((1 - u) / 0.3));

export default defineEffect({
  id: 'ambient.cinema',
  title: 'Spindle match',
  category: 'ambient',
  kind: 'orbit',
  objects: ['record', 'poles', 'riders', 'roof'],
  use: 'A match cut for a music or level beat: a record turns, then its centre label lifts and becomes the roof of a carousel that never changes its turn. Place it at the middle of a screen or a stage.',
  find: {
    en: ['record', 'vinyl', 'carousel', 'merry-go-round', 'match cut', 'music', 'jukebox', 'turntable', 'fairground'],
    zh: ['唱片', '黑胶', '旋转木马', '匹配剪辑', '音乐', '游乐场', '转盘'],
  },
  events: ['level.start', 'checkpoint', 'victory'],
  timing: 'once',
  duration: D,
  extent: 1.8,
  extentMax: 2.9,
  params: {
    radius: { default: 1.3, min: 0.7, max: 2.2, about: 'Radius of the record and of the carousel\'s platform in units; 1.3 fits a stage, 0.7 a table top.' },
    turnRate: { default: 0.45, min: 0.1, max: 1.2, about: 'Turns per second, the same before and after the match: 0.1 is a slow platter, 1.2 a fairground whirl.' },
    panels: { default: 8, min: 4, max: 12, about: 'Number of striped panels on the roof, rounded to a whole number.' },
    poles: { default: 6, min: 3, max: 8, about: 'Number of poles, and of riders on them, rounded to a whole number.' },
    roofHeight: { default: 1, min: 0.5, max: 1.6, about: 'Height of the roof\'s cone: 0.5 is a low canopy, 1.6 a tall tent.' },
    label: { default: 0.3, min: 0.18, max: 0.45, about: 'Size of the record\'s centre label as a share of its radius; it is also where the roof starts from.' },
    tilt: { default: 28, min: 16, max: 56, about: 'The view\'s angle above the platform in degrees once the carousel stands: 16 is nearly side on, 56 looks down on it.' },
    riders: { default: 1, min: 0.6, max: 1.6, about: 'Size of the riders on the poles.' },
    bob: { default: 1, min: 0, max: 1.5, about: 'How far the riders go up and down their poles: 0 for riders that hold still.' },
    downbeat: { default: 0.36, min: 0.22, max: 0.5, about: 'When the label lifts, as a share of the duration: early gives a long carousel, late a long record.' },
    notes: { default: 14, min: 0, max: 40, about: 'Marks of music rising out of the roof per second; 0 for none.' },
    grooves: { default: 12, min: 6, max: 24, about: 'Number of grooves cut into the record.' },
    glints: { default: 12, min: 0, max: 30, about: 'Sparks thrown from the label as it lifts; 0 for none.' },
  },
  variants: {
    jukebox: {
      about: 'A diner jukebox: a hot pink and deep plum carousel with a gold roof trim, quicker and full of notes.',
      colors: ['#ff3d8a', '#2a0a2e', '#ffd23f'], params: { turnRate: 0.7, panels: 10, notes: 26, grooves: 18 },
    },
    fairground: {
      about: 'A fairground ride: red and cream panels on a navy platform, tall roof, eight poles.',
      colors: ['#e63946', '#1d3557', '#ffe8a3'], params: { poles: 8, roofHeight: 1.4, panels: 12, riders: 1.2 },
    },
    musicBox: {
      about: 'A music box: small and slow in soft pastels, four poles and a gentle trickle of notes.',
      colors: ['#f3a6cf', '#7b5ea7', '#fff0a8'], params: { radius: 0.8, turnRate: 0.2, poles: 4, panels: 6, notes: 8, bob: 0.5 },
    },
    pavilion: {
      about: 'A quiet pavilion: a wide, low canopy over bare poles, with no riders, notes or sparks.',
      params: { roofHeight: 0.55, tilt: 24, label: 0.4 }, parts: { riders: { off: true }, notes: { off: true }, glints: { off: true } },
    },
    grand: {
      about: 'A grand carousel almost twice the size, a tall twelve-panel roof, eight riders and a shower of notes.',
      params: { radius: 2, panels: 12, poles: 8, roofHeight: 1.5, notes: 32, glints: 24, turnRate: 0.35 },
    },
  },
  source: 'cinema/spindle-match',
  build(fx) {
    scene(fx, false);
  },
  // Reduced motion: the same match, but the platform holds still and the riders stay put.
  reduced(fx) {
    scene(fx, true);
  },
});
