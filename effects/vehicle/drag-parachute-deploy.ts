import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { chuteCanopy } from '../../shapes/vehicle-drag-parachute-deploy.ts';

type Param = 'popForce' | 'chuteSize' | 'panels' | 'shrouds' | 'flutter' | 'dust' | 'sparks' | 'bloomDelay';

const DURATION = 1.55;

/** Gently mutes a dust puff's own painted colour without defeating a game's recolour. */
const dusty = (p: Particle, amt: number): void => {
  const l = 0.2126 * p.rgb[0] + 0.7152 * p.rgb[1] + 0.0722 * p.rgb[2];
  const k = 1 - 0.16 * amt;
  p.rgb[0] = (p.rgb[0] + (l - p.rgb[0]) * 0.28 * amt) * k;
  p.rgb[1] = (p.rgb[1] + (l - p.rgb[1]) * 0.28 * amt) * k;
  p.rgb[2] = (p.rgb[2] + (l - p.rgb[2]) * 0.28 * amt) * k;
};

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const force = fx.p.popForce;
  const chute = fx.p.chuteSize;
  const panels = Math.round(fx.p.panels);
  const shroudCount = Math.round(fx.p.shrouds);
  const flutter = calm ? fx.p.flutter * 0.15 : fx.p.flutter;
  const bloomDelay = fx.p.bloomDelay;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Key spatial dimensions along +x (deployment axis behind the car mount at origin).
  const canopyReach = 1.88 * force;
  const pilotReach = 3.12 * force;
  const mainHalf = 1.18 * chute * Math.min(1.2, 0.8 + 0.2 * k);
  const pilotHalf = 0.44 * chute * Math.min(1.2, 0.8 + 0.2 * k);

  // Key choreography timings inside DURATION (1.55 s).
  const mainStart = bloomDelay * 0.5;
  const snapAt = bloomDelay + 0.18;
  const pilotEnd = DURATION - 0.18;
  const mainEnd = DURATION - 0.05;

  // Pure kinematics in effect seconds `t` so shapes and ribbons stay mechanically locked.
  const canopyTravel = (t: number): number => {
    const dt = Math.max(0, t - mainStart);
    const fly = Math.max(0.2, snapAt - mainStart + 0.1);
    return ease.outCubic(clamp01(dt / fly));
  };

  const canopyOpenAt = (t: number): number => {
    const dt = t - bloomDelay;
    if (dt <= 0) return 0.14 + 0.14 * clamp01((t - mainStart) / Math.max(0.05, bloomDelay - mainStart));
    const inf = clamp01(dt / 0.26);
    const snap = calm ? ease.outCubic(inf) : ease.outBack(inf);
    const breath = flutter * 0.045 * Math.sin((t - bloomDelay) * 14 + phase * TAU);
    return clamp01(0.22 + 0.78 * snap) + breath * clamp01(dt / 0.22);
  };

  const canopyShrinkAt = (t: number): number => {
    const u = clamp01((t - mainStart) / Math.max(0.1, mainEnd - mainStart));
    const intro = clamp01(u / 0.07);
    const outro = 1 - ease.in(clamp01((u - 0.78) / 0.22));
    return intro * outro;
  };

  const canopyPosAt = (t: number): Vec2 => {
    const tr = canopyTravel(t);
    const settle = clamp01((t - snapAt) / 0.45);
    // Slight recoil pull-back when the canopy snaps full open, then steady braking drag.
    const recoil = calm ? 0 : -0.11 * force * Math.sin(clamp01((t - snapAt) / 0.22) * Math.PI);
    const x = canopyReach * (0.08 + 0.92 * tr) + recoil + 0.1 * force * settle;
    const bob = 0.08 * chute + flutter * 0.085 * chute * Math.sin(t * 11 + phase * TAU) * tr;
    return [x, bob];
  };

  const pilotPosAt = (t: number): Vec2 => {
    const fly = Math.max(0.22, bloomDelay * 1.15);
    const tr = ease.outCubic(clamp01(t / fly));
    const drift = clamp01((t - fly) / 0.6);
    // Keep a clear visual tether gap behind the main canopy crown so the pilot chute reads distinctly.
    const x = Math.max(pilotReach * (0.08 + 0.92 * tr) + 0.08 * force * drift, canopyReach * tr + mainHalf * 0.78 + pilotHalf * 0.78);
    const loft = (0.42 * chute + 0.1 * force) * Math.sin(clamp01(t / (fly * 1.25)) * Math.PI * 0.65);
    const sway = flutter * 0.1 * chute * Math.sin(t * 15 + 1.3 + phase * TAU) * tr;
    return [x, loft + sway];
  };

  // ---- 1. Mortar pop at the rear mount clamp (0, 0)
  if (!calm) {
    fx.shape(burst, {
      name: 'mortar', dur: 0.18, pos: [0.12, 0.02], size: ramp(0.32 * k, 0.78 * k, ease.outExpo), rot: fx.rand.angle(),
      color: 'primary', color2: 'core', alpha: flat ? keys([0, 1], [0.7, 1], [1, 0]) : fall(0.35), glow: 0.9,
      p: { spikes: 8, sharp: 2.0, inner: ramp(0.34, 0.12), jitter: 0.45 },
    });
  }
  if (flat) {
    fx.shape(solidRing, {
      name: 'mortar', at: 0.02, dur: 0.24, pos: [0.14, 0.02], size: [0.56 * k, 0.82 * k], color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.16, 0.9, ease.outCubic), width: ramp(0.18, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'mortar', at: 0.02, dur: 0.26, pos: [0.14, 0.02], size: [0.58 * k, 0.86 * k], color: 'primary', color2: 'core', glow: 0.85,
      alpha: calm ? keys([0, 0], [0.2, 0.65], [1, 0]) : fall(0.22, ease.out),
      p: { radius: ramp(0.14, 0.92, ease.outCubic), width: ramp(0.16, 0.03, ease.out) },
    });
  }
  // Crisp mortar canister puff kicked out from the rear deck pack.
  const puffScale = 1 / Math.sqrt(fx.look.chunk);
  fx.sprites({
    name: 'mortar', sprite: 'puff', count: 7 * n, emit: 0.04, life: [0.22, 0.38],
    from: { shape: 'disc', r: 0.1, at: [0.08, 0.02] }, dir: 0, spread: 0.75,
    speed: calm ? [1.2 * force, 2.4 * force] : [2.2 * force, 4.4 * force], drag: 4.5, gravity: -0.5,
    size: [0.16 * puffScale, 0.28 * puffScale],
    sizeOver: pix ? keys([0, 0.5], [0.25, 1], [0.8, 0.75], [1, 0]) : ramp(0.4, 1.2, ease.outCubic),
    rot: [0, TAU], alphaOver: pix ? undefined : fade(0.08, 0.55),
    color: ['core', 'primary', 'secondary'], glow: 0.35,
  });

  // ---- 2. Rolling track dust cloud low along the tarmac beneath the chute (real gravity)
  if (fx.p.dust >= 1) {
    const dustCount = fx.p.dust * n;
    const dustSize = (0.26 + 0.11 * chute) * (soft ? 1.18 : 1.0) * puffScale;
    fx.sprites({
      name: 'dust', sprite: 'puff', at: 0.06, count: dustCount, emit: 0.58, life: [0.5, 0.86],
      from: { shape: 'box', w: 1.85 * force, h: 0.24, at: [1.15 * force, -0.88] },
      dir: 0.08, spread: 0.38,
      speed: calm ? [1.1 * force, 2.2 * force] : [2.0 * force, 4.0 * force], drag: 2.0, gravity: 1.4,
      size: [dustSize * 0.58, dustSize * 1.26],
      sizeOver: pix ? keys([0, 0.35], [0.22, 1], [0.75, 0.9], [1, 0]) : keys([0, 0.38], [0.28, 1.05], [0.82, 1.25], [1, 0.15]),
      rot: [0, TAU], spin: [-1.6, 1.6], wobble: { amp: 0.06, freq: 1.8 },
      color: ['secondary', 'primary'], alpha: flat ? 0.95 : 0.78,
      alphaOver: pix ? undefined : fade(0.14, 0.45), glow: 0.12,
      each: (p) => dusty(p, 0.42 + 0.35 * p.u),
    });
  }

  // ---- 3. Clamp sparks & track grit chips (real downward gravity)
  if (fx.p.sparks >= 1) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: 0.01, count: fx.p.sparks * n, emit: 0.08, life: [0.26, 0.54],
      from: { shape: 'box', w: 0.18, h: 0.28, at: [0.06, -0.02] },
      dir: 0.16, spread: 1.05,
      speed: calm ? [2.4 * force, 4.8 * force] : [4.4 * force, 8.8 * force], drag: 2.5, gravity: 6.4,
      size: [0.06, 0.105], aspect: [2.5, 4.6],
      sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.78, 0.7], [1, 0]) : fall(0.32),
      alphaOver: pix ? undefined : fall(0.45),
      color: ['core', 'primary', 'secondary'], glow: 0.95,
    });
  }

  // ---- 4. Shroud lines and pilot bridle (ribbons locked to mount, main canopy mouth, and pilot chute)
  // Pilot bridle ribbon: connects origin through the canopy crown apex out to the pilot chute.
  const bridleDur = pilotEnd;
  fx.ribbon({
    name: 'shrouds', at: 0.01, dur: bridleDur, segments: 18,
    path: (s, u) => {
      const t = 0.01 + u * bridleDur;
      const pPos = pilotPosAt(t);
      const cPos = canopyPosAt(t);
      const hasMain = clamp01((t - mainStart) / 0.18);
      const startX = lerp(0, cPos[0] + mainHalf * 0.62, hasMain);
      const startY = lerp(0, cPos[1], hasMain);
      const slack = (1 - ease.outCubic(clamp01(t / (bloomDelay + 0.15)))) * 0.24 * chute;
      const whip = (slack + flutter * 0.045 * chute) * Math.sin(s * Math.PI) * Math.sin(s * 9 - t * 22 + phase * TAU);
      return [lerp(startX, pPos[0] - pilotHalf * 0.2, s), lerp(startY, pPos[1], s) + whip];
    },
    width: (u) => {
      const intro = clamp01(u / 0.05);
      const outro = 1 - ease.in(clamp01((u - 0.8) / 0.2));
      const w = (flat ? 0.08 : 0.064) * intro * outro;
      return flat && w < 0.025 ? 0 : w;
    },
    taper: (s) => 0.78 + 0.22 * Math.sin(s * Math.PI),
    color: ['core', 'accent'], alpha: flat ? 1 : keys([0, 0.95], [0.85, 0.95], [1, 0]), glow: 0.8,
  });

  // Main fanned shroud ribbons from rear mount (0, 0) to the canopy's open mouth skirt.
  const shroudDur = mainEnd - mainStart;
  for (let i = 0; i < shroudCount; i += 1) {
    const frac = shroudCount === 1 ? 0 : (i / (shroudCount - 1)) * 2 - 1;
    const linePhase = i * 1.37 + phase * TAU;
    fx.ribbon({
      name: 'shrouds', at: mainStart, dur: shroudDur, segments: 16,
      path: (s, u) => {
        const t = mainStart + u * shroudDur;
        const cPos = canopyPosAt(t);
        const open = canopyOpenAt(t);
        const shrink = canopyShrinkAt(t);
        const mouthX = cPos[0] - mainHalf * 0.2 * open * shrink;
        const mouthY = cPos[1] + frac * mainHalf * 0.56 * open * shrink;
        // Slack wave before the canopy snaps open, then razor-taut with slight flutter hum.
        const preSnap = 1 - ease.outCubic(clamp01((t - mainStart) / Math.max(0.12, snapAt - mainStart)));
        const bow = (preSnap * 0.22 + flutter * 0.032) * chute * Math.sin(s * Math.PI) * Math.sin(s * 7 - t * 26 + linePhase);
        const sag = frac * 0.07 * chute * Math.sin(s * Math.PI) * open * shrink;
        return [lerp(0, mouthX, s), lerp(0, mouthY, s) + bow - sag];
      },
      width: (u) => {
        const intro = clamp01(u / 0.08);
        const outro = 1 - ease.in(clamp01((u - 0.78) / 0.22));
        const w = (flat ? 0.072 : 0.056) * intro * outro;
        return flat && w < 0.024 ? 0 : w;
      },
      taper: (s) => 0.72 + 0.28 * s,
      color: i % 2 === 0 ? ['core', 'accent', 'primary'] : ['core', 'primary', 'accent'],
      alpha: flat ? 1 : keys([0, 0.95], [0.85, 0.95], [1, 0]), glow: 0.7,
    });
  }

  // ---- 5. Main braking canopy (custom gore dome shape + vertical aerodynamic mouth pop ring)
  const mainDur = mainEnd - mainStart;
  if (soft) {
    fx.shape(glow, {
      name: 'canopy', at: bloomDelay, dur: Math.max(0.25, mainEnd - bloomDelay),
      pos: (u) => canopyPosAt(bloomDelay + u * Math.max(0.25, mainEnd - bloomDelay)),
      size: [mainHalf * 1.18, mainHalf * 1.1],
      color: 'secondary', color2: 'primary', glow: 0.9,
      alpha: keys([0, 0], [0.16, 0.36], [0.75, 0.22], [1, 0]), p: { power: 1.8 },
    });
  }
  // Vertical elliptical slipstream shock ring around the canopy mouth when it catches full air.
  const snapPos = canopyPosAt(snapAt);
  if (flat) {
    fx.shape(solidRing, {
      name: 'canopy', at: snapAt, dur: 0.2, pos: [snapPos[0] - mainHalf * 0.18, snapPos[1]],
      size: [mainHalf * 0.4, mainHalf * 1.1], color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.32, 0.95, ease.outCubic), width: ramp(0.14, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'canopy', at: snapAt, dur: 0.22, pos: [snapPos[0] - mainHalf * 0.18, snapPos[1]],
      size: [mainHalf * 0.42, mainHalf * 1.12], color: 'accent', color2: 'core', glow: 0.85,
      alpha: calm ? keys([0, 0], [0.22, 0.52], [1, 0]) : fall(0.12, ease.out),
      p: { radius: ramp(0.3, 0.95, ease.outCubic), width: ramp(0.14, 0.025, ease.out) },
    });
  }
  // Main ribbed braking canopy dome.
  fx.shape(chuteCanopy, {
    name: 'canopy', at: mainStart, dur: mainDur,
    pos: (u) => canopyPosAt(mainStart + u * mainDur),
    size: (u) => mainHalf * canopyShrinkAt(mainStart + u * mainDur),
    rot: (u) => flutter * 0.05 * Math.sin(u * 18 + phase * TAU),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.25,
    alpha: 1,
    p: {
      open: (u) => canopyOpenAt(mainStart + u * mainDur),
      panels,
      flutter,
      phase,
    },
  });

  // ---- 6. Pilot chute (pops out first in bold accent/core trim, pulling the main canopy free)
  fx.shape(chuteCanopy, {
    name: 'pilotChute', at: 0.01, dur: pilotEnd,
    pos: (u) => pilotPosAt(0.01 + u * pilotEnd),
    size: (u) => {
      const intro = ease.outBack(clamp01(u / 0.1));
      const outro = 1 - ease.in(clamp01((u - 0.8) / 0.2));
      return pilotHalf * intro * outro;
    },
    rot: (u) => 0.16 * (1 - clamp01(u / 0.35)) + flutter * 0.09 * Math.sin(u * 22 + 0.8 + phase * TAU),
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.35,
    alpha: 1,
    p: {
      open: (u) => 0.28 + 0.72 * ease.outCubic(clamp01(u / 0.16)),
      panels: Math.max(3, Math.round(panels * 0.65)),
      flutter: flutter * 1.25,
      phase: phase + 0.37,
    },
  });

  // ---- 7. Light, feel, and timed audio cues
  fx.light({
    name: 'light', dur: 0.45, pos: [0.35 * force, 0], color: 'primary',
    intensity: keys([0, 1.5], [0.22, 0.5], [clamp01(snapAt / 0.45), 1.2], [1, 0]),
    radius: 3.2 * force,
  });
  fx.feel(calm ? { at: 0, hitstop: 20 } : { at: 0, shake: 0.14 });
  if (!calm) {
    fx.feel({ at: snapAt, shake: 0.32, zoom: 0.04, hitstop: 25 });
  }
  fx.sound('pop', { at: 0, volume: 0.9, pitch: 0.88 });
  fx.sound('whoosh', { at: bloomDelay * 0.65, volume: 0.8, pitch: 0.92 });
  fx.sound('heavy', { at: snapAt, volume: 0.78, pitch: 0.82 });
}

export default defineEffect({
  id: 'vehicle.drag-parachute-deploy',
  title: 'Drag Parachute Deploy',
  category: 'vehicle',
  kind: 'strips',
  objects: ['canopy', 'pilotChute'],
  source: 'drag-parachute-deploy/pilot-chute-mortar-pop',
  use: 'A dragster or high-speed vehicle pops its rear braking parachute: place it at the rear chute clamp facing behind the car (+x).',
  find: {
    en: ['drag parachute', 'braking chute', 'pilot chute', 'dragster brake', 'parachute deploy', 'mortar chute', 'motorsport brake'],
    zh: ['减速伞', '刹车伞', '直线加速减速伞', '开伞特效', '赛车刹车伞'],
  },
  events: ['checkpoint', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  center: [1.55, -0.05],
  // At popForce 1.75 and chuteSize 1.65 the pilot chute, main canopy and dust reach ~6.1 units along +x (~4.6 from center).
  extentMax: 5.0,
  elemental: true,
  params: {
    popForce: {
      default: 1, min: 0.55, max: 1.75,
      about: 'Mortar launch force: scales how far the pilot chute, canopy, shrouds and track dust stream out behind the car.',
    },
    chuteSize: {
      default: 1, min: 0.55, max: 1.65,
      about: 'Size of the main braking canopy and pilot chute: 0.55 is a compact sprint chute, 1.65 a huge top-fuel canopy.',
    },
    panels: {
      default: 5, min: 3, max: 9,
      about: 'Number of alternating coloured gore panels across the canopy dome; rounded to a whole number.',
    },
    shrouds: {
      default: 4, min: 2, max: 6,
      about: 'Number of taut shroud lines fanning from the rear mount to the canopy mouth; rounded to a whole number.',
    },
    flutter: {
      default: 1, min: 0, max: 2.2,
      about: 'Aerodynamic flutter and whip in the canopy skirt and shroud lines; 0 holds the cloth steady.',
    },
    dust: {
      default: 18, min: 0, max: 42,
      about: 'Number of rolling track dust puffs billowing behind the car; 0 for none.',
    },
    sparks: {
      default: 14, min: 0, max: 36,
      about: 'Number of mortar clamp sparks and track grit chips kicked out on release; 0 for none.',
    },
    bloomDelay: {
      default: 0.22, min: 0.08, max: 0.42,
      about: 'Seconds between the pilot-chute mortar pop and the main braking canopy blooming open.',
    },
  },
  variants: {
    topFuel: {
      about: 'A heavy top-fuel dragster deploy: a huge seven-gore hazard canopy, six shrouds, dense track dust and a heavy braking jolt.',
      colors: ['#ff5a1f', '#b81d24', '#ffd43b', '#fff5cc'],
      params: { popForce: 1.32, chuteSize: 1.38, panels: 7, shrouds: 6, dust: 32, sparks: 24 },
      shake: 1.6,
    },
    compact: {
      about: 'A snappy compact street-strip chute: smaller blue canopy, tighter pop reach, brisker timing and light dust.',
      colors: ['#2b9eff', '#1645a8', '#7ef2ff', '#eef9ff'],
      speed: 1.25,
      params: { popForce: 0.72, chuteSize: 0.68, panels: 4, shrouds: 3, bloomDelay: 0.1, dust: 8, sparks: 6 },
    },
    cleanTrack: {
      about: 'A clean-tarmac test deploy in racing green: no dust cloud, sharp clamp sparks and a dramatic delayed canopy snap.',
      colors: ['#22d97e', '#0c7c59', '#d6ff4d', '#f4ffea'],
      params: { bloomDelay: 0.34, flutter: 1.8, sparks: 28, dust: 0 },
      parts: { dust: { off: true } },
    },
    nightStrip: {
      about: 'A floodlit night-strip deploy: glowing neon magenta canopy, golden pilot chute, slow dramatic bloom and bright sparks.',
      colors: ['#ff2e93', '#5c1fd6', '#5cf2ff', '#ffffff'],
      speed: 0.8, glow: 1.5,
      params: { bloomDelay: 0.32, flutter: 1.6, shrouds: 5, sparks: 30 },
      parts: { pilotChute: { colors: '#ffe44d' } },
    },
    seaAnchor: {
      about: 'A slack sea anchor drogue: a slow ocean-teal canopy that billows open in the current and draws its tether lines taut, with no sparks or track dust.',
      colors: ['#1e8fa8', '#0a3b5c', '#7cf2e6', '#f2ffff'],
      speed: 0.74, glow: 1.1, shake: 0.25,
      params: { popForce: 1.1, chuteSize: 1.32, panels: 6, shrouds: 5, flutter: 0.45, dust: 0, sparks: 0, bloomDelay: 0.42 },
      parts: { dust: { off: true }, sparks: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
