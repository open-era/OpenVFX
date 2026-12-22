import { bump, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { practiceMat, ropeHandles, ropeLoopEnvelope } from '../../shapes/light-skipping-rope-rhythm-arcs.ts';

type RopeParams =
  | 'loopSpeed'
  | 'arcHeight'
  | 'ribbonWidth'
  | 'loopSpan'
  | 'echoHang'
  | 'trailLength'
  | 'matSize'
  | 'matSparks';

// Two seconds: exact whole drawings in 15 fps toon (30) and 12 fps pixel (24), so the skipping loop never stutters.
const PERIOD = 2;
const RELEASE = 0.6;

function closeScale(flat: boolean): (e: number) => number {
  return (e) => {
    const s = e >= 0.86 ? 0 : 1 - ease.inCubic(e / 0.86);
    return flat && s < 0.14 ? 0 : s;
  };
}

function buildSkippingArcs(fx: Fx<RopeParams>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const turns = calm ? 0 : Math.max(1, Math.min(4, Math.round(fx.p.loopSpeed)));
  const arcH = fx.p.arcHeight * (0.9 + 0.1 * k);
  const ribW = fx.p.ribbonWidth * (pixel ? 1.18 : 1);
  const halfSpan = fx.p.loopSpan * 0.5 * (0.9 + 0.1 * k);
  const echoHang = fx.p.echoHang;
  const trailL = fx.p.trailLength;
  const matScale = fx.p.matSize;
  const phase = fx.rand.next();

  const wristY = -0.08;
  const matY = wristY - arcH * 0.82;
  const sideTilt = halfSpan * 0.24;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');
  const shut = closeScale(flat);

  // 1. Conditioning practice mat lying beneath the turning skipping rope.
  const matHalfW = (halfSpan * 1.12 + 0.25) * matScale;
  const matHalfH = 0.32 * matScale;
  fx.shape(practiceMat, {
    name: 'mat',
    pos: [0, matY, 0],
    facing: 'upright',
    size: [matHalfW, matHalfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: 1,
    glow: soft ? 0.2 : 0,
    p: {
      turns,
      phase,
      solid: flat ? 1 : 0,
    },
    close: { size: shut },
  });

  // 2. Soft swept oval loop-plane canopy glow behind the turning rope (+ pulsing host light sharing 'arcHalo').
  fx.shape(ropeLoopEnvelope, {
    name: 'arcHalo',
    pos: [0, wristY + 0.04, -0.06],
    facing: 'upright',
    size: [halfSpan * 1.25, arcH * 1.18],
    color: 'accent',
    color2: 'primary',
    color3: hot('arcHalo'),
    alpha: flat ? 1 : 0.46,
    glow: soft ? 0.48 : 0,
    p: {
      turns,
      width: ribW,
      phase,
      solid: flat ? 1 : 0,
    },
    close: { size: keys([0, 1], [0.72, 0]) },
  });
  fx.light({
    name: 'arcHalo',
    pos: [0, wristY + arcH * 0.2],
    color: 'primary',
    intensity: (u) => (0.65 + 0.35 * Math.cos(u * TAU * Math.max(1, turns))) * k,
    radius: Math.max(halfSpan, arcH) * 2.1,
    close: { alpha: keys([0, 1], [0.85, 0]) },
  });

  // 3. Bold symmetrical left and right gripped skipping-rope handles orbiting in small wrist circles.
  fx.shape(ropeHandles, {
    name: 'handles',
    pos: [0, wristY, 0],
    facing: 'upright',
    size: [halfSpan / 0.68, 0.48],
    color: 'secondary',
    color2: 'primary',
    color3: hot('handles'),
    alpha: 1,
    glow: soft ? 0.25 : 0,
    p: {
      turns,
      phase,
      solid: flat ? 1 : 0,
    },
    close: { size: shut },
  });

  // Helper for true 3D turning rope path anchored to the upright handles at (-halfSpan, wristY, 0)..(+halfSpan, wristY, 0).
  const ropePoint = (s: number, theta: number, heightMul = 1): [number, number, number] => {
    const orbitX = Math.cos(theta) * 0.05;
    const orbitY = Math.sin(theta) * 0.04;
    const xEnd = lerp(-halfSpan - orbitX, halfSpan + orbitX, s);
    const arch = Math.sin(s * Math.PI);
    const depthX = arch * sideTilt * Math.sin(theta);
    const y = wristY + orbitY + arch * (-arcH * heightMul * Math.cos(theta));
    const z = arch * arcH * heightMul * 0.72 * Math.sin(theta);
    return [xEnd + depthX, y, z];
  };

  // 4. Hero pale ribbon of light following the turning rope through its wide loop, plus lagging glow ribbons.
  const ropeColors: readonly Role[] = own('ropeArc')
    ? ['secondary', 'primary', 'primary']
    : ['primary', hot('ropeArc'), 'primary'];
  const trailColors: readonly Role[] = own('ropeArc')
    ? ['secondary', 'primary', 'secondary']
    : ['accent', 'primary', 'accent'];

  const lags = calm ? [0] : [0, 0.34 * trailL, 0.72 * trailL];
  for (let i = lags.length - 1; i >= 0; i -= 1) {
    const lag = lags[i] ?? 0;
    const isLead = i === 0;
    const wScale = isLead ? 1 : i === 1 ? 0.72 : 0.45;
    const aScale = isLead ? 0.96 : i === 1 ? 0.62 : 0.36;
    fx.ribbon({
      name: 'ropeArc',
      dur: PERIOD,
      path: (s, u) => {
        const theta = calm ? Math.PI * 0.92 : TAU * (turns * u + phase) - lag;
        return ropePoint(s, theta, 1);
      },
      head: 1,
      tail: 0,
      width: (u) => {
        const theta = calm ? Math.PI * 0.92 : TAU * (turns * u + phase) - lag;
        // Slight thickening as the rope sweeps near apex/mat for crisp dynamic whip
        const whip = 0.85 + 0.25 * Math.abs(Math.cos(theta));
        const w = ribW * wScale * whip;
        return flat && w < 0.025 ? 0 : w;
      },
      taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI) ** 0.55,
      color: isLead ? ropeColors : trailColors,
      alpha: flat ? 1 : aScale,
      glow: soft ? (isLead ? 0.92 : 0.75) : 0,
      segments: 22,
      close: { size: keys([0, 1], [0.68, 0]), alpha: keys([0, 1], [0.68, 0]) },
    });
  }

  // 5. Short hanging glow arcs left behind on each pass (upper apex arch + lower mat-whip crescent) that hang and dissolve.
  // Period 1 s divides PERIOD = 2 cleanly so they loop seamlessly.
  const echoColors: readonly Role[] = own('echoArcs')
    ? ['secondary', 'primary', 'primary']
    : ['accent', hot('echoArcs'), 'accent'];
  const echoBaseW = ribW * (0.68 + 0.48 * echoHang);
  for (let pass = 0; pass < 2; pass += 1) {
    const isTop = pass === 0;
    const baseTheta = isTop ? Math.PI : 0;
    const offsetU = pass * 0.5;
    fx.ribbon({
      name: 'echoArcs',
      dur: 1,
      path: (s, u) => {
        const p = (u + offsetU) % 1;
        // Hang smoothly along the full upper arch (or low mat skim) and drift gently outward as it dissolves
        const lift = isTop ? 0.16 * p : -0.05 * p;
        const spread = lerp(0.16, 0.84, s);
        const pt = ropePoint(spread, baseTheta + (isTop ? 0.16 : -0.12), isTop ? 1.04 : 0.84);
        return [pt[0], pt[1] + lift, pt[2]];
      },
      head: 1,
      tail: 0,
      width: (u) => {
        const p = (u + offsetU) % 1;
        const env = calm ? 0.75 : Math.sin(p * Math.PI);
        const w = echoBaseW * env;
        return flat && w < 0.024 ? 0 : w;
      },
      taper: (s) => Math.sin(s * Math.PI) ** 0.7,
      color: echoColors,
      alpha: flat ? 1 : (u) => {
        const p = (u + offsetU) % 1;
        return keys([0, 0.25], [0.28, 0.88], [0.72, 0.65], [1, 0])(p);
      },
      glow: soft ? 0.88 : 0,
      segments: 18,
      close: { size: keys([0, 1], [0.64, 0]), alpha: keys([0, 1], [0.64, 0]) },
    });
  }

  // 6. Rhythmic chalk-dust motes and whip sparks kicked up from the practice mat under real gravity.
  // Max life 0.5 s divides PERIOD = 2 cleanly.
  if (fx.p.matSparks >= 1) {
    const sparkRate = fx.p.matSparks * fx.intensity * (pixel ? 0.78 : 1);
    const sparkColors: readonly Role[] = own('dust')
      ? ['primary', 'primary', 'secondary']
      : [hot('dust'), 'accent', 'secondary'];
    const sparkSize: readonly [number, number] = pixel
      ? [0.06, 0.095]
      : flat
        ? [0.07, 0.115]
        : [0.065, 0.11];
    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      rate: sparkRate,
      life: [0.25, 0.5],
      from: { shape: 'line', from: [-matHalfW * 0.68, matY + 0.06], to: [matHalfW * 0.68, matY + 0.06] },
      dir: Math.PI * 0.5,
      spread: calm ? 1.1 : 1.75,
      speed: calm ? [0.45, 1.05] : [1.45, 2.95],
      drag: 1.9,
      gravity: calm ? 2.2 : 5.4,
      size: sparkSize,
      sizeOver: flat ? keys([0, 0.24], [0.2, 1], [0.72, 0.5], [0.721, 0]) : bump(0.24),
      color: sparkColors,
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.36),
      glow: soft ? 0.86 : 0,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // Subtle rhythm feel and clean looping + stop sounds.
  fx.feel({ at: 0.04, zoom: 0.01 });
  fx.sound('whoosh', { loop: true, pitch: 1.12, volume: 0.34 });
  fx.sound('sweep', { when: 'stop', pitch: 0.9, volume: 0.42 });
}

export default defineEffect<RopeParams>({
  id: 'light.skipping-rope-rhythm-arcs',
  title: 'Skipping Rope Rhythm Arcs',
  category: 'light',
  kind: 'trail',
  objects: ['mat', 'handles'],
  use: 'A pale ribbon of light follows a turning skipping rope through a wide loop above a practice mat, leaving hanging glow arcs that dissolve on each pass.',
  find: {
    en: ['skipping rope', 'jump rope', 'rhythm arc', 'light ribbon', 'practice mat', 'loop trail', 'training glow', 'rope arc'],
    zh: ['跳绳光弧', '节奏丝带', '跳绳轨迹', '训练垫', '旋转光环'],
  },
  events: ['buff.speed', 'buff.attack'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.18,
  extent: 2.25,
  extentMax: 3.6,
  elemental: true,
  source: 'skipping-rope-rhythm-arcs/rope-loop-arc-ribbon',
  params: {
    loopSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Full skipping-rope revolutions per 2 s loop; rounded to a whole number so the rhythm stays seamless.',
    },
    arcHeight: {
      default: 1.35,
      min: 0.75,
      max: 2.05,
      about: 'Vertical height of the wide skipping-rope loop arching above the practice mat, in units.',
    },
    ribbonWidth: {
      default: 0.15,
      min: 0.06,
      max: 0.26,
      about: 'Thickness of the pale ribbon of light following the turning rope, in units.',
    },
    loopSpan: {
      default: 2.2,
      min: 1.3,
      max: 3.1,
      about: 'Horizontal span between the left and right skipping-rope handles, in units.',
    },
    echoHang: {
      default: 1,
      min: 0.35,
      max: 1.75,
      about: 'Prominence and width of the hanging glow arcs left behind on each pass.',
    },
    trailLength: {
      default: 0.85,
      min: 0.3,
      max: 1.5,
      about: 'Angular smear length of the trailing glow ribbons behind the live rope.',
    },
    matSize: {
      default: 1,
      min: 0.55,
      max: 1.55,
      about: 'Width and presence of the practice mat lying beneath the turning rope.',
    },
    matSparks: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Chalk-dust motes and whip sparks kicked up from the practice mat per second; 0 for none.',
    },
  },
  variants: {
    dawnGym: {
      about: 'Warm sunrise amber and cream light ribbons arching briskly above a dark conditioning mat with rising chalk dust.',
      colors: ['#ffe8b0', '#704224', '#ff9d4d', '#ffffff'],
      params: { loopSpeed: 3, ribbonWidth: 0.16, echoHang: 1.35, matSparks: 24 },
    },
    doubleUnder: {
      about: 'High-tempo sprint rhythm in electric cyan: rapid rope turns with wide luminous blur trails and a tall arc.',
      colors: ['#7af0ff', '#1e467a', '#b399ff', '#ffffff'],
      params: { loopSpeed: 4, arcHeight: 1.75, trailLength: 1.45, ribbonWidth: 0.18, matSparks: 30 },
      speed: 1.3,
    },
    slowWarmup: {
      about: 'An unhurried wide practice arc in soft mint and gold with thin crisp ribbons and no mat sparks.',
      colors: ['#b8f2d8', '#2f6e59', '#ffd97a', '#f7fffb'],
      params: { loopSpeed: 1, ribbonWidth: 0.075, loopSpan: 2.75, echoHang: 0.6, matSparks: 0 },
      speed: 0.78,
    },
    neonStudio: {
      about: 'Compact vivid magenta-violet light-ribbon arcs hanging bright in midair with no practice mat underneath.',
      colors: ['#ff7ae0', '#541e7a', '#7cf0ff', '#ffffff'],
      params: { arcHeight: 1.5, loopSpan: 1.7, echoHang: 1.65, ribbonWidth: 0.2, matSparks: 16 },
      parts: { mat: { off: true } },
    },
    ribbonSway: {
      about: 'A luminous ribbon sways slowly up and down, tracing a loop with violet and turquoise trails.',
      colors: ['#9968f5', '#7051ba', '#48fff3', '#f9daff'],
      params: { loopSpeed: 1, arcHeight: 1.04, loopSpan: 2.95, ribbonWidth: 0.26, trailLength: 1.5, matSparks: 0 },
      speed: 0.48,
      glow: 1.35,
      parts: {
        mat: { off: true },
        handles: { off: true },
        echoArcs: { off: true },
        arcHalo: { brightness: 0.35 },
        ropeArc: { brightness: 1.12 },
      },
    },
    faintScrubLoop: {
      about: 'A faint, pale-cyan glowing ribbon looping briskly in a wide elliptical scrub motion with soft ghost trails and no mat or handles.',
      colors: ['#5fa8bd', '#234a5c', '#43859e', '#a8dce8'],
      params: { loopSpeed: 3, arcHeight: 0.92, loopSpan: 2.25, ribbonWidth: 0.11, echoHang: 0.8, trailLength: 1.45, matSparks: 0 },
      speed: 1.15,
      intensity: 0.75,
      glow: 0.55,
      parts: {
        mat: { off: true },
        handles: { off: true },
        arcHalo: { size: 0.98, brightness: 0.55 },
        echoArcs: { brightness: 0.78 },
      },
    },
  },
  build(fx) {
    buildSkippingArcs(fx, false);
  },
  reduced(fx) {
    buildSkippingArcs(fx, true);
  },
});
