import { clamp01, defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { strikerBell, strikerPuck, strikerPost } from '../../shapes/high-striker-tremble.ts';

// A high striker tower's sliding weight launched up the marked pole: the puck climbs past the lower marks,
// stalls and shudders at mid-height below the bell, then drops back to the base without ringing it.
const D = 2.5;
const FLAT = Math.sqrt(3) / 2; // how a flat 2D host projects the height of a ground mesh
const APEX_T = D * 0.4; // seconds the puck takes to reach its stall
const COL_R = 0.22; // the column mesh's radius per unit of its height

export default defineEffect({
  id: 'ambient.high-striker-tremble',
  title: 'High striker tremble',
  category: 'ambient',
  use: 'Play at the foot of a fairground strength-test tower when the sliding puck climbs the marked pole, shudders halfway up and falls back short of the bell.',
  find: {
    en: ['high striker puck tremble', 'fairground strength test', 'hammer tower puck stalls halfway', 'marked tower weight shudder', 'missed the bell'],
    zh: ['游乐场大力锤', '半程颤抖的滑锤', '敲钟塔半路颤抖', '力量测试塔滑砣', '没敲到钟的重锤'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: D,
  extent: 2.45,
  extentMax: 3.25,
  center: [0.55, 1.15],
  kind: 'pathpulse',
  objects: ['tower'],
  params: {
    height: { default: 2.6, min: 2.15, max: 3.15, about: 'Height of the tower up to the bell.' },
    reach: { default: 0.55, min: 0.42, max: 0.68, about: 'Fraction of the tower height the puck reaches before it stalls.' },
    weight: { default: 0.34, min: 0.26, max: 0.44, about: 'Size of the sliding puck.' },
    tremble: { default: 0.09, min: 0.03, max: 0.14, about: 'Sideways shudder of the stalled puck.' },
    rattle: { default: 9, min: 5, max: 14, about: 'Wobbles per second while the puck shudders.' },
    bulge: { default: 0.45, min: 0, max: 1, about: 'Swell of the puck while it hangs; 0 keeps it steady.' },
    marks: { default: 9, min: 5, max: 13, about: 'Tick marks on the tower scale.' },
    sparks: { default: 24, min: 8, max: 40, about: 'Sparks flung from the stalled puck.' },
  },
  variants: {
    strongman: {
      about: 'A tall brass tower where a heavy puck climbs near the bell before it stalls.',
      colors: ['#ffb42e', '#7a4a17', '#fff0b0', '#fff7e6'],
      params: { height: 3.0, reach: 0.66, weight: 0.42, tremble: 0.12, rattle: 11, bulge: 0.8, sparks: 34, marks: 12 },
    },
    weakling: {
      about: 'A short blue steel tower where a light puck stalls low and shudders weakly.',
      colors: ['#58c8ff', '#24427a', '#d6f2ff', '#f4fbff'],
      params: { height: 2.2, reach: 0.43, weight: 0.27, tremble: 0.03, rattle: 6, bulge: 0.12, sparks: 8, marks: 6 },
    },
    frenzy: {
      about: 'A hot-pink shake that rattles hard and throws a dense spray of sparks.',
      colors: ['#ff3d8a', '#7a1440', '#ffd166', '#fff4e0'],
      params: { rattle: 14, tremble: 0.14, bulge: 1, sparks: 40, reach: 0.6 },
    },
  },
  build(fx) {
    const { height, reach, weight, tremble, rattle, bulge, marks, sparks } = fx.p;
    const H = height;
    const R = COL_R * H;
    const bellR = 0.25 * H;
    const lipR = 0.29 * H;
    const bandR = 0.29 * H;
    const finH = 0.11 * H;
    const calm = fx.reduced === true;
    const I = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const phase2 = fx.rand.range(0, TAU);

    // The whole play runs on effect seconds t = u * D so a part's speed or delay styling keeps the parts together.
    const T = APEX_T;
    const land = 2 * T;
    const oz = 0.9 * weight; // the chunk's foot rests on the floor at launch
    const apex = reach * H;
    const rise = Math.max(0.24, apex - oz);
    const V = (2 * rise) / T; // launch lift, units/s
    const G = (2 * rise) / (T * T); // gravity, units/s^2
    const puckX = R + 0.42 * weight; // the puck rides on the right side of the post
    const zFront = R + 0.05;

    // Grow in from the floor and retract at the end so a one-shot leaves nothing behind.
    const openT = (t: number): number =>
      ease.outCubic(clamp01(t / 0.18)) * (1 - ease.inOut(clamp01((t - (D - 0.26)) / 0.22)));
    // The shudder envelope around the stall at t = T.
    const shake = (t: number): number =>
      ease.smooth(clamp01((t - (T - 0.56)) / 0.34)) * (1 - ease.smooth(clamp01((t - (T + 0.18)) / 0.34))) *
      (calm ? 0.22 : 1);
    const yAt = (t: number): number => oz + V * t - 0.5 * G * t * t;
    const rate = calm ? rattle * 0.4 : rattle;
    const wobbleR = (t: number): number => tremble * shake(t) * (0.62 + 0.38 * Math.sin(TAU * 1.73 * rate * t + phase));
    const wobbleA = (t: number): number => TAU * 0.58 * rate * t + phase;
    const tiltAt = (t: number): number => 0.3 * shake(t) * Math.sin(TAU * 0.93 * rate * t + 0.6 + phase2);
    const swellAt = (t: number): number => 1 + bulge * 0.55 * shake(t) * (0.5 + 0.5 * Math.sin(TAU * 2.3 * rate * t + phase2));
    const puckOpen = (t: number): number =>
      ease.outCubic(clamp01(t / 0.12)) * (1 - ease.inOut(clamp01((t - (land - 0.075)) / 0.065)));
    const puckSize = (t: number): number => weight * puckOpen(t) * swellAt(t);
    const landAt = land - 0.02;

    // ---- Ground contact: the tower's foot collar and the small launch and landing rings ----
    fx.shape(disc, {
      name: 'tower', space: 'ground', pos: [0, 0],
      size: u => R * 1.55 * openT(u * D),
      color: 'secondary', color2: 'primary', glow: 0.12,
      p: { radius: 0.86, hole: -0.12, bloom: 0.35 },
    });
    fx.shape(ring, {
      name: 'tower', space: 'ground', pos: [0, 0],
      size: u => R * 2.1 * openT(u * D),
      color: 'primary', color2: 'accent', glow: 0.25,
      p: { radius: 0.74, width: 0.14, bloom: 0.45 },
    });
    fx.shape(ring, {
      name: 'ring', space: 'ground', pos: [puckX, 0],
      size: u => {
        const t = u * D;
        if (t < 0 || t > 0.4) return 0;
        return 0.18 + 0.58 * ease.outCubic(clamp01(t / 0.36));
      },
      color: 'primary', color2: 'accent', glow: 0.4,
      alpha: u => 1 - clamp01((u * D) / 0.4),
      p: { radius: 0.7, width: 0.2, bloom: 0.4 },
    });
    fx.shape(ring, {
      name: 'ring', space: 'ground', pos: [puckX, 0],
      size: u => {
        const t = u * D;
        if (t < land) return 0;
        return 0.3 + 0.65 * ease.outCubic(clamp01((t - land) / 0.42));
      },
      color: 'accent', color2: 'core', glow: 0.5,
      alpha: u => 1 - clamp01((u * D - land) / 0.42),
      p: { radius: 0.7, width: u => 0.24 - 0.18 * clamp01((u * D - land) / 0.42), bloom: 0.5 },
    });

    // ---- The tower: solid post, bell dome, bell lip and crown finial (all on the floor mesh) ----
    fx.mesh({
      name: 'tower', geometry: 'column', pos: [0, 0, 0], variation: 0, alpha: 1,
      size: u => H * openT(u * D),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.62, emissive: 0.14,
      fallback: {
        shape: strikerPost,
        spec: {
          pos: u => [0, FLAT * 0.5 * H * openT(u * D)] as const,
          size: [u => R * openT(u * D), u => FLAT * 0.5 * H * openT(u * D)] as const,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
          p: { marks },
        },
      },
    });
    fx.mesh({
      name: 'tower', geometry: 'dome', pos: [0, 0, H], variation: 0, alpha: 1,
      size: u => bellR * openT(u * D),
      color: 'gold', color2: 'secondary', color3: 'core', rim: 0.75, emissive: 0.3,
      fallback: {
        shape: strikerBell,
        spec: {
          pos: u => [0, FLAT * (H + 0.5 * bellR * openT(u * D))] as const,
          size: [u => bellR * openT(u * D), u => FLAT * 0.5 * bellR * openT(u * D)] as const,
          color: 'gold', color2: 'secondary', color3: 'core', glow: 0.3,
          p: { flare: 1 },
        },
      },
    });
    fx.mesh({
      name: 'tower', geometry: 'ring3', pos: [0, 0, H + 0.05 * H], variation: 0, alpha: 1,
      size: u => lipR * openT(u * D),
      color: 'accent', color2: 'accent', color3: 'core', rim: 0.7, emissive: 0.32,
      fallback: {
        shape: ring,
        spec: {
          pos: [0, FLAT * (H + 0.05 * H)] as const,
          size: [u => lipR * openT(u * D), u => FLAT * 0.42 * lipR * openT(u * D)] as const,
          color: 'accent', color2: 'core', glow: 0.3,
          p: { radius: 0.78, width: 0.24, bloom: 0.4 },
        },
      },
    });
    fx.mesh({
      name: 'tower', geometry: 'spikes', pos: [0, 0, H + bellR * 0.94], variation: 0, alpha: 1,
      size: u => finH * openT(u * D),
      color: 'gold', color2: 'secondary', color3: 'core', rim: 0.8, emissive: 0.35,
      fallback: 'none',
    });
    // The halfway marker collar: a bright band round the post where the puck stalls and shudders.
    fx.mesh({
      name: 'tower', geometry: 'ring3', pos: [0, 0, 0.5 * H], variation: 0, alpha: 1,
      size: u => bandR * openT(u * D),
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.75, emissive: 0.38,
      fallback: {
        shape: ring,
        spec: {
          pos: [0, FLAT * 0.5 * H] as const,
          size: [u => bandR * openT(u * D), u => FLAT * 0.42 * bandR * openT(u * D)] as const,
          color: 'accent', color2: 'core', glow: 0.4,
          p: { radius: 0.8, width: 0.26, bloom: 0.45 },
        },
      },
    });

    // ---- The marked scale: tick bars riding proud of the post's front face ----
    fx.sim({
      name: 'tower',
      init: () => null,
      step() {},
      draw(_state, pen, t) {
        const k = openT(t);
        if (k <= 0.02) return;
        const n = Math.max(2, Math.round(marks));
        const air = t > 0 && t < land ? 1 : 0;
        const yPuck = yAt(t) / H;
        const sh = shake(t);
        for (let i = 0; i < n; i += 1) {
          const f = 0.16 + 0.72 * (i / (n - 1));
          const near = air * Math.max(0, 1 - Math.abs(f - yPuck) / 0.17);
          const pulse = 1 + 0.55 * near * (0.6 + 0.4 * Math.sin(TAU * 1.73 * rate * t + f * 9));
          const zone: Role = f > 0.78 ? 'gold' : 'accent';
          const wide = f > 0.78 ? 1.25 : 1;
          const jig = 0.016 * sh * Math.sin(TAU * 0.9 * rate * t + f * 17 + phase);
          pen.mark({
            x: jig, y: FLAT * f * H, z: zFront, sprite: 'square',
            size: 0.068 * k * pulse * wide * I, aspect: f > 0.78 ? 3.6 : 3.2,
            rot: 0, color: zone, glow: 0.75, alpha: 1,
          });
        }
      },
    });

    // ---- The puck: a solid faceted weight riding the right side of the post ----
    fx.mesh({
      name: 'puck', geometry: 'chunks', pos: [puckX, 0, oz], variation: 0, alpha: 1,
      size: u => puckSize(u * D),
      lift: V, gravity: G, drag: 0, speed: 0, spin: 0.6,
      radius: u => wobbleR(u * D),
      rot: u => wobbleA(u * D),
      tilt: u => tiltAt(u * D),
      color: 'core', color2: 'accent', color3: 'primary', rim: 0.72, emissive: 0.42,
      fallback: {
        shape: strikerPuck,
        spec: {
          pos: u => [
            puckX + Math.cos(wobbleA(u * D)) * wobbleR(u * D),
            FLAT * yAt(u * D),
          ] as const,
          size: [u => 0.95 * puckSize(u * D), u => 0.95 * puckSize(u * D)] as const,
          color: 'core', color2: 'accent', color3: 'primary', glow: 0.5,
          p: { groove: 0.56 },
        },
      },
    });

    // ---- Dust kicked up at the launch and when the puck lands back on the base ----
    fx.sprites({
      name: 'dust', sprite: 'puff', count: Math.max(2, Math.round(4 + sparks * 0.1)) * fx.intensity,
      at: 0.04, life: [0.2, 0.38],
      from: { shape: 'disc', r: 0.14, at: [puckX, 0.08] },
      flight: { from3d: { shape: 'sphere', at: [puckX, 0.1, 0], r: 0.14 } },
      speed: [0.4, 1.1], drag: 2.8, gravity: -0.3,
      size: [0.09, 0.16], sizeOver: fall(0.2), alphaOver: fade(0.1, 0.45),
      color: ['accent', 'secondary', 'primary'], glow: 0.16,
    });
    fx.sprites({
      name: 'dust', sprite: 'puff', count: Math.max(3, Math.round(4 + sparks * 0.2)) * fx.intensity,
      at: landAt, life: [0.24, 0.44],
      from: { shape: 'disc', r: 0.2, at: [puckX, 0.08] },
      flight: { from3d: { shape: 'sphere', at: [puckX, 0.1, 0], r: 0.18 } },
      speed: [0.7, 1.8], drag: 2.2, gravity: -0.35,
      size: [0.09, 0.17], sizeOver: fall(0.2), alphaOver: fade(0.1, 0.45),
      color: ['accent', 'secondary', 'primary'], glow: 0.16,
    });

    // ---- Sparks flung off the stuck puck while it shudders ----
    fx.sprites({
      name: 'sparks', sprite: 'spark', count: Math.max(2, Math.round(sparks * fx.intensity)),
      at: 0.48, emit: 0.95, life: [0.24, 0.56],
      from: { shape: 'disc', r: 0.16, at: [puckX, FLAT * apex] },
      flight: { from3d: { shape: 'sphere', at: [puckX, apex, 0], r: 0.17 } },
      speed: [0.8, 2.7], gravity: 3.4, drag: 0.7,
      size: [0.08, 0.145], aspect: [1.5, 2.8],
      sizeOver: fall(0.3), alphaOver: fade(0.08, 0.42),
      color: ['core', 'accent', 'primary'], glow: 0.9,
    });

    // ---- Sound and a small thump at the landing ----
    fx.sound('rise', { at: 0.02, volume: 0.45 });
    fx.sound('click', { at: 0.5, volume: 0.3 });
    fx.sound('tick', { at: 0.78, volume: 0.3, pitch: 1.08 });
    fx.sound('tick', { at: 1.08, volume: 0.32, pitch: 1.18 });
    fx.sound('tick', { at: 1.34, volume: 0.26, pitch: 1.1 });
    fx.sound('pop', { at: landAt, volume: 0.4, pitch: 0.85 });
    fx.feel({ at: landAt, shake: 0.1 });
  },
});
