import { defineEffect, ease, keys, pulse, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { flameJet, pilotFlame } from '../../shapes/flamethrower.ts';

type Params = 'range' | 'cone' | 'density' | 'puffSize' | 'rise' | 'turbulence' | 'embers' | 'smoke' | 'pilot';

// Two seconds: exact whole frame count in toon (30 at 15 fps) and pixel (24 at 12 fps) so the steady roar never stutters.
const PERIOD = 2;
// Seconds after stop(): the nozzle cuts off immediately and the last puffs in flight drift, rise and fade away.
const RELEASE = 0.72;
// Flat themes shrink remaining sim puffs away before the release alpha crosses pixel's 0.6 checkerboard threshold.
const FLAT_SHRINK = RELEASE * 0.37;

interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size0: number;
  size1: number;
  rot: number;
  spin: number;
  curl: number;
  phase: number;
  r: number;
}

interface StreamState {
  rng: Rng;
  items: Puff[];
  owed: number;
  opened: boolean;
  t: number;
}

/** Current aim direction in radians; defaults to +x when no aim point is set or it sits on the nozzle. */
function aimAngle(target: Vec2 | null): number {
  if (!target) return 0;
  const len = Math.hypot(target[0], target[1]);
  return len > 0.05 ? Math.atan2(target[1], target[0]) : 0;
}

/** Shared builder for normal and reduced-motion (`calm`: steady flame jet, lower turbulence, no camera shake). */
function make(fx: Fx<Params>, calm: boolean): void {
  const range = fx.p.range;
  const cone = fx.p.cone;
  const puffScale = fx.p.puffSize;
  const rise = fx.p.rise;
  const turb = calm ? fx.p.turbulence * 0.25 : fx.p.turbulence;
  const pilotScale = fx.p.pilot;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Nozzle cutoff when stop() is called: snaps shut cleanly while detached puffs drift on and dissipate.
  const pilotClose = keys([0, 1], [0.14, 0]);
  const flatLeft = (io: SimIo): number => (soft || !io.stopped ? 1 : Math.max(0, 1 - io.sinceStop / FLAT_SHRINK));

  // Helpers to read live aim inside sim steps and shape curves.
  const simAim = (io: SimIo): number => aimAngle(io.target);
  const liveAim = (): number => aimAngle(fx.target);

  // ---- 1. Smoke: billowing dark smoke curling off the top and far end of the fire cone (drawn behind the fire).
  // Inherit the cooler end of a supplied palette, or use the smoke's own tint when given.
  const smokeColor: Role = fx.recoloured('smoke', true) ? 'primary' : fx.recoloured() ? 'secondary' : 'dark';
  const smokeSeed = fx.rand.int(0x7fffffff);
  const smokeInit = (): StreamState => ({ rng: new Rng(smokeSeed), items: [], owed: 0, opened: false, t: 0 });
  const smokeStep = (s: StreamState, dt: number, t: number, io: SimIo): void => {
    const rng = s.rng;
    const curRange = Math.max(1.2, Math.min(6, io.input('range', range)));
    const a0 = simAim(io);
    const spawn = (): void => {
      const a = a0 + rng.range(-cone * 0.65, cone * 1.05);
      const startOff = rng.range(0.45, 0.9) * Math.min(curRange * 0.26, 0.95);
      const remRange = Math.max(0.8, curRange - startOff * 0.85);
      const spd = remRange * rng.range(2.0, 2.75) * (calm ? 0.8 : 1);
      const base = (0.14 + 0.08 * rng.next()) * puffScale;
      const item = {
        x: Math.cos(a0) * startOff,
        y: Math.sin(a0) * startOff + 0.08,
        z: 0,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + 0.22 * rise * io.gravity,
        vz: 0,
        age: 0,
        life: rng.range(0.48, 0.65),
        size0: base,
        size1: base * rng.range(2.3, 3.1),
        rot: rng.angle(),
        spin: calm ? 0 : rng.range(-2.2, 2.2),
        curl: rng.sign() * rng.range(0.6, 1.3) * turb,
        phase: rng.next() * TAU,
        r: rng.next(),
      };
      item.z = (item.r - 0.5) * 0.08;
      item.vz = Math.sin(item.phase + item.r * 4.7) * spd * Math.sin(cone) * 0.9;
      s.items.push(item);
    };
    if (!io.stopped && fx.p.smoke > 0) {
      s.owed += fx.p.smoke * io.intensity * io.density * dt;
      while (s.owed >= 1 && s.items.length < 70 * io.density) {
        s.owed -= 1;
        spawn();
      }
    }
    for (let i = s.items.length - 1; i >= 0; i -= 1) {
      const p = s.items[i]!;
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) {
        s.items.splice(i, 1);
      } else {
        const drag = Math.exp(-2.6 * dt);
        p.vx = p.vx * drag + io.wind * dt;
        p.vy = p.vy * Math.exp(-1.55 * dt) + rise * 2.3 * io.gravity * dt;
        p.vz *= drag;
        const swirl = Math.sin(p.age * 7 + p.phase) * p.curl * u;
        p.x += (p.vx + swirl * 0.32) * dt;
        p.y += (p.vy + Math.cos(p.age * 5.5 + p.phase) * p.curl * 0.28 * u) * dt;
        p.z += (p.vz + Math.cos(p.age * 6.2 + p.phase * 1.7) * p.curl * 0.32 * u) * dt;
        p.rot += p.spin * dt;
      }
    }
    s.t = t + dt;
  };
  const smokeDraw = (s: StreamState, pen: Pen, lt: number, io: SimIo): void => {
    const gone = flatLeft(io);
    if (gone <= 0) return;
    const rem = Math.max(0, Math.min(1 / 60, lt - s.t));
    for (const p of s.items) {
      const u = (p.age + rem) / p.life;
      if (u < 1) {
        const grow = ease.out(Math.min(1, u * 1.4));
        const endShrink = u > 0.72 ? 1 - ease.in((u - 0.72) / 0.28) : 1;
        const size = (p.size0 + (p.size1 - p.size0) * grow) * (soft ? 1.15 : endShrink) * gone;
        if (size > 0.015) {
          const fadeIn = Math.min(1, u / 0.24);
          const fadeOut = u > 0.55 ? 1 - (u - 0.55) / 0.45 : 1;
          pen.mark({
            x: p.x + p.vx * rem,
            y: p.y + p.vy * rem,
            z: p.z + p.vz * rem,
            size: pixel ? size * 0.78 : size,
            sprite: 'puff',
            color: smokeColor,
            alpha: soft ? 0.44 * fadeIn * fadeOut : 1,
            rot: p.rot + p.spin * rem,
            glow: 0,
            rand: p.r,
          });
        }
      }
    }
  };
  fx.sim<StreamState>({ name: 'smoke', facing: 'upright', init: smokeInit, step: (s, dt, t, _rng, io) => smokeStep(s, dt, t, io), draw: (s, pen, lt, io) => smokeDraw(s, pen, lt, io) });

  // ---- 2. Flames: dense widening cone of fire puffs that start small & hot at the nozzle, then expand, slow, rise & cool.
  const flameSeed = fx.rand.int(0x7fffffff);
  const hot: Role = fx.recoloured('flames') ? 'accent' : 'core';
  const flameInit = (): StreamState => ({ rng: new Rng(flameSeed), items: [], owed: 0, opened: false, t: 0 });
  const flameStep = (s: StreamState, dt: number, t: number, io: SimIo): void => {
    const rng = s.rng;
    const curRange = Math.max(1.2, Math.min(6, io.input('range', range)));
    const rate = Math.max(0, io.input('density', fx.p.density));
    const a0 = simAim(io);
    const spawn = (ageOffset: number): void => {
      const bias = (rng.next() + rng.next() - 1) * cone;
      const a = a0 + bias;
      const spd = curRange * rng.range(2.55, 3.35) * (calm ? 0.8 : 1);
      const startSize = rng.range(0.11, 0.17) * puffScale;
      const endSize = rng.range(0.39, 0.56) * puffScale * (0.86 + 0.3 * Math.abs(bias / Math.max(cone, 0.08)));
      const life = rng.range(0.42, 0.58);
      const p: Puff = {
        x: Math.cos(a0) * 0.12,
        y: Math.sin(a0) * 0.12,
        z: 0,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        vz: 0,
        age: 0,
        life,
        size0: startSize,
        size1: endSize,
        rot: rng.angle(),
        spin: calm ? 0 : rng.range(-4.5, 4.5),
        curl: rng.sign() * rng.range(0.8, 1.7) * turb,
        phase: rng.next() * TAU,
        r: rng.next(),
      };
      p.vz = Math.sin(p.phase + p.r * 5.1) * spd * Math.sin(cone) * 0.85;
      if (ageOffset > 0 && ageOffset < life * 0.7) {
        p.age = ageOffset;
        const dFrac = (1 - Math.exp(-2.45 * ageOffset)) / 2.45;
        p.x += p.vx * dFrac;
        p.y += p.vy * dFrac + 0.5 * rise * 1.9 * io.gravity * ageOffset * ageOffset;
        p.z += p.vz * dFrac;
        p.vx *= Math.exp(-2.45 * ageOffset);
        p.vy = p.vy * Math.exp(-1.55 * ageOffset) + rise * 1.9 * io.gravity * ageOffset;
        p.vz *= Math.exp(-2.45 * ageOffset);
      }
      s.items.push(p);
    };
    // Initial ignition burst so frame 1 already shows fire shooting out of the nozzle.
    if (!s.opened) {
      s.opened = true;
      const burst = Math.max(5, Math.round(rate * 0.15 * io.intensity * io.density));
      for (let i = 0; i < burst; i += 1) spawn(rng.range(0, 0.06));
    }
    if (!io.stopped) {
      s.owed += rate * io.intensity * io.density * dt;
      while (s.owed >= 1 && s.items.length < 130 * io.density) {
        s.owed -= 1;
        spawn(0);
      }
    }
    for (let i = s.items.length - 1; i >= 0; i -= 1) {
      const p = s.items[i]!;
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) {
        s.items.splice(i, 1);
      } else {
        // Strong forward drag slows puffs into a rolling billowing head; thermal buoyancy lifts them upward.
        const dragX = Math.exp(-2.45 * dt);
        const dragY = Math.exp(-1.55 * dt);
        p.vx = p.vx * dragX + io.wind * dt;
        p.vy = p.vy * dragY + rise * 1.95 * io.gravity * dt;
        p.vz *= dragX;
        // Turbulent billow grows as the puff slows down near the far end.
        const billow = p.curl * u * u;
        const nx = -Math.sin(a0);
        const ny = Math.cos(a0);
        const wave = Math.sin(p.age * 11 + p.phase) * billow;
        p.x += (p.vx + nx * wave * 0.62) * dt;
        p.y += (p.vy + ny * wave * 0.62) * dt;
        p.z += (p.vz + Math.cos(p.age * 9.5 + p.phase * 1.3) * billow * 0.62) * dt;
        p.rot += p.spin * dt;
      }
    }
    s.t = t + dt;
  };
  const flameDraw = (s: StreamState, pen: Pen, lt: number, io: SimIo): void => {
    const gone = flatLeft(io);
    if (gone <= 0) return;
    const rem = Math.max(0, Math.min(1 / 60, lt - s.t));
    // Array is oldest-first, so cooler wide far-end puffs draw behind hotter fresh puffs near the nozzle.
    for (const p of s.items) {
      const u = (p.age + rem) / p.life;
      if (u < 1) {
        const expand = ease.outCubic(Math.min(1, u * 1.15));
        const tailShrink = u > 0.64 ? 1 - ease.in((u - 0.64) / 0.36) : 1;
        const rawSize = (p.size0 + (p.size1 - p.size0) * expand) * tailShrink * gone;
        if (rawSize > 0.015) {
          const px = p.x + p.vx * rem;
          const py = p.y + p.vy * rem;
          const pz = p.z + p.vz * rem;
          const pr = p.rot + p.spin * rem;
          // A band of hot accent separates the pilot from the body when the game supplies a palette.
          const role: Role = u < 0.34 ? hot : u < 0.64 ? 'primary' : 'secondary';
          if (soft) {
            const a = Math.min(1, u / 0.08) * (u > 0.56 ? 1 - ease.in((u - 0.56) / 0.44) : 1);
            const velRot = Math.atan2(p.vy, p.vx);
            const stretch = 1.38 - 0.3 * u;
            // Volumetric roaring fire in soft themes: stretched luminous flame body + soft outer glow + light turbulent texture.
            pen.mark({
              x: px,
              y: py,
              z: pz,
              size: rawSize * 1.25,
              sprite: 'mote',
              color: role,
              alpha: (role === hot ? 0.52 : role === 'primary' ? 0.48 : 0.44) * a,
              glow: role === 'secondary' ? 0.5 : 0.78,
              rand: p.r,
            });
            pen.mark({
              x: px,
              y: py,
              z: pz,
              size: rawSize * 0.88,
              aspect: stretch,
              rot: velRot,
              sprite: 'disc',
              color: role,
              alpha: (role === hot ? 0.76 : role === 'primary' ? 0.66 : 0.54) * a,
              glow: role === 'secondary' ? 0.42 : 0.72,
              rand: p.r,
            });
            if (u > 0.25) {
              pen.mark({
                x: px,
                y: py,
                z: pz,
                size: rawSize * 1.12,
                sprite: 'puff',
                color: role,
                alpha: 0.3 * a,
                rot: pr,
                glow: 0.3,
                rand: p.r,
              });
            }
          } else {
            // Flat themes (toon / pixel): opaque solid puffs shrinking cleanly away so there is zero dithering.
            pen.mark({
              x: px,
              y: py,
              z: pz,
              size: pixel ? rawSize * 0.88 : rawSize,
              sprite: 'puff',
              color: role,
              alpha: 1,
              rot: pr,
              glow: 0,
              rand: p.r,
            });
          }
        }
      }
    }
  };
  fx.sim<StreamState>({ name: 'flames', facing: 'upright', init: flameInit, step: (s, dt, t, _rng, io) => flameStep(s, dt, t, io), draw: (s, pen, lt, io) => flameDraw(s, pen, lt, io) });

  // ---- 3. Pressurized nozzle flame jet: bridges the nozzle mouth cleanly into the billowing puff cone, tracking aim live.
  const jetLen = Math.min(range * 0.46, 2.05) * (0.72 + 0.28 * pilotScale);
  const jetQuadX = jetLen * 0.74;
  const jetQuadY = Math.max(0.32, jetLen * Math.tan(Math.max(cone, 0.14)) * 1.24);
  fx.shape(flameJet, {
    name: 'jet',
    facing: 'upright',
    pos: () => {
      const a = liveAim();
      const off = jetQuadX * 0.78;
      return [Math.cos(a) * off, Math.sin(a) * off, 0];
    },
    rot: () => liveAim(),
    size: [jetQuadX, jetQuadY],
    color: 'primary',
    color2: fx.recoloured('jet') ? 'accent' : 'core',
    color3: 'secondary',
    glow: soft ? 0.8 : 0,
    alpha: soft ? 0.92 : 1,
    p: {
      length: 1,
      spread: Math.min(0.68, 0.34 + cone * 0.5),
      turb: Math.min(1.5, 0.4 + turb * 0.6),
      flow: calm ? 0 : 4,
      phase,
      solid: flat ? 1 : 0,
    },
    close: { size: pilotClose },
  });

  // ---- 4. Pilot flame at the nozzle mouth: small intense flame that cuts off immediately on stop().
  const pilotW = 0.34 * pilotScale;
  const pilotH = 0.24 * pilotScale;
  if (soft) {
    fx.shape(glow, {
      name: 'pilot',
      facing: 'upright',
      pos: () => {
        const a = liveAim();
        return [Math.cos(a) * 0.14 * pilotScale, Math.sin(a) * 0.14 * pilotScale, 0];
      },
      size: 0.44 * pilotScale,
      color: 'primary',
      color2: 'core',
      glow: 0.85,
      alpha: (u) => 0.55 + 0.15 * pulse(6)(u),
      p: { power: 1.8 },
      close: { size: pilotClose, alpha: pilotClose },
    });
  }
  fx.shape(pilotFlame, {
    name: 'pilot',
    facing: 'upright',
    pos: () => {
      const a = liveAim();
      const off = pilotW * 0.52;
      return [Math.cos(a) * off, Math.sin(a) * off, 0];
    },
    rot: () => liveAim(),
    size: [pilotW, pilotH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.92 : 0,
    p: { length: 1, width: 0.34, flow: calm ? 0 : 3, phase: (phase + 0.41) % 1, solid: flat ? 1 : 0 },
    close: { size: pilotClose },
  });

  // ---- 5. Embers: bright sparks and cinders peeling off the top of the flame cone and rising on the heat.
  const emberSeed = fx.rand.int(0x7fffffff);
  const emberInit = (): StreamState => ({ rng: new Rng(emberSeed), items: [], owed: 0, opened: false, t: 0 });
  const emberStep = (s: StreamState, dt: number, t: number, io: SimIo): void => {
    const rng = s.rng;
    const curRange = Math.max(1.2, Math.min(6, io.input('range', range)));
    const a0 = simAim(io);
    const spawn = (): void => {
      // Bias slightly toward the upper half of the cone so embers peel visibly off the top of the fire stream.
      const a = a0 + rng.range(-cone * 0.42, cone * 0.98);
      const startOff = rng.range(0.15, 0.7) * Math.min(curRange * 0.3, 1.1);
      const remRange = Math.max(0.8, curRange - startOff * 0.85);
      const spd = remRange * rng.range(2.05, 2.95) * (calm ? 0.78 : 1);
      const item: Puff = {
        x: Math.cos(a0) * startOff,
        y: Math.sin(a0) * startOff + 0.06,
        z: 0,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + 0.3 * rise * io.gravity,
        vz: 0,
        age: 0,
        life: rng.range(0.4, 0.62),
        size0: rng.range(0.055, 0.09),
        size1: 0.02,
        rot: a,
        spin: 0,
        curl: rng.sign() * rng.range(1.0, 2.2) * Math.max(0.3, turb),
        phase: rng.next() * TAU,
        r: rng.next(),
      };
      item.vz = Math.sin(item.phase + item.r * 6.3) * spd * Math.sin(cone) * 1.1;
      s.items.push(item);
    };
    if (!io.stopped && fx.p.embers > 0) {
      s.owed += fx.p.embers * io.intensity * io.density * dt;
      while (s.owed >= 1 && s.items.length < 90 * io.density) {
        s.owed -= 1;
        spawn();
      }
    }
    for (let i = s.items.length - 1; i >= 0; i -= 1) {
      const p = s.items[i]!;
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) {
        s.items.splice(i, 1);
      } else {
        p.vx = p.vx * Math.exp(-2.2 * dt) + io.wind * dt;
        p.vy = p.vy * Math.exp(-1.35 * dt) + rise * 2.45 * io.gravity * dt;
        p.vz *= Math.exp(-2.2 * dt);
        const jitterY = Math.sin(p.age * 16 + p.phase) * p.curl * 0.5;
        p.x += p.vx * dt;
        p.y += (p.vy + jitterY) * dt;
        p.z += (p.vz + Math.cos(p.age * 14 + p.phase * 1.5) * p.curl * 0.5) * dt;
        p.rot = Math.atan2(p.vy + jitterY, p.vx);
      }
    }
    s.t = t + dt;
  };
  const emberDraw = (s: StreamState, pen: Pen, lt: number, io: SimIo): void => {
    const gone = flatLeft(io);
    if (gone <= 0) return;
    const rem = Math.max(0, Math.min(1 / 60, lt - s.t));
    for (const p of s.items) {
      const u = (p.age + rem) / p.life;
      if (u < 1) {
        const shrink = u > 0.55 ? 1 - ease.in((u - 0.55) / 0.45) : 1;
        const size = p.size0 * shrink * gone;
        if (size > 0.012) {
          const spd = Math.hypot(p.vx, p.vy);
          // Cool naturally from core -> primary -> secondary so embers stay unified with the fire palette in every theme.
          const role: Role = u < 0.28 ? 'core' : u < 0.68 ? 'primary' : 'secondary';
          pen.mark({
            x: p.x + p.vx * rem,
            y: p.y + p.vy * rem,
            z: p.z + p.vz * rem,
            size: pixel ? Math.max(size, 0.04) : size,
            aspect: pixel ? 1 : Math.min(3.2, 1.3 + spd * 0.32),
            rot: p.rot,
            sprite: u < 0.55 ? 'spark' : 'mote',
            color: role,
            alpha: soft ? (u > 0.65 ? 1 - (u - 0.65) / 0.35 : 1) : 1,
            glow: soft ? 1 : 0,
            rand: p.r,
          });
        }
      }
    }
  };
  fx.sim<StreamState>({ name: 'embers', facing: 'upright', init: emberInit, step: (s, dt, t, _rng, io) => emberStep(s, dt, t, io), draw: (s, pen, lt, io) => emberDraw(s, pen, lt, io) });

  // Warm flickering fire light paired with `flames`.
  fx.light({
    name: 'flames',
    pos: [range * 0.36, 0.22, 0],
    color: 'primary',
    intensity: (u) => 1.15 + 0.25 * (calm ? 0 : pulse(4)(u)),
    radius: range * 1.4 + 1.2,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ---- Sound & camera feel
  fx.sound('whoosh', { volume: 0.85, pitch: 0.9 });
  fx.sound('rain', { loop: true, volume: 0.72, pitch: 0.55 });
  fx.sound('pop', { when: 'stop', volume: 0.45, pitch: 0.72 });
  if (!calm) {
    fx.feel({ shake: 0.09, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'fire.flamethrower',
  title: 'Flamethrower',
  category: 'fire',
  use: 'A continuous stream of fire sprayed from a nozzle or dragon mouth along +x or toward a live aim point; stop when the spray cuts off.',
  find: {
    en: ['flamethrower', 'fire stream', 'dragon breath', 'flame jet', 'fire cone', 'blowtorch', 'fire spray', 'pyro'],
    zh: ['火焰喷射器', '喷火', '龙息', '烈焰喷流', '火柱喷射', '火焰喷雾'],
  },
  events: ['fire.burn'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.65,
  // Directional along +x with rising smoke and embers along the upper edge.
  center: [1.85, 0.38],
  // At max range 5.2, cone 0.62, puffSize 1.6, rise 4.2 and turbulence 2, puffs reach x ~ 5.9 and y ~ 4.5 (+4.12 from center).
  extentMax: 4.5,
  elemental: true,
  params: {
    range: { default: 3.6, min: 1.8, max: 5.2, about: 'How far the fire stream reaches before burning out, in units. Also live-drivable with handle.set("range", n).' },
    cone: { default: 0.32, min: 0.1, max: 0.62, about: 'Half-angle spread of the widening fire cone in radians: 0.1 is a tight torch, 0.62 a wide dragon blast.' },
    density: { default: 52, min: 16, max: 95, about: 'Fire puffs emitted from the nozzle per second. Also live-drivable with handle.set("density", n).' },
    puffSize: { default: 1, min: 0.55, max: 1.6, about: 'Size of the expanding fire and smoke puffs along the stream.' },
    rise: { default: 2.2, min: 0.4, max: 4.2, about: 'Upward thermal buoyancy on fire puffs, embers and smoke, multiplied by game gravity.' },
    turbulence: { default: 1, min: 0, max: 2, about: 'Billowing curl and wobble at the widening far end of the fire cone; 0 streams cleanly straight.' },
    embers: { default: 22, min: 0, max: 55, about: 'Bright sparks and embers peeling off the top of the flame cone per second, 0 for none.' },
    smoke: { default: 14, min: 0, max: 36, about: 'Smoke puffs trailing off the upper edge and far tip of the fire per second, 0 for none.' },
    pilot: { default: 1, min: 0.3, max: 2, about: 'Size of the flickering pilot flame and pressurized jet core at the nozzle mouth.' },
  },
  variants: {
    dragon: {
      about: 'A dragon\'s fiery breath: a wide, roaring crimson-gold torrent with huge turbulent billows and showering embers.',
      colors: ['#ff5a14', '#9e0a00', '#ffe46b'],
      params: { range: 4.8, cone: 0.54, density: 84, puffSize: 1.45, turbulence: 1.8, embers: 45 },
      shake: 1.8,
      pitch: 0.75,
    },
    blowtorch: {
      about: 'A tight blue-white plasma torch: a focused high-speed narrow jet with low rise and no dark smoke.',
      colors: ['#38d9ff', '#0048ff', '#e8fbff'],
      params: { range: 2.6, cone: 0.11, puffSize: 0.65, turbulence: 0.15, rise: 0.6, pilot: 1.5 },
      parts: { smoke: { off: true } },
      pitch: 1.45,
    },
    wildfire: {
      about: 'A toxic emerald chemical thrower: dense churning green flames that billow wide and pour out thick smoke.',
      colors: ['#52ff3d', '#0b6e1c', '#d8ff70'],
      params: { cone: 0.46, density: 74, puffSize: 1.3, smoke: 34, rise: 2.8 },
    },
    napalm: {
      about: 'A heavy slow-rolling incendiary stream: deep amber flames with lingering smoke and trailing cinders.',
      colors: ['#ff7b1a', '#7a1900', '#ffb84d'],
      speed: 0.7,
      params: { range: 4.2, rise: 1.2, smoke: 32, embers: 38, puffSize: 1.35 },
      pitch: 0.8,
    },
    sparkler: {
      about: 'A compact crisp flame jet for a small turret or trap: short range, light density and no dark smoke.',
      params: { range: 2, cone: 0.2, density: 26, puffSize: 0.7, pilot: 0.7 },
      parts: { smoke: { off: true } },
      volume: 0.65,
      shake: 0.4,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
