import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring, screenTint } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { nebulaShell, starCore } from '../../shapes/supernova.ts';

type Param = 'size' | 'duration' | 'shock' | 'filaments' | 'tear' | 'ejecta' | 'collapse' | 'remnant';

// Total clip length in seconds: 0.3 s collapse + ~4 s expansion/remnant fade + clean margin for stepped themes.
const CLIP = 4.5;
// Shock ring maximum uv radius inside its quad, leaving room for its bloom without touching the border.
const SHOCK_UV = 0.85;

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * In reduced motion: no full-screen flash, no camera shake or zoom punch, a gentler non-flashing core swell,
 * and calmer filament drift while keeping every visual phase and all sounds.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const S = 2.4 * fx.p.size * Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const T0 = fx.p.collapse;
  // Clamp post-collapse duration inside the clip with margin so stepped themes (12/15 fps) never pop at the end.
  const avail = Math.max(0.6, fx.duration - T0 - 0.12);
  const shellDur = Math.min(fx.p.duration, avail);
  const remEnd = Math.min(fx.duration - 0.12, T0 + shellDur * 1.07);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const gFull = flat ? 0 : 1;
  const gSoft = flat ? 0 : 0.85;
  const spinDir = fx.rand.next() < 0.5 ? 1 : -1;
  const baseRot = fx.rand.next();

  // ---- 1. Pre-eruption collapse (0 .. T0): a bright star at the origin shrinks and dims before detonating.
  fx.shape(starCore, {
    name: 'collapse', at: 0, dur: T0,
    size: (u) => S * (0.68 - 0.58 * ease.in(u)),
    color: 'primary', color2: 'core', color3: 'accent',
    glow: gFull,
    alpha: flat ? 1 : keys([0, 0.95], [0.65, 0.65], [0.95, 0.24], [1, 0]),
    p: {
      radius: ramp(0.32, 0.12, ease.in),
      spikes: 4,
      spikeLen: ramp(0.88, 0.24, ease.in),
      spikeW: ramp(flat ? 0.12 : 0.085, 0.035, ease.in),
      corona: 0,
      spin: ramp(baseRot, baseRot + 0.1 * spinDir, ease.in),
      bloom: soft ? 1 : 0,
    },
  });

  // Subtle starlight motes pulled inward into the collapsing core from a 3D shell.
  fx.sprites({
    name: 'collapse', sprite: 'mote', at: 0, count: Math.round((calm ? 6 : 12) * n), emit: T0 * 0.22,
    life: [T0 * 0.65, T0 * 0.95], from: { shape: 'ring', r: S * 0.65 }, speed: 0,
    pull: { to: [0, 0], over: (u) => ease.in(u) },
    size: [0.055, 0.095],
    sizeOver: pix ? keys([0, 0.5], [0.25, 1], [0.85, 0.6], [1, 0]) : keys([0, 0.3], [0.3, 1], [1, 0]),
    alphaOver: pix ? undefined : fade(0.15, 0.25),
    color: ['accent', 'core'], glow: gFull,
    depthOffset: (p) => (p.r[3] - 0.5) * S * 1.15 * (1 - ease.in(p.u)),
  });

  // ---- 2. Blinding screen flash at eruption (normal mode only, flash: true inside the safety limit).
  if (!calm) {
    fx.post(screenTint, {
      name: 'flash', at: T0, dur: 0.3, color: 'core', flash: true,
      alpha: keys([0, 0], [0.12, 0.44], [0.45, 0.14], [1, 0]),
      p: { radial: 0 },
    });
  }

  // ---- 3. Blinding eruption sphere: swells violently right after collapse, then clears to unveil the shell.
  const sphereDur = Math.min(calm ? 0.62 : 0.78, shellDur * 0.45);
  const spherePeak = calm ? 0.56 * S : 1.06 * S;
  const sphereSize = (u: number): number => {
    if (u < 0.24) return spherePeak * (0.14 + 0.86 * ease.outExpo(u / 0.24));
    const t = (u - 0.24) / 0.76;
    return spherePeak * (1 - ease.in(t));
  };
  fx.shape(starCore, {
    name: 'sphere', at: T0, dur: sphereDur,
    size: sphereSize,
    color: 'primary', color2: 'core', color3: 'accent',
    glow: gFull,
    alpha: flat ? 1 : keys([0, 0.85], [0.18, 1], [0.6, 0.65], [1, 0]),
    p: {
      radius: calm ? keys([0, 0.34], [0.28, 0.48], [1, 0.04]) : keys([0, 0.4], [0.24, 0.6], [1, 0.04]),
      spikes: calm ? 4 : 8,
      spikeLen: calm ? keys([0, 0.42], [0.25, 0.72], [1, 0]) : keys([0, 0.58], [0.22, 0.9], [1, 0]),
      spikeW: calm ? 0.065 : (flat ? 0.11 : 0.085),
      corona: calm ? 0.08 : 0.28,
      spin: ramp(baseRot + 0.1 * spinDir, baseRot + (calm ? 0.14 : 0.26) * spinDir, ease.out),
      bloom: soft ? (calm ? 0.55 : 1.05) : 0,
    },
  });

  if (soft && !calm) {
    fx.shape(glow, {
      name: 'sphere', at: T0, dur: sphereDur * 1.15,
      pos: [0, 0, -0.14 * S],
      size: ramp(0.55 * S, 1.6 * S, ease.outExpo),
      color: 'primary', color2: 'accent', glow: 1,
      alpha: keys([0, 0], [0.1, 0.65], [0.45, 0.28], [1, 0]),
      p: { power: 1.9 },
    });
  }

  // ---- 4. Thin bright shock ring racing out far beyond the expanding gas shell on a tilted 3D blast plane.
  const shockQuad = (S * fx.p.shock) / SHOCK_UV;
  const shockDur = Math.min(calm ? 1.35 : 1.1, shellDur * 0.72);
  if (flat) {
    fx.shape(solidRing, {
      name: 'shock', at: T0 + 0.02, dur: shockDur,
      pos: [0, 0, 0], facing: [-0.28, 0.96, 0],
      size: shockQuad, color: 'accent', color2: 'core', glow: 0,
      p: {
        radius: ramp(0.1, SHOCK_UV, ease.outCubic),
        width: keys([0, 0.09], [0.25, 0.058], [0.75, 0.032], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'shock', at: T0 + 0.02, dur: shockDur,
      pos: [0, 0, 0], facing: [-0.28, 0.96, 0],
      size: shockQuad, color: 'accent', color2: 'core', glow: 1,
      alpha: keys([0, 0.25], [0.08, 1], [0.6, 0.72], [0.88, 0.24], [1, 0]),
      p: {
        radius: ramp(0.1, SHOCK_UV, ease.outCubic),
        width: ramp(0.062, 0.018, ease.out),
        bloom: 1.25,
      },
    });
  }

  // ---- 5. Vast shell of glowing gas in main (primary), accent and secondary colours expanding slowly in torn filaments.
  const shellQuad = S * 1.62;
  const filaments = Math.round(fx.p.filaments);
  const tear = fx.p.tear;
  const shellStart = T0 + 0.04;
  const shellSpan = Math.max(0.5, shellDur - 0.04);

  // Soft cosmic nebula wash behind the torn filament shell on glowing themes.
  if (soft) {
    fx.shape(glow, {
      name: 'shell', at: shellStart, dur: shellSpan,
      pos: [0, 0, -0.2 * S], facing: 'upright',
      size: (u) => S * (0.72 + 0.88 * Math.pow(u, 0.6)),
      color: 'secondary', color2: 'primary', glow: 0.72,
      alpha: keys([0, 0], [0.12, 0.36], [0.58, 0.22], [0.88, 0.08], [1, 0]),
      p: { power: 1.95 },
    });
  }

  const shellRadius = (u: number) => 0.18 + 0.74 * Math.pow(u, 0.54);
  const shellThick = keys([0, 0.56], [0.4, 0.48], [1, 0.36]);
  const shellDissolve = flat
    ? keys([0, 0.02], [0.46, 0.14], [0.74, 0.42], [0.91, 0.74], [1, 1])
    : keys([0, 0], [0.48, 0.14], [0.76, 0.46], [0.94, 0.8], [1, 1]);

  fx.shape(nebulaShell, {
    name: 'shell', at: shellStart, dur: shellSpan,
    pos: [0, 0, 0], facing: 'upright',
    size: shellQuad,
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: flat ? 0 : gSoft * 0.85,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.82], [0.62, 0.66], [0.88, 0.28], [1, 0]),
    p: {
      // Smooth continuous expansion over the whole 3.5-4 s so the vast nebula keeps swelling slowly.
      radius: shellRadius,
      thick: shellThick,
      filaments,
      tear,
      drift: ramp(0, calm ? 0.65 : 1.75, ease.out),
      // Progressive tearing: lush mid-life, shreds into distinct glowing filament arcs late, vanishes cleanly at 1.
      dissolve: shellDissolve,
      bloom: soft ? 1.0 : 0,
    },
  });

  // Crossed equatorial and oblique filament planes give the expanding nebula shell true 3D volume from every angle.
  fx.shape(nebulaShell, {
    name: 'shell', at: shellStart, dur: shellSpan,
    pos: [0, 0, 0], facing: 'floor',
    size: shellQuad * 0.96,
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: flat ? 0 : gSoft * 0.62,
    alpha: flat ? 1 : keys([0, 0], [0.08, 0.52], [0.62, 0.44], [0.88, 0.19], [1, 0]),
    p: {
      radius: shellRadius,
      thick: shellThick,
      filaments,
      tear,
      drift: ramp(0.6, calm ? 1.25 : 2.35, ease.out),
      dissolve: shellDissolve,
      bloom: soft ? 0.85 : 0,
    },
  });

  if (!flat) {
    fx.shape(nebulaShell, {
      name: 'shell', at: shellStart, dur: shellSpan,
      pos: [0, 0, 0], facing: [0.92, 0.18, -0.35],
      size: shellQuad * 0.92,
      color: 'primary', color2: 'accent', color3: 'secondary',
      glow: gSoft * 0.56,
      alpha: keys([0, 0], [0.08, 0.42], [0.62, 0.34], [0.88, 0.15], [1, 0]),
      p: {
        radius: shellRadius,
        thick: shellThick,
        filaments,
        tear,
        drift: ramp(1.4, calm ? 2.05 : 3.15, ease.out),
        dissolve: shellDissolve,
        bloom: soft ? 0.78 : 0,
      },
    });
  }

  // Drifting nebula gas knots riding slowly outward in 3D with the torn filaments across most of the clip.
  const shellKnots = Math.round((calm ? 10 : 20) * n);
  fx.sprites({
    name: 'shell', sprite: 'mote', at: shellStart + 0.1, count: shellKnots, emit: shellSpan * 0.42,
    life: [shellSpan * 0.34, Math.min(1.85, shellSpan * 0.52)],
    from: { shape: 'ring', r: S * 0.46 },
    speed: [1.0 * S, 2.05 * S], drag: 2.3,
    orbit: calm ? 0 : [-0.24, 0.24],
    size: [0.085, 0.165],
    sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.74, 0.72], [1, 0]) : keys([0, 0.25], [0.2, 1], [0.76, 0.8], [1, 0]),
    alphaOver: pix ? undefined : fade(0.14, 0.38),
    color: ['accent', 'primary', 'secondary'],
    glow: gSoft,
    depthOffset: (p) => (p.r[3] - 0.5) * S * 1.9 * p.u,
  });

  // ---- 6. Radial ejecta: fast starlight streaks behind the shock ring + slower cosmic shards drifting outward in 3D.
  if (fx.p.ejecta >= 1) {
    const sparkCount = Math.round(fx.p.ejecta * 0.6 * n);
    const knotCount = Math.round(fx.p.ejecta * 0.4 * n);
    const sparkLifeMax = Math.min(1.65, shellSpan * 0.62);
    const sparkLifeMin = Math.min(0.85, sparkLifeMax * 0.52);

    fx.sprites({
      name: 'ejecta', sprite: 'spark', at: T0 + 0.02, count: sparkCount, emit: calm ? 0.16 : 0.08,
      life: [sparkLifeMin, sparkLifeMax],
      from: { shape: 'ring', r: S * 0.2 },
      speed: calm ? [0.9 * S, 1.85 * S] : [1.3 * S, 2.75 * S],
      drag: 2.4,
      size: [0.06, 0.1],
      aspect: calm ? [1.8, 3.0] : [2.4, 4.6],
      sizeOver: pix ? keys([0, 0.6], [0.18, 1], [0.76, 0.6], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.05, 0.42),
      color: ['core', 'accent', 'primary'],
      glow: gFull,
      depthOffset: (p) => (p.r[3] - 0.5) * S * 2.4 * p.u,
    });

    if (knotCount >= 1) {
      const knotLifeMax = Math.min(1.85, shellSpan * 0.66);
      const knotLifeMin = Math.min(1.0, knotLifeMax * 0.54);
      fx.sprites({
        name: 'ejecta', sprite: 'shard', at: T0 + 0.06, count: knotCount, emit: 0.45,
        life: [knotLifeMin, knotLifeMax],
        from: { shape: 'ring', r: S * 0.28 },
        speed: [0.9 * S, 2.1 * S], drag: 2.4,
        spin: calm ? [-0.6, 0.6] : [-2.2, 2.2],
        size: [0.07, 0.125],
        sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.78, 0.68], [1, 0]) : keys([0, 0.4], [0.15, 1], [0.78, 0.72], [1, 0]),
        alphaOver: pix ? undefined : fade(0.08, 0.38),
        color: ['primary', 'secondary', 'accent'],
        glow: gSoft,
        depthOffset: (p) => (p.r[3] - 0.5) * S * 2.1 * p.u,
      });
    }
  }

  // ---- 7. Faint glowing remnant at the origin, emerging as the blinding sphere clears and fading cleanly before clip end.
  if (fx.p.remnant > 0.01) {
    const remStart = T0 + sphereDur * 0.52;
    const remDur = Math.max(0.4, remEnd - remStart);
    const remR = 0.48 * S * fx.p.remnant;

    fx.shape(starCore, {
      name: 'remnant', at: remStart, dur: remDur,
      size: (u) => {
        const swell = u < 0.14 ? 0.25 + 0.75 * ease.out(u / 0.14) : 1;
        const breathe = calm ? 1 : 0.92 + 0.08 * Math.sin(u * Math.PI * 4);
        const endShrink = u > 0.78 ? 1 - ease.in(Math.min(1, (u - 0.78) / 0.18)) : 1;
        return remR * swell * breathe * endShrink;
      },
      color: 'secondary', color2: 'core', color3: 'accent',
      glow: gSoft,
      alpha: flat ? 1 : keys([0, 0], [0.14, 0.78], [0.74, 0.48], [1, 0]),
      p: {
        radius: 0.3,
        spikes: 4,
        spikeLen: keys([0, 0.58], [0.55, 0.8], [0.88, 0.42], [1, 0]),
        spikeW: flat ? 0.09 : 0.06,
        corona: 0.05,
        spin: ramp(baseRot + 0.25, baseRot + (calm ? 0.28 : 0.48) * spinDir),
        bloom: soft ? 1 : 0,
      },
    });

    if (soft) {
      fx.shape(glow, {
        name: 'remnant', at: remStart, dur: remDur,
        pos: [0, 0, -0.1 * S],
        size: remR * 1.55,
        color: 'secondary', color2: 'accent', glow: 0.82,
        alpha: keys([0, 0], [0.16, 0.44], [0.72, 0.26], [1, 0]),
        p: { power: 2.0 },
      });
    }
  }

  // ---- 8. Light, camera feel, and layered cosmic audio.
  const lightDur = Math.min(fx.duration - 0.1, T0 + shellDur * 0.95);
  fx.light({
    name: 'light', at: 0, dur: lightDur,
    color: 'primary', radius: 4.5 * S,
    intensity: keys(
      [0, 0.9],
      [Math.max(0.02, T0 / lightDur - 0.01), 0.3],
      [Math.min(0.45, (T0 + 0.08) / lightDur), calm ? 1.6 : 3.2],
      [0.45, 1.3],
      [1, 0],
    ),
  });

  fx.feel(calm ? { at: T0, hitstop: 50 } : { at: T0, shake: 0.75, hitstop: 60, zoom: 0.06 });
  fx.sound('charge', { at: 0, pitch: 0.8, volume: 0.5 });
  fx.sound('explosion', { at: T0, pitch: 0.62, volume: 0.95 });
  fx.sound('thunder', { at: T0 + 0.08, pitch: 0.7, volume: 0.68 });
  fx.sound('sparkle', { at: T0 + 0.55, pitch: 0.85, volume: 0.35 });
}

export default defineEffect({
  id: 'cosmic.supernova',
  title: 'Supernova',
  category: 'cosmic',
  use: 'A star collapses and explodes in a vast, slow cosmic detonation: place it on a dying boss, shattered star core or climactic finale.',
  find: {
    en: ['supernova', 'star explosion', 'cosmic blast', 'nebula', 'boss death', 'stellar detonation', 'galaxy burst', 'pulsar'],
    zh: ['超新星', '恒星爆炸', '星云爆发', '宇宙爆炸', '星爆', '首领死亡'],
  },
  events: ['death.boss'],
  timing: 'once',
  duration: CLIP,
  extent: 4.0,
  // At size 1.8 and shock 1.8 the shock ring quad reaches 9.15 units; 9.4 leaves a clean margin.
  extentMax: 9.4,
  kind: 'rings',
  objects: [],
  elemental: true,
  params: {
    size: { default: 1, min: 0.45, max: 1.8, about: 'Overall scale of the supernova: 1 expands the gas shell to about 6 units across and the shock ring beyond it.' },
    duration: { default: 3.6, min: 1.5, max: 4.0, about: 'Seconds the expanding torn gas shell and glowing remnant last after eruption.' },
    shock: { default: 1.35, min: 0.7, max: 1.8, about: 'How far the thin bright shock ring races out beyond the gas shell, as a multiple of the shell radius.' },
    filaments: { default: 6, min: 3, max: 10, about: 'Number of torn gas filament lobes around the expanding nebula shell; rounded to a whole number.' },
    tear: { default: 0.68, min: 0.15, max: 1, about: 'How raggedly the glowing gas shell tears apart: 0.15 is a smooth nebula ring, 1 shreds into wild filaments.' },
    ejecta: { default: 28, min: 0, max: 56, about: 'How many starlight sparks and glowing shards streak outward from the blast; 0 for none.' },
    collapse: { default: 0.3, min: 0.12, max: 0.55, about: 'Seconds the bright star point shrinks and dims at the origin before erupting.' },
    remnant: { default: 1, min: 0, max: 1.8, about: 'Size of the faint glowing pulsar remnant left at the centre; 0 for none.' },
  },
  variants: {
    hypernova: {
      about: 'A colossal blue-white hypernova with a wider shock ring, denser ejecta and a fiercer blast.',
      colors: ['#5ee7ff', '#1b4dff', '#ffe86b'],
      params: { size: 1.45, shock: 1.65, filaments: 8, tear: 0.85, ejecta: 48, remnant: 1.5 },
      shake: 1.5,
    },
    crimsonGiant: {
      about: 'A dying red supergiant collapsing slowly into a ragged ruby-and-amber nebula with no screen flash.',
      colors: ['#ff4824', '#8c0d24', '#ffd046'],
      params: { collapse: 0.5, duration: 4, filaments: 5, tear: 0.9, shock: 1.05 },
      parts: { flash: { off: true } },
    },
    pulsar: {
      about: 'A compact, swift violet-and-cyan stellar burst leaving a bright, prominent pulsar remnant.',
      colors: ['#b45cff', '#3c1fa8', '#42fff5'],
      params: { size: 0.65, duration: 2.7, shock: 1.5, filaments: 4, tear: 0.35, ejecta: 18, remnant: 1.7 },
      speed: 1.2,
    },
    quietNebula: {
      about: 'A dreamy emerald-and-gold nebula bloom with slow torn gas, no shock ring and no ejecta sparks.',
      colors: ['#29e8a8', '#0d6e6e', '#ffe066'],
      params: { collapse: 0.16, duration: 3.9, tear: 0.75, ejecta: 0, remnant: 0.8 },
      parts: { flash: { off: true }, shock: { off: true } },
      speed: 0.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
