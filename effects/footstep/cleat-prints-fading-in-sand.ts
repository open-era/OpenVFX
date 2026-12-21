import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { cleatPrint } from '../../shapes/cleat-print.ts';

const DURATION = 3.4;
// Quiet tail after the last print has filled in, so nothing is held on the final drawing.
const TAIL = 0.2;
// World sun direction in the ground plane: from the upper-left of the effect.
const SUN_X = -0.556;
const SUN_Y = 0.831;

type Param = 'steps' | 'stride' | 'weave' | 'printSize' | 'studSize' | 'depth' | 'walk' | 'hold' | 'grains' | 'drift' | 'breeze';

export default defineEffect({
  id: 'footstep.cleat-prints-fading-in-sand',
  title: 'Cleat prints fading in sand',
  category: 'footstep',
  use: 'Play at the start of a short trail on sand as a studded boot steps across, leaving clear round cleat-stud holes that soften and fill back in.',
  find: {
    en: ['cleat prints fading in sand', 'studded cleat footprints in sand', 'cleat stud holes in sand', 'football boot prints fading', 'boot prints filling in with sand', 'fading cleat tracks on a beach'],
    zh: ['沙地钉鞋脚印渐隐', '钉鞋印在沙中淡去', '足球鞋钉印', '沙地鞋钉脚印消失', '脚印被沙掩平'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 4.1,
  kind: 'creep',
  objects: [],
  elemental: true,
  params: {
    steps: { default: 3, min: 2, max: 5, about: 'Number of cleat prints pressed along the trail.' },
    stride: { default: 1, min: 0.78, max: 1.22, about: 'Forward distance between successive prints in game units.' },
    weave: { default: 0.44, min: 0.3, max: 0.62, about: 'Sideways offset of each alternating foot from the trail centre.' },
    printSize: { default: 1, min: 0.82, max: 1.22, about: 'Scale of each cleat print.' },
    studSize: { default: 1, min: 0.65, max: 1.3, about: 'Scale of the round stud holes in each print.' },
    depth: { default: 1, min: 0.45, max: 1.6, about: 'Depth of the stud holes and shading around the rim.' },
    walk: { default: 0.72, min: 0.42, max: 1.05, about: 'Seconds for the boot to cross the trail and press the last print.' },
    hold: { default: 0.55, min: 0.22, max: 0.95, about: 'Seconds each print holds before sand starts filling it in.' },
    grains: { default: 9, min: 3, max: 16, about: 'Sand grains kicked up by each cleat press.' },
    drift: { default: 34, min: 10, max: 64, about: 'Fine sand grains skimming across the trail in the breeze.' },
    breeze: { default: 1, min: 0.55, max: 1.6, about: 'Speed of the breeze blowing sand across the prints.' },
  },
  variants: {
    deepSand: {
      about: 'A slow heavy walk leaves deep wide violet cleat prints that linger in damp dark sand.',
      colors: ['#c9a0ff', '#5b3f8f', '#ffe2b8', '#fff8ee'],
      speed: 0.86,
      params: { depth: 1.55, studSize: 1.25, printSize: 1.1, hold: 0.85, walk: 0.9, grains: 12 },
    },
    windSwept: {
      about: 'A brisk gale scours a quick trail of pale prints, blowing sand across the stud holes so they vanish fast.',
      colors: ['#f2d7a0', '#b07d4f', '#fff5cf', '#ffffff'],
      params: { breeze: 1.6, drift: 64, hold: 0.28, walk: 0.55, grains: 15, depth: 0.85, stride: 0.86, weave: 0.36 },
    },
    heavyBoot: {
      about: 'One huge pair of deep cleat prints sinks slowly into dark volcanic sand and holds a long moment.',
      colors: ['#9a8799', '#3a2c46', '#ffb37a', '#ffe0c4'],
      speed: 0.84,
      params: { steps: 2, stride: 0.8, weave: 0.42, printSize: 1.22, studSize: 1.3, depth: 1.6, walk: 0.48, hold: 0.95, grains: 14 },
    },
    lightSteps: {
      about: 'Small shallow prints appear in a light quick step and brush away on pale dunes.',
      colors: ['#ffe1a6', '#c08b52', '#fff8dc', '#ffffff'],
      params: { printSize: 0.85, studSize: 0.68, depth: 0.5, stride: 0.82, weave: 0.32, walk: 0.45, hold: 0.24, grains: 5, drift: 50, breeze: 1.35 },
      speed: 1.12,
    },
  },
  build(fx) {
    const { steps, stride, weave, printSize, studSize, depth, walk, hold, grains, drift, breeze } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(2, Math.round(steps));
    const len = Math.max(0.3, (n - 1) * stride);
    const size = printSize * k;
    const halfLen = 0.84 * size;
    const halfWid = 0.4 * size;
    const phase = fx.rand.range(0, Math.PI * 2);
    const curve = 0.09 + 0.16 * weave;
    const toeOut = 0.07 + 0.06 * fx.rand.range(0, 1);

    // The trail bends in a gentle seeded curve; odd prints sit on the other foot, so the stud patterns alternate.
    const trail: { x: number; y: number; heading: number; birth: number }[] = [];
    for (let i = 0; i < n; i += 1) {
      const t = i / (n - 1);
      const side = i % 2 === 0 ? -1 : 1;
      const x = (t - 0.5) * len;
      const cy = curve * Math.sin(phase + t * 2.5);
      const slope = curve * 2.5 * Math.cos(phase + t * 2.5) / Math.max(0.4, len);
      const heading = Math.atan2(slope, 1) + side * toeOut + fx.rand.range(-0.035, 0.035);
      trail.push({ x, y: cy + side * weave, heading, birth: 0.06 + walk * t });
    }

    // ---- The cleat prints, lying in the ground plane: pressed in, held, then sand fills the stud holes and softens the rim.
    for (const s of trail) {
      const life = DURATION - TAIL - s.birth;
      const fadeSpan = Math.max(0.12, life - 0.06 - hold);
      const ch = Math.cos(s.heading);
      const sh = Math.sin(s.heading);
      const sunX = SUN_X * ch + SUN_Y * sh;
      const sunY = -SUN_X * sh + SUN_Y * ch;
      const fill = (u: number) => ease.smooth(clamp01((u * life - hold) / fadeSpan));
      fx.shape(cleatPrint, {
        name: 'prints', space: 'ground', at: s.birth, dur: life,
        pos: [s.x, s.y], rot: s.heading, size: [halfLen, halfWid],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
        alpha: u => 1 - fill(u),
        p: { wear: fill, depth, stud: studSize, sunX, sunY },
      });
    }

    // ---- Sand grains kicked up off the print as each cleat presses in, hopping into the air above the ground and falling back.
    for (const s of trail) {
      fx.field({
        name: 'grains', space: 'ground', sprite: 'mote', at: s.birth + 0.025, emit: 0.05,
        count: Math.max(1, Math.round(grains * fx.intensity)),
        life: [0.22, 0.5],
        from3d: { shape: 'box', w: halfLen * 1.1, h: halfWid * 1.3, d: 0.05 * size, at: [s.x, s.y, 0.03 * size] },
        dir: s.heading + Math.PI, spread: 4.2, tilt: 0.62, speed: [0.6 * size, 1.8 * size],
        drag: 4.4, dragZ: 4.4, gravityZ: -3.4,
        size: [0.032 * size, 0.072 * size], sizeOver: u => 1 - u * u,
        color: ['primary', 'core', 'secondary'], glow: 0.2,
      });
    }

    // ---- Soft dust lifting from the loose sand along the trail as the boot disturbs it, then settling back.
    fx.field({
      name: 'dust', space: 'ground', sprite: 'puff', at: 0.04, emit: walk + 0.12,
      count: Math.max(3, Math.round((n * 3 + 3) * fx.intensity)),
      life: [0.42, 0.8],
      from3d: { shape: 'box', w: len + halfLen * 1.1, h: weave * 2 + halfWid * 1.4, d: 0.04 * size, at: [0, 0, 0.04 * size] },
      dir: Math.PI, spread: 3.4, tilt: 0.82, speed: [0.18 * size, 0.5 * size],
      drag: 2.6, dragZ: 2.6, gravityZ: -0.85,
      size: [0.085 * size, 0.18 * size], sizeOver: u => (1 - u * u) * (0.55 + 0.45 * u),
      alpha: 0.5, alphaOver: u => Math.min(clamp01(u * 6), clamp01((1 - u) * 2.4)),
      color: ['primary', 'secondary', 'primary'], glow: 0.05,
    });

    // ---- A thin sheet of fine sand skimming downwind across the trail, sifting over the prints as they soften.
    const driftAt = 0.32;
    const driftLife: [number, number] = [0.42, 0.82];
    const driftEmit = Math.max(0.2, DURATION - TAIL - driftAt - driftLife[1] - 0.04);
    fx.field({
      name: 'drift', space: 'ground', sprite: 'mote', at: driftAt, emit: driftEmit,
      count: Math.max(2, Math.round(drift * fx.intensity)),
      life: driftLife,
      from3d: { shape: 'box', w: len + halfLen * 1.0, h: weave * 2 + halfWid * 2.0, d: 0.08 * size, at: [0, 0, 0.05 * size] },
      dir: 0, spread: 0.34, tilt: 0.1, speed: [0.35 * breeze, 0.9 * breeze],
      drag: 0.55, dragZ: 0.55, gravityZ: -0.5,
      size: [0.026 * size, 0.06 * size], sizeOver: u => 1 - 0.65 * u * u,
      aspect: [1.1, 2.0],
      alpha: 0.95, alphaOver: u => Math.min(clamp01(u * 6), clamp01((1 - u) * 2.4)),
      color: ['primary', 'secondary', 'core'], glow: 0.18,
    });

    for (const s of trail) fx.sound('step', { at: s.birth, volume: 0.09, pitch: fx.rand.range(0.9, 1.08) });
  },
});
