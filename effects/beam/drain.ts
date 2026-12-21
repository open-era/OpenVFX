import { bump, defineEffect, ease, fade, hash01, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Rgb, Role, Vec2 } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { drainRibbon, drainRing } from '../../shapes/drain.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'width' | 'pullRate' | 'twist' | 'reach' | 'ragged' | 'coreWidth' | 'targetRing' | 'pulseSize';

/** Two seconds: 30 frames in toon (15 fps) and 24 in pixel (12 fps), so loops never stutter. */
const PERIOD = 2;
/** Three drain pulses per 2 s period (10 frames in toon, 8 in pixel): divides PERIOD cleanly. */
const BEAT = PERIOD / 3;
/** Seconds the tether takes to lash out and latch onto the target. */
const OPEN = 0.22;
/** Seconds the snap-back and fray take after stop(). */
const RELEASE = 0.55;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Snap-back curve over the release: caster end whips rapidly back toward the target and vanishes before release ends. */
const snapBack = (e: number): number => Math.max(0, 1 - ease.in(Math.min(1, e / 0.6)));

/** After the ribbon has snapped away (e = 0.6), drop the now-empty quad before the release ends so nothing pops. */
const ribbonClose = { size: keys([0, 1], [0.64, 1], [0.72, 0]), p: { keep: snapBack } };

/** Quick solid shrink-out for particles in flight on stop(), keeping flat themes free of stray dots. */
const shrinkOut = { size: keys([0, 1], [0.32, 0]) };

/** Shared builder; `calm` is the reduced-motion version: gentle steady curve, slower flow, softer pulses. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { width, pullRate, twist, reach, ragged, coreWidth, targetRing, pulseSize } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // Over a light backdrop some themes turn `core` into a dark ink colour (deep blue in neon); keep the highlight
  // in the drain's colour family when `core` is darker than `bad`.
  const hot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.bad) ? 'core' : 'bad';

  // Live target vector (caster is always at origin [0, 0]).
  const goal = (): Vec2 => fx.target ?? [reach, 0];
  const span = (): { tx: number; ty: number; len: number; ux: number; uy: number; nx: number; ny: number; ang: number } => {
    const g = goal();
    const tx = g[0];
    const ty = g[1];
    const len = Math.max(0.4, Math.hypot(tx, ty));
    const ux = tx / len;
    const uy = ty / len;
    return { tx, ty, len, ux, uy, nx: -uy, ny: ux, ang: Math.atan2(ty, tx) };
  };

  // Twist geometry shared between the ribbon shader and the motes pulled along it.
  const amp = (calm ? 0.32 : 1) * (0.09 + 0.068 * twist);
  const freq = 0.7 + 0.32 * twist;
  const flow = calm ? 0 : 2;
  const padX = 0.25;
  const ribbonHalfH = amp * 1.6 + width * (0.72 + 0.42 * ragged) + 0.32;

  const ribbonPos = (): Vec2 => {
    const g = goal();
    return [g[0] * 0.5, g[1] * 0.5];
  };
  const ribbonSize: readonly [(u: number) => number, number] = [() => span().len * 0.5 + padX, ribbonHalfH];
  const ribbonRot = (): number => span().ang;
  const ribbonLen = (): number => span().len;

  const baseRibbon = { len: ribbonLen, width, amp, freq, ragged, phase, coreW: coreWidth };

  // Helper matching drainCenter() in shapes/drain.ts so pulled motes track the twisting ribbon closely.
  const twistAt = (s: number, phaseShift: number): number => {
    const env = Math.sin(Math.PI * Math.min(1, Math.max(0, s))) ** 0.78;
    const w1 = Math.sin(s * freq * TAU + phaseShift * TAU);
    const w2 = 0.34 * Math.sin(s * freq * 1.85 * TAU + (phaseShift - phase) * 2 * TAU + phase * 11.3);
    return env * amp * (w1 + w2);
  };

  // Keep the same part and its clock through the latch, hold and snap-back.
  const targetQuad = targetRing * 1.5;
  const ringW = 0.175 * Math.sqrt(chunk);
  fx.shape(drainRibbon, {
    name: 'ribbon', pos: ribbonPos, space: 'ground', size: ribbonSize, rot: ribbonRot,
    color: 'bad', color2: 'secondary', color3: 'dark', glow: 0.16,
    p: { ...baseRibbon, openTime: OPEN, flow, reach: 1, keep: 1, mode: 0 },
    close: ribbonClose,
  });
  fx.shape(drainRibbon, {
    name: 'core', pos: ribbonPos, space: 'ground', size: ribbonSize, rot: ribbonRot,
    color: fx.recoloured('core') ? 'accent' : hot, color2: fx.recoloured('core') ? 'secondary' : 'bad', glow: 0.95,
    p: { ...baseRibbon, openTime: OPEN, flow, reach: 1, keep: 1, mode: 1 },
    close: ribbonClose,
  });

  // A raised strand twists over the drain; the packets run along its base on the same route.
  const depthAt = (s: number, offset: number) =>
    0.52 * (1.34 * amp * Math.sin(Math.PI * s) ** 0.78 + twistAt(s, offset + 0.25));
  fx.ribbon({
    name: 'core', space: 'ground', at: OPEN, dur: PERIOD, segments: 64,
    path: (s, u) => {
      const sp = span(), offset = phase + (u + OPEN / PERIOD) * flow;
      const lat = twistAt(s, offset);
      return [sp.tx * s + sp.nx * lat, sp.ty * s + sp.ny * lat, depthAt(s, offset)];
    },
    width: width * coreWidth * 0.14, taper: s => Math.sin(Math.PI * s) ** 0.5,
    color: [fx.recoloured('core') ? 'accent' : hot, 'bad', hot], glow: 0.56,
    close: { ...shrinkOut, alpha: shrinkOut.size },
  });

  // ---- Target's end: a broken, ragged ring of wisps being plucked away toward the caster.
  fx.shape(drainRing, {
    name: 'wisps', at: OPEN * 0.3, pos: goal, space: 'ground', rot: ribbonRot, size: targetQuad,
    color: fx.recoloured('wisps') ? 'secondary' : 'bad', color2: 'bad', color3: hot, glow: 0.35,
    p: { openTime: OPEN * 0.7, radius: 0.6, width: ringW, spin: calm ? 0 : 1, ragged, phase },
    close: { size: keys([0, 1], [0.15, 1.1], [0.52, 0]), p: { width: keys([0, 1], [0.48, 0]) } },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'wisps', at: OPEN, pos: goal, space: 'ground', size: targetRing * 1.05, color: fx.recoloured('wisps') ? 'secondary' : 'bad', color2: 'secondary', glow: 0.75,
      alpha: (u) => 0.22 + 0.12 * pulse(3)(u), p: { power: 1.9 },
      close: { alpha: keys([0, 1], [0.45, 0]), size: keys([0, 1], [0.48, 0]) },
    });
  }
  // Rings, pulses and loose embers travel in the live span's coordinates. Sample their age directly
  // so seeking, aiming and stopping all use the same twist as the body without replaying older aims.
  const moteScale = 1 / Math.sqrt(chunk);
  const fadeIn = keys([0, 0.3], [0.16, 1], [0.8, 0.8], [1, 0]);
  const spark = keys([0, 0.65], [0.18, 1], [0.72, 0.7], [1, 0]);
  const feather = fade(0.075, 0.24);
  const burst = fade(0.05, 0.22);
  const seed = fx.rand.int(0x7fffffff);
  type Path = 'pluck' | 'packet' | 'stream' | 'ember' | 'fray' | 'shed';
  function trail(path: Path, count: number, at: number, emitSpan: number, life: number, spread: number): void {
    const pluck = path === 'pluck';
    const packet = path === 'packet';
    const shed = path === 'shed';
    const loose = path === 'ember';
    const end = shed || path === 'fray';
    const part = pluck || shed ? 'wisps' : 'motes';
    const highlight = fx.recoloured(part) ? 'accent' : hot;
    const salt = fx.rand.int(0x7fffffff);
    const interval = packet ? BEAT : PERIOD;
    const drag = loose ? 1.2 : shed ? 4.2 : end ? 3.4 : 0;
    fx.sim<null>({
      name: part, space: 'ground',
      init: () => null,
      step() {},
      draw(_state, pen, t, io) {
        if (io.density <= 0 || (end && !io.stopped)) return;
        const clock = (end ? io.sinceStop : t) - at;
        if (clock < 0) return;
        const close = end ? 1 : Math.max(0, 1 - io.sinceStop / (RELEASE * 0.32));
        if (!close) return;
        const sp = span();
        const offset = phase + t * flow / PERIOD;
        const total = Math.max(1, Math.round(count * io.density));
        const beat = Math.floor(t * 24 + 1e-6);
        const drawMote = (i: number): void => {
          const pick = (slot: number): number => hash01(seed, salt, i, slot);
          const born = (i + pick(0)) / total * emitSpan;
          if (clock < born) return;
          const age = end ? clock - born : (clock - born) % interval;
          const u = age / (life + spread * pick(1));
          if (u >= 1 || (!end && io.stopped && age < io.sinceStop)) return;
          const angle = TAU * pick(2);
          let x: number;
          let y: number;
          let rot: number;
          if (pluck || shed) {
            const r = targetRing * (shed ? 0.7 : 0.82 + 0.26 * pick(3));
            const pull = shed ? 0 : ease.in(u);
            const reachIn = pull * Math.min(sp.len * 0.3, 1.05);
            const arc = shed ? 0 : Math.sin(u * Math.PI) * (pick(4) - 0.5) * targetRing * 0.65;
            x = sp.tx + Math.cos(angle) * r * (1 - pull) - sp.ux * reachIn + sp.nx * arc;
            y = sp.ty + Math.sin(angle) * r * (1 - pull) - sp.uy * reachIn + sp.ny * arc;
            rot = Math.atan2(-sp.uy - Math.sin(angle) * r, -sp.ux - Math.cos(angle) * r);
          } else if (loose || end) {
            const s = 0.08 + 0.84 * pick(3);
            const lat = twistAt(s, offset) + (pick(4) - 0.5) * width * 0.6;
            const dist = sp.len * (s + (end ? 0.13 * (1 - s) * ease.outCubic(u) : 0));
            x = sp.ux * dist + sp.nx * lat;
            y = sp.uy * dist + sp.ny * lat;
            rot = angle;
          } else {
            const prog = calm ? u : 0.4 * u + 0.6 * ease.in(u);
            const s = 1 - prog;
            const r = targetRing * (0.45 + 0.45 * pick(3)) * (1 - ease.outCubic(Math.min(1, prog * 2.8)));
            const orbit = Math.sin(prog * TAU * 1.5 + pick(4) * TAU) * width * (packet ? 0.85 : 0.62);
            const lat = twistAt(s, offset) + orbit * Math.sin(Math.PI * s);
            x = sp.tx * s + sp.nx * lat + Math.cos(angle) * r;
            y = sp.ty * s + sp.ny * lat + Math.sin(angle) * r;
            const next = Math.max(0, s - 0.045);
            const dy = twistAt(next, offset) + orbit * Math.sin(Math.PI * next) - lat;
            rot = Math.atan2(sp.ty * (next - s) + sp.ny * dy, sp.tx * (next - s) + sp.nx * dy);
          }
          // Drag acts on the shed particles. Wind, lift and crackle act on every stream.
          const speed = end ? (shed ? 0.9 : 0.6) + 1.3 * pick(5) : loose ? 0.2 + 0.3 * pick(5) : 0;
          const d = drag ? (1 - Math.exp(-drag * age)) / drag : age;
          const g = drag ? (age - d) / drag : 0.5 * age * age;
          const rise = loose ? 1.6 : path === 'fray' ? 1.3 : 0;
          let dx = Math.cos(angle) * speed * d + io.wind * g;
          let dy = Math.sin(angle) * speed * d + (fx.look.lift + rise * io.gravity) * g;
          if (fx.look.jitter) {
            dx += (hash01(salt, 1, i, beat) - 0.5) * 0.24 * fx.look.jitter;
            dy += (hash01(salt, 2, i, beat) - 0.5) * 0.24 * fx.look.jitter;
          }
          if (io.floor && y >= io.floor.y && y + dy < io.floor.y) {
            dy = io.floor.y - y + (io.floor.y - y - dy) * io.floor.bounce;
            dx *= 1 - io.floor.friction;
          }
          const wide = packet || pluck;
          const size = (wide ? 0.066 : 0.052) + pick(6) * 0.039;
          const a = (end ? burst : feather)(u);
          const k = flat ? Math.sqrt(a) : 1;
          pen.mark({
            sprite: packet || loose || shed ? 'mote' : 'spark', x: x + dx, y: y + dy, rot,
            size: size * (packet || end ? moteScale : 1) * (end ? spark : fadeIn)(u) * close * k,
            aspect: loose || shed ? 1 : packet ? 1.1 + (soft ? 1.4 : 0.45) * pick(7)
              : soft ? 2.2 + 1.6 * pick(7) : 1.5 + pick(7),
            color: i % 3 === 0 ? highlight : i % 3 === 1 ? 'bad' : 'secondary',
            alpha: flat ? 1 : a, glow: loose ? 0.85 : 1, rand: pick(8),
          });
        };
        for (let i = 0; i < total; i++) drawMote(i);
      },
    });
  }
  trail('pluck', Math.max(5, pullRate * 0.75) * n * PERIOD, OPEN, PERIOD, 0.34, BEAT - 0.34);
  trail('packet', Math.max(4, pullRate * 0.38) * k, OPEN * 0.45, 0.11, 0.36, 0.14);
  trail('stream', pullRate * 0.65 * n * PERIOD, OPEN, PERIOD, 0.4, BEAT - 0.4);
  trail('ember', Math.max(3, pullRate * 0.32) * n * PERIOD, OPEN, PERIOD, 0.38, BEAT - 0.38);
  trail('fray', Math.max(8, pullRate * 0.85) * k, 0, 0.07, 0.18, 0.12);
  trail('shed', 10 * k, 0.07, 0.06, 0.15, 0.1);

  // ---- Caster's origin [0, 0]: compact sink anchor + tiny bright pulses of light as each burst sinks in.
  const pulseClose = { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.32, 0]) };
  if (soft) {
    fx.shape(glow, {
      name: 'pulse', at: OPEN * 0.4, size: pulseSize * 0.82, color: 'bad', color2: hot, glow: 1,
      alpha: (u) => 0.42 + 0.38 * pulse(calm ? 1 : 3)(u), p: { power: 1.9 }, close: pulseClose,
    });
  } else {
    fx.shape(disc, {
      name: 'pulse', at: OPEN * 0.4, size: (u) => pulseSize * (0.4 + 0.12 * pulse(calm ? 1 : 3)(u)),
      color: 'bad', color2: hot, glow: 0.35, p: { radius: 0.72, bloom: 0 },
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // Tight, crisp light pulse every BEAT (synced to arriving mote bursts at [0, 0]).
  const pulseDur = calm ? PERIOD : BEAT;
  const pulseStart = OPEN + 0.3;
  if (flat) {
    fx.shape(solidRing, {
      name: 'pulse', at: pulseStart, dur: pulseDur, loop: true, size: pulseSize * 1.05,
      color: 'bad', color2: hot, glow: 0.4,
      p: {
        radius: (u) => 0.18 + 0.66 * ease.outCubic(Math.min(1, u / 0.34)),
        width: (u) => {
          if (u >= 0.34) return 0;
          const w = 0.24 * (1 - (u / 0.34) ** 1.3);
          return w > 0.055 ? w : 0;
        },
      },
      close: { size: keys([0, 1], [0.28, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'pulse', at: pulseStart, dur: pulseDur, loop: true, size: pulseSize * 1.05,
      color: hot, color2: 'bad', glow: 1,
      alpha: keys([0, 0], [0.05, 0.95], [0.36, 0], [1, 0]),
      p: {
        radius: (u) => 0.14 + 0.7 * ease.outCubic(Math.min(1, u / 0.38)),
        width: (u) => 0.18 - 0.13 * ease.out(Math.min(1, u / 0.38)),
        bloom: 0.75,
      },
      close: pulseClose,
    });
  }
  fx.sprites({
    name: 'pulse', at: pulseStart, dur: pulseDur, loop: true, sprite: 'flare',
    count: Math.max(3, Math.round(5 * k)), emit: 0.05, life: [0.14, 0.24],
    depthOffset: p => (p.r[3]! - 0.5) * pulseSize * p.u,
    from: { shape: 'disc', r: pulseSize * 0.22 }, speed: [0.4 * pulseSize, 1.05 * pulseSize], drag: 4.5,
    size: [0.065 * pulseSize * 1.65, 0.11 * pulseSize * 1.65], sizeOver: bump(0.22),
    alphaOver: fade(0.08, 0.32), spin: calm ? 0 : [-4, 4], color: [hot, 'bad'], glow: 1, close: shrinkOut,
  });

  // ---- Dynamic lights for hosts with lighting.
  fx.light({
    name: 'light', pos: [0, 0], color: 'bad',
    intensity: (u) => 0.65 + 0.5 * pulse(calm ? 1 : 3)(u), radius: 2.2 + pulseSize * 1.6,
    close: { alpha: keys([0, 1], [0.45, 0]) },
  });
  fx.light({
    name: 'light', get pos() { return goal(); }, color: 'secondary',
    intensity: (u) => 0.5 + 0.2 * pulse(2)(u), radius: 1.8 + targetRing * 1.8,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- Sound & camera feel.
  fx.sound('whoosh', { volume: 0.55, pitch: 0.75 });
  fx.sound('charge', { loop: true, volume: 0.45, pitch: 0.7 });
  fx.sound('sweep', { when: 'stop', volume: 0.55, pitch: 0.85 });
  if (!calm) {
    fx.feel({ shake: 0.08, zoom: 0.015 });
    fx.feel({ when: 'stop', shake: 0.06 });
  }
}

export default defineEffect({
  id: 'beam.drain',
  title: 'Life drain',
  category: 'beam',
  kind: 'pathpulse',
  use: 'A caster siphons life or energy from a target: place at the caster and pass target (or rotate toward it along +x); stop when the drain ends.',
  find: {
    en: ['life drain', 'drain beam', 'siphon', 'leech', 'soul drain', 'vampiric tether', 'energy drain', 'absorb beam', 'life steal'],
    zh: ['生命汲取', '吸血射线', '吸取光束', '灵魂虹吸', '能量汲取', '吸血'],
  },
  events: ['absorb'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 3.1,
  center: [2, 0],
  // At reach 7 and targetRing 1.2, the target wisp ring quad reaches x = 8.8 (6.8 from center [2, 0]).
  extentMax: 7.2,
  params: {
    width: { default: 0.42, min: 0.16, max: 0.95, about: 'Width of the dark ragged tether ribbon in units.' },
    pullRate: { default: 18, min: 4, max: 44, about: 'Motes torn from the target and pulled into the caster per second.' },
    twist: { default: 2.5, min: 0.5, max: 6, about: 'How strongly the ribbon coils and snakes along the span: 0.5 is a slight shiver, 6 a tight writhing twist.' },
    reach: { default: 4, min: 1.8, max: 7, about: 'Distance from the caster at the origin to the target along +x when no target is given, in units.' },
    ragged: { default: 1, min: 0.1, max: 2.2, about: 'How torn and serrated the ribbon and target ring edges are: 0.1 is sleek, 2.2 is shredded.' },
    coreWidth: { default: 1, min: 0.3, max: 2.4, about: 'Thickness of the bright energy thread winding inside the ribbon, as a share of its usual width.' },
    targetRing: { default: 0.55, min: 0.25, max: 1.2, about: 'Radius of the ring of wisps being plucked away at the target end, in units.' },
    pulseSize: { default: 0.5, min: 0.2, max: 1.2, about: 'Size of the light pulses where drained motes sink into the caster, in units.' },
  },
  variants: {
    soulSiphon: {
      about: 'A spectral violet siphon: broad, tightly coiled and ragged, tearing a heavy rush of ghostly wisps from the target.',
      colors: ['#8c52ff', '#2a1266', '#9ef0ff'],
      params: { width: 0.62, twist: 4.5, ragged: 1.7, pullRate: 34, targetRing: 0.8 },
    },
    bloodLeech: {
      about: 'A heavy crimson blood drain: thick, slow-pulsing tether with a slender core thread and large caster pulses.',
      colors: ['#e8173a', '#4a0614', '#ff99a8'],
      speed: 0.75,
      params: { width: 0.72, coreWidth: 0.55, twist: 1.6, pulseSize: 0.95, pullRate: 26 },
    },
    manaTap: {
      about: 'A crisp arcane mana siphon: slender cyan tether with sleek edges, a bold core thread and fast diamond motes.',
      colors: ['#38d9ff', '#1b47b8', '#e6fbff'],
      shapes: { mote: 'diamond' },
      speed: 1.25,
      params: { width: 0.24, ragged: 0.25, coreWidth: 1.65, twist: 1.3, pullRate: 28 },
    },
    parasite: {
      about: 'A toxic green life-leech: short, wildly thrashing and shredded tether with its bright core thread switched off.',
      colors: ['#7dff3a', '#1d5412', '#e8ff8a'],
      params: { reach: 2.8, twist: 5.4, ragged: 2, width: 0.52, targetRing: 0.72 },
      parts: { core: { off: true } },
    },
    subtle: {
      about: 'A quiet passive drain: thin, low-twist tether with a sparse trickle of motes and no target wisp ring.',
      params: { width: 0.2, twist: 0.8, ragged: 0.4, pullRate: 8, pulseSize: 0.3 },
      parts: { wisps: { off: true } },
      volume: 0.5,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
