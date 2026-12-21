import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { seawallBreach } from '../../shapes/seawall-breach.ts';

type Param = 'breach' | 'chunks' | 'chunkSize' | 'blast' | 'spray' | 'gush' | 'dust' | 'grit';

const DURATION = 1.6;
const WALL_W = 2.6;
const WALL_H = 1.48;
/** Seconds after impact at which the breach finishes opening and the masonry lets go. */
const BURST = 0.085;

/** Shared builder: `calm` is the reduced-motion take with softer throws and no camera shake. */
function strike(fx: Fx<Param>, calm: boolean): void {
  const P = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const force = calm ? 0.6 : 1;
  const blast = P.blast * force;
  const breachR = P.breach;
  const spreadK = breachR / 0.32;
  const dustTinted = fx.recoloured('dust');

  // 1. Seawall object: the coursed face cracks from the hit, opens a ragged breach, then breaks apart completely.
  const wallDur = 0.9;
  const openAt = BURST / wallDur;
  fx.shape(seawallBreach, {
    name: 'seawall',
    dur: wallDur,
    size: [WALL_W, WALL_H],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.1 : 0.03,
    p: {
      breach: u => breachR * keys([0, 0.08], [openAt * 0.75, 0.86], [openAt, 1.06], [1, 1.16])(u),
      crack: keys([0, 0.3], [openAt * 0.66, 0.85], [openAt, 1], [1, 1]),
      shatter: keys([0, 0], [openAt, 0.02], [openAt + 0.1, 0.22], [0.72, 1], [1, 1]),
      heat: keys([0, 0.65], [openAt, 1], [0.42, 0.5], [0.72, 0.06], [1, 0]),
      rows: 4,
    },
  });

  // 2. Back dust: a rolling billow pushes out through the breach behind the flying masonry.
  const billowGrow = (u: number): number => ease.outCubic(Math.min(1, Math.max(0, u / 0.55)));
  const billowOut = (u: number): number => 1 - ease.in(Math.min(1, Math.max(0, (u - 0.68) / 0.32)));
  const billowW = (u: number): number => (0.7 + 0.9 * billowGrow(u) + 0.25 * P.blast) * billowOut(u) * k;
  const billowH = (u: number): number => (0.5 + 0.58 * billowGrow(u)) * billowOut(u) * k;
  if (P.dust > 0) {
    fx.shape(billow, {
      name: 'dust',
      at: BURST - 0.02,
      dur: 1.35,
      pos: u => [0, 0.1 + 0.32 * ease.out(u)],
      size: [billowW, billowH],
      color: dustTinted ? 'accent' : 'light',
      color2: dustTinted ? 'primary' : 'dark',
      color3: dustTinted ? 'secondary' : 'dark',
      glow: soft ? 0.1 : 0.02,
      p: {
        age: keys([0, 0.02], [0.5, 0.32], [1, 1]),
        light: 1.57,
        relief: 1,
      },
    });
  }

  // 3. Shell impact: a hot starburst and an expanding pressure ring across the wall face.
  const flashSize = (0.95 + 0.35 * P.blast) * (0.7 + 0.55 * spreadK) * k;
  fx.shape(burst, {
    name: 'blast',
    at: 0,
    dur: 0.18,
    pos: [0, 0.02],
    size: flashSize,
    rot: fx.rand.range(-0.32, 0.32),
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    alpha: keys([0, 1], [0.4, 0.9], [1, 0]),
    glow: soft ? 0.85 : 0.1,
    p: {
      radius: ramp(0.35, 0.95, ease.outCubic),
      spikes: 9,
      sharp: 1.7,
      inner: 0.22,
      jitter: 0.52,
    },
  });
  const ringScale = (0.72 + 0.48 * P.blast) * k;
  fx.shape(ring, {
    name: 'blast',
    at: 0.012,
    dur: 0.46,
    pos: [0, 0.02],
    size: [2.05 * ringScale, 1.45 * ringScale],
    color: 'accent',
    color2: 'core',
    alpha: keys([0, 1], [0.45, 0.8], [1, 0]),
    glow: soft ? 0.65 : 0.08,
    p: {
      radius: ramp(0.12, 0.94, ease.outCubic),
      width: ramp(0.17, 0.004, ease.outCubic),
      bloom: soft ? 0.9 : 0,
    },
  });
  fx.light({
    name: 'blast',
    at: 0,
    dur: 0.42,
    pos: [0, 0.04],
    color: 'accent',
    intensity: keys([0, 0.5], [0.14, 1.5], [1, 0]),
    radius: 5.2,
  });

  // 4. Dust puffs billow out of the break behind the masonry and settle out.
  if (P.dust > 0) {
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      at: BURST + 0.01,
      emit: 0.18,
      count: Math.max(2, Math.round(P.dust * n)),
      from: { shape: 'box', w: 1.9 * k, h: 1.2 * k, at: [0, 0.12] },
      speed: [0.5 * blast, 1.7 * blast],
      drag: 2.1,
      gravity: -0.22 * force,
      life: [0.55, 1.15],
      size: [0.2 * k, 0.42 * k],
      sizeOver: keys([0, 0.45], [0.18, 1.0], [0.7, 1.12], [1, 0.2]),
      alphaOver: fade(0.04, 0.42),
      rot: [0, TAU],
      spin: [-0.9, 0.9],
      wobble: { amp: 0.05, freq: 1.1 },
      color: dustTinted ? ['accent', 'primary', 'secondary'] : ['light', 'core', 'core'],
      glow: soft ? 0.12 : 0.02,
    });
  }

  // 5. Masonry chunks: heavy faceted concrete blocks blasted off the face and tumbling down.
  const chunkK = P.chunkSize * k;
  fx.mesh({
    name: 'masonry',
    geometry: 'chunks',
    at: BURST,
    dur: 0.9,
    count: Math.max(2, Math.round(P.chunks * n)),
    radius: 0.7 * k,
    speed: 2.3 * blast,
    lift: 2.8 * blast,
    gravity: 9 * force,
    drag: 0.65,
    spin: 5.2 * force,
    variation: 0.42,
    size: u => chunkK * (1.05 - 0.16 * u),
    erode: keys([0, 0], [0.45, 0.06], [0.8, 0.75], [1, 1]),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.28,
    emissive: soft ? 0.03 : 0.01,
    fallback: 'none',
  });

  // 6. Biting concrete grit and small shards flung out from the whole breach area.
  fx.sprites({
    name: 'grit',
    sprite: 'shard',
    at: BURST,
    emit: 0.09,
    count: Math.max(2, Math.round(P.grit * n)),
    from: { shape: 'box', w: 2.4 * breachR, h: 1.8 * breachR, at: [0, 0.06] },
    speed: [1.2 * blast, 2.8 * blast],
    drag: 1.25,
    gravity: 7.5 * force,
    life: [0.26, 0.55],
    size: [0.06 * k, 0.14 * k],
    aspect: [1.2, 2.3],
    rot: [0, TAU],
    spin: [-7, 7],
    sizeOver: keys([0, 0.45], [0.1, 1], [1, 0.25]),
    alphaOver: fade(0.02, 0.4),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.32 : 0.05,
  });

  // 7. Sea water bursts through the breach: streaming gouts, fast droplets and fine salt mist.
  if (P.spray > 0) {
    const gush = P.gush * force * k;
    const jetR = 0.3 * spreadK * k;
    const streamW = (0.36 + 0.12 * P.gush) * gush;
    for (let i = 0; i < 3; i += 1) {
      const fan = (i - 1) * 0.46;
      const len = (0.95 + 0.35 * P.blast) * gush * (0.85 + 0.18 * i);
      const lean = fx.rand.range(-0.07, 0.07);
      fx.ribbon({
        name: 'water',
        material: 'water',
        at: BURST + 0.01 + i * 0.015,
        dur: 0.72,
        path: (s, u) => {
          const d = s * len * (0.35 + 0.65 * ease.out(u));
          const turn = fan + Math.sin(s * 3.4 + u * 4.0 + i * 2.1) * 0.16 * s;
          return [Math.sin(turn) * d + lean * s, -Math.cos(turn) * d - 0.05];
        },
        head: u => Math.min(1, u * 4.5),
        tail: u => keys([0, 0], [0.18, 0], [0.86, 0.96], [1, 1])(u),
        width: u => streamW * keys([0, 0.45], [0.12, 1], [0.62, 0.8], [1, 0])(u),
        taper: s => 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, s))),
        color: ['core', 'accent'],
        alpha: 1,
        glow: soft ? 0.35 : 0.06,
      });
    }
    fx.sprites({
      name: 'water',
      sprite: 'drop',
      material: 'water',
      at: BURST + 0.015,
      emit: 0.26,
      count: Math.max(2, Math.round(P.spray * n)),
      from: { shape: 'disc', r: jetR },
      dir: -Math.PI / 2,
      spread: 1.55,
      speed: [1.0 * gush, 2.4 * gush],
      drag: 0.85,
      gravity: 6 * force,
      life: [0.35, 0.65],
      size: [0.06 * k, 0.14 * k],
      aspect: [1.15, 1.9],
      velocityStretch: { amount: 0.32, max: 2.8 },
      sizeOver: keys([0, 0.65], [0.18, 1], [1, 0.35]),
      alphaOver: fade(0.02, 0.42),
      color: ['core', 'primary', 'accent', 'secondary'],
      glow: soft ? 0.3 : 0.04,
    });
    fx.sprites({
      name: 'water',
      sprite: 'mote',
      material: 'water',
      at: BURST + 0.03,
      emit: 0.3,
      count: Math.max(2, Math.round(P.spray * 0.7 * n)),
      from: { shape: 'disc', r: jetR * 1.15 },
      dir: -Math.PI / 2,
      spread: 1.9,
      speed: [0.7 * gush, 2.0 * gush],
      drag: 1.8,
      gravity: 3.5 * force,
      life: [0.45, 0.8],
      size: [0.055 * k, 0.12 * k],
      sizeOver: keys([0, 0.6], [0.25, 1], [1, 0.5]),
      alphaOver: fade(0.05, 0.5),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.35 : 0.04,
    });
    fx.sound('splash', { at: BURST + 0.05, pitch: 0.85, volume: 0.65 });
  }

  // 8. Camera feel and sound: the shell crack, the falling masonry and the water that follows.
  fx.feel(calm ? { at: 0, hitstop: 36 } : { at: 0, shake: 0.55, hitstop: 50, zoom: 0.03 });
  fx.sound('explosion', { at: 0, pitch: 0.72, volume: 0.95 });
  fx.sound('heavy', { at: BURST, pitch: 0.68, volume: 0.8 });
  fx.sound('hit', { at: BURST + 0.22, pitch: 0.8, volume: 0.45 });
}

export default defineEffect({
  id: 'destruction.seawall-breach',
  title: 'Seawall breach',
  category: 'destruction',
  use: 'Play where a shell strikes a concrete seawall: the face cracks from the hit, a ragged breach bursts open into tumbling masonry, dust and seawater spray.',
  find: {
    en: ['shell impact shatters seawall', 'seawall breach', 'shell hits seawall', 'seawall shatter', 'wall blast breach', 'masonry breach', 'coastal wall impact', 'shell wall bang'],
    zh: ['炮弹击碎海堤', '海堤破口', '海堤崩塌', '防波堤炸开', '炮击海堤', '石墙炸裂'],
  },
  events: ['explode.large', 'break.stone'],
  timing: 'once',
  duration: DURATION,
  extent: 3.2,
  extentMax: 4.4,
  kind: 'debris',
  objects: ['seawall'],
  elemental: true,
  params: {
    breach: { default: 0.32, min: 0.18, max: 0.48, about: 'Radius of the ragged breach opened in the seawall face, in wall widths; also widens the impact flash.' },
    chunks: { default: 12, min: 5, max: 26, about: 'How many heavy masonry blocks the wall shatters into.' },
    chunkSize: { default: 0.34, min: 0.22, max: 0.58, about: 'Size of each tumbling concrete block in effect units.' },
    blast: { default: 1, min: 0.55, max: 1.7, about: 'How hard the shell throws blocks, grit and the shock ring: 0.55 a weak hit, 1.7 a violent blow.' },
    spray: { default: 26, min: 0, max: 40, about: 'How many seawater droplets and mist motes gush through the breach; 0 for none.' },
    gush: { default: 1, min: 0.5, max: 1.8, about: 'Speed and reach of the seawater gushing through the breach.' },
    dust: { default: 18, min: 0, max: 32, about: 'How many concrete dust puffs billow out of the break; 0 for none.' },
    grit: { default: 40, min: 12, max: 60, about: 'How many small flying concrete chips and grit shards spray from the break.' },
  },
  variants: {
    heavyShell: {
      about: 'A close-range heavy shell: a wider breach, bigger blocks and a violent blast that flings rubble across the scene.',
      colors: ['#ffb347', '#b04a1e', '#ffe9b0', '#fff7e0'],
      params: { breach: 0.46, chunks: 20, chunkSize: 0.5, blast: 1.55, grit: 54, dust: 26 },
      shake: 1.4,
      pitch: 0.72,
    },
    seaGush: {
      about: 'The breach floods: heavy seawater gushes and mists through the broken wall with fewer flying blocks.',
      colors: ['#4fd6ff', '#1e5f8a', '#bff4ff', '#f2fdff'],
      params: { spray: 40, gush: 1.7, chunks: 8, blast: 0.9, dust: 10 },
    },
    dryDemolition: {
      about: 'A dry demolition round: no water gush, a thick cloud of concrete dust and a heavy fall of warm masonry.',
      colors: ['#d8b48c', '#8b6a49', '#f5e2c6', '#fff7ec'],
      params: { spray: 0, dust: 30, chunks: 18, chunkSize: 0.44, blast: 1.25 },
    },
    mini: {
      about: 'A small-arms round chipping a narrow breach for quick firefights and smaller scenes.',
      scale: 0.65,
      params: { breach: 0.22, chunks: 7, chunkSize: 0.28, blast: 0.8, spray: 12, gush: 0.9, dust: 12, grit: 24 },
    },
  },
  build(fx) {
    strike(fx, false);
  },
  reduced(fx) {
    strike(fx, true);
  },
});
