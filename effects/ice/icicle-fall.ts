import { defineEffect, ease, fade, fall, keys, ramp, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Rgb, Role, SimIo } from '../../core/index.ts';
import { frostMark, icicleSpear } from '../../shapes/icicle.ts';

type Params = 'count' | 'areaRadius' | 'duration' | 'icicleSize' | 'dropHeight' | 'splinters' | 'bounce' | 'frost';

interface Drop {
  lx: number;
  ly: number;
  hitAt: number;
  warnAt: number;
  scale: number;
  seed: number;
  spin: number;
}

interface Splinter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  floorY: number;
  rot: number;
  spin: number;
  size: number;
  aspect: number;
  age: number;
  life: number;
  bounces: number;
  r: number;
}

interface SimState {
  rng: Rng;
  spawned: number;
  splinters: Splinter[];
}

// Total clip length: leaves room after the latest drop (up to 1.15 s) for splinters and frost puffs to settle cleanly.
const CLIP = 1.65;

const cool = (c: Rgb): number => c[2] - c[0];

/** Build both normal and reduced-motion (`calm`) icicle rain from one shared schedule. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(1, Math.round(fx.p.count));
  const areaR = fx.p.areaRadius;
  const span = fx.p.duration;
  const sizeScale = fx.p.icicleSize;
  const dropH = fx.p.dropHeight;
  const splinterCount = fx.p.splinters;
  const bounceScale = fx.p.bounce;
  const frostCount = fx.p.frost;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Choose icy theme roles without branching on theme id: accent in themes whose accent is cool blue (toon, pixel),
  // primary in cool-primary themes (neon) and whenever a game recolours with `colors`.
  const rgb = fx.look.rgb;
  const bodyRole: Role = cool(rgb.accent) > cool(rgb.primary) + 0.35 ? 'accent' : 'primary';
  const shadowRole: Role = bodyRole === 'primary' ? 'secondary' : 'accent';
  // Keep specular highlights icy on light backdrops where a flat theme turns `core` warm gold/amber.
  const hotRole: Role = cool(rgb.core) > -0.35 ? 'core' : bodyRole;

  // Scale telegraph and fall windows gently when `duration` is short so drops stagger cleanly within the draw budget.
  const warnLead = Math.min(0.26, Math.max(0.11, span * 0.28));
  const fallBase = Math.min(0.19, Math.max(0.085, span * 0.2));
  const fallTime = calm ? fallBase * 1.35 : fallBase;
  const effDropH = calm ? dropH * 0.72 : dropH;

  // ---- Deterministic drop schedule: scattered spots across the ground area, staggered cleanly across `span`.
  // Stratify x across the width and shuffle the landing order so icicles cover the whole area evenly without clumping.
  const order: number[] = [];
  for (let i = 0; i < count; i += 1) order.push(i);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = fx.rand.int(i + 1);
    const tmp = order[i]!;
    order[i] = order[j]!;
    order[j] = tmp;
  }

  const firstHit = warnLead;
  const lastHit = Math.max(firstHit, span);
  const drops: Drop[] = [];
  for (let i = 0; i < count; i += 1) {
    const slot = order[i]!;
    const uSlot = count > 1 ? (slot + 0.18 + 0.64 * fx.rand.next()) / count : 0.5;
    const lx = (uSlot * 2 - 1) * areaR * 0.92;
    // Keep ground depth scatter modest so ground marks and upright icicle tips stay locked even in squashed side views.
    const ly = fx.rand.range(-0.15, 0.15) * areaR;
    const uTime = count > 1 ? i / (count - 1) : 0;
    const jitterT = count > 1 ? fx.rand.range(-0.02, 0.02) * (span / count) : 0;
    const hitAt = Math.max(firstHit, Math.min(lastHit, firstHit + (lastHit - firstHit) * uTime + jitterT));
    drops.push({
      lx,
      ly,
      hitAt,
      warnAt: Math.max(0, hitAt - warnLead),
      scale: fx.rand.range(0.86, 1.15) * sizeScale,
      seed: fx.rand.next(),
      spin: fx.rand.angle(),
    });
  }
  drops.sort((a, b) => a.hitAt - b.hitAt);

  // ---- Real gravitational fall kinematics for the icicles: responds to game gravity and wind.
  // At gravity = 1, each icicle starts with a downward push plus g = 26 units/s^2 so it accelerates hard and strikes
  // `(lx, ly)` right at `hitAt`. Lower gravity slows the descent; wind pushes the falling path sideways.
  const baseG = 26;
  const gravEff = baseG * fx.look.gravity;
  const windEff = fx.look.wind;

  // ---- Per-icicle layers: warning frost circle -> falling icicle spear -> batched sharp crack -> frost puff.
  for (let i = 0; i < drops.length; i += 1) {
    const d = drops[i]!;
    const markSize = (0.4 + 0.14 * d.scale) * (pixel ? 1.05 : 1);
    const warnTail = Math.min(0.1, span * 0.12);
    const warnDur = d.hitAt - d.warnAt + warnTail;
    const hitU = (d.hitAt - d.warnAt) / warnDur;

    // 1. Small frost warning circle on the floor where this icicle will land.
    fx.shape(frostMark, {
      name: 'warnings',
      space: 'ground',
      at: d.warnAt,
      dur: warnDur,
      pos: [d.lx, d.ly],
      size: keys([0, markSize * 0.58], [hitU * 0.5, markSize], [hitU, markSize * 0.94], [1, markSize * 1.1]),
      color: shadowRole,
      color2: hotRole,
      alpha: flat ? 1 : keys([0, 0.42], [0.1, 0.94], [hitU, 1], [1, 0]),
      glow: soft ? 0.78 : 0,
      p: {
        radius: 0.62,
        width: keys(
          [0, (pixel ? 0.05 : 0.036) * chunk],
          [0.14, (pixel ? 0.068 : 0.056) * chunk],
          [hitU, (pixel ? 0.074 : 0.062) * chunk],
          [1, 0],
        ),
        pool: pixel ? 0 : soft ? 0.22 : 0.26,
        spin: calm ? d.spin : ramp(d.spin, d.spin + 0.45),
        bloom: soft ? 0.9 : 0,
      },
    });

    // 2. Long, pointed icicle falling straight down onto `(lx, ly)`.
    // Quad is generously sized around the inner spear (tip at uv.y = -0.76) so soft glow never touches quad borders.
    const hw = 0.34 * d.scale * (flat ? 1.12 : 1);
    const hh = 1.04 * d.scale;
    const tipOffset = 0.76 * hh;
    const actualFallDur = Math.min(fallTime, d.hitAt);
    const fallStart = Math.max(0, d.hitAt - actualFallDur);
    // Initial downward speed solved so at gravity = 1 the icicle covers `effDropH` in `actualFallDur`.
    const v0 = Math.max(1.2, (effDropH - 0.5 * baseG * actualFallDur * actualFallDur) / Math.max(0.05, actualFallDur));
    const entryScale = keys([0, 0.35], [0.16, 1], [0.94, 1], [1, 0.85]);

    fx.shape(icicleSpear, {
      name: 'icicles',
      at: fallStart,
      dur: actualFallDur + 0.015,
      pos: (u) => {
        const ft = Math.min(actualFallDur, u * (actualFallDur + 0.015));
        const x = d.lx + 0.5 * windEff * ft * ft * 0.15;
        const y = d.ly + tipOffset + effDropH - v0 * ft - 0.5 * gravEff * ft * ft;
        return [x, Math.max(d.ly + tipOffset * 0.5, y)];
      },
      size: [(u) => hw * entryScale(u), (u) => hh * entryScale(u)],
      color: bodyRole,
      color2: hotRole,
      color3: shadowRole,
      alpha: flat ? 1 : keys([0, 0.18], [0.16, 1], [0.92, 1], [1, 0]),
      glow: soft ? 0.65 : 0,
      p: { seed: d.seed, width: 0.85, bloom: soft ? 0.88 : 0 },
    });

    // 3. Sharp impact crack: instanced crystalline star flare, expanding ground ring and sharp radial crack streaks.
    // Drawn through batched sprites so even a rapid barrage of 12 icicles stays comfortably inside the draw-item budget.
    const crackSize = (0.46 + 0.22 * d.scale) * k;
    fx.sprites({
      name: 'cracks',
      at: d.hitAt,
      sprite: 'flare',
      count: 1,
      life: 0.14,
      from: { shape: 'point', at: [d.lx, d.ly + 0.06] },
      speed: 0,
      size: crackSize * (soft ? 0.95 : 0.72),
      sizeOver: keys([0, 0.4], [0.28, 1], [0.75, 0.75], [1, 0]),
      rot: d.spin,
      alphaOver: flat ? 1 : fall(0.3, ease.out),
      color: [hotRole, bodyRole],
      glow: soft ? 1 : 0,
    });
    fx.sprites({
      name: 'cracks',
      space: 'ground',
      at: d.hitAt,
      sprite: 'ring',
      count: 1,
      life: 0.19,
      from: { shape: 'point', at: [d.lx, d.ly] },
      speed: 0,
      size: crackSize * 1.12,
      sizeOver: keys([0, 0.25], [0.82, 1], [1, 0.95]),
      alphaOver: flat ? keys([0, 1], [0.75, 1], [1, 0]) : fall(0.2, ease.out),
      color: [hotRole, bodyRole],
      glow: soft ? 0.85 : 0,
    });
    fx.sprites({
      name: 'cracks',
      at: d.hitAt,
      sprite: 'spark',
      count: Math.max(3, Math.round(5 * k)),
      life: [0.1, 0.16],
      from: { shape: 'ring', r: 0.08 * d.scale, at: [d.lx, d.ly + 0.05] },
      dir: Math.PI / 2,
      spread: 2.8,
      speed: [2.2, 4.8],
      drag: 8,
      size: [0.045, 0.072],
      aspect: [2.4, 4.2],
      sizeOver: keys([0, 1], [0.65, 0.8], [1, 0]),
      alphaOver: fall(0.35),
      color: [hotRole, bodyRole],
      glow: soft ? 1 : 0,
    });

    // 4. Puff of cold frost mist left at each landing spot.
    if (frostCount >= 1) {
      const puffScale = pixel ? 0.68 : 1;
      fx.sprites({
        name: 'frost',
        at: d.hitAt,
        sprite: 'puff',
        count: Math.max(1, Math.round(frostCount * 0.75 * k)),
        emit: 0.03,
        life: [0.24, 0.41],
        from: { shape: 'disc', r: 0.2 * d.scale, at: [d.lx, d.ly + 0.08] },
        dir: Math.PI / 2,
        spread: 2.6,
        speed: [0.6, 1.8],
        drag: 3.6,
        gravity: 0.35,
        size: [0.22 * d.scale * puffScale, 0.35 * d.scale * puffScale],
        sizeOver: keys([0, 0.4], [0.22, 1], [0.72, 0.85], [1, 0]),
        alpha: flat ? 0.92 : 0.72,
        alphaOver: fade(0.08, 0.45),
        color: [hotRole, bodyRole, shadowRole],
        glow: soft ? 0.7 : 0,
      });
      fx.sprites({
        name: 'frost',
        at: d.hitAt + 0.02,
        sprite: 'mote',
        count: Math.max(1, Math.round(frostCount * 0.5 * k)),
        emit: 0.05,
        life: [0.22, 0.4],
        from: { shape: 'disc', r: 0.26 * d.scale, at: [d.lx, d.ly + 0.1] },
        dir: Math.PI / 2,
        spread: 2.3,
        speed: [0.5, 1.6],
        drag: 3,
        gravity: -0.35,
        size: [0.05, 0.085],
        sizeOver: keys([0, 0.3], [0.2, 1], [0.82, 0.7], [1, 0]),
        alphaOver: fade(0.08, 0.35),
        color: [hotRole, bodyRole],
        glow: 1,
      });
    }
  }

  // ---- 5. Glittering ice splinters that shatter outward, bounce on the floor, and slide across the ice.
  const simSeed = fx.rand.int(0x7fffffff);
  const splinterG = 15;
  const restitution = Math.min(0.68, 0.24 + 0.22 * bounceScale);
  const slideDrag = Math.max(1.1, 3.6 - 1.15 * bounceScale);

  if (splinterCount >= 1) {
    fx.sim<SimState>({
      name: 'splinters',
      init: () => ({ rng: new Rng(simSeed), spawned: 0, splinters: [] }),
      step: (s, dt, t, _rng, io: SimIo) => {
        const rng = s.rng;
        while (s.spawned < drops.length && drops[s.spawned]!.hitAt <= t + 1e-6) {
          const drop = drops[s.spawned]!;
          s.spawned += 1;
          const n = Math.max(1, Math.round(splinterCount * io.intensity * io.density));
          for (let j = 0; j < n; j += 1) {
            const side = rng.sign();
            const vx = side * rng.range(0.95, 2.95) * (0.55 + 0.45 * bounceScale) * (calm ? 0.55 : 1);
            const vy = rng.range(1.85, 4.4) * (0.5 + 0.5 * bounceScale) * (calm ? 0.6 : 1);
            s.splinters.push({
              x: drop.lx + rng.range(-0.1, 0.1),
              y: drop.ly + rng.range(0.05, 0.18),
              vx,
              vy,
              floorY: drop.ly + rng.range(-0.06, 0.06),
              rot: rng.angle(),
              spin: calm ? 0 : rng.sign() * rng.range(5, 13),
              size: rng.range(0.06, 0.11) * (0.7 + 0.3 * drop.scale),
              aspect: rng.range(1.6, 2.9),
              age: 0,
              life: rng.range(0.28, 0.46),
              bounces: 0,
              r: rng.next(),
            });
          }
        }

        const fallG = splinterG * io.gravity;
        const wind = io.wind;
        for (let i = s.splinters.length - 1; i >= 0; i -= 1) {
          const p = s.splinters[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            s.splinters.splice(i, 1);
          } else {
            p.vy -= fallG * dt;
            p.vx += wind * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.rot += p.spin * dt;
            // Bounce off the icy floor, then slide smoothly along it.
            if (p.y <= p.floorY && p.vy < 0 && fallG > 0.1) {
              p.y = p.floorY;
              if (p.bounces < 2 && Math.abs(p.vy) > 0.8) {
                p.vy = -p.vy * restitution;
                p.vx *= 0.84;
                p.spin *= 0.65;
                p.bounces += 1;
              } else {
                p.vy = 0;
                p.vx *= Math.exp(-slideDrag * dt);
                p.spin *= Math.exp(-6 * dt);
              }
            }
          }
        }
      },
      draw: (s, pen: Pen) => {
        for (let i = 0; i < s.splinters.length; i += 1) {
          const p = s.splinters[i]!;
          const u = p.age / p.life;
          // Shrink away smoothly in the last third so flat and pixel themes have zero trailing specks or dithering.
          const shrink = u < 0.65 ? 1 : Math.max(0, 1 - (u - 0.65) / 0.35);
          const sz = p.size * shrink;
          if (sz > 0.004) {
            // Glittering crystalline flash as splinters tumble and slide (steady in reduced motion).
            const glint = calm ? 0.4 : 0.5 + 0.5 * Math.sin(p.age * 28 + p.r * TAU);
            const col: Role = glint > 0.65 ? hotRole : glint > 0.22 ? bodyRole : shadowRole;
            const alpha = soft ? Math.min(1, shrink * 1.4) : 1;
            pen.mark({
              x: p.x,
              y: p.y,
              size: sz,
              aspect: pixel ? 1 : p.aspect,
              rot: p.rot,
              sprite: 'shard',
              color: col,
              alpha,
              glow: soft ? 0.88 : 0,
              rand: p.r,
            });
            // Specular sparkle glint on peak flash frames.
            if (glint > 0.8 && shrink > 0.3) {
              pen.mark({
                x: p.x,
                y: p.y,
                size: sz * (soft ? 1.4 : 0.9),
                sprite: 'flare',
                color: hotRole,
                alpha: soft ? 0.88 * shrink : 1,
                glow: soft ? 1 : 0,
                rand: p.r,
              });
            }
          }
        }
      },
    });
  }

  // ---- 6. Dynamic icy light across the impact barrage.
  fx.light({
    name: 'light',
    at: firstHit * 0.6,
    dur: Math.max(0.35, lastHit - firstHit * 0.6 + 0.32),
    color: bodyRole,
    intensity: keys([0, 0], [0.15, 1.3], [0.72, 1.15], [1, 0]),
    radius: areaR * 2.2 + 2.2,
    pos: [0, 0.5],
  });

  // ---- Sound and camera feel: sharp crystalline cracks timed to the barrage impacts.
  fx.sound('whoosh', { at: 0.04, pitch: 1.35, volume: 0.45 });
  const soundSlots = Math.min(4, drops.length);
  for (let i = 0; i < soundSlots; i += 1) {
    const idx = soundSlots > 1 ? Math.round((i * (drops.length - 1)) / (soundSlots - 1)) : 0;
    const hitAt = drops[idx]!.hitAt;
    fx.sound('hit', { at: hitAt, pitch: 1.55 + 0.12 * (i % 3), volume: 0.62 });
    if (i === 0 || i === soundSlots - 1) {
      fx.sound('sparkle', { at: hitAt + 0.03, pitch: 1.25, volume: 0.45 });
    }
    if (!calm && (i === 0 || i === Math.floor(soundSlots / 2))) {
      fx.feel({ at: hitAt, shake: 0.11, zoom: i === 0 ? 0.015 : 0 });
    }
  }
}

export default defineEffect({
  id: 'ice.icicle-fall',
  title: 'Icicle rain',
  category: 'ice',
  kind: 'debris',
  objects: [],
  use: 'An ice spell rains sharp icicles straight down onto a target area: place it at the centre of the ground zone.',
  find: {
    en: ['icicle rain', 'icicle fall', 'ice shards', 'ice storm', 'blizzard', 'frost spell', 'falling icicles', 'ice barrage'],
    zh: ['冰锥雨', '冰刺坠落', '冰霜风暴', '落冰', '冰锥术', '寒冰降雨'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: CLIP,
  // Frame centred partway up the fall path so falling icicles, floor warnings and bouncing splinters all fill the cell.
  center: [0, 1.25],
  extent: 3.1,
  // At areaRadius 2.8, dropHeight 3.8 and icicleSize 1.6, top icicle quads reach ~6.2 units from center.
  extentMax: 6.4,
  params: {
    count: { default: 8, min: 3, max: 12, about: 'Number of icicles that drop onto the area; rounded to a whole number.' },
    areaRadius: { default: 1.85, min: 0.7, max: 2.8, about: 'Half-width of the ground area where icicles land, in units.' },
    duration: { default: 1, min: 0.4, max: 1.15, about: 'Seconds over which the icicles drop into the area.' },
    icicleSize: { default: 1, min: 0.55, max: 1.6, about: 'Size of each falling icicle and its impact crack.' },
    dropHeight: { default: 2.5, min: 1.6, max: 3.8, about: 'How high above each landing spot the icicles start falling, in units.' },
    splinters: { default: 8, min: 0, max: 16, about: 'Glittering ice splinters that burst, bounce and slide from each impact; 0 leaves only frost puffs.' },
    bounce: { default: 1, min: 0.2, max: 1.8, about: 'How lively and far the shattered splinters bounce and slide across the floor.' },
    frost: { default: 5, min: 0, max: 12, about: 'Puffs of frost mist left at each landing spot; 0 leaves clean crystal impacts.' },
  },
  variants: {
    glacier: {
      about: 'Massive glacial lances: five huge deep-blue icicles dropping from high above with booming cracks and big frost clouds.',
      colors: ['#4cc9ff', '#164b9e', '#e3f9ff'],
      params: { count: 5, icicleSize: 1.5, dropHeight: 3.5, splinters: 14, frost: 9 },
      shake: 1.8,
      pitch: 0.78,
    },
    flurry: {
      about: 'A rapid crystalline flurry: twelve slender icicles pattering rapidly across a wide area with brisk sliding splinters.',
      colors: ['#b8f2ff', '#4ea8de', '#ffffff'],
      params: { count: 12, areaRadius: 2.5, duration: 0.75, icicleSize: 0.65, splinters: 10, bounce: 1.45 },
    },
    crystal: {
      about: 'Amethyst crystal rain: violet-pink shards shattering into lively bouncing splinters with no frost mist.',
      colors: ['#d66bff', '#5b1e9e', '#ffe6ff'],
      params: { count: 9, splinters: 14, bounce: 1.6, frost: 0 },
      parts: { frost: { off: true } },
    },
    precision: {
      about: 'A tight pinpoint strike: four sharp icicles dropping swiftly onto a narrow spot with crisp warning marks.',
      params: { count: 4, areaRadius: 0.75, duration: 0.55, icicleSize: 1.2, dropHeight: 3 },
    },
    barrage: {
      about: 'A heavy wide-area blizzard barrage: twelve large icicles pelting a broad zone with thick frost puffs and heavy shake.',
      colors: ['#7ee8ff', '#1e78c8', '#ffffff'],
      params: { count: 12, areaRadius: 2.6, duration: 1.1, icicleSize: 1.25, splinters: 12, frost: 10 },
      shake: 1.6,
    },
    crystalTower: {
      about: 'A tall glassy crystal spire crashes down and shatters on the water into bright aqua splinters, without frost mist.',
      colors: ['#8ff0ff', '#1668c2', '#eaffff'],
      params: { count: 5, areaRadius: 0.78, duration: 1.15, icicleSize: 1.6, dropHeight: 3.8, splinters: 16, bounce: 1.8, frost: 0 },
      parts: { frost: { off: true }, splinters: { size: 2.6, density: 1.4 }, cracks: { size: 1.5 } },
      glow: 1.15,
      shake: 1.9,
      pitch: 0.68,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
