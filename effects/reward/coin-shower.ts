import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'coins' | 'height' | 'spread' | 'coinSize' | 'flipSpeed' | 'bounce' | 'sparkles' | 'glint';

const UP = Math.PI / 2;
/** Full shower length in seconds: coins rise, hang, fall, bounce once on the floor line and fade by 2 s. */
const DURATION = 2.0;
const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

interface Coin {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  floorY: number;
  born: number;
  life: number;
  radius: number;
  phase: number;
  flipRate: number;
  tilt: number;
  tiltRate: number;
  bounces: number;
  landedAt: number;
  rand: number;
}

interface ShowerState {
  coins: Coin[];
  spawned: number;
  total: number;
}

/** Shared builder; `calm` is the reduced-motion version: calmer arcs, slower tumbling, no flash or camera kick. */
function make(fx: Fx<Params>, calm: boolean): void {
  const coinCount = Math.round(fx.p.coins);
  const H = fx.p.height;
  const spread = fx.p.spread;
  const coinR = fx.p.coinSize;
  const flipMul = calm ? fx.p.flipSpeed * 0.4 : fx.p.flipSpeed;
  const bounceFactor = fx.p.bounce;
  const sparkleCount = fx.p.sparkles;
  const glintAmt = fx.p.glint;
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  // Over a light background neon turns `core` deep blue; keep the highlight golden whenever core is darker than gold.
  const hot: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.gold) ? 'core' : 'gold';
  // Default un-recoloured shower stays pure gold; when a game supplies its own colours (1, 2 or 3),
  // use `secondary` for the coin back-faces & ring body and `accent` for glints, sparkles & motes so all colours show.
  const recBurst = fx.recoloured('burst');
  const recCoins = fx.recoloured('coins');
  const recSparkles = fx.recoloured('sparkles');
  const recMotes = fx.recoloured('motes');
  const burstPrimary: Role = recBurst ? 'secondary' : 'gold';
  const burstHighlight: Role = recBurst ? 'accent' : hot;
  const coinBack: Role = recCoins ? 'secondary' : 'gold';
  const coinGlint: Role = recCoins ? 'accent' : hot;
  // Scale coin size slightly inversely with chunk so flat themes don't turn coins into oversized plates.
  const drawR = coinR / Math.pow(chunk, 0.32);

  // ---- 1. Opening jackpot pop at the origin (brief, clean gold fountain kick-off) ----
  const popSize = Math.min(1.45, 0.6 + 0.25 * spread);
  if (flat) {
    fx.shape(solidRing, {
      name: 'burst',
      space: 'ground',
      dur: 0.22,
      size: popSize,
      color: burstPrimary,
      color2: burstHighlight,
      glow: 0,
      p: { radius: ramp(0.16, 0.84, ease.outCubic), width: keys([0, 0.24], [0.52, 0.15], [0.74, 0.1], [0.75, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'burst',
      space: 'ground',
      dur: 0.2,
      size: popSize,
      color: burstPrimary,
      color2: burstHighlight,
      alpha: keys([0, 0.92], [0.35, 0.72], [1, 0]),
      glow: 0.9,
      p: { radius: ramp(0.16, 0.85, ease.outCubic), width: ramp(0.22, 0.04, ease.out) },
    });
  }
  if (soft && !calm) {
    fx.shape(glow, {
      name: 'burst',
      dur: 0.18,
      pos: [0, 0.16],
      size: popSize * 0.68,
      color: 'gold',
      color2: burstHighlight,
      glow: 1,
      alpha: keys([0, 0.52], [0.2, 0.56], [1, 0]),
      p: { power: 2.1 },
    });
  }

  // ---- 2. The tumbling, flipping, bouncing coin fountain (real gravity + wind + one floor bounce) ----
  const emitWindow = 0.3;
  // Gravity tuned so coins take ~0.46 s to reach peak height H, hang at the apex, fall, bounce once, and settle before 2 s.
  const baseGrav = (2 * H) / (0.46 * 0.46);
  const fanSeed = fx.rand.next();
  fx.sim<ShowerState>({
    name: 'coins',
    facing: 'upright',
    init: () => ({ coins: [], spawned: 0, total: -1 }),
    step: (s, dt, t, rng, io) => {
      if (s.total < 0) {
        s.total = Math.max(4, Math.round(coinCount * io.intensity * io.density));
      }
      // Kick off ~22% of coins immediately so frame 1 already erupts, then stream the rest across the fountain window.
      const lead = Math.max(2, Math.round(s.total * 0.22));
      const targetSpawned = t >= emitWindow
        ? s.total
        : Math.min(s.total, lead + Math.floor(((t + dt) / emitWindow) * (s.total - lead)));
      for (let idx = s.spawned; idx < targetSpawned; idx += 1) {
        s.spawned += 1;
        // Golden-ratio low-discrepancy fan so every slice of the burst sprays symmetrically to both left and right.
        const quasi = ((idx * 0.6180339887 + fanSeed) % 1) * 2 - 1;
        const fan = quasi * 0.9 + rng.range(-0.12, 0.12);
        const peak = H * rng.range(0.66, 1.05);
        const vy0 = Math.sqrt(Math.max(0.5, 2 * baseGrav * peak));
        // Flight time for the main arc sets horizontal speed so coins open early into a wide fountain within `spread`.
        const approxFlight = (2 * vy0) / baseGrav;
        const vx0 = (fan * spread * rng.range(0.78, 1.08)) / Math.max(0.52, approxFlight * 0.8);
        const floorY = rng.range(-0.14, 0.08);
        const startFloor = io.floor ? io.floor.y : floorY;
        const maxLife = Math.max(0.95, DURATION - t - 0.12);
        const depthFan = rng.range(-1, 1);
        const vz0 = (depthFan * spread * 0.68) / Math.max(0.52, approxFlight * 0.8);
        s.coins.push({
          x: fan * 0.26 + rng.range(-0.07, 0.07),
          y: Math.max(startFloor + 0.04, rng.range(0.04, 0.22)),
          z: depthFan * 0.2,
          vx: vx0,
          vy: vy0,
          vz: vz0,
          floorY,
          born: t,
          life: maxLife,
          radius: drawR * rng.range(0.86, 1.15),
          phase: rng.range(0, TAU),
          flipRate: rng.range(9.5, 16.5) * flipMul * rng.sign(),
          tilt: rng.range(-0.32, 0.32),
          tiltRate: calm ? 0 : rng.range(-2.4, 2.4),
          bounces: 0,
          landedAt: -1,
          rand: rng.next(),
        });
      }

      // Step every live coin under real gravity & wind, with one crisp bounce on the floor (or game's Styling.floor).
      let write = 0;
      for (let i = 0; i < s.coins.length; i += 1) {
        const c = s.coins[i];
        if (c) {
          const age = t - c.born;
          // Once landed after its bounce, fade/shrink cleanly over ~0.26 s (finishing cleanly before DURATION).
          const fadeDone = c.landedAt >= 0 && t - c.landedAt > 0.26;
          if (age < c.life && !fadeDone) {
            const activeFloor = io.floor ? io.floor.y : c.floorY;
            const activeBounce = io.floor ? io.floor.bounce : bounceFactor;
            const activeFriction = io.floor ? io.floor.friction : 0.38;
            if (c.landedAt < 0) {
              c.vx += io.wind * dt;
              c.vy -= baseGrav * io.gravity * dt;
              // Gentle air drag on horizontal motion so the fountain opens early yet stays framed after the bounce.
              const air = Math.exp(-0.26 * dt);
              c.vx *= air;
              c.vz *= air;
              c.x += c.vx * dt;
              c.y += c.vy * dt;
              c.z += c.vz * dt;
              c.phase += c.flipRate * dt;
              c.tilt += c.tiltRate * dt;

              // Floor collision along the active floor line when gravity pulls downward.
              if (io.gravity > 0.05 && c.y <= activeFloor && c.vy < 0) {
                c.y = activeFloor;
                if (c.bounces === 0 && activeBounce > 0.01) {
                  c.bounces = 1;
                  c.vy = Math.abs(c.vy) * activeBounce * (io.floor ? 1 : rng.range(0.84, 1.14));
                  c.vx *= Math.max(0.15, 1 - activeFriction);
                  c.vz *= Math.max(0.15, 1 - activeFriction);
                  c.flipRate *= 1.25;
                  c.tiltRate *= 0.7;
                } else {
                  c.vy = 0;
                  c.vx *= Math.max(0.1, (1 - activeFriction) * 0.6);
                  c.vz *= Math.max(0.1, (1 - activeFriction) * 0.6);
                  c.landedAt = t;
                  c.flipRate *= 0.25;
                }
              }
            } else {
              // Settled on the floor: brief horizontal skitter to rest while fading out.
              const skitter = Math.exp(-8 * dt);
              c.vx *= skitter;
              c.vz *= skitter;
              c.x += c.vx * dt;
              c.z += c.vz * dt;
              c.phase += c.flipRate * dt;
            }
            s.coins[write] = c;
            write += 1;
          }
        }
      }
      s.coins.length = write;
    },
    draw: (s, pen, t) => {
      for (let i = 0; i < s.coins.length; i += 1) {
        const c = s.coins[i];
        if (c) {
          const age = t - c.born;
          const u = clamp01(age / c.life);
          const settleU = c.landedAt >= 0 ? clamp01((t - c.landedAt) / 0.26) : 0;
          const endU = Math.max(settleU, clamp01((u - 0.78) / 0.22));
          // Birth pop-in and clean shrink-out where they land (so toon/pixel show zero ghosts or checkers).
          const birth = clamp01(age / 0.05);
          const vanishSize = flat ? keys([0, 1], [0.55, 0.9], [1, 0])(endU) : 1 - 0.5 * ease.in(endU);
          const alpha = flat ? 1 : clamp01(birth) * (1 - ease.in(endU));
          const rad = c.radius * (0.4 + 0.6 * birth) * vanishSize;

          if (rad > 0.008 && alpha > 0.01) {
            // Flip between full disc (|cos| = 1) and slim edge (0.22), keeping major coin diameter constant.
            const signedCos = Math.cos(c.phase);
            const cosFlip = Math.abs(signedCos);
            const edgeFactor = 0.22 + 0.78 * cosFlip;
            const minor = rad * edgeFactor;
            const aspect = rad / Math.max(minor, 0.004);
            // Specular metallic glint right as the coin tilts through the bright angle each half-turn.
            const glintWave = Math.max(0, 1 - Math.abs(cosFlip - 0.58) / 0.16);
            const flash = glintAmt > 0.02 && glintWave > 0.2 && c.landedAt < 0;
            const faceCol: Role = signedCos >= 0 ? 'gold' : coinBack;
            const bodyCol: Role = flash && glintWave > (recCoins ? 0.35 : 0.65) && glintAmt >= 0.7 ? coinGlint : faceCol;

            pen.mark({
              x: c.x,
              y: c.y,
              z: c.z,
              size: minor,
              aspect,
              rot: c.tilt,
              sprite: 'disc',
              color: bodyCol,
              alpha,
              glow: soft ? 0.26 + 0.38 * glintWave * clamp01(glintAmt * 0.6) : 0,
              rand: c.rand,
            });

            // On soft themes, add a crisp embossed metallic rim bevel so coins read as minted discs rather than fuzzy orbs.
            if (soft && cosFlip > 0.28) {
              pen.mark({
                x: c.x,
                y: c.y,
                z: c.z,
                size: minor * 0.74,
                aspect,
                rot: c.tilt,
                sprite: 'ring',
                color: coinGlint,
                alpha: alpha * 0.58 * cosFlip,
                glow: 0.85,
                rand: c.rand,
              });
            }

            // Crisp star glint right on the turning face of the coin, every half-turn.
            if (flash && endU < 0.5) {
              const gSize = rad * (0.55 + 0.55 * glintWave) * Math.min(1.8, glintAmt) * (soft ? 1.2 : 0.88);
              pen.mark({
                x: c.x,
                y: c.y,
                z: c.z,
                size: gSize,
                rot: c.tilt + 0.4,
                sprite: 'star',
                color: coinGlint,
                alpha: flat ? 1 : alpha * glintWave * clamp01(glintAmt * 0.78),
                glow: soft ? 1 : 0.15,
                rand: c.rand,
              });
            }
          }
        }
      }
    },
  });

  // ---- 3. Sparkles popping through the coin cloud (upper arc, then around the bouncing floor scatter) ----
  const sparklePaint: readonly Role[] = recSparkles ? ['accent', 'accent'] : [hot, 'gold'];
  if (sparkleCount >= 1) {
    const airSparkles = Math.max(1, Math.round(sparkleCount * 0.68 * n));
    const floorSparkles = Math.max(0, Math.round(sparkleCount * 0.32 * n));
    fx.sprites({
      name: 'sparkles',
      sprite: 'flare',
      at: 0.08,
      count: airSparkles,
      emit: 0.56,
      life: [0.28, 0.48],
      from: { shape: 'box', w: spread * 1.75, h: H * 0.78, at: [0, H * 0.56] },
      depthOffset: (p) => (p.r[3] - 0.5) * spread * 1.3,
      dir: UP,
      spread: 2.2,
      speed: [0.2, 0.75],
      drag: 2.0,
      gravity: baseGrav * 0.14,
      size: [0.13, 0.25],
      sizeOver: keys([0, 0.1], [0.24, 1.15], [0.72, 0.75], [1, 0]),
      rot: [0, TAU],
      spin: calm ? 0 : [-4, 4],
      alphaOver: fade(0.08, 0.32),
      color: sparklePaint,
      glow: soft ? 1 : 0.15,
    });
    if (floorSparkles >= 1) {
      fx.sprites({
        name: 'sparkles',
        sprite: 'flare',
        at: 0.84,
        count: floorSparkles,
        emit: 0.44,
        life: [0.24, 0.4],
        from: { shape: 'box', w: spread * 1.95, h: Math.max(0.32, H * 0.22), at: [0, 0.34] },
        depthOffset: (p) => (p.r[3] - 0.5) * spread * 1.4,
        dir: UP,
        spread: 1.5,
        speed: [0.3, 0.9],
        drag: 2.6,
        gravity: baseGrav * 0.05,
        size: [0.12, 0.22],
        sizeOver: keys([0, 0.1], [0.24, 1.15], [0.72, 0.7], [1, 0]),
        rot: [0, TAU],
        spin: calm ? 0 : [-4, 4],
        alphaOver: fade(0.08, 0.3),
        color: sparklePaint,
        glow: soft ? 1 : 0.15,
      });
    }
  }

  // ---- 4. Shimmering golden dust motes riding the fountain arc ----
  const moteCount = Math.round((6 + coinCount * 0.22) * n);
  const moteS = 1 / Math.pow(chunk, 0.45);
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: 0.02,
    count: moteCount,
    emit: 0.36,
    life: [0.45, 0.78],
    from: { shape: 'disc', r: 0.24 },
    depthOffset: (p) => (p.r[3] - 0.5) * spread * 1.2 * (0.25 + 0.75 * p.u),
    dir: UP,
    spread: Math.min(2.2, 0.9 + spread * 0.35),
    speed: [H * 1.45, H * 2.25],
    drag: 1.25,
    gravity: baseGrav * 0.34,
    size: [0.042 * moteS, 0.075 * moteS],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.75, 0.65], [1, 0]),
    alphaOver: fade(0.08, 0.35),
    color: recMotes ? ['accent', 'secondary'] : [hot, 'gold'],
    glow: 0.95,
  });

  // ---- 5. Warm golden light, rapid ringing coin cascade and celebratory camera pop ----
  fx.light({
    name: 'light',
    dur: 0.55,
    color: 'gold',
    radius: Math.max(2.6, spread * 1.8),
    intensity: calm ? keys([0, 0], [0.2, 0.8], [1, 0]) : keys([0, 1.4], [0.2, 1.1], [1, 0]),
  });

  // Rapid ringing of coins as the fountain erupts, followed by landing clinks as they bounce.
  fx.sound('coin', { at: 0, volume: 0.85, pitch: 0.96 });
  fx.sound('coin', { at: 0.07, volume: 0.72, pitch: 1.08 });
  fx.sound('coin', { at: 0.15, volume: 0.64, pitch: 1.2 });
  fx.sound('coin', { at: 0.24, volume: 0.55, pitch: 1.32 });
  fx.sound('sparkle', { at: 0.12, volume: 0.46, pitch: 1.16 });
  fx.sound('coin', { at: 0.92, volume: 0.44, pitch: 1.04 });
  fx.sound('coin', { at: 1.06, volume: 0.35, pitch: 1.18 });
  if (!calm) {
    fx.feel({ shake: 0.1, zoom: 0.02 });
  }
}

export default defineEffect({
  id: 'reward.coin-shower',
  title: 'Coin shower',
  category: 'reward',
  kind: 'debris',
  objects: [],
  use: 'A jackpot or big treasure payout: play where the coins erupt so a fountain of flipping gold coins arcs up, bounces once and settles.',
  find: {
    en: ['coin shower', 'coin fountain', 'jackpot', 'treasure', 'gold rain', 'loot fountain', 'coins burst', 'big reward', 'payout'],
    zh: ['金币雨', '金币喷泉', '大奖', '宝藏', '散落金币', '丰厚奖励'],
  },
  events: ['reward.big', 'pickup.coin'],
  timing: 'once',
  duration: DURATION,
  extent: 3.3,
  center: [0, 1.35],
  // At height 4.5, spread 3.4 and bounce 0.78, bouncing coins reach ~5.5 units from the frame centre.
  extentMax: 5.5,
  params: {
    coins: { default: 36, min: 20, max: 60, about: 'Number of coins bursting out in the fountain; rounded to a whole number.' },
    height: { default: 2.8, min: 1.4, max: 4.5, about: 'Peak height of the coin fountain arcs above the origin, in units.' },
    spread: { default: 2.15, min: 0.7, max: 3.4, about: 'How wide the coins fan out horizontally before bouncing and settling, in units.' },
    coinSize: { default: 0.16, min: 0.09, max: 0.28, about: 'Radius of each tumbling coin, in units.' },
    flipSpeed: { default: 1, min: 0.25, max: 2.4, about: 'How fast each coin flips between a full disc and a thin edge.' },
    bounce: { default: 0.44, min: 0.1, max: 0.78, about: 'How high coins rebound on their single bounce along the floor line.' },
    sparkles: { default: 22, min: 0, max: 52, about: 'Twinkling sparkles popping throughout the coin cloud; 0 leaves bare coins.' },
    glint: { default: 1, min: 0, max: 2.2, about: 'Size and brightness of the metallic glint flashed each time a coin turns.' },
  },
  variants: {
    jackpot: {
      about: 'A grand slot-machine jackpot: sixty big gold coins leaping high and wide with abundant sparkles and dazzling glints.',
      colors: ['#ffdf40', '#ff9e1b', '#fff9d6'],
      params: { coins: 60, height: 4.0, spread: 3.0, coinSize: 0.21, sparkles: 48, glint: 1.8 },
      volume: 1.25,
      shake: 1.4,
    },
    silver: {
      about: 'A crisp shower of silver coins: cool platinum discs with steel-shaded backs tumbling swiftly with lively bounce and icy glints.',
      colors: ['#8da4bf', '#506784', '#6ea0d4'],
      params: { coins: 38, flipSpeed: 1.7, bounce: 0.65, coinSize: 0.165, sparkles: 26, glint: 1.5 },
      pitch: 1.22,
    },
    ruby: {
      about: 'A royal treasury of crimson gems: rich jewel-toned arcs with diamond sparkles and bold glint flashes.',
      colors: ['#ff3b6b', '#a81448', '#ffd6e2'],
      shapes: { flare: 'diamond' },
      params: { coins: 28, height: 3.2, spread: 2.4, coinSize: 0.2, sparkles: 40 },
      pitch: 1.1,
    },
    small: {
      about: 'A modest pouch of coins: a light handful of warm, low-arcing pieces with soft sparkles, low bounce and no gold dust.',
      colors: ['#e09418', '#9e5408', '#ffc83d'],
      params: { coins: 24, height: 1.75, spread: 1.45, coinSize: 0.145, sparkles: 16, bounce: 0.26 },
      parts: { motes: { off: true } },
      volume: 0.65,
      shake: 0,
    },
    fountain: {
      about: 'A tall, narrow geyser of gold shooting high into the air and raining back down close to the origin.',
      colors: ['#ffd033', '#ff7b1c', '#fff4b8'],
      params: { coins: 48, height: 4.4, spread: 0.85, flipSpeed: 1.5, bounce: 0.55 },
      pitch: 0.94,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
