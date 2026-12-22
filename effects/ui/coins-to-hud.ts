import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Pen, SimIo, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { counterPulse } from '../../shapes/coin-pulse.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'count' | 'scatter' | 'travel' | 'stagger' | 'curve' | 'coinSize' | 'tail' | 'pulse';

/** Where the HUD counter sits when the game passes no target (upper-right corner in effect units). */
const DEFAULT_TARGET: Vec2 = [2.4, 2.0];
/** Total length of the effect in seconds. */
const DURATION = 1.22;
/** Margin around a glowing ring so soft-theme halos are never clipped by the quad's edge. */
const ROOM = 1.25;

interface Coin {
  launch: number;
  arrive: number;
  sx: number;
  sy: number;
  bowX: number;
  bowY: number;
  spinRate: number;
  spinPhase: number;
  tilt: number;
  scale: number;
  rand: number;
}

interface FloorSpec {
  y: number;
  bounce: number;
  friction: number;
}

/**
 * Position of one coin along its smooth cubic Bezier scatter-then-swoop trajectory at flight time u in 0..1.
 * Reparameterised so the coin bursts quickly out of the origin, hangs briefly at the scatter apex,
 * and accelerates cleanly along a sweeping curve into the HUD counter.
 */
function coinPos(
  c: Coin,
  u: number,
  target: Vec2,
  gravity: number,
  wind: number,
  floor: FloorSpec | null,
  out: [number, number],
): void {
  const t = clamp01(u);
  const s = 0.36 * ease.outCubic(clamp01(t / 0.36)) + 0.64 * Math.pow(t, 2.2);
  const omt = 1 - s;
  const b1 = 3 * omt * omt * s;
  const b2 = 3 * omt * s * s;
  const b3 = s * s * s;

  const p1x = c.sx * 1.85;
  const p1y = c.sy * 1.85;
  const p2x = lerp(c.sx, target[0], 0.52) + c.bowX;
  const p2y = lerp(c.sy, target[1], 0.52) + c.bowY;

  // Gentle real gravity sag and wind push during the scatter & mid-flight, easing out into the counter magnet.
  const mid = 4 * s * omt * omt;
  let x = b1 * p1x + b2 * p2x + b3 * target[0] + 0.14 * wind * mid;
  let y = b1 * p1y + b2 * p2y + b3 * target[1] - 0.55 * gravity * mid;

  if (floor && y < floor.y) {
    y = floor.y + (floor.y - y) * floor.bounce * 0.35;
  }
  out[0] = x;
  out[1] = y;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const baseCount = Math.round(fx.p.count);
  const count = calm
    ? Math.max(4, Math.round(baseCount * 0.65))
    : Math.min(22, Math.max(3, Math.round(baseCount * (0.7 + 0.3 * k))));

  const scatter = fx.p.scatter * (calm ? 0.45 : 1);
  const curve = fx.p.curve * (calm ? 0.35 : 1);
  const coinR = fx.p.coinSize * (calm ? 0.95 : 1);
  const tailScale = fx.p.tail * (calm ? 0.65 : 1);
  const pulseScale = fx.p.pulse * (0.85 + 0.15 * k);

  // Direction from origin to target, for orienting the sweeping arc bow perpendicular to the trip.
  const initTarget = fx.target ?? DEFAULT_TARGET;
  const dx0 = initTarget[0];
  const dy0 = initTarget[1];
  const dist0 = Math.hypot(dx0, dy0) || 1;
  const perpX = -dy0 / dist0;
  const perpY = dx0 / dist0;

  // Stagger arrival times smoothly across the travel window, always leaving room for the finale ring.
  const tFirst = Math.max(0.24, fx.p.travel - fx.p.stagger * 0.5);
  const tLast = Math.min(DURATION - 0.24, fx.p.travel + fx.p.stagger * 0.5);
  const baseAngle = fx.rand.angle();

  const coins: Coin[] = [];
  for (let i = 0; i < count; i += 1) {
    const f = count > 1 ? i / (count - 1) : 0.5;
    const ang = baseAngle + (i / count) * TAU + fx.rand.range(-0.24, 0.24);
    const r = scatter * fx.rand.range(0.68, 1.12);
    const sx = Math.cos(ang) * r;
    const sy = Math.sin(ang) * r;
    // Bow on the same side of the origin-to-target line as the scatter point, fanned across lanes so coins stay distinct.
    const proj = sx * perpX + sy * perpY;
    const side = proj >= 0 ? 1 : -1;
    const lane = 0.65 + 0.35 * (i % 3);
    const bowMag = curve * lane * fx.rand.range(0.75, 1.05) * side;
    const launch = f * (calm ? 0.045 : 0.075) * fx.rand.range(0.75, 1.0);
    const arrive = count > 1
      ? lerp(tFirst, tLast, f) + (i > 0 && i < count - 1 ? fx.rand.range(-0.012, 0.012) : 0)
      : tLast;
    coins.push({
      launch,
      arrive: Math.max(launch + 0.18, Math.min(tLast, arrive)),
      sx,
      sy,
      bowX: perpX * bowMag,
      bowY: perpY * bowMag,
      spinRate: calm ? fx.rand.range(2.5, 4) : fx.rand.range(11, 16),
      spinPhase: fx.rand.angle(),
      tilt: fx.rand.range(-0.2, 0.2),
      scale: fx.rand.range(0.88, 1.12),
      rand: fx.rand.next(),
    });
  }

  // ---- 1. originBurst: a crisp collection pop where the coins scatter out of the world.
  const originSize = (0.58 + 0.44 * scatter) * (0.85 + 0.15 * k);
  if (flat) {
    fx.shape(solidRing, {
      name: 'originBurst', dur: 0.24, pos: [0, 0, 0.02], facing: 'floor', size: originSize, color: 'accent', color2: 'secondary', glow: 0,
      p: { radius: ramp(0.14, 0.88, ease.outCubic), width: ramp(0.24, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'originBurst', dur: 0.24, pos: [0, 0, 0.02], facing: 'floor', size: originSize * ROOM, color: 'accent', color2: 'secondary', alpha: fall(0.25, ease.out), glow: 0.8,
      p: { radius: ramp(0.12 / ROOM, 0.86 / ROOM, ease.outCubic), width: ramp(0.18 / ROOM, 0.02 / ROOM, ease.out) },
    });
  }
  if (soft) {
    fx.shape(glow, {
      name: 'originBurst', dur: 0.18, pos: [0, 0, 0.05], facing: 'floor', size: originSize * 0.78, color: 'gold', color2: 'core', glow: 1,
      alpha: ramp(0.52, 0, ease.out), p: { power: 2.0 },
    });
  }
  // Scatter sparks from the origin with real gravity so a game's gravity, wind and floor reach them.
  fx.sprites({
    name: 'originBurst', sprite: 'spark', count: (calm ? 4 : 9) * n, emit: 0.035, life: [0.2, 0.34],
    from: { shape: 'disc', r: 0.12 }, speed: [1.5 * scatter + 0.7, 3.0 * scatter + 1.1], drag: 4.5, gravity: 3.8,
    size: [0.055, 0.085], aspect: [2.2, 3.8], sizeOver: fall(0.25), alphaOver: fade(0.05, 0.45),
    color: ['core', 'accent', 'secondary'], glow: 0.9,
    depthOffset: (p) => (p.r[3] - 0.5) * (0.9 + 0.6 * scatter) * (0.3 + 0.7 * p.u),
  });

  // ---- 2. tails: curved comet tails sweeping behind every coin into the counter.
  // Drawn as consecutive ribbons so all coins' trails batch into one draw item.
  const tailLag = Math.min(0.12, 0.04 + 0.055 * tailScale);
  const tailSpan = Math.min(0.42, 0.25 * tailScale);
  const tailBaseW = coinR * (0.95 + 0.44 * tailScale) * (pixel ? 1.05 : 1);
  const pt: [number, number] = [0, 0];
  for (let i = 0; i < coins.length; i += 1) {
    const c = coins[i]!;
    const flightDur = c.arrive - c.launch;
    const totalDur = Math.min(DURATION - c.launch - 0.02, flightDur + tailLag);
    const arriveU = flightDur / totalDur;
    fx.ribbon({
      name: 'tails',
      at: c.launch,
      dur: totalDur,
      segments: calm ? 10 : 14,
      color: ['secondary', 'secondary', 'secondary', 'gold', 'core'],
      glow: soft ? 0.85 : 0.12,
      // Keep flat themes solid (no alpha ghosting); fade tails by closing tail up to head and tapering width to 0.
      alpha: flat ? 1 : keys([0, 0], [0.08, 0.9], [arriveU, 0.9], [1, 0]),
      head: (u) => Math.min(1, u / arriveU),
      tail: (u) => {
        const h = u / arriveU;
        if (h <= 1) return Math.max(0, h - tailSpan);
        const close = (u - arriveU) / Math.max(1e-4, 1 - arriveU);
        return lerp(Math.max(0, 1 - tailSpan), 1, ease.out(clamp01(close)));
      },
      width: (u) => {
        const env = u < 0.08
          ? ease.out(u / 0.08)
          : u > arriveU
            ? 1 - ease.out(clamp01((u - arriveU) / Math.max(1e-4, 1 - arriveU)))
            : 1;
        return tailBaseW * c.scale * env;
      },
      taper: (s) => Math.pow(s, 1.35) * (1 - 0.18 * Math.pow(s, 6)),
      path: (s) => {
        const to = fx.target ?? DEFAULT_TARGET;
        coinPos(c, s, to, fx.look.gravity, fx.look.wind, fx.look.floor ?? null, pt);
        return [pt[0], pt[1]];
      },
    });
  }

  // ---- 3. coins: small spinning gold coin shapes drawn in one batched sim layer.
  const simChunk = 1 / Math.sqrt(chunk);
  const drawCoins = (_s: null, pen: Pen, t: number, io: SimIo): void => {
    const to = fx.target ?? DEFAULT_TARGET;
    const pos: [number, number] = [0, 0];
    for (let i = 0; i < coins.length; i += 1) {
      const c = coins[i]!;
      if (t >= c.launch && t < c.arrive) {
        const u = (t - c.launch) / (c.arrive - c.launch);
        coinPos(c, u, to, io.gravity, io.wind, io.floor, pos);
        // Pop open at the origin, hold crisp coin silhouette through flight, then zip smoothly into the counter.
        const pop = u < 0.09
          ? 0.25 + 0.9 * ease.outBack(u / 0.09)
          : u > 0.91
            ? 1 - 0.85 * ease.in((u - 0.91) / 0.09)
            : 1;
        const r = coinR * c.scale * pop * simChunk;
        if (r > 0.005) {
          const spin = Math.cos(t * c.spinRate + c.spinPhase);
          const face = Math.abs(spin);
          const aspect = 0.34 + 0.66 * face;

          if (soft) {
            // Tight warm halo behind the coin so its crisp elliptical silhouette never blows out to a fuzzy orb.
            pen.mark({
              x: pos[0], y: pos[1], size: r * 1.65, sprite: 'glow', color: 'gold', alpha: 0.38, glow: 1, rand: c.rand,
            });
          }
          // Outer coin body: solid gold disc with crisp cartoon ink outline in toon, chunky pixel oval in pixel.
          pen.mark({
            x: pos[0], y: pos[1], size: r, aspect, rot: c.tilt, sprite: 'disc', color: 'gold',
            alpha: 1, glow: soft ? 0.3 : 0, rand: c.rand,
          });
          // Inner embossed coin face: warm secondary rim tint when turning, bright core coin-slit highlight when face-on.
          if (!pixel || face > 0.55) {
            pen.mark({
              x: pos[0], y: pos[1], size: r * (pixel ? 0.42 : 0.56), aspect: aspect * 0.72, rot: c.tilt,
              sprite: 'disc', color: 'secondary',
              alpha: soft ? 0.55 : 1, glow: soft ? 0.2 : 0, rand: c.rand,
            });
            if (face > 0.48) {
              pen.mark({
                x: pos[0], y: pos[1], size: r * (pixel ? 0.36 : 0.44), aspect: aspect * 0.38, rot: c.tilt,
                sprite: pixel ? 'square' : 'diamond', color: 'core',
                alpha: soft ? 0.75 + 0.25 * face : 1, glow: soft ? 0.85 : 0, rand: c.rand,
              });
            }
          }
        }
      }
    }
  };
  fx.sim<null>({ name: 'coins', init: () => null, step: () => {}, draw: drawCoins });

  // ---- 4. targetPulses: each coin arrival makes the counter pulse with a crisp tiny ring in one batched shape.
  const tinyPulseDur = calm ? 0.17 : 0.15;
  const pulseEnd = Math.min(DURATION - 0.02, tLast + tinyPulseDur);
  const pulseSpan = Math.max(0.05, pulseEnd - tFirst);
  const tinyQuad = (pixel ? 0.72 : 0.64) * pulseScale * (soft ? ROOM : 1);
  const tinyNorm = soft ? 1 / ROOM : 1;
  const targetPos = (): Vec2 => fx.target ?? DEFAULT_TARGET;

  // Assign each pre-finale arrival coin to one of 4 round-robin ring slots inside counterPulse.
  const slotState = (slot: number, u: number): { rad: number; wid: number; al: number } => {
    const t = tFirst + u * pulseSpan;
    let activeAge = -1;
    for (let i = slot; i < coins.length - 1; i += 4) {
      const age = t - coins[i]!.arrive;
      if (age >= 0 && age < tinyPulseDur) activeAge = age;
    }
    if (activeAge < 0) return { rad: 0, wid: 0, al: 0 };
    const p = activeAge / tinyPulseDur;
    const rad = lerp(0.24, 0.9, ease.outCubic(p)) * tinyNorm;
    const wid = (flat ? ramp(0.26, 0)(p) : ramp(0.22, 0.04, ease.out)(p)) * tinyNorm;
    const al = flat ? 1 : fall(0.2, ease.out)(p);
    return { rad, wid, al };
  };

  const flashPulse = (u: number): number => {
    const t = tFirst + u * pulseSpan;
    let peak = 0;
    for (let i = 0; i < coins.length - 1; i += 1) {
      const age = t - coins[i]!.arrive;
      if (age >= 0 && age < 0.06) {
        const v = (1 - ease.in(age / 0.06)) * (pixel ? 0.2 : 0.3) * tinyNorm;
        if (v > peak) peak = v;
      }
    }
    return peak;
  };

  fx.shape(counterPulse, {
    name: 'targetPulses',
    at: tFirst,
    dur: pulseSpan,
    pos: targetPos,
    facing: 'upright',
    size: tinyQuad,
    color: 'accent',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.9 : 0,
    p: {
      r0: (u) => slotState(0, u).rad, w0: (u) => slotState(0, u).wid, a0: (u) => slotState(0, u).al,
      r1: (u) => slotState(1, u).rad, w1: (u) => slotState(1, u).wid, a1: (u) => slotState(1, u).al,
      r2: (u) => slotState(2, u).rad, w2: (u) => slotState(2, u).wid, a2: (u) => slotState(2, u).al,
      r3: (u) => slotState(3, u).rad, w3: (u) => slotState(3, u).wid, a3: (u) => slotState(3, u).al,
      flash: flashPulse,
    },
  });

  // ---- 5. finaleRing: the last coin lands with a bigger, celebratory double-ring counter pulse.
  const finaleDur = Math.min(0.28, Math.max(0.18, DURATION - tLast - 0.02));
  const finaleSize = 1.12 * pulseScale;
  if (flat) {
    fx.shape(solidRing, {
      name: 'finaleRing', at: tLast, dur: finaleDur, pos: targetPos, facing: 'upright', size: finaleSize,
      color: 'accent', color2: 'accent', glow: 0,
      p: { radius: ramp(0.16, 0.9, ease.outCubic), width: ramp(0.3, 0) },
    });
    fx.shape(solidRing, {
      name: 'finaleRing', at: tLast + 0.035, dur: Math.max(0.14, finaleDur - 0.04), pos: targetPos, facing: 'upright', size: finaleSize * 0.68,
      color: 'gold', color2: 'core', glow: 0,
      p: { radius: ramp(0.12, 0.84, ease.outCubic), width: ramp(0.24, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'finaleRing', at: tLast, dur: finaleDur, pos: targetPos, facing: 'upright', size: finaleSize * ROOM,
      color: 'accent', color2: 'accent', alpha: fall(0.22, ease.out), glow: 0.92,
      p: { radius: ramp(0.14 / ROOM, 0.88 / ROOM, ease.outCubic), width: ramp(0.22 / ROOM, 0.02 / ROOM, ease.out) },
    });
    fx.shape(ring, {
      name: 'finaleRing', at: tLast + 0.035, dur: Math.max(0.14, finaleDur - 0.04), pos: targetPos, facing: 'upright', size: finaleSize * 0.7 * ROOM,
      color: 'gold', color2: 'core', alpha: fall(0.2, ease.out), glow: 0.85,
      p: { radius: ramp(0.12 / ROOM, 0.82 / ROOM, ease.outCubic), width: ramp(0.16 / ROOM, 0.02 / ROOM, ease.out) },
    });
    fx.shape(glow, {
      name: 'finaleRing', at: tLast, dur: finaleDur * 0.68, pos: targetPos, facing: 'upright', size: finaleSize * 0.82,
      color: 'accent', color2: 'core', glow: 1, alpha: keys([0, 0.45], [0.22, 0.34], [1, 0]), p: { power: 2.2 },
    });
  }
  fx.light({
    name: 'finaleRing', at: tLast, dur: finaleDur, pos: initTarget, color: 'gold',
    intensity: keys([0, 1.8], [0.3, 1.1], [1, 0]), radius: 2.6 * pulseScale,
  });

  // ---- 6. arrivalSparks: bright star glints and celebratory motes popping off the counter on arrivals.
  const arrivalSpan = Math.max(0.05, tLast - tFirst);
  const sparkMaxLife = Math.min(0.26, Math.max(0.14, DURATION - tLast - 0.02));
  fx.sprites({
    name: 'arrivalSparks', sprite: 'flare', at: tFirst, count: (calm ? 5 : 10) * n, emit: arrivalSpan,
    life: [sparkMaxLife * 0.65, sparkMaxLife], from: { shape: 'disc', r: 0.14, at: initTarget },
    speed: [1.0 * pulseScale, 2.2 * pulseScale], drag: 3.5, gravity: -1.4,
    size: [0.16, 0.25], sizeOver: keys([0, 0.2], [0.22, 1], [1, 0]), rot: [0, 1.5], spin: [-2.5, 2.5],
    alphaOver: fade(0.05, 0.35), color: ['accent', 'accent', 'gold'], glow: 0.95,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.85 * pulseScale,
  });
  fx.sprites({
    name: 'arrivalSparks', sprite: 'mote', at: tLast, count: (calm ? 6 : 14) * n, emit: 0.03,
    life: [sparkMaxLife * 0.7, sparkMaxLife], from: { shape: 'ring', r: 0.22 * pulseScale, at: initTarget },
    speed: [1.7 * pulseScale, 3.4 * pulseScale], drag: 4, gravity: -1.2,
    size: [0.08, 0.13], sizeOver: fall(0.3), alphaOver: fade(0.05, 0.35),
    color: ['core', 'accent', 'accent'], glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.1 * pulseScale,
  });

  // ---- Sound & game feel: pop on scatter, ascending coin chimes on arrival, sparkle on finale.
  fx.sound('pop', { at: 0, pitch: 1.15, volume: 0.45 });
  const chimes = Math.min(6, count);
  for (let j = 0; j < chimes; j += 1) {
    const f = chimes > 1 ? j / (chimes - 1) : 1;
    const at = lerp(tFirst, tLast, f);
    fx.sound('coin', { at, pitch: lerp(0.95, 1.42, f), volume: lerp(0.45, 0.72, f) });
  }
  fx.sound('sparkle', { at: tLast, pitch: 1.12, volume: 0.7 });
  if (!calm) {
    fx.feel({ at: tLast, zoom: 0.025, shake: 0.05 });
  }
}

export default defineEffect({
  id: 'ui.coins-to-hud',
  title: 'Reward fly-in',
  category: 'ui',
  use: 'Collected coins or points burst out of the world origin and swoop along curved comet paths into the HUD counter at the target position, pulsing it on each arrival.',
  find: {
    en: ['coins to hud', 'reward fly-in', 'coin fly', 'currency counter', 'score fly', 'magnet coins', 'hud pickup', 'collect to counter'],
    zh: ['金币飞向界面', '奖励飞入', '金币收集', '飞向计数', '得分飞入', '货币吸取'],
  },
  events: ['pickup.coin', 'score.gain'],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  center: [1.2, 1.0],
  extentMax: 4.2,
  kind: 'trail',
  objects: [],
  params: {
    count: { default: 9, min: 5, max: 15, about: 'Number of coins that burst out and fly to the counter; rounded to a whole number.' },
    scatter: { default: 0.85, min: 0.3, max: 1.5, about: 'How wide the coins burst out from the origin before swooping to the counter, in units.' },
    travel: { default: 0.65, min: 0.4, max: 0.78, about: 'Seconds from collection to the middle of the arrivals at the counter.' },
    stagger: { default: 0.46, min: 0.14, max: 0.48, about: 'Seconds between the first coin arriving and the last coin arriving.' },
    curve: { default: 0.9, min: 0.15, max: 1.6, about: 'How wide the swooping paths arc sideways on their way to the counter, in units.' },
    coinSize: { default: 0.21, min: 0.13, max: 0.3, about: 'Radius of each flying coin in units.' },
    tail: { default: 1, min: 0.35, max: 1.8, about: 'Length and width of each coin\'s comet tail; 1 is standard, 0.35 a short glint.' },
    pulse: { default: 1, min: 0.45, max: 1.7, about: 'Size of the counter arrival pulses and the final celebratory ring.' },
  },
  variants: {
    jackpot: {
      about: 'A big payout: fifteen large coins bursting wide with long comet tails and a bold final counter pulse.',
      params: { count: 15, scatter: 1.3, curve: 1.25, coinSize: 0.26, tail: 1.45, pulse: 1.45 },
      volume: 1.25,
    },
    gems: {
      about: 'Crystalline blue-and-violet gems swooping into the counter with sharp diamond glints.',
      colors: ['#3fd8ff', '#7a5cff', '#ff70e8'],
      shapes: { flare: 'diamond', mote: 'diamond' },
      params: { count: 8, curve: 1.15, tail: 1.2 },
    },
    quick: {
      about: 'A snappy, tight handful of five coins zipping straight to the counter for rapid pickups.',
      params: { count: 5, scatter: 0.45, travel: 0.44, stagger: 0.18, curve: 0.35, pulse: 0.7 },
      volume: 0.7,
    },
    emerald: {
      about: 'Vibrant green currency tokens trailing teal comets into a bright lime counter pulse.',
      colors: ['#46f582', '#17a89a', '#e8ff6b'],
      params: { count: 10, scatter: 1.0, curve: 1.3 },
    },
    minimal: {
      about: 'Clean flying coins and crisp arrival rings with no comet tails or origin burst, for busy HUDs.',
      parts: { tails: { off: true }, originBurst: { off: true } },
      params: { count: 7, scatter: 0.6, pulse: 0.85 },
    },
  },
  source: 'loot/item-magnet-trails',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
