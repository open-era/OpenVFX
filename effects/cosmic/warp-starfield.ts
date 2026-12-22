import { clamp01, defineEffect, ease, keys, Rng } from '../../core/index.ts';
import type { Fx, Pen, Role } from '../../core/index.ts';
import { warpCore, warpTunnel } from '../../shapes/warp-starfield.ts';

type Params = 'stars' | 'warp' | 'streak' | 'starSize' | 'span' | 'centerX' | 'centerY' | 'tint' | 'centreGlow' | 'clearCore';

/** Two seconds: a whole number of drawings at both 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 2;
/** Opening ramp seconds: stars accelerate cleanly from calm dots into radiating warp streaks. */
const ATTACK = 0.35;
/** Seconds after stop(): streaks collapse back into dots and the field steadies, then cleanly clears. */
const RELEASE = 0.9;

const Z_MIN = 0.14;
const Z_MAX = 1.65;
const ZOOM_RATE = 1.35;
const RESPAWN_FADE = 0.18;

interface Star {
  /** Transverse offset in normalized field units at z = 1. */
  ux: number;
  uy: number;
  /** Depth from camera: Z_MAX is far, Z_MIN is near. Decays exponentially so radial distribution stays even. */
  z: number;
  /** Seconds since this star spawned (1 for initial stars; newly respawned stars fade in smoothly). */
  age: number;
  /** Individual size weight 0..1. */
  sizeR: number;
  /** Colour role selector 0..1. */
  colR: number;
  /** Individual twinkle phase 0..TAU. */
  phase: number;
}

interface StarState {
  rng: Rng;
  stars: Star[];
  /** Smoothed effective speed 0..1 so live speed changes and stop braking feel physical. */
  speed: number;
  /** Sim clock after the last fixed 1/60 s step, for sub-frame interpolation in draw(). */
  t: number;
}

interface LayerSpec {
  name: string;
  share: number;
  speedMul: number;
  sizeMin: number;
  sizeMax: number;
  streakMul: number;
  alpha: number;
  glow: number;
  hasCoreHead: boolean;
  roles: readonly [Role, Role, Role];
}

const FAR_LAYER: LayerSpec = {
  name: 'farStars', share: 0.56, speedMul: 0.55, sizeMin: 0.038, sizeMax: 0.06, streakMul: 0.68,
  alpha: 0.88, glow: 0.72, hasCoreHead: false, roles: ['secondary', 'primary', 'accent'],
};
const NEAR_LAYER: LayerSpec = {
  name: 'nearStars', share: 0.44, speedMul: 1.05, sizeMin: 0.054, sizeMax: 0.09, streakMul: 1.15,
  alpha: 1, glow: 0.9, hasCoreHead: true, roles: ['primary', 'accent', 'core'],
};

/** Effective warp speed 0..1 at sim time, braking smoothly to 0 during the first half of the release. */
function effectiveSpeed(raw: number, t: number, stopped: boolean, sinceStop: number, calm: boolean): number {
  const base = clamp01(raw) * (calm ? 0.24 : 1);
  const open = ease.outCubic(clamp01(t / ATTACK));
  if (!stopped) return base * (0.14 + 0.86 * open);
  const e = clamp01(sinceStop / RELEASE);
  // Streaks collapse smoothly back into still dots over the first 44% of the release.
  const brake = 1 - ease.outCubic(clamp01(e / 0.44));
  return base * brake;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const half = fx.p.span * 0.5;
  const cx = fx.p.centerX * half;
  const cy = fx.p.centerY * half;
  const coreR = fx.p.clearCore * half;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  // Give narrow streaks a readable body. Art pixels already impose a minimum width.
  const scaleSize = fx.p.starSize * (pixel ? 0.52 : soft ? 1.64 : 1.52);
  const scaleLen = fx.p.streak * (half / 5.5) * (soft ? 1.05 : pixel ? 0.85 : 0.78);

  const liveWarp = (): number => clamp01(fx.input('speed', fx.p.warp));
  const glowWarp = (): number => liveWarp() * (calm ? 0.8 : 1);

  // ---- 1. Faint hyperspace tunnel tint around the outer edges (fx.post: stays smooth even in pixel art).
  if (fx.p.tint > 0) {
    fx.post(warpTunnel, {
      name: 'tunnel', anchored: true, color: 'secondary', color2: 'accent',
      alpha: () => (fx.look.backdrop === 'light' ? 0.48 : 1) * (calm ? 0.75 : 1),
      p: { cx, cy, span: half, strength: fx.p.tint, warp: glowWarp, calm: calm ? 1 : 0 },
      close: { alpha: keys([0, 1], [0.46, 0]) },
    });
  }

  // ---- 2. Soft vanishing-point glow at the warp centre. Clamped so its quad never extends past the field boundary.
  const glowLimit = Math.max(0.35, half - Math.max(Math.abs(cx), Math.abs(cy)) - 0.1);
  const glowRadius = Math.min(glowLimit, (0.9 + 0.6 * fx.p.centreGlow) * (half / 5.5) * (soft ? 1 : 0.72));
  if (fx.p.centreGlow > 0) {
    fx.shape(warpCore, {
      name: 'centre', pos: [cx, cy, -half * 0.42],
      size: () => glowRadius * (0.5 + 0.5 * glowWarp()),
      color: 'secondary', color2: 'primary', color3: 'core',
      alpha: () => (soft ? Math.min(1, 0.44 + 0.52 * fx.p.centreGlow) * (0.3 + 0.7 * glowWarp()) : 1),
      glow: soft ? 0.9 : 0.1,
      p: { warp: glowWarp, calm: calm ? 1 : 0 },
      close: soft ? { size: keys([0, 1], [0.55, 0.25]), alpha: keys([0, 1], [0.52, 0]) } : { size: keys([0, 1], [0.42, 0]) },
    });
  }

  // ---- 3 & 4. Far and near starfield layers (fx.sim for continuous 3D projection, live speed, and collapse-to-dots on stop).
  const addStarLayer = (spec: LayerSpec, layerSeed: number): void => {
    // Pixel themes render every mark at least 1 art pixel wide, so slightly fewer stars keeps the field crisp instead of crowded.
    const themeDensity = pixel ? 0.72 : 1;
    const capacity = Math.round(spec.share * 340);
    const count = Math.min(
      capacity,
      Math.max(6, Math.round(fx.p.stars * spec.share * themeDensity * Math.sqrt(fx.intensity))),
    );
    const activeStars = (density: number): number => Math.min(capacity, Math.round(count * density));
    const spawnAcrossField = (rng: Rng, deep: boolean): Star => {
      const box = deep ? half * 0.88 : half * 0.95;
      let px = rng.range(-box, box);
      let py = rng.range(-box, box);
      let found = Math.hypot(px - cx, py - cy) >= coreR * 0.78 && (!deep || Math.hypot(px - cx, py - cy) <= half * 1.15);
      for (let tries = 0; tries < 7; tries += 1) {
        if (!found) {
          const cxTry = rng.range(-box, box);
          const cyTry = rng.range(-box, box);
          const d = Math.hypot(cxTry - cx, cyTry - cy);
          px = cxTry;
          py = cyTry;
          found = d >= coreR * 0.78 && (!deep || d <= half * 1.15);
        }
      }
      // Log-uniform z matches exponential travel; respawned stars enter at deeper z so they smoothly accelerate outward into the corners.
      const z = deep
        ? rng.range(Z_MAX * 0.55, Z_MAX)
        : Z_MIN * Math.exp(rng.next() * Math.log(Z_MAX / Z_MIN));
      return {
        ux: ((px - cx) / half) * z,
        uy: ((py - cy) / half) * z,
        z,
        age: deep ? 0 : 1,
        sizeR: rng.next(),
        colR: rng.next(),
        phase: rng.angle(),
      };
    };

    fx.sim<StarState>({
      name: spec.name,
      init() {
        const rng = new Rng(layerSeed);
        const stars: Star[] = [];
        for (let i = 0; i < count; i += 1) stars.push(spawnAcrossField(rng, false));
        return { rng, stars, speed: clamp01(fx.p.warp) * 0.18, t: 0 };
      },
      step(state, dt, t, _rng, io) {
        const target = effectiveSpeed(io.input('speed', fx.p.warp), t, io.stopped, io.sinceStop, calm);
        const rate = io.stopped ? 11 : 7;
        state.speed += (target - state.speed) * Math.min(1, rate * dt);
        state.t = t + dt;
        // Exponential zoom (z *= exp(-v * dt)) gives radial perspective acceleration with uniform star density across the whole view.
        const zoom = Math.exp(-state.speed * spec.speedMul * ZOOM_RATE * dt);
        const windDx = io.wind !== 0 ? (io.wind * 0.035 * dt) / Math.max(1, half) : 0;
        const activeCount = activeStars(io.density);
        while (state.stars.length < activeCount) state.stars.push(spawnAcrossField(state.rng, false));
        for (let i = 0; i < activeCount; i += 1) {
          const s = state.stars[i]!;
          s.z *= zoom;
          s.age += dt;
          if (windDx !== 0) s.ux += windDx * s.z;
          const x = cx + (s.ux / Math.max(0.05, s.z)) * half;
          const y = cy + (s.uy / Math.max(0.05, s.z)) * half;
          if (s.z <= Z_MIN || Math.abs(x) > half * 1.05 || Math.abs(y) > half * 1.05) {
            if (!io.stopped) {
              const fresh = spawnAcrossField(state.rng, true);
              s.ux = fresh.ux; s.uy = fresh.uy; s.z = fresh.z; s.age = 0;
              s.sizeR = fresh.sizeR; s.colR = fresh.colR; s.phase = fresh.phase;
            } else {
              s.z = Math.max(Z_MIN, s.z);
            }
          }
        }
      },
      draw(state, pen: Pen, t, io) {
        // Stars start visible across the view on frame 1 and brighten smoothly as warp engages.
        const openFade = 0.5 + 0.5 * ease.outCubic(clamp01(t / ATTACK));
        let exitScale = 1;
        let exitAlpha = 1;
        if (io.stopped) {
          const e = clamp01(io.sinceStop / RELEASE);
          if (soft) {
            // Soft themes: streaks collapse into crisp dots (0..0.44), hold briefly steadied, then fade cleanly to 0 by 0.88.
            if (e >= 0.88) return;
            exitAlpha = 1 - ease.in(clamp01((e - 0.58) / 0.3));
            exitScale = 1 - 0.45 * ease.in(clamp01((e - 0.64) / 0.24));
          } else {
            // Flat & pixel themes: stay solid while streaks collapse and steady (0..0.52), then shrink cleanly to 0 by 0.72.
            if (e >= 0.72) return;
            exitScale = 1 - ease.in(clamp01((e - 0.52) / 0.2));
            if (exitScale <= 0.04) return;
          }
        }
        const spd = state.speed;
        // Sub-frame interpolation between fixed 1/60 s sim ticks keeps motion smooth at any display rate and across period seams.
        const frac = Math.max(0, Math.min(1 / 50, t - state.t));
        const subZoom = Math.exp(-spd * spec.speedMul * ZOOM_RATE * frac);
        const subWind = io.wind !== 0 ? (io.wind * 0.035 * frac) / Math.max(1, half) : 0;
        // Boost dot size when slow/stopped or in reduced motion so still stars and collapsed dots read clearly at game scale.
        const dotBoost = (1 + (1 - spd) * (soft ? 0.65 : 0.32)) * (calm ? 1.42 : 1);
        const activeCount = Math.min(state.stars.length, activeStars(io.density));
        const edgeStart = 0.85;
        const edgeEnd = 0.975;

        for (let i = 0; i < activeCount; i += 1) {
          const s = state.stars[i]!;
          const zNow = Math.max(Z_MIN * 0.85, s.z * subZoom);
          const uxNow = subWind !== 0 ? s.ux + subWind * zNow : s.ux;
          const dx = (uxNow / zNow) * half;
          const dy = (s.uy / zNow) * half;
          const hx = cx + dx;
          const hy = cy + dy;
          const edge = Math.max(Math.abs(hx), Math.abs(hy)) / half;

          if (edge < edgeEnd) {
            const r = Math.hypot(dx, dy);
            const emerge = ease.smooth(clamp01((r - coreR * 0.65) / Math.max(0.28, coreR * 0.85 + 0.12 * half)));
            const spawnIn = ease.smooth(clamp01((s.age + frac) / RESPAWN_FADE));
            const outerFade = 1 - ease.smooth(clamp01((edge - edgeStart) / (edgeEnd - edgeStart)));
            const depthVis = 0.52 + 0.48 * (1 - (zNow - Z_MIN) / (Z_MAX - Z_MIN));
            const vis = openFade * emerge * spawnIn * outerFade;

            if (vis > 0.02) {
              const twinkle = 1 - (1 - spd) * (0.12 + 0.12 * Math.sin(t * 2.4 + s.phase));
              const baseW = (spec.sizeMin + (spec.sizeMax - spec.sizeMin) * s.sizeR) * scaleSize * dotBoost * (0.72 + 0.46 * depthVis);
              const w = baseW * (soft ? exitScale : Math.min(1, vis * 1.25) * exitScale);

              if (w > 0.006) {
                const radNorm = clamp01(r / half);
                const rawLen = scaleLen * spec.streakMul * spd * (0.3 + 1.4 * radNorm) * (0.55 + 0.5 * (1 - (zNow - Z_MIN) / (Z_MAX - Z_MIN)));
                const maxTail = Math.max(0, r - coreR * 0.65);
                const len = Math.min(rawLen, maxTail, half * 0.55);
                const aspect = 1 + len / Math.max(0.02, w * 2);
                const streaking = aspect > 1.3;
                const rot = r > 1e-4 ? Math.atan2(dy, dx) : 0;
                const nx = r > 1e-4 ? dx / r : 1;
                const ny = r > 1e-4 ? dy / r : 0;
                const halfLen = streaking ? w * (aspect - 1) : 0;
                const mx = hx - nx * halfLen;
                const my = hy - ny * halfLen;

                if (Math.max(Math.abs(mx), Math.abs(my)) < half * 0.975) {
                  const role: Role = s.colR < 0.52 ? spec.roles[0] : s.colR < 0.84 ? spec.roles[1] : spec.roles[2];
                  // The core already shrinks solid marks on release. Keep their opacity in the normal range.
                  const alpha = soft ? Math.min(1, spec.alpha * vis * depthVis * twinkle * exitAlpha) : 1;
                  const sprite = streaking ? 'spark' : (s.sizeR > 0.68 && spec.hasCoreHead ? 'flare' : 'mote');

                  pen.mark({
                    x: mx, y: my, size: w, aspect: streaking ? aspect : 1, rot: streaking ? rot : 0,
                    sprite, color: role, alpha, glow: soft ? spec.glow : 0.08, rand: s.sizeR,
                  });

                  // Bright leading head on foreground stars: hot core accent over the coloured streak body.
                  if (spec.hasCoreHead && s.sizeR > 0.28) {
                    if (soft) {
                      pen.mark({
                        x: hx, y: hy, size: w * 0.78, aspect: streaking ? Math.min(aspect * 0.5, 4.0) : 1, rot: streaking ? rot : 0,
                        sprite: streaking ? 'spark' : 'mote', color: 'core', alpha: alpha * 0.9, glow: 1, rand: s.colR,
                      });
                    } else if (!pixel && !streaking) {
                      pen.mark({
                        x: hx, y: hy, size: w * 0.48, aspect: 1, rot: 0,
                        sprite: 'mote', color: 'core', glow: 0, rand: s.colR,
                      });
                    }
                  }
                }
              }
            }
          }
        }
      },
    });
  };

  addStarLayer(FAR_LAYER, fx.rand.int(0x7fffffff));
  addStarLayer(NEAR_LAYER, fx.rand.int(0x7fffffff));

  // ---- 4b. Radial 3D warp-tunnel streaks streaming from the recessed vanishing point past the viewer.
  const zBack = -half * 0.42;
  const zFront = half * 0.34;
  const tunnelPalette = [['primary', 'core'], ['accent', 'core'], ['secondary', 'primary']] as const;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2 + fx.rand.range(-0.22, 0.22);
    const phase = i / 8 + fx.rand.range(0, 0.08);
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const maxRx = dx > 0.001 ? (half * 0.92 - cx) / dx : dx < -0.001 ? (-half * 0.92 - cx) / dx : half * 0.92;
    const maxRy = dy > 0.001 ? (half * 0.92 - cy) / dy : dy < -0.001 ? (-half * 0.92 - cy) / dy : half * 0.92;
    const maxR = Math.max(coreR + 0.25, Math.min(half * 0.92, maxRx, maxRy));
    const colors = tunnelPalette[i % 3]!;
    const pulse = (u: number): number => {
      const f = (u + phase) % 1;
      return Math.sin(Math.PI * f);
    };
    fx.ribbon({
      name: 'nearStars',
      segments: 8,
      color: [colors[0], colors[1]],
      glow: soft ? 0.9 : 0.14,
      taper: (s: number) => 0.15 + 0.85 * s,
      width: (u: number) => {
        const w = glowWarp();
        return w > 0.05 ? Math.min(0.24, 0.105 * scaleSize) * (0.45 + 0.55 * w) * (0.4 + 0.6 * pulse(u)) : 0;
      },
      alpha: (u: number) => {
        const w = glowWarp();
        if (w <= 0.05) return 0;
        const f = (u + phase) % 1;
        return (soft ? 0.9 : 0.95) * w * Math.sin(Math.PI * f) ** 0.6;
      },
      close: { alpha: keys([0, 1], [0.34, 0]) },
      path: (s: number, u: number) => {
        const f = (u + phase) % 1;
        const headT = ease.in(f);
        const spanT = Math.min(0.52, (0.2 + 0.18 * fx.p.streak) * (0.4 + 0.6 * glowWarp()));
        const tailT = Math.max(0, headT - spanT);
        const k = tailT + (headT - tailT) * s;
        const r = coreR * 0.82 + (maxR - coreR * 0.82) * k;
        const z = zBack + (zFront - zBack) * k;
        return [cx + dx * r, cy + dy * r, z];
      },
    });
  }

  // ---- 5. Dynamic centre light for lit hosts.
  fx.light({
    name: 'light', pos: [cx, cy], color: 'primary',
    // Follow the same breathing cycle as the vanishing point, with a quieter pulse at rest.
    intensity: (u) => (0.25 + 0.9 * glowWarp()) * Math.max(0.2, fx.p.centreGlow)
      * (1 + (calm ? 0.02 : 0.1) * Math.cos(u * 2 * Math.PI)),
    radius: half * 1.4,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- Camera feel & sound.
  const feelScale = Math.min(1, fx.p.warp);
  if (feelScale > 0.1) {
    fx.feel({ zoom: 0.03 * feelScale, shake: 0.045 * feelScale });
  }
  fx.sound('rise', { volume: 0.45, pitch: 0.92 });
  fx.sound('portal', { loop: true, volume: 0.42, pitch: 1.15 });
  fx.sound('whoosh', { when: 'stop', volume: 0.55, pitch: 0.78 });
}

export default defineEffect({
  id: 'cosmic.warp-starfield',
  title: 'Warp speed',
  category: 'cosmic',
  use: 'Space travel at warp speed: place it over the play view and drive handle.set("speed", 0..1) to stretch still stars into radiating streaks, then stop() to drop back into dots.',
  find: {
    en: ['warp speed', 'starfield', 'hyperspace', 'light speed', 'warp stars', 'space travel', 'star streaks', 'ftl jump'],
    zh: ['曲速', '星海', '超空间', '光速跳跃', '星光拖尾', '太空跃迁'],
  },
  events: [],
  timing: 'reactive',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 5.8,
  extentMax: 11.4,
  elemental: true,
  params: {
    stars: { default: 130, min: 25, max: 260, about: 'Number of stars across the field; 25 is sparse deep space, 260 a dense hyperspace jump.' },
    warp: { default: 0.85, min: 0, max: 1, about: 'Default warp speed from 0 (still twinkling dots) to 1 (full radiating streaks, tunnel tint and glowing centre). Live handle.set("speed", v) overrides it.' },
    streak: { default: 1, min: 0.25, max: 2.2, about: 'Length of the stretched star lines at warp speed: 0.25 short dashes, 2.2 long hyperspace needles.' },
    starSize: { default: 1, min: 0.5, max: 2, about: 'Width of the stars and streaks, as a multiple of the usual thickness.' },
    span: { default: 11, min: 5, max: 22, about: 'Width and height of the starfield in units; 11 frames a focused view, 22 fills a whole 16:9 game screen.' },
    centerX: { default: 0, min: -0.55, max: 0.55, about: 'Horizontal vanishing point as a share of the field half-width: negative shifts left, positive shifts right.' },
    centerY: { default: 0, min: -0.55, max: 0.55, about: 'Vertical vanishing point as a share of the field half-height: negative shifts down, positive shifts up.' },
    tint: { default: 0.75, min: 0, max: 1.5, about: 'Strength of the faint hyperspace tunnel tint gathering at the edges near full speed; 0 leaves the edges clear.' },
    centreGlow: { default: 1, min: 0, max: 2, about: 'Size and brightness of the soft glow at the vanishing point; 0 leaves the centre dark.' },
    clearCore: { default: 0.14, min: 0.04, max: 0.36, about: 'Radius of the calm aperture around the vanishing point where stars emerge, as a share of the field half-size.' },
  },
  variants: {
    hyperspace: {
      about: 'A full-throttle cyan-blue jump: dense long needles, a vivid tunnel tint and a bright vanishing point.',
      colors: ['#4fd8ff', '#1b4bff', '#d8f6ff'], glow: 1.3,
      params: { stars: 220, warp: 1, streak: 1.85, tint: 1.35, centreGlow: 1.6 },
    },
    cruise: {
      about: 'Gentle sub-light drift: sparse short star dashes with no edge tunnel tint and a dim centre.',
      speed: 0.7, params: { stars: 78, warp: 0.28, starSize: 1.35, streak: 0.65, tint: 0, centreGlow: 0.4 },
      parts: { tunnel: { off: true } },
    },
    stillField: {
      about: 'A quiet starfield at rest: twinkling star dots across deep space with no streaks or warp glow.',
      params: { stars: 155, warp: 0, starSize: 1.2, tint: 0, centreGlow: 0 },
      parts: { tunnel: { off: true }, centre: { off: true } },
    },
    nebula: {
      about: 'A magenta-violet rift jump: heavy edge tint, bold streaks and an off-centre vanishing point.',
      colors: ['#ff4fd8', '#6818d8', '#ffd6ff'],
      params: { stars: 150, warp: 0.95, streak: 1.4, starSize: 1.35, tint: 1.4, centerX: 0.25, centerY: 0.15 },
    },
    retro: {
      about: 'Classic arcade warp: chunky star lines across a wide field with no tunnel tint.',
      colors: ['#ffffff', '#7ab8ff', '#ffe26a'],
      params: { stars: 95, warp: 0.8, streak: 1.15, starSize: 1.5, span: 18, tint: 0, clearCore: 0.08 },
      parts: { tunnel: { off: true } },
    },
  },
  source: 'bullet-hell/warp-stripes',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
