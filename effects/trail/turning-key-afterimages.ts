import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { burst } from '../../shapes/basic.ts';
import { lockPlate, turningKey } from '../../shapes/turning-key.ts';

type Controls = 'copies' | 'size' | 'bow' | 'teeth' | 'turn' | 'turnTime' | 'linger' | 'sweep' | 'sparks';

const DURATION = 1.9;
const PIVOT = 0.92; // local x where the key is pinned in the lock
const BOW_X = -0.58; // local x of the bow ring centre
const ARM = PIVOT - BOW_X; // pin to bow centre, in key half-sizes

const clamp = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
// Time fraction at which the eased stroke reaches s: the inverse of ease.smooth.
const expose = (s: number): number => 0.5 - Math.sin(Math.asin(Math.max(-1, Math.min(1, 1 - 2 * clamp01(s)))) / 3);

function turnKey(fx: Fx, calm: boolean): void {
  const { copies, size, bow, teeth, turn, turnTime, linger, sweep, sparks } = fx.p as Record<Controls, number>;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const sp = size * k;
  const n = calm ? 3 : Math.max(1, Math.round(copies));
  const turnNow = turn * (calm ? 0.62 : 1);
  const a0 = 0.62 + fx.rand.range(-0.11, 0.11);
  const progress = (t: number): number =>
    calm ? 0.52 + 0.48 * ease.smooth(clamp(t / turnTime)) : ease.smooth(clamp(t / turnTime));
  const angleAt = (f: number): number => a0 - turnNow * f;
  // Place the layer so its pin (local x = PIVOT) sits on the effect origin for any layer half-size.
  const place = (rot: number, half: number): [number, number] => [
    -PIVOT * half * Math.cos(rot), -PIVOT * half * Math.sin(rot),
  ];
  const release = (t: number): number => ease.smooth(clamp((DURATION - t) / 0.38));
  const enter = (t: number): number => ease.outCubic(clamp(t / 0.1));

  // 1. The lock plate the key turns in, its keyhole brightening as the turn completes.
  const plateSize = sp * 0.6;
  const plateLit = (t: number): number =>
    0.3 + 0.7 * progress(t) + 0.45 * Math.sin(Math.PI * clamp((t - turnTime) / 0.36));
  fx.shape(lockPlate, {
    name: 'lock', dur: DURATION, pos: [0, 0],
    size: u => plateSize * enter(u * DURATION) * (flat ? release(u * DURATION) : 0.9 + 0.1 * release(u * DURATION)),
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: flat ? 1 : (u => Math.pow(release(u * DURATION), 1.15)),
    p: { lit: u => plateLit(u * DURATION) }, glow: 0.14,
  });

  // 2. A glowing smear arc swept by the bow along the turn.
  const arcEnvelope = (u: number): number => {
    const t = u * DURATION;
    return ease.smooth(clamp(t / 0.14)) * ease.smooth(clamp((DURATION - 0.05 - t) / 0.5));
  };
  const sweepPath = (radius: number, span: number) => (s: number, u: number): [number, number] => {
    const head = progress(u * DURATION);
    const tail = Math.max(0, head - span);
    const rot = angleAt(tail + (head - tail) * s);
    const r = radius * sp;
    return [-r * Math.cos(rot), -r * Math.sin(rot)];
  };
  fx.ribbon({
    name: 'sweep', dur: DURATION, segments: 30, head: 1, tail: 0,
    path: sweepPath(ARM, 0.62),
    width: u => sweep * k * arcEnvelope(u),
    alpha: u => ease.smooth(clamp((DURATION - 0.05 - u * DURATION) / 0.5)),
    taper: s => Math.pow(Math.sin(Math.PI * s), 0.55),
    color: ['primary', 'accent', 'core'], glow: 0.42,
  });
  // 3. Fading copies of the bow and teeth at earlier angles of the turn.
  for (let i = 0; i < n; i++) {
    const f = calm ? (i + 0.6) / (n + 0.4) * 0.82 : i / n;
    const rot = angleAt(f);
    const at = calm ? 0 : turnTime * expose(f);
    const life = Math.min(linger, DURATION - at);
    const shrink = (u: number): number => (flat ? 1 - Math.pow(u, 1.55) : 1 - 0.07 * u);
    const half = (u: number): number => sp * shrink(u);
    fx.shape(turningKey, {
      name: 'echoes', at, dur: life, rot, pos: u => place(rot, half(u)), size: u => half(u),
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: flat ? 1 : (u => 0.86 * ease.smooth(clamp(u * 12)) * Math.pow(1 - u, 1.18)),
      p: { bow, cut: teeth, bulk: 1, echo: 1, sheen: 0.75 }, glow: 0.2,
    });
  }

  // 4. The live key, turning about the pin, with a solid beveled edge that shows its thickness.
  const keyHalf = (u: number): number => {
    const t = u * DURATION;
    const end = release(t);
    return sp * enter(t) * (flat ? end : 0.88 + 0.12 * end);
  };
  const keyRot = (u: number): number => angleAt(progress(u * DURATION));
  fx.shape(turningKey, {
    name: 'key', dur: DURATION, rot: keyRot, pos: u => place(keyRot(u), keyHalf(u)), size: keyHalf,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat ? 1 : (u => Math.pow(release(u * DURATION), 1.15)),
    p: { bow, cut: teeth, bulk: 1, echo: 0, sheen: 1 }, glow: 0.16,
  });

  // 5. The unlock click: a bright starburst at the keyhole as the turn ends.
  const flashSize = (0.36 + 0.26 * size) * sp * (calm ? 0.7 : 1);
  const flashAt = Math.max(0, turnTime - 0.05);
  fx.shape(burst, {
    name: 'flash', at: flashAt, dur: 0.3,
    size: u => flashSize * (flat
      ? Math.sin(Math.PI * clamp(u))
      : (0.35 + 0.65 * ease.outCubic(clamp(u * 2.2))) * (1 - 0.3 * u)),
    color: 'core', color2: 'accent', glow: 0.8,
    alpha: flat ? 1 : (u => Math.pow(clamp(1 - u), 1.5) * ease.smooth(clamp(u * 14))),
    p: { radius: 0.86, spikes: 8, sharp: 1.5, inner: 0.18, jitter: 0.5 },
  });

  // 6. Sparks and drifting glints flung out in 3D from the keyhole as the key turns.
  const count = Math.max(4, Math.round(sparks * fx.intensity * (calm ? 0.45 : 1)));
  fx.field({
    name: 'sparks', sprite: 'spark', at: 0, emit: calm ? turnTime * 0.6 : turnTime, count,
    life: [0.34, 0.7],
    from3d: { shape: 'sphere', r: 0.1 * sp }, from: { shape: 'disc', r: 0.1 * sp },
    speed: [1.4 * sp, 2.9 * sp], gravity: 1.4, gravityZ: 0.28, drag: 2.2, dragZ: 1.8,
    size: [0.055 * sp, 0.105 * sp], sizeOver: u => 1 - 0.55 * u, aspect: [1.8, 2.7], rot: 'velocity',
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: u => Math.pow(clamp(1 - u), 1.1), glow: 0.9,
  });
  fx.field({
    name: 'sparks', sprite: 'mote', at: 0, emit: calm ? turnTime * 0.5 : turnTime * 0.9,
    count: Math.max(3, Math.round(sparks * 0.55 * fx.intensity * (calm ? 0.45 : 1))),
    life: [0.45, 0.82],
    from3d: { shape: 'sphere', r: 0.17 * sp }, from: { shape: 'disc', r: 0.17 * sp },
    speed: [0.7 * sp, 1.7 * sp], gravity: 0.45, gravityZ: -0.22, drag: 1.6, dragZ: 1.4,
    size: [0.06 * sp, 0.115 * sp], sizeOver: u => 1 - 0.45 * u,
    color: ['accent', 'core', 'primary'],
    alphaOver: u => Math.pow(clamp(1 - u), 1.25), glow: 0.85,
  });

  if (!calm) fx.feel({ at: turnTime, shake: 0.07 });
  fx.sound('whoosh', { at: 0.03, volume: 0.42, pitch: 0.94 });
  fx.sound('click', { at: turnTime, volume: 0.5, pitch: 1.05 });
  fx.sound('sparkle', { at: turnTime + 0.05, volume: 0.3, pitch: 1.2 });
}

export default defineEffect({
  id: 'trail.turning-key-afterimages',
  title: 'Turning key afterimages',
  category: 'trail',
  use: 'Place at a keyhole as a key twists around its pin, leaving fading copies of its bow and teeth behind the turn.',
  find: {
    en: ['turning key leaves fading afterimages', 'key turning ghost copies', 'rotating skeleton key afterimage', 'keyhole turn trail', 'unlocking key echoes'],
    zh: ['转动的钥匙残影', '钥匙旋转渐隐残像', '开锁钥匙幻影', '钥匙转动拖影'],
  },
  events: ['pickup.key', 'chest.open'],
  timing: 'once', duration: DURATION, extent: 1.98, extentMax: 2.62,
  kind: 'echo', objects: ['key', 'lock'], elemental: true,
  params: {
    copies: { default: 5, min: 3, max: 7, about: 'Number of fading copies of the bow and teeth along the turn.' },
    size: { default: 1.05, min: 0.78, max: 1.35, about: 'Half-size of the key, its echoes and the lock plate.' },
    bow: { default: 0.3, min: 0.24, max: 0.38, about: 'Outer radius of the bow ring in key units.' },
    teeth: { default: 0.28, min: 0.16, max: 0.42, about: 'Depth of the bit teeth below the shaft in key units.' },
    turn: { default: 2.6, min: 1.4, max: 3.5, about: 'Angle the key sweeps around its pin in radians.' },
    turnTime: { default: 0.7, min: 0.42, max: 0.95, about: 'Seconds the key takes to complete its turn.' },
    linger: { default: 0.75, min: 0.4, max: 0.9, about: 'Seconds a fading copy persists after the key moves on.' },
    sweep: { default: 0.44, min: 0.2, max: 0.95, about: 'Width of the glowing turn smear in effect units.' },
    sparks: { default: 30, min: 8, max: 48, about: 'Number of sparks and drifting glints thrown from the keyhole.' },
  },
  variants: {
    heavyUnlock: {
      about: 'A large amber master key strains through a wide turn with seven heavy echoes and a thick smear.',
      colors: ['#ffb02e', '#b44a1d', '#fff1b0'], speed: 0.86,
      params: { size: 1.28, bow: 0.36, teeth: 0.36, turn: 3.3, turnTime: 0.92, linger: 0.88, copies: 7, sweep: 0.64, sparks: 44 },
    },
    quickPick: {
      about: 'A small quick blue key snaps around in a short turn, leaving three tight echoes and a few sparks.',
      colors: ['#3fd0ff', '#2a55c9', '#b6fff0'], speed: 1.32,
      params: { size: 0.86, turn: 1.9, turnTime: 0.44, linger: 0.42, copies: 3, sweep: 0.28, sparks: 12 },
    },
    spectral: {
      about: 'A violet ghost key turns with no lock plate in view, trailing long bright bows and teeth in the air.',
      colors: ['#c07bff', '#5f39d6', '#ffe0ff'], speed: 0.82, parts: { lock: { off: true } },
      params: { size: 1.12, bow: 0.34, turn: 2.9, turnTime: 0.82, linger: 0.88, copies: 6, sweep: 0.66, sparks: 30 },
    },
  },
  build: fx => turnKey(fx, false),
  reduced: fx => turnKey(fx, true),
});
