import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { drainGrate, drainPit } from '../../shapes/drain-grate.ts';

const GRIT_ROLES: readonly Role[] = ['primary', 'secondary', 'accent', 'core'];

type Grit = {
  /** Position on the floor (x right, y depth) and height above it. */
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** 0 resting, 1 sliding toward the drain, 2 spiralling down the grate, 3 gone. */
  state: number;
  /** Seconds spent spiralling inside the drain opening. */
  sink: number;
  /** Spiral frame captured as the grain enters the opening. */
  ang: number; rad0: number; z0: number; dur: number;
  size: number;
  chip: boolean;
  role: number;
  rot: number;
  spin: number;
  r1: number; r2: number; r3: number;
};

type GritState = { grains: Grit[]; total: number };

export default defineEffect({
  id: 'ambient.broom-grit-drain',
  title: 'Broom sweeping grit into a drain',
  category: 'ambient',
  use: 'Place on a workshop or street floor centred on a floor drain as a broom sweeps loose grit across the floor and funnels it down the grate.',
  find: {
    en: ['broom sweeping grit into drain', 'sweeping grit down a floor drain', 'broom sweeping debris into grate', 'grit funnelled into drain', 'sweeping dust into a drain hole'],
    zh: ['扫帚把沙砾扫进地漏', '扫地扫进排水口', '沙砾卷进地漏格栅', '扫帚清扫地漏'],
  },
  events: ['footstep', 'hit.light'],
  timing: 'once',
  duration: 2,
  center: [-0.85, 0.32],
  extent: 1.9,
  extentMax: 2.3,
  kind: 'grains',
  objects: ['drain', 'broom'],
  params: {
    grate: { default: 0.66, min: 0.5, max: 0.82, about: 'Radius of the drain grate and its opening.' },
    reach: { default: 2.1, min: 1.7, max: 2.5, about: 'How far along the floor the grit is spread and swept from.' },
    spread: { default: 0.78, min: 0.5, max: 0.95, about: 'Half-width of the fan of grit across the sweep.' },
    count: { default: 140, min: 70, max: 210, about: 'Number of grit grains and chips swept in.' },
    grain: { default: 0.06, min: 0.042, max: 0.085, about: 'Size of individual grit grains and chips.' },
    stroke: { default: 0.95, min: 0.7, max: 1.2, about: 'Seconds the broom takes to cross the floor to the drain.' },
    swirl: { default: 1, min: 0.45, max: 1.5, about: 'How strongly grit spirals down into the drain.' },
    bristle: { default: 1, min: 0.72, max: 1.38, about: 'Width of the broom head and its bristle fan.' },
  },
  variants: {
    courtyard: {
      about: 'A wide slow outdoor sweep of coarse leaves and sand into a big drain with a warm palette.',
      colors: ['#c8a15a', '#7c5a34', '#ffe0a3', '#fff6d8'],
      params: { reach: 2.35, spread: 0.9, count: 180, grate: 0.78, stroke: 1.12, grain: 0.066, swirl: 0.8, bristle: 1.25 },
    },
    workshop: {
      about: 'A brisk tight indoor sweep of fine metal filings into a small drain.',
      params: { grate: 0.54, reach: 1.75, spread: 0.54, count: 84, stroke: 0.72, grain: 0.06, swirl: 1.3, bristle: 0.82 },
    },
    whirlpool: {
      about: 'A slow heavy drag of fine grit whose funnel spins hard down a large drain.',
      params: { swirl: 1.5, grate: 0.8, spread: 0.94, reach: 2.3, stroke: 1.2, count: 170, grain: 0.045 },
    },
  },
  build(fx) {
    const { grate, reach, spread, count, grain, stroke, swirl, bristle } = fx.p as Record<
      'grate' | 'reach' | 'spread' | 'count' | 'grain' | 'stroke' | 'swirl' | 'bristle', number>;
    const D = fx.duration;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const g = grate;
    const nTotal = Math.round(count * fx.intensity);
    const dustScale = calm ? 0.55 : 1;

    // Sweep timing and the broom's floor travel, left of the drain toward its rim.
    const t0 = 0.09;
    const te = t0 + stroke;
    const xb0 = -(reach * 0.82 + 0.34);
    const xb1 = -(g + 0.26);
    const sweepPos = (t: number): number => clamp01((t - t0) / stroke);
    const sweepEase = (t: number): number => ease.smooth(sweepPos(t));
    const broomX = (t: number): number => xb0 + (xb1 - xb0) * sweepEase(t);
    const showAt = (t: number): number =>
      ease.outCubic(clamp01(t / 0.14)) * (1 - ease.smooth(clamp01((t - (te + 0.06)) / 0.26)));
    const liftAt = (t: number): number =>
      0.16 * (1 - ease.outCubic(clamp01(t / 0.14))) + 0.2 * ease.smooth(clamp01((t - (te + 0.06)) / 0.26));
    const sweepOutAt = (t: number): number => 1 - ease.smooth(clamp01((t - (te + 0.1)) / 0.3));

    // Curved swept tracks raked across the floor behind the broom toward the drain mouth.
    const trackSpecs: readonly (readonly [number, readonly Role[]])[] = [
      [-1, ['accent', 'secondary', 'primary']],
      [0, ['primary', 'accent', 'core']],
      [1, ['secondary', 'primary', 'accent']],
    ];
    for (const [track, colors] of trackSpecs) {
      const lat = track * 0.36 * spread;
      const xFar = xb0 + 0.1;
      const hy = lat * 0.34;
      const sweepAlong = Math.max(0.05, xb1 - xFar);
      const headAt = (t: number): number => clamp01((broomX(t) - xFar) / sweepAlong);
      fx.ribbon({
        name: 'sweepMarks', space: 'ground', dur: D, segments: 26, glow: 0,
        path: s => [xFar + (xb1 - xFar) * s, lat + (hy - lat) * s - 0.05 * spread * track * Math.sin(Math.PI * s)],
        head: u => headAt(u * D),
        tail: () => 0,
        width: u => {
          const t = u * D;
          const grow = ease.outCubic(clamp01(t / 0.1));
          return 0.2 * spread * bristle * k * grow * sweepOutAt(t);
        },
        alpha: u => sweepOutAt(u * D),
        taper: s => 0.32 + 0.68 * Math.pow(clamp01(s), 0.6),
        color: colors,
      });
    }

    // The drain lies on the floor at the effect origin (the squares shrink in and away with the play).
    const base = g / 0.84;
    const openSize = keys([0, 0.16], [0.05, 1], [0.86, 1], [0.985, 0]);
    const openAlpha = keys([0, 0], [0.04, 1], [0.86, 1], [0.98, 0]);
    fx.shape(drainPit, {
      name: 'drain', space: 'ground', dur: D, pos: [0, 0],
      size: u => base * openSize(u), color: 'dark', color2: 'accent', glow: 0, alpha: openAlpha,
      p: { radius: 0.84, swirl: 0.9 * swirl, turn: u => 0.1 + 1.1 * swirl * ease.smooth(clamp01((u * D - 0.35) / 0.95)) },
    });
    fx.shape(drainGrate, {
      name: 'drain', space: 'ground', dur: D, pos: [0, 0],
      size: u => base * openSize(u), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, alpha: openAlpha,
      p: { radius: 0.84, bars: 4, bar: 0.068, rim: 0.105, glint: 0.7 },
    });

    // Contact shadow of the broom head on the floor, riding under the bristles.
    const fan = 0.44 * bristle * k;
    fx.shape(disc, {
      name: 'broom', space: 'ground', dur: D, color: 'dark', color2: 'dark', glow: 0,
      pos: u => [broomX(u * D), 0.01],
      size: [u => 1.05 * fan * showAt(u * D), u => 0.16 * k * showAt(u * D)],
      alpha: keys([0, 0], [0.04, 1], [(te + 0.06) / D, 1], [(te + 0.32) / D, 0]),
      p: { radius: 0.86, hole: -0.1, bloom: 0 },
    });

    // The broom itself: handle, binding and bristle strands, sweeping left to right.
    const hBind = 0.52;
    const lean = -0.27;
    const shaftLen = 1.06;
    const fanStrands: number = 7;
    const seedPhase = fx.rand.angle();
    fx.ribbon({
      name: 'broom', dur: D, segments: 8, glow: 0,
      path: (s, u) => {
        const t = u * D;
        const h = hBind + shaftLen * s;
        return [broomX(t) + lean * h, h + liftAt(t)];
      },
      width: u => 0.095 * k * showAt(u * D),
      alpha: u => showAt(u * D),
      taper: () => 0.82,
      color: ['secondary', 'primary', 'accent'],
    });
    fx.ribbon({
      name: 'broom', dur: D, segments: 6, glow: 0,
      path: (s, u) => {
        const t = u * D;
        const h = hBind + liftAt(t);
        const across = (s - 0.5) * 0.42 * bristle * k;
        return [broomX(t) + lean * h + across, h - 0.03 * Math.sin(Math.PI * s)];
      },
      width: u => 0.115 * k * showAt(u * D),
      alpha: u => showAt(u * D),
      taper: s => 0.7 + 0.3 * Math.sin(Math.PI * s),
      color: ['secondary', 'accent', 'primary'],
    });
    // Solid fan of bristles under the separate strands so the head reads as one brush.
    fx.ribbon({
      name: 'broom', dur: D, segments: 9, glow: 0,
      path: (s, u) => {
        const t = u * D;
        const lift = liftAt(t);
        const bend = 0.09 * Math.sin(Math.PI * sweepPos(t)) * (calm ? 0.35 : 1);
        const bx = broomX(t);
        const bindH = hBind + lift;
        const bindX = bx + lean * bindH;
        const tipH = 0.035 + lift;
        const tipX = bx - bend;
        return [bindX + (tipX - bindX) * s - bend * s * s, bindH + (tipH - bindH) * s];
      },
      width: u => 1.92 * fan * showAt(u * D),
      alpha: u => showAt(u * D),
      taper: s => 0.2 + 0.8 * s,
      color: ['secondary', 'primary', 'accent'],
    });
    for (let i = 0; i < fanStrands; i++) {
      const side = fanStrands === 1 ? 0 : (i - (fanStrands - 1) / 2) / ((fanStrands - 1) / 2);
      const wobble = 0.03 * Math.sin(seedPhase + i * 1.7);
      fx.ribbon({
        name: 'broom', dur: D, segments: 9, glow: 0,
        path: (s, u) => {
          const t = u * D;
          const lift = liftAt(t);
          const bend = 0.09 * Math.sin(Math.PI * sweepPos(t)) * (calm ? 0.35 : 1);
          const bx = broomX(t);
          const bindH = hBind + lift;
          const bindX = bx + lean * bindH + side * 0.17 * bristle * k;
          const tipH = 0.035 + lift;
          const tipX = bx + side * fan * (1 + 0.05 * wobble) - bend;
          const x = bindX + (tipX - bindX) * s - bend * s * s + 0.025 * Math.sin(Math.PI * s) * side;
          const y = bindH + (tipH - bindH) * s;
          return [x, y];
        },
        width: u => 0.082 * k * bristle * showAt(u * D),
        alpha: u => showAt(u * D),
        taper: s => 0.25 + 0.75 * s,
        color: i % 3 === 0 ? 'primary' : i % 3 === 1 ? 'secondary' : 'accent',
      });
    }
    // Fine dust kicked up along the sweep, in a spatial volume over the floor.
    const birthEnd = t0 + stroke * 0.8;
    const maxLife = Math.min(1.02, D * 0.95 - birthEnd);
    fx.field({
      name: 'dust', space: 'ground', sprite: 'puff', color: ['core', 'primary', 'secondary'],
      count: Math.round(260 * fx.intensity * dustScale), at: t0, emit: stroke * 0.8,
      life: [Math.min(0.45, maxLife * 0.8), maxLife],
      size: [0.055 * k, 0.13 * k],
      from3d: { shape: 'box', w: (xb1 - xb0) + 0.55, h: 2 * spread * 1.15, d: 0.16, at: [(xb0 + xb1) / 2, 0, 0.1] },
      dir: 0.12, spread: 2.5, speed: [0.16 * k, 0.8 * k], drag: 1.45,
      tilt: 0.55, gravityZ: -0.32, dragZ: 1.45,
      flow: { strength: 0.22 * k, z: 0.14, scale: 0.45, scroll: 1.5 },
      sizeOver: keys([0, 0.4], [0.18, 0.85], [0.6, 1.05], [1, 1.2]),
      alphaOver: keys([0, 0], [0.12, 0.85], [0.55, 0.55], [1, 0]),
      rot: [0, TAU], spin: [-0.8, 0.8], glow: 0,
    });

    // Loose grit: rests in a curved fan on the floor, gets caught by the broom, skitters and hops
    // toward the drain, then spirals down through the grate.
    fx.sim<GritState>({
      name: 'grit', space: 'ground',
      init(rng) {
        const grains: Grit[] = [];
        for (let i = 0; i < nTotal; i++) {
          const y = rng.range(-1, 1) * spread;
          const yn = y / Math.max(spread, 0.01);
          const far = reach * 0.82 * (1 - 0.3 * yn * yn);
          const near = g * 1.04 + 0.12 * yn * yn;
          const t = rng.range(0, 1);
          const x0 = -(near + Math.max(0, far - near) * t ** 0.9);
          const chip = rng.next() < 0.28;
          const scale = chip ? 1.45 : 0.95;
          grains.push({
            x: x0, y, z: 0, vx: 0, vy: 0, vz: 0,
            state: 0, sink: 0, ang: 0, rad0: 0, z0: 0, dur: 0,
            size: grain * scale * rng.range(0.62, 1.2) * k,
            chip, role: rng.int(GRIT_ROLES.length),
            rot: rng.angle(), spin: rng.range(-9, 9) * (calm ? 0.25 : 1),
            r1: rng.next(), r2: rng.next(), r3: rng.next(),
          });
        }
        return { grains, total: nTotal };
      },
      step(state, dt, t, _rng, io) {
        if (t > D * 0.94) {
          for (const p of state.grains) p.state = 3;
          return;
        }
        const bx = broomX(t);
        const bs = (broomX(t + 0.02) - bx) / 0.02;
        const swirlEff = swirl * (calm ? 0.55 : 1);
        const aIn = 4.6 * (0.75 + 0.25 * swirl) * (calm ? 0.8 : 1);
        const aTan = 1.45 * swirlEff;
        const grav = 9.4 * io.gravity;
        for (const p of state.grains) {
          if (p.state === 0) {
            if (bx >= p.x - 0.34) {
              p.state = 1;
              p.vx = Math.max(0.35, bs * 0.72) + p.r1 * 0.5;
              p.vy = (p.y / Math.max(spread, 0.01)) * 0.55 + (p.r2 - 0.5) * 0.6;
              p.vz = (0.45 + 0.75 * p.r2) * (calm ? 0.45 : 1);
            }
          }
          if (p.state === 1) {
            const dx = -p.x;
            const dy = -p.y;
            const dist = Math.hypot(dx, dy);
            if (dist <= g * 1.0) {
              p.state = 2;
              p.sink = 0;
              p.ang = Math.atan2(p.y, p.x);
              p.rad0 = Math.max(dist, g * 0.2);
              p.z0 = Math.max(p.z, 0);
              p.dur = Math.min(calm ? 0.7 : 0.58, Math.max(0.18, D * 0.93 - t - 0.02));
            } else {
              const ux = dx / dist;
              const uy = dy / dist;
              const tx = -uy;
              const ty = ux;
              p.vx += (ux * aIn + tx * aTan + io.wind * 0.12) * dt;
              p.vy += (uy * aIn + ty * aTan) * dt;
              const damp = Math.exp(-1.45 * dt);
              p.vx *= damp;
              p.vy *= damp;
              p.x += p.vx * dt;
              p.y += p.vy * dt;
              if (io.floor !== null && p.y < io.floor.y) {
                p.y = io.floor.y;
                p.vy = Math.abs(p.vy) * io.floor.bounce;
              }
              p.vz -= grav * dt;
              p.z += p.vz * dt;
              if (p.z <= 0) {
                p.z = 0;
                if (!calm && p.vz < -0.35) p.vz = -p.vz * 0.3;
                else p.vz = 0;
              }
            }
          } else if (p.state === 2) {
            p.sink += dt;
            const q = clamp01(p.sink / Math.max(p.dur, 0.05));
            if (q >= 1) {
              p.state = 3;
            } else {
              const rad = p.rad0 * (1 - q ** 7) * (1 - 0.15 * q) + g * 0.03;
              const ang = p.ang + swirlEff * TAU * (0.5 + 1.0 * q) * q;
              p.x = Math.cos(ang) * rad;
              p.y = Math.sin(ang) * rad;
              p.z = p.z0 - (0.06 + 0.34 * q);
            }
          }
        }
      },
      draw(state, pen, t, io) {
        const shown = Math.min(state.grains.length, Math.max(1, Math.round(state.total * io.density)));
        for (let i = 0; i < shown; i++) {
          const p = state.grains[i];
          if (p && p.state !== 3) {
            const color = GRIT_ROLES[p.role] ?? 'primary';
            if (p.state === 0) {
              pen.mark({
                x: p.x, y: p.y, z: 0, size: p.size * 0.95, sprite: p.chip ? 'shard' : 'mote',
                color, alpha: 1, rot: p.rot, aspect: p.chip ? 1.5 : 1, glow: 0, rand: p.r3,
              });
            } else if (p.state === 1) {
              pen.mark({
                x: p.x, y: p.y, z: p.z, size: p.size, sprite: p.chip ? 'shard' : 'mote',
                color, alpha: 1, rot: p.chip ? p.rot + p.spin * t : p.rot,
                aspect: p.chip ? 1.65 : 1, glow: 0, rand: p.r3,
              });
            } else {
              const q = clamp01(p.sink / Math.max(p.dur, 0.05));
              const shrink = (1 - 0.3 * q) * (1 - clamp01((q - 0.65) / 0.35));
              if (shrink > 0.02) {
                pen.mark({
                  x: p.x, y: p.y, z: p.z, size: p.size * shrink, sprite: p.chip ? 'shard' : 'mote',
                  color, alpha: 1 - 0.65 * q, rot: p.rot + p.spin * t * (1 - 0.5 * q),
                  aspect: p.chip ? 1.65 : 1, glow: 0, rand: p.r3,
                });
              }
            }
          }
        }
      },
    });

    fx.sound('whoosh', { at: t0 + stroke * 0.2, volume: 0.4, pitch: 0.82 });
    fx.sound('bubble', { at: t0 + stroke * 0.92, volume: 0.2, pitch: 0.7 });
  },
});
