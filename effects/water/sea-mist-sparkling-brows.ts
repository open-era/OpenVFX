import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';

const DUR = 3.0;
const TAU = Math.PI * 2;

type K = 'span' | 'arch' | 'mist' | 'spray' | 'beads' | 'dropSize' | 'sparkle' | 'clearAt';

/** A point on one eyebrow arch in scene space: right, up and depth toward the viewer. s goes inner end to outer tail. */
function browAt(side: number, s: number, span: number, arch: number): [number, number, number] {
  const t = clamp01(s);
  const a = (1 - t) * (1 - t);
  const b = 2 * (1 - t) * t;
  const c = t * t;
  return [
    side * span * (0.30 * a + 0.86 * b + 1.42 * c),
    arch * (0.42 * a + 1.02 * b + 0.24 * c),
    0.34 * a + 0.05 * b - 0.32 * c,
  ];
}

/** Relative thickness along an eyebrow: fullest near the inner half, tapering to the outer tail. */
function browWeight(s: number): number {
  const t = clamp01(s);
  return 0.6 + 0.45 * Math.sin(Math.PI * t) - 0.16 * t;
}

type Bead = {
  sx: number; sy: number; sz: number;
  cx: number; cy: number; cz: number;
  x: number; y: number; z: number;
  launch: number; arrive: number;
  size: number; role: Role; freq: number; phase: number;
};

type Glint = {
  x: number; y: number; z: number;
  size: number; role: Role; freq: number; phase: number; rot: number;
};

export default defineEffect({
  id: 'water.sea-mist-sparkling-brows',
  title: 'Sea-mist sparkling brows',
  category: 'water',
  use: 'Play over a character\'s brow line as sea mist parts and leaves two arcs of glistening sparkling droplets.',
  find: {
    en: ['sea mist clearing sparkling eyebrows', 'mist leaves glistening brow droplets', 'ocean spray settles into dew brows', 'sparkling eyebrow dew', 'sea fog lifts off brows'],
    zh: ['海雾散开眉毛闪亮', '海雾露珠眉毛', '雾气凝成闪亮眉珠', '海雾眉毛水珠'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DUR,
  extent: 2.45,
  extentMax: 2.7,
  center: [0, 0.56],
  kind: 'spray',
  objects: [],
  params: {
    span: { default: 1, min: 0.78, max: 1.28, about: 'Width of the two eyebrow arches, relative to the default pair.' },
    arch: { default: 1, min: 0.55, max: 1.45, about: 'Height of the eyebrow arches.' },
    mist: { default: 1, min: 0.3, max: 1.6, about: 'Thickness and extent of the rolling sea mist.' },
    spray: { default: 1, min: 0.35, max: 1.8, about: 'Amount of fine sea spray thrown up as the mist clears.' },
    beads: { default: 14, min: 8, max: 28, about: 'Droplets that settle along each eyebrow.' },
    dropSize: { default: 1, min: 0.65, max: 1.45, about: 'Size of the settled glistening droplets.' },
    sparkle: { default: 1, min: 0.25, max: 1.8, about: 'Sharpness and size of the twinkles sparkling along the brows.' },
    clearAt: { default: 1.35, min: 0.75, max: 2.1, about: 'Seconds at which the sea mist has mostly cleared.' },
  },
  variants: {
    lightMist: {
      about: 'A thin veil of sea mist clears quickly and leaves a few large, slow-glistening droplets.',
      params: { mist: 0.5, spray: 0.55, beads: 12, dropSize: 1.24, clearAt: 0.95, sparkle: 0.85 },
    },
    thickFog: {
      about: 'A heavy bank of sea fog takes longer to lift, throwing a dense spray and many small beads.',
      params: { mist: 1.5, spray: 1.5, beads: 28, dropSize: 0.86, clearAt: 1.9, sparkle: 1.15 },
      colors: ['#9fdcff', '#2d5f9e', '#d6f3ff'],
    },
    sunlit: {
      about: 'Warm sunlight catches the clearing spray and sets every bead twinkling like gold.',
      params: { sparkle: 1.7, dropSize: 1.12, beads: 22, clearAt: 1.15 },
      colors: ['#ffe27a', '#ff9f2e', '#fff4c2'],
    },
  },
  build(fx) {
    const { span, arch, mist, spray, beads, dropSize, sparkle, clearAt } = fx.p as Record<K, number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const spanX = span * k;
    const archY = arch * k;
    const cAt = clearAt;
    // How thick the mist still is over the seconds of the play: 1 while rolling in, 0 once cleared.
    const thin = (u: number): number => 1 - ease.inOut(clamp01((u * DUR - 0.2 * cAt) / (0.85 * cAt)));

    // 1. Sea mist bank: an upright ray-marched volume that rolls in thick and tears open as it clears,
    //    with the same billow drawn as an ordinary shape where ray marching is not available.
    const W = (1.9 + 0.4 * mist) * k;
    const H = (0.64 + 0.13 * mist) * k;
    // In flat themes the billow shape tears into chunks as it ages; shrinking its shape out as the mist
    // clears keeps it reading as one bank lifting away instead of scattered pieces.
    const flatFull = (0.5 * cAt) / DUR;
    const flatGone = (1.02 * cAt) / DUR;
    fx.volume({
      name: 'mist', material: 'water', fallback: billow, dur: DUR,
      pos: [0, 0.64 * k, 0],
      size: [W, H],
      thickness: 0.52,
      density: (u: number) => (flat ? 1.05 : (0.4 + 1.55 * mist) * thin(u)),
      turbulence: 0.6,
      flow: 0.45,
      alpha: flat ? keys([0, 1], [flatFull, 1], [flatGone, 0], [1, 0]) : keys([0, 1], [0.88, 1], [0.97, 0], [1, 0]),
      color: 'core', color2: 'primary', color3: 'secondary', glow: soft ? 0.16 : 0,
      p: { age: (u: number) => clamp01(0.08 + 0.92 * (1 - thin(u))), light: 1.6, relief: 0.7 },
    });

    // 2. Mist puffs torn off the bank, drifting outward and up through space as the bank parts.
    const puffSize: readonly [number, number] = soft ? [0.26, 0.52] : [0.1, 0.2];
    fx.field({
      name: 'mist', sprite: 'puff',
      count: Math.max(5, Math.round(32 * mist * fx.intensity)),
      at: 0.02,
      emit: 0.5 * Math.min(1.4, cAt),
      life: [0.85, 1.45],
      from3d: { shape: 'box', w: 2.65 * k, h: 0.62 * k, d: 0.72 * k, at: [0, 0.64 * k, 0] },
      speed: [0.32 * k, 0.92 * k],
      drag: 1.2,
      gravity: -0.09,
      size: puffSize,
      sizeOver: keys([0, 0.35], [0.16, 0.82], [0.55, 1], [1, 0.42]),
      alpha: soft ? 0.4 : 1,
      alphaOver: keys([0, 0], [0.14, 1], [0.55, 0.78], [1, 0]),
      flow: { strength: 0.24 * k, scale: 0.75, scroll: 0.65, z: 0.16 },
      color: ['secondary', 'secondary', 'primary', 'accent'],
      glow: soft ? 0.24 : 0,
    });

    // 3. The two eyebrow arches themselves: thin wet rails in space that are uncovered from inner end to
    //    outer tail as the mist lifts, and curl slightly in depth around the brow line.
    const browW = (0.042 + 0.016 * dropSize) * k;
    const growStart = (0.16 * cAt) / DUR;
    const growEnd = (0.68 * cAt) / DUR;
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'brows', dur: DUR,
        path: (s: number, u: number): [number, number, number] => {
          const p = browAt(side, s, spanX, archY);
          return [p[0], p[1], p[2] + 0.03 * Math.sin(TAU * (s * 1.5 + 0.2 * u))];
        },
        head: keys([0, 0], [growStart, 0], [growEnd, 1], [1, 1]),
        tail: keys([0, 0], [0.62, 0], [0.93, 1], [1, 1]),
        width: keys([0, browW], [0.84, browW], [0.93, 0.65 * browW], [1, 0]),
        taper: (s: number) => 0.35 + 0.65 * Math.sin(Math.PI * clamp01(s)),
        color: ['core', 'primary', 'accent'],
        glow: soft ? 0.42 : 0,
        segments: 36,
      });
    }

    // 4. Fine sea spray flung up out of the parting mist in three dimensions, cooling and falling back.
    const sprayAt = 0.12 * cAt;
    fx.field({
      name: 'spray', sprite: 'drop', material: 'water',
      count: Math.max(8, Math.round(900 * spray * fx.intensity)),
      at: sprayAt,
      emit: 0.5 * cAt,
      life: [0.75, 1.35],
      from3d: { shape: 'sphere', r: 0.34 * k, at: [0, 0.66 * k, 0.05] },
      speed: [0.75 * k, 2.0 * k],
      gravity: 1.35, drag: 1.5,
      size: [0.022, 0.056],
      sizeOver: keys([0, 0.35], [0.18, 1], [0.7, 0.7], [1, 0.1]),
      alpha: soft ? 0.9 : 1,
      alphaOver: keys([0, 0], [0.12, 1], [0.72, 0.8], [1, 0]),
      flow: { strength: 0.35, scale: 0.55, scroll: 0.8, z: 0.15 },
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.6 : 0,
    });

    // 5. Droplets condensing out of the spray, flying in arcs through space and settling as glistening beads
    //    along both eyebrows, each with a bright wet highlight rolling around it.
    const beadCount = Math.max(4, Math.round(beads * fx.intensity));
    const beadR = 0.088 * dropSize * k;
    fx.sim<{ beads: Bead[] }>({
      name: 'beads',
      facing: 'upright',
      init(rng) {
        const list: Bead[] = [];
        for (const side of [-1, 1] as const) {
          for (let i = 0; i < beadCount; i += 1) {
            const s = 0.06 + 0.89 * clamp01((i + rng.range(0.18, 0.82)) / beadCount);
            const p = browAt(side, s, spanX, archY);
            const x = p[0];
            const y = p[1] + rng.range(-0.014, 0.014) * k;
            const z = p[2] + 0.03 + rng.range(-0.02, 0.02);
            const sx = rng.range(-1.35, 1.35) * spanX;
            const sy = (0.64 + rng.range(-0.34, 0.48)) * k;
            const sz = rng.range(-0.42, 0.52) * k;
            const cx = (sx + x) * 0.5 + rng.range(-0.1, 0.1) * k;
            const cy = Math.max(sy, y) + (0.14 + rng.range(0, 0.22)) * k;
            const cz = (sz + z) * 0.5 + rng.range(-0.12, 0.12) * k;
            const launch = cAt * (0.08 + 0.42 * rng.next());
            const size = beadR * browWeight(s) * rng.range(0.86, 1.16);
            const pick = rng.next();
            const role: Role = pick < 0.3 ? 'primary' : pick < 0.56 ? 'secondary' : pick < 0.8 ? 'accent' : 'core';
            list.push({
              sx, sy, sz, cx, cy, cz, x, y, z, launch, arrive: launch + rng.range(0.34, 0.58),
              size, role, freq: rng.range(0.8, 2.2), phase: rng.next(),
            });
          }
        }
        return { beads: list };
      },
      step() {},
      draw(state, pen, t, io) {
        const fade = clamp01((DUR - 0.06 - t) / 0.5);
        if (fade <= 0) return;
        const list = state.beads;
        for (let i = 0; i < list.length; i += 1) {
          if ((i + 0.5) / list.length < io.density) {
            const b = list[i]!;
            if (t >= b.launch) {
              if (t < b.arrive) {
                const u = clamp01((t - b.launch) / (b.arrive - b.launch));
                const e = ease.out(u);
                const q = 1 - e;
                const x = q * q * b.sx + 2 * q * e * b.cx + e * e * b.x;
                const y = q * q * b.sy + 2 * q * e * b.cy + e * e * b.y;
                const z = q * q * b.sz + 2 * q * e * b.cz + e * e * b.z;
                const dx = 2 * (1 - u) * (b.cx - b.sx) + 2 * u * (b.x - b.cx);
                const dy = 2 * (1 - u) * (b.cy - b.sy) + 2 * u * (b.y - b.cy);
                const size = b.size * (0.15 + 0.85 * u) * fade * 0.9;
                if (size > 0.002) {
                  pen.mark({
                    sprite: 'drop', x, y, z, size, aspect: 1.35, rot: Math.atan2(dy, dx),
                    color: b.role, glow: 0.4,
                  });
                }
              } else {
                const settled = t - b.arrive;
                const pop = 0.86 + 0.14 * ease.outCubic(clamp01(settled / 0.16));
                const wave = Math.max(0, Math.sin(TAU * (b.freq * settled + b.phase)));
                const shine = Math.min(1, Math.pow(wave, 4) * sparkle);
                const size = b.size * pop * (1 + 0.12 * shine) * fade;
                if (size > 0.002) {
                  pen.mark({
                    sprite: 'mote', x: b.x, y: b.y, z: b.z, size,
                    color: b.role, glow: 0.3 + 0.35 * shine,
                  });
                  pen.mark({
                    sprite: 'glow', x: b.x - size * 0.3, y: b.y + size * 0.34, z: b.z + 0.015,
                    size: size * (0.36 + 0.18 * shine), color: 'core', glow: 0.85,
                  });
                }
              }
            }
          }
        }
      },
    });

    // 6. Star twinkles catching the wet beads along both arches, each on its own beat.
    const glintCount = Math.max(6, Math.round(12 * fx.intensity));
    fx.sim<{ glints: Glint[] }>({
      name: 'sparkle',
      facing: 'upright',
      init(rng) {
        const list: Glint[] = [];
        for (const side of [-1, 1] as const) {
          for (let i = 0; i < glintCount; i += 1) {
            const s = 0.06 + 0.88 * clamp01((i + rng.range(0.15, 0.85)) / glintCount);
            const p = browAt(side, s, spanX, archY);
            const pick = rng.next();
            const role: Role = pick < 0.4 ? 'accent' : pick < 0.65 ? 'secondary' : pick < 0.85 ? 'core' : 'primary';
            list.push({
              x: p[0], y: p[1] + 0.01 + rng.range(-0.012, 0.014) * k, z: p[2] + 0.045 + rng.range(-0.02, 0.03),
              size: (0.07 + 0.05 * rng.next()) * k * (0.8 + 0.4 * browWeight(s)),
              role, freq: rng.range(0.85, 1.9), phase: rng.next(), rot: rng.range(-0.5, 0.5),
            });
          }
        }
        return { glints: list };
      },
      step() {},
      draw(state, pen, t, io) {
        const t0 = 0.55 * cAt;
        if (t < t0) return;
        const fade = clamp01((DUR - 0.06 - t) / 0.5);
        if (fade <= 0) return;
        const rise = clamp01((t - t0) / 0.3);
        const list = state.glints;
        for (let i = 0; i < list.length; i += 1) {
          if ((i + 0.5) / list.length < io.density) {
            const g = list[i]!;
            const beat = 0.5 + 0.5 * Math.sin(TAU * (g.freq * t + g.phase));
            const pulse = Math.pow(beat, 2.2 + 2.2 * sparkle);
            const size = g.size * (0.55 + 0.45 * sparkle) * (0.55 + 0.75 * pulse) * fade * (0.5 + 0.5 * rise);
            if (size > 0.004) {
              pen.mark({
                sprite: 'flare', x: g.x, y: g.y, z: g.z, size, aspect: 1.3 + 0.5 * pulse,
                rot: g.rot + 0.5 * Math.sin(TAU * (g.freq * t + g.phase * 3)),
                color: g.role, glow: 0.7 + 0.3 * pulse,
              });
            }
          }
        }
      },
    });

    fx.sound('whoosh', { volume: 0.24, pitch: 0.65, at: 0.02 });
    fx.sound('sparkle', { volume: 0.3, pitch: 1.05, at: 0.95 * cAt });
  },
});
