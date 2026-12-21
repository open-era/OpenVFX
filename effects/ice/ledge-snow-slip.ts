import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { ledgeSlab, snowSplat } from '../../shapes/ledge-snow-slip.ts';

const duration = 2.6;
const GRAVITY = 8.8;

type Burst = { ang: number; speed: number; rise: number; r: number; life: number; tone: number };
type Clod = {
  x0: number; y0: number; z0: number; r: number; row: number; tone: number;
  tLip: number; dist: number;
  launchVx: number; launchVy: number; launchVz: number;
  state: number; x: number; y: number; z: number; vx: number; vy: number; vz: number;
  rest: number; burst: Burst[];
};
type Puff = { x: number; y: number; z: number; vx: number; vy: number; vz: number; r: number; t0: number; life: number; tone: number };
type SimState = { clods: Clod[]; puffs: Puff[] };

export default defineEffect({
  id: 'ice.ledge-snow-slip',
  title: 'Snow slipping off concrete ledges',
  category: 'ice',
  use: 'Place at a concrete ledge or parapet lip with snow on top as the slab shears loose, slips off and drops in clods and powder to the ground below.',
  find: {
    en: [
      'snow slipping off concrete ledges', 'snow sliding off a ledge', 'roof snow sliding off',
      'snow shedding off an eave', 'concrete ledge snow slide', 'snow clump falling from parapet',
    ],
    zh: ['雪从混凝土台阶滑落', '屋顶积雪滑落', '水泥沿口积雪下滑', '雪块从窗台滑下'],
  },
  events: ['spawn'],
  timing: 'once',
  duration,
  extent: 1.4,
  extentMax: 1.95,
  center: [0, 0.9],
  kind: 'grains',
  objects: ['ledge'],
  params: {
    span: { default: 1.35, min: 1, max: 1.85, about: 'Half-length of the concrete ledge in units.' },
    ledge: { default: 1.15, min: 0.75, max: 1.5, about: 'Height of the ledge above the ground in units.' },
    pack: { default: 0.34, min: 0.18, max: 0.5, about: 'Thickness of the snow blanket resting on the ledge.' },
    count: { default: 12, min: 6, max: 24, about: 'Number of snow clods that make up the sliding sheet.' },
    slide: { default: 0.62, min: 0.36, max: 0.95, about: 'Seconds for the snow sheet to peel off the ledge.' },
    grainSize: { default: 0.13, min: 0.085, max: 0.18, about: 'Radius of a typical snow clod in units.' },
    powder: { default: 36, min: 16, max: 72, about: 'How many powder puffs break off the lip.' },
    spread: { default: 0.42, min: 0.18, max: 0.72, about: 'Lateral scatter of the landing snow and powder in units.' },
  },
  variants: {
    avalanche: {
      about: 'A thick wet snowpack shears in one fast rush and dumps a heavy load onto the ground below.',
      colors: ['#dceeff', '#4f6d8c', '#8fd0ff', '#ffffff'],
      params: { pack: 0.47, count: 22, grainSize: 0.155, powder: 66, slide: 0.43, spread: 0.62 },
      speed: 0.94,
    },
    dusting: {
      about: 'A thin powdery dusting sifts off in a gentle golden haze without heavy clods.',
      colors: ['#fff1dc', '#a47c52', '#ffd08a', '#fffdf7'],
      parts: { clods: { off: true } },
      params: { pack: 0.19, count: 8, grainSize: 0.09, powder: 24, slide: 0.86, spread: 0.54 },
      speed: 0.82,
    },
    iceChute: {
      about: 'A blue ice-crusted slab breaks loose fast and slides in a narrow chute off the ledge.',
      colors: ['#c8f0ff', '#35678f', '#5fd8ff', '#f4fdff'],
      params: { pack: 0.4, count: 15, grainSize: 0.135, powder: 48, slide: 0.4, spread: 0.26 },
      speed: 1.16,
    },
    wideSlump: {
      about: 'A slow slumping slide spreads a wide soft drift across the floor beneath a taller ledge.',
      colors: ['#eef8f0', '#5f7f6a', '#b8f0c8', '#fbfff8'],
      params: { pack: 0.3, count: 16, grainSize: 0.16, powder: 52, slide: 0.92, spread: 0.7, ledge: 1.4 },
      speed: 0.8,
    },
  },
  build(fx) {
    const { span, ledge, pack, count, slide, grainSize, powder, spread } = fx.p;
    const D = fx.duration;
    const k = fx.intensity;
    const flat = fx.look.solid > 0;
    const soft = !flat;
    const floorY = fx.look.floor ? fx.look.floor.y : 0;
    const G = GRAVITY * fx.look.gravity;

    const segLen = span / 2 + 0.006;
    const R = 0.22 * segLen;
    const topY = ledge + R;
    const lipX = 0;
    const xBack = -span + 0.12;
    const xFront = lipX - 0.1;
    const rows = Math.max(1, Math.round(pack / (1.6 * grainSize)));
    const rowStep = grainSize * 1.36;
    const ySnow = topY + grainSize * 0.78;
    const travel = lipX - xBack;
    const sFor = (ratio: number) => (-0.35 + Math.sqrt(0.1225 + 2.6 * clamp01(ratio))) / 1.3;
    const total = Math.max(2, Math.round(count * k));

    // 1. The concrete ledge: two bull-nosed segments meeting above the floor, solid meshes with a shape fallback.
    const show = (u: number) => ease.smooth(clamp01(u / 0.05)) * ease.smooth(clamp01((0.88 - u) / 0.18));
    const slab = (x0: number, tag: number): void => {
      fx.mesh({
        name: 'ledge', geometry: 'column', dur: D,
        pos: [x0, 0, ledge], tilt: Math.PI / 2, count: 1, variation: 0,
        size: u => segLen * show(u),
        color: 'secondary', color2: 'accent', color3: 'primary',
        rim: 0.5, emissive: 0.06, alpha: 1,
        fallback: {
          shape: ledgeSlab,
          spec: {
            dur: D,
            pos: [x0 + segLen / 2, ledge],
            size: [u => (segLen / 2) * show(u), u => R * show(u)],
            color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.08,
            p: { gloss: 1, grain: 1, seed: tag },
          },
        },
      });
    };
    slab(-span, 0);
    slab(-span / 2 - 0.006, 1);

    // A few concrete crumbs flicked off the lip by the sliding snow: solid tumbling pieces.
    const gritAt = Math.max(0.06, slide * 0.18);
    const gritDur = Math.max(0.24, Math.min(D - gritAt - 0.2, 0.58));
    const gritShow = (u: number) => ease.smooth(clamp01(u / 0.08)) * ease.smooth(clamp01((0.9 - u) / 0.3));
    const gritSize = (u: number) => grainSize * 0.62 * gritShow(u);
    fx.mesh({
      name: 'ledge', geometry: 'shards', at: gritAt, dur: gritDur,
      pos: [lipX - 0.06, 0, topY - 0.03],
      count: Math.max(3, Math.round(4 + count * 0.1)),
      size: gritSize,
      speed: 0.78, lift: 0.45, gravity: 8.9, drag: 0.4, spin: 7.5, variation: 0.43,
      color: 'secondary', color2: 'accent', color3: 'primary', rim: 0.42, emissive: 0.04,
      fallback: {
        shape: disc,
        spec: {
          at: gritAt, dur: gritDur,
          pos: [lipX - 0.14, topY - 0.08],
          size: gritSize,
          color: 'secondary', color2: 'accent', glow: 0.1,
          p: { radius: 0.85, hole: -0.1, bloom: 0.3 },
        },
      },
    });

    // 2. The snow blanket: clods resting on the ledge top, peeling off front to back, tipping over the lip,
    //    falling under the scene's gravity and settling on the floor with small puffs.
    fx.sim({
      name: 'snow',
      init(rng): SimState {
        const clods: Clod[] = [];
        for (let r = 0; r < rows; r++) {
          const n = Math.max(1, Math.floor(total / rows) + (r < total % rows ? 1 : 0));
          const y0 = ySnow + r * rowStep;
          const xLo = xBack + r * 0.07;
          const xHi = xFront - r * 0.035;
          for (let i = 0; i < n; i++) {
            const frac = clamp01((i + 0.5 + rng.range(-0.28, 0.28)) / n);
            const x0 = xLo + (xHi - xLo) * frac;
            const z0 = rng.range(-R * 0.72, R * 0.72);
            const burstN = 2 + (rng.next() < 0.4 ? 1 : 0);
            const burst: Burst[] = [];
            for (let b = 0; b < burstN; b++) {
              burst.push({
                ang: rng.angle(), speed: rng.range(0.32, 0.92), rise: rng.range(0.22, 0.62),
                r: grainSize * rng.range(1.05, 1.8), life: rng.range(0.32, 0.54), tone: rng.next(),
              });
            }
            clods.push({
              x0, y0, z0, r: grainSize * rng.range(0.82, 1.16), row: r, tone: rng.next(),
              tLip: sFor((lipX - x0) / travel) * slide + rng.range(0, 0.03),
              dist: lipX - x0,
              launchVx: rng.range(0.62, 1.42), launchVy: -rng.range(0.35, 0.75),
              launchVz: rng.range(-1, 1) * (0.3 + spread * 0.85),
              state: 0, x: x0, y: y0, z: z0, vx: 0, vy: 0, vz: 0, rest: -1, burst,
            });
          }
        }
        // Shuffle so a thinned density keeps clods spread across the whole ledge.
        for (let i = clods.length - 1; i > 0; i--) {
          const j = rng.int(i + 1);
          const a = clods[i]!;
          clods[i] = clods[j]!;
          clods[j] = a;
        }
        return { clods, puffs: [] };
      },
      step(s, dt, t, _rng, io) {
        const fl = io.floor;
        const base = fl ? fl.y : 0;
        const bounce = fl ? Math.max(0, Math.min(1, fl.bounce)) : 0;
        const fric = fl ? Math.max(0, Math.min(1, fl.friction)) : 0.3;
        const g = GRAVITY * io.gravity;
        for (const c of s.clods) {
          if (c.state !== 3) {
            if (c.state < 2) {
              if (t >= c.tLip) {
                c.state = 2;
                c.x = lipX;
                c.y = c.y0 - 0.24 * c.r;
                c.z = c.z0;
                c.vx = c.launchVx;
                c.vy = c.launchVy;
                c.vz = c.launchVz;
              } else {
                // The blanket slides as one sheet: the same displacement for every clod, so the lip peels
                // the front off first while the back is still creeping along the concrete.
                c.state = 1;
                const sn = clamp01(t / slide);
                const x = Math.min(lipX, c.x0 + travel * (0.35 * sn + 0.65 * sn * sn));
                const tip = clamp01((x - (lipX - 0.22)) / 0.22);
                c.x = x;
                c.y = c.y0 - 0.24 * c.r * tip * tip;
                c.z = c.z0;
              }
            } else {
              c.vy -= g * dt;
              c.vx += io.wind * dt;
              const damp = 1 - Math.min(0.6, 0.22 * dt);
              c.vx *= damp;
              c.vz *= damp;
              c.x += c.vx * dt;
              c.y += c.vy * dt;
              c.z += c.vz * dt;
              const restY = base + c.r * 0.42;
              if (c.y <= restY && c.vy < 0) {
                if (fl && Math.abs(c.vy) > 1.1) {
                  c.y = restY;
                  c.vy = -c.vy * bounce;
                  c.vx *= 1 - fric;
                  c.vz *= 1 - fric;
                } else {
                  c.y = restY;
                  c.vx = 0;
                  c.vy = 0;
                  c.vz = 0;
                  c.state = 3;
                  c.rest = t;
                  for (const b of c.burst) {
                    s.puffs.push({
                      x: c.x + Math.cos(b.ang) * c.r * 0.45, y: restY + 0.02, z: c.z + Math.sin(b.ang) * c.r * 0.3,
                      vx: Math.cos(b.ang) * b.speed, vy: b.rise, vz: Math.sin(b.ang) * b.speed * 0.7,
                      r: b.r, t0: t, life: b.life, tone: b.tone,
                    });
                  }
                }
              }
            }
          }
        }
        for (const p of s.puffs) {
          const age = t - p.t0;
          if (age > 0 && age < p.life) {
            p.vy -= 1.4 * io.gravity * dt;
            p.vx += io.wind * 0.6 * dt;
            const damp = 1 - Math.min(0.8, 3.4 * dt);
            p.vx *= damp;
            p.vy *= damp;
            p.vz *= damp;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            const low = base + 0.015;
            if (p.y < low) {
              p.y = low;
              p.vy = 0;
            }
          }
        }
      },
      draw(s, pen, t, io) {
        const end = ease.smooth(clamp01((D - 0.07 - t) / 0.42));
        const rise = ease.smooth(clamp01(t / 0.07));
        if (end <= 0) return;
        const n = Math.max(1, Math.round(s.clods.length * io.density));
        const np = Math.max(1, Math.round(s.puffs.length * io.density));
        const bulk = soft ? 1.45 : 1;
        s.clods.forEach((c, i) => {
          if (i >= n) return;
          const landed = c.state === 3;
          const size = c.r * bulk * end * rise * (landed ? 1.12 : 1);
          if (size <= 0.0005) return;
          const tone = c.tone;
          pen.mark({
            x: c.x, y: c.y, z: c.z, size, sprite: 'mote', rot: tone * 6.2832,
            color: tone < 0.8 ? 'core' : tone < 0.94 ? 'primary' : 'accent',
            glow: landed ? 0.12 : 0.18,
          });
        });
        s.puffs.forEach((p, i) => {
          if (i >= np) return;
          const age = t - p.t0;
          if (age <= 0 || age >= p.life) return;
          const u = age / p.life;
          const swell = Math.pow(Math.sin(Math.PI * u), 0.8);
          const size = p.r * swell * end * (0.8 + 0.4 * u);
          if (size <= 0.0005) return;
          pen.mark({
            x: p.x, y: p.y + p.r * swell * 0.35, z: p.z, size, sprite: 'puff',
            color: p.tone < 0.5 ? 'core' : p.tone < 0.84 ? 'primary' : 'accent',
            alpha: flat ? 1 : (1 - u) * 0.85, glow: 0.1,
          });
        });
      },
    });

    // 3. Bigger snow clods that tumble off the lip as solid chunks.
    const chunkAt = Math.max(0.06, slide * 0.2);
    const chunkDur = Math.max(0.32, Math.min(D - chunkAt - 0.2, 0.66));
    const chunkShow = (u: number) => ease.smooth(clamp01(u / 0.06)) * ease.smooth(clamp01((0.96 - u) / 0.3));
    const chunkSize = (u: number) => grainSize * 1.8 * chunkShow(u);
    fx.mesh({
      name: 'clods', geometry: 'chunks', at: chunkAt, dur: chunkDur,
      pos: [lipX - 0.05, 0, topY + pack * 0.5],
      count: Math.max(3, Math.round(count * 0.55)),
      size: chunkSize,
      speed: 0.55, lift: 0.5, gravity: 8.6, drag: 0.35, spin: 4.2, variation: 0.42,
      color: 'core', color2: 'accent', color3: 'primary', rim: 0.5, emissive: 0.12,
      fallback: {
        shape: disc,
        spec: {
          at: chunkAt, dur: chunkDur,
          pos: [lipX - 0.12, topY + pack * 0.5],
          size: chunkSize,
          color: 'core', color2: 'accent', glow: 0.25,
          p: { radius: 0.85, hole: -0.1, bloom: 0.4 },
        },
      },
    });

    // 4. Powder broken off the lip as the sheet goes over, falling in a spatial spray.
    const emitStart = slide * 0.14;
    const emitLen = Math.max(0.22, slide * 0.92);
    const lipY = topY + pack * 0.32;
    fx.sprites({
      name: 'powder', sprite: 'puff', at: emitStart, emit: emitLen,
      count: Math.max(4, Math.round(powder * k)),
      from: { shape: 'line', from: [lipX - 0.42, lipY + 0.04], to: [lipX + 0.02, lipY - 0.08] },
      flight: { from3d: { shape: 'sphere', at: [lipX - 0.1, lipY, 0], r: 0.12 + spread * 0.35 }, dragZ: 0.6 },
      dir: 0, spread: 1.15, speed: [0.12, 0.72], gravity: 8.5, drag: 0.5,
      life: [0.4, 0.56],
      size: [grainSize * 0.95, grainSize * 1.85],
      sizeOver: keys([0, 0], [0.1, 1], [0.66, 0.9], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.16,
    });

    // 5. Many fine grains of snow cascading off the lip in a volumetric field.
    fx.field({
      name: 'spray', sprite: 'mote', at: emitStart, emit: emitLen + 0.12,
      count: Math.max(40, Math.round(powder * 15 * k)),
      life: [0.38, 0.58],
      from: { shape: 'line', from: [lipX - 0.46, lipY + 0.02], to: [lipX + 0.02, lipY - 0.05] },
      from3d: { shape: 'box', w: 0.44 + spread * 0.3, h: 0.16, d: 0.22 + spread * 0.5, at: [lipX - 0.16, lipY, 0] },
      dir: 0, spread: 1.5, speed: [0.18, 1.15], gravity: 8.4, drag: 0.5, dragZ: 0.7,
      size: [0.028, 0.058], sizeOver: keys([0, 0], [0.1, 1], [0.72, 0.78], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.34,
      flow: { strength: 0.22, scale: 0.34, scroll: 1.1, z: 0.2 },
    });

    // 6. The landing: a lumpy snow patch lying on the floor, with a low puff of powder bursting outward.
    const yLaunch = topY + pack * 0.32;
    const fallH = Math.max(0.1, yLaunch - floorY);
    const tFall = G > 0.6 ? (-0.5 + Math.sqrt(0.25 + 2 * G * fallH)) / G : 99;
    const landAt = Math.max(0.05, slide * 0.2 + tFall - 0.03);
    const landDur = D - landAt;
    const landX = lipX + 0.48;
    const splatW = 0.42 + spread * 0.62;
    const splatD = 0.28 + spread * 0.62;
    const splatCurve = (u: number): number => {
      const t = u * landDur;
      return ease.outCubic(clamp01(t / 0.18)) * ease.smooth(clamp01((landDur - 0.08 - t) / 0.5));
    };
    if (landDur > 0.14) {
      fx.shape(snowSplat, {
        name: 'landing', space: 'ground', at: landAt, dur: landDur,
        pos: [landX, 0],
        size: [u => splatW * splatCurve(u), u => splatD * splatCurve(u)],
        color: 'core', color2: 'primary', color3: 'accent', glow: 0.12,
        p: { radius: 0.76, lump: 0.52 },
      });
      fx.sprites({
        name: 'landing', sprite: 'puff', at: landAt + 0.04, emit: 0.55,
        count: Math.max(4, Math.round(16 * k)),
        from: { shape: 'line', from: [landX - 0.18 - spread * 0.32, floorY + 0.07], to: [landX + 0.18 + spread * 0.32, floorY + 0.07] },
        flight: { from3d: { shape: 'sphere', at: [landX, floorY + 0.17 + spread * 0.08, 0], r: 0.1 + spread * 0.08 }, dragZ: 1.7 },
        dir: Math.PI / 2, spread: 2.4, speed: [0.22, 0.82], gravity: -0.32, drag: 2.2,
        life: [0.34, 0.56],
        size: [grainSize * 1.1, grainSize * 2.0],
        sizeOver: keys([0, 0], [0.18, 1], [0.62, 0.86], [1, 0]),
        color: ['core', 'primary', 'accent'], glow: 0.13,
      });
      fx.sound('pop', { at: Math.min(D - 0.45, landAt + 0.16), volume: 0.5, pitch: 0.68 });
    }

    fx.sound('whoosh', { at: Math.max(0.02, slide * 0.18), volume: 0.46, pitch: 0.84 });
  },
});
