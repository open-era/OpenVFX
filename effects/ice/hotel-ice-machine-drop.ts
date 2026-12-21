import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { iceChute, steelTray } from '../../shapes/ice-hotel-ice-machine-drop.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'cubeCount' | 'spillSpeed' | 'chuteTilt' | 'cubeSize' | 'trayWidth' | 'wetStreak' | 'droplets' | 'coldMist';

/** Total play duration in seconds: chute opens, cubes pour/bounce/skid across tray, mist curls, clean exit. */
const DURATION = 1.05;
/** Extra margin around soft rings so outer glow is never clipped by quad edges. */
const ROOM = 1.24;

interface IceCube {
  born: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  spin: number;
  size: number;
  landed: boolean;
  landX: number;
  landY: number;
  depthY: number;
  glintPhase: number;
  rand: number;
}

interface SimState {
  spawned: number;
  nextAt: number;
  cubes: IceCube[];
}

/** Shared builder for full and reduced-motion versions (`calm` softens spill speed, bounce and mist drift). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { spillSpeed, chuteTilt, cubeSize, trayWidth, wetStreak } = fx.p;
  const targetCubes = Math.round(fx.p.cubeCount);
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const chutePos: Vec2 = [-0.66 * Math.min(1.25, trayWidth / 1.35 + 0.1), 0.56];
  const trayY = -0.56;
  const trayPos: Vec2 = [0.14, trayY];
  const mouthOffset = 0.28;
  const mouthX = chutePos[0] + Math.cos(-chuteTilt) * mouthOffset;
  const mouthY = chutePos[1] + Math.sin(-chuteTilt) * mouthOffset;
  const impactX = clamp01((0.95 - chuteTilt) / 0.75) * 0.52 - 0.12;

  // Shared entry/exit envelope for the alcove chute and steel tray: crisp appear, steady hold, clean shrink-out.
  const fixtureDur = 0.92;
  const fixtureScale = (u: number): number => {
    if (u < 0.08) return 0.45 + 0.55 * ease.out(u / 0.08);
    if (u < 0.8) return 1;
    const v = Math.max(0, 1 - ease.inCubic(clamp01((u - 0.8) / 0.18)));
    return flat && v < 0.25 ? 0 : v;
  };
  const fixtureAlpha = (u: number): number => {
    if (flat) return fixtureScale(u) <= 0 ? 0 : 1;
    return keys([0, 0.3], [0.08, 1], [0.82, 1], [0.97, 0])(u);
  };

  // ---- 1. Foreshortened brushed stainless-steel drip tray resting beneath the chute.
  const trayQuadX = trayWidth;
  const trayQuadY = 0.44 + 0.08 * (trayWidth / 1.35);
  fx.shape(steelTray, {
    name: 'tray', dur: fixtureDur, pos: trayPos,
    size: [(u) => trayQuadX * fixtureScale(u), (u) => trayQuadY * fixtureScale(u)],
    color: own('tray') ? 'primary' : 'secondary',
    color2: 'accent',
    color3: hot('tray'),
    alpha: fixtureAlpha,
    glow: soft ? 0.35 : 0,
    p: {
      wet: keys([0, 0.08], [0.22, 0.15], [0.42, 0.95], [0.82, 0.88], [1, 0.2]),
      bloom: soft ? 0.55 : 0,
    },
  });

  // ---- 2. Flattened clatter echo ripple hugging the steel tray deck as the rush of cubes lands.
  const clatterAt = 0.22 / Math.max(0.75, Math.sqrt(spillSpeed));
  const ringR = (0.72 + 0.36 * trayWidth) * Math.min(k, 1.25);
  const ringPos: Vec2 = [impactX + 0.12, trayY + 0.02];
  if (flat) {
    fx.shape(solidRing, {
      name: 'clatterRing', at: clatterAt, dur: 0.28, pos: ringPos,
      size: [ringR, ringR * 0.28],
      color: own('clatterRing') ? 'primary' : 'accent', color2: hot('clatterRing'), glow: 0,
      p: { radius: ramp(0.2, 0.92, ease.outCubic), width: keys([0, 0.18], [0.55, 0.1], [0.92, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'clatterRing', at: clatterAt, dur: 0.32, pos: ringPos,
      size: [ringR * ROOM, ringR * 0.28 * ROOM],
      color: own('clatterRing') ? 'primary' : 'accent', color2: hot('clatterRing'),
      alpha: fall(0.18, ease.out), glow: 0.85,
      p: { radius: ramp(0.18 / ROOM, 0.9 / ROOM, ease.outCubic), width: ramp(0.16 / ROOM, 0.03 / ROOM, ease.out), bloom: 0.8 },
    });
    fx.shape(glow, {
      name: 'clatterRing', at: clatterAt - 0.02, dur: 0.28, pos: ringPos, size: [trayWidth * 0.76, 0.32],
      color: own('clatterRing') ? 'primary' : 'accent', color2: hot('clatterRing'),
      alpha: keys([0, 0], [0.22, 0.5], [1, 0]), glow: 1, p: { power: 1.75 },
    });
  }

  // ---- 3. Angled hotel ice machine chute with hinged steel gate swinging open for the spill.
  const pourEnd = Math.min(0.42, 0.34 / Math.max(0.7, Math.sqrt(spillSpeed)));
  const chuteQuad = 0.64;
  fx.shape(iceChute, {
    name: 'chute', dur: fixtureDur, pos: chutePos, rot: -chuteTilt,
    size: (u) => chuteQuad * fixtureScale(u),
    color: own('chute') ? 'primary' : 'secondary',
    color2: 'accent',
    color3: hot('chute'),
    alpha: fixtureAlpha,
    glow: soft ? 0.38 : 0,
    p: {
      open: keys([0, 0], [0.06, 0.12], [0.14, 1], [pourEnd / fixtureDur, 0.95], [(pourEnd + 0.12) / fixtureDur, 0], [1, 0]),
      bloom: soft ? 0.6 : 0,
    },
  });

  // ---- 4. Tumbling, bouncing, skidding crystal ice cubes + glistening wet skid streaks (fx.sim).
  // Respects real io.gravity, io.wind, io.floor, io.density and io.intensity natively!
  const pourStart = 0.07;
  const maxX = trayPos[0] + trayWidth * 0.84;
  const minX = trayPos[0] - trayWidth * 0.84;
  const cubeColor: Role = 'primary';
  const streakColor: Role = own('cubes') ? 'secondary' : 'accent';
  const glintColor: Role = onDark ? hot('cubes') : 'secondary';
  const speedScale = spillSpeed * (calm ? 0.62 : 1);

  fx.sim<SimState>({
    name: 'cubes',
    init() {
      return { spawned: 0, nextAt: pourStart, cubes: [] };
    },
    step(st, dt, t, rng, io) {
      const want = Math.max(2, Math.round(targetCubes * io.intensity * io.density));
      const span = Math.max(0.08, pourEnd - pourStart);
      const interval = span / Math.max(1, want);

      while (st.spawned < want && t >= st.nextAt && t <= pourEnd + 0.04) {
        const ang = -chuteTilt + rng.range(-0.22, 0.28);
        const spd = rng.range(1.65, 3.85) * speedScale;
        st.cubes.push({
          born: t,
          x: mouthX + rng.range(-0.05, 0.05),
          y: mouthY + rng.range(-0.05, 0.05),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          rot: rng.angle(),
          spin: calm ? rng.range(-1.2, 1.2) : rng.range(-7, 7),
          size: cubeSize * rng.range(0.84, 1.14),
          landed: false,
          landX: 0,
          landY: trayY,
          depthY: rng.range(-0.04, 0.08),
          glintPhase: rng.next() * 6.28,
          rand: rng.next(),
        });
        st.spawned += 1;
        st.nextAt += interval;
      }

      const baseFloor = io.floor ? io.floor.y : trayY + 0.02;
      const bounce = io.floor ? io.floor.bounce : 0.34;
      const friction = io.floor ? io.floor.friction : 0.22;

      for (const c of st.cubes) {
        c.vy -= 10.8 * io.gravity * dt;
        c.vx += io.wind * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.spin * dt;

        const floorY = io.floor ? baseFloor : baseFloor + c.depthY;
        const onTrayX = io.floor ? true : (c.x >= minX - 0.15 && c.x <= maxX + 0.15);
        if (onTrayX && c.y <= floorY + c.size * 0.5 && c.vy <= 0) {
          c.y = floorY + c.size * 0.5;
          if (!c.landed) {
            c.landed = true;
            c.landX = c.x;
            c.landY = floorY;
          }
          if (Math.abs(c.vy) > 0.65) {
            c.vy = -c.vy * bounce;
            c.vx *= 0.92;
            c.spin *= 0.65;
          } else {
            c.vy = 0;
            // Slick ice-on-wet-steel skid decelerating cleanly across the tray deck.
            const drag = Math.exp(-(1.35 + 2.4 * friction) * dt);
            c.vx *= drag;
            c.spin *= Math.exp(-7 * dt);
          }
          if (!io.floor && Math.abs(io.wind) < 4 && c.x > maxX) {
            c.x = maxX;
            c.vx = -Math.abs(c.vx) * 0.25;
          }
        }
      }
    },
    draw(st, pen, t) {
      if (t >= fixtureDur) return;
      const uGlobal = t / fixtureDur;
      const shrink = fixtureScale(uGlobal);
      if (shrink <= 0) return;
      const alpha = flat ? 1 : fixtureAlpha(uGlobal);
      // During exit shrink, pull cubes gently toward the tray centre so they stay locked on the shrinking tray.
      const exitPull = uGlobal > 0.8 ? shrink : 1;

      // Pass 1: glistening wet skid streaks trailing cleanly behind every landed cube on the steel tray.
      for (const c of st.cubes) {
        if (c.landed) {
          const dx = c.x - c.landX;
          const dist = Math.abs(dx);
          if (dist >= 0.04) {
            const streakLen = Math.min(dist, 0.58 * wetStreak);
            const cx = lerp(trayPos[0], c.x - Math.sign(dx) * streakLen * 0.5, exitPull);
            const cy = lerp(trayY, c.landY + 0.01, exitPull);
            const thick = Math.max(0.032, c.size * 0.26 * (0.65 + 0.35 * wetStreak)) * shrink;
            pen.mark({
              x: cx,
              y: cy,
              size: thick,
              aspect: Math.max(1.5, (streakLen * shrink) / Math.max(0.02, thick * 2)),
              rot: 0,
              sprite: pix ? 'square' : 'streak',
              color: streakColor,
              alpha: flat ? 1 : alpha * 0.82,
              glow: soft ? 0.8 : 0.15,
              rand: c.rand,
            });
          }
        }
      }

      // Pass 2: clear crystal ice cubes + crisp alcove-light glint catching one face of each cube.
      for (const c of st.cubes) {
        const age = t - c.born;
        const popIn = age < 0.04 ? 0.5 + 0.5 * (age / 0.04) : 1;
        const sz = c.size * popIn * shrink;
        if (sz > 0.01) {
          const px = lerp(trayPos[0], c.x, exitPull);
          const py = lerp(trayY, c.y, exitPull);
          pen.mark({
            x: px,
            y: py,
            size: sz,
            aspect: 1.06,
            rot: c.rot,
            sprite: 'square',
            color: cubeColor,
            alpha: flat ? 1 : alpha * 0.92,
            glow: soft ? 0.55 : 0.1,
            rand: c.rand,
          });
          const faceAng = c.rot + 0.65;
          const faceFlash = 0.55 + 0.45 * Math.sin(c.rot * 2 + c.glintPhase);
          const fsz = sz * (0.42 + 0.22 * faceFlash);
          pen.mark({
            x: px + Math.cos(faceAng) * sz * 0.32,
            y: py + Math.sin(faceAng) * sz * 0.32,
            size: fsz,
            aspect: 1.25,
            rot: c.rot,
            sprite: pix ? 'square' : 'diamond',
            color: glintColor,
            alpha: flat ? 1 : alpha * (0.68 + 0.3 * faceFlash),
            glow: soft ? 0.95 : 0.2,
            rand: c.rand,
          });
        }
      }
    },
  });

  // ---- 5. Crisp meltwater droplets flicking off the steel tray when cubes clatter and bounce.
  if (fx.p.droplets > 0) {
    const dropCount = Math.max(1, Math.round(fx.p.droplets * fx.intensity));
    const dropCol: readonly Role[] = own('droplets')
      ? ['primary', 'primary', 'secondary']
      : onDark ? ['core', 'accent', 'primary'] : ['accent', 'primary', 'secondary'];
    fx.sprites({
      name: 'droplets', at: clatterAt, emit: 0.22,
      sprite: pix ? 'square' : 'drop', count: dropCount,
      life: [0.22, 0.44],
      from: { shape: 'line', from: [impactX - 0.3, trayY + 0.06], to: [impactX + trayWidth * 0.5, trayY + 0.06] },
      dir: Math.PI / 2 - 0.25, spread: calm ? 1.4 : 2.1,
      speed: [1.3 * (calm ? 0.55 : 1), 3.1 * (calm ? 0.55 : 1)],
      gravity: 10.5, drag: 1.4,
      size: pix ? [0.048, 0.075] : [0.05, 0.082],
      aspect: pix ? [1.2, 1.6] : [1.7, 2.6],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.7], [0.18, 1], [0.75, 0.8], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.05, 0.38),
      color: dropCol, glow: soft ? 0.8 : 0.15,
    });
  }

  // ---- 6. Cold frosted vapour puffs rolling out around the open ice chute without hiding the cubes.
  if (fx.p.coldMist > 0) {
    const mistCount = Math.max(1, Math.round(fx.p.coldMist * fx.intensity));
    const mistCol: readonly Role[] = own('coldMist')
      ? ['primary', 'secondary']
      : onDark ? ['core', 'primary', 'secondary'] : ['primary', 'secondary'];
    fx.sprites({
      name: 'coldMist', at: 0.08, emit: 0.26,
      sprite: 'puff', count: mistCount,
      life: [0.32, 0.54],
      from: { shape: 'ring', r: 0.16, at: [mouthX + 0.08, mouthY - 0.06] },
      dir: -chuteTilt + 0.2, spread: 1.45,
      speed: [0.6 * (calm ? 0.5 : 1), 1.55 * (calm ? 0.5 : 1)],
      gravity: 1.6, drag: 2.5,
      size: [0.085, 0.155],
      sizeOver: keys([0, 0.32], [0.22, 1], [0.72, 0.82], [1, 0]),
      rot: [-0.8, 0.8], spin: calm ? 0 : [-1.5, 1.5],
      wobble: calm ? undefined : { amp: 0.12, freq: 2.0 },
      alphaOver: pix ? undefined : fade(0.08, 0.42),
      color: mistCol, glow: soft ? 0.45 : 0,
    });
  }

  // ---- 7. Cool corridor alcove light, steel tray clatter feel, and crisp audio cues.
  fx.light({
    name: 'light', at: 0.04, dur: 0.78, pos: [-0.15, 0.15], color: 'accent',
    intensity: keys([0, 0], [0.16, 1.35], [0.7, 0.9], [1, 0]), radius: trayWidth * 3.2,
  });
  fx.feel({ at: clatterAt, shake: 0.1, zoom: 0.018 });
  fx.sound('whoosh', { at: 0.04, volume: 0.45, pitch: 1.15 });
  fx.sound('hit', { at: clatterAt, volume: 0.65, pitch: 1.55 });
  fx.sound('sparkle', { at: clatterAt + 0.07, volume: 0.55, pitch: 1.45 });
}

export default defineEffect({
  id: 'ice.hotel-ice-machine-drop',
  title: 'Hotel Ice Machine Drop',
  category: 'ice',
  kind: 'debris',
  objects: ['tray', 'chute'],
  use: 'A hotel corridor ice machine chute opens and spills a clattering rush of gleaming cubes onto a steel tray, skidding to a stop with wet streaks; place it on the dispenser alcove.',
  find: {
    en: ['ice machine', 'ice cubes', 'hotel ice', 'ice chute', 'ice drop', 'clatter', 'cold vapour', 'steel tray'],
    zh: ['制冰机', '冰块掉落', '酒店制冰机', '落冰滑槽', '冰块飞溅', '冷雾'],
  },
  events: ['item.drop', 'water.splash', 'break.glass'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  // At max trayWidth (2.0), spillSpeed (1.65), shallow chuteTilt (0.2) and droplets, stays within 3.2 units.
  extentMax: 3.2,
  elemental: true,
  params: {
    cubeCount: { default: 14, min: 4, max: 30, about: 'Number of clear ice cubes that tumble out of the open chute onto the steel tray.' },
    spillSpeed: { default: 1, min: 0.55, max: 1.65, about: 'How fast the rush of cubes pours out of the chute and skids across the tray.' },
    chuteTilt: { default: 0.52, min: 0.2, max: 0.95, about: 'Downward angle of the dispenser chute in radians: 0.2 fires cubes far across the tray, 0.95 drops them steeply.' },
    cubeSize: { default: 0.14, min: 0.08, max: 0.22, about: 'Half-size of each tumbling ice cube in units.' },
    trayWidth: { default: 1.35, min: 0.85, max: 2, about: 'Half-width of the steel hotel drip tray below the chute, in units.' },
    wetStreak: { default: 1, min: 0.3, max: 1.8, about: 'Length and prominence of the wet meltwater streaks left behind each skidding cube.' },
    droplets: { default: 14, min: 0, max: 32, about: 'Meltwater droplets flicking off the steel tray as cubes clatter; 0 for none.' },
    coldMist: { default: 10, min: 0, max: 24, about: 'Cold vapour puffs rolling out of the open ice chute; 0 for none.' },
  },
  variants: {
    lateNightAlcove: {
      about: 'A quiet 2 a.m. ice run: cool glacier-blue cubes glowing under pale fluorescent light with thick cold vapour.',
      colors: ['#74c0fc', '#364fc7', '#66d9e8', '#e7f5ff'],
      params: { cubeCount: 16, spillSpeed: 0.85, coldMist: 22, wetStreak: 1.4, droplets: 10 },
    },
    overflowRush: {
      about: 'A noisy bucket overflow: thirty big cubes blasting out fast at a shallow tilt with lively splashes and clatter.',
      colors: ['#a5f3fc', '#0e7490', '#f59e0b', '#ffffff'],
      params: { cubeCount: 30, spillSpeed: 1.55, chuteTilt: 0.32, cubeSize: 0.18, trayWidth: 1.85, droplets: 28, coldMist: 16 },
      shake: 1.7,
    },
    singleScoop: {
      about: 'A modest drop of five neat cubes straight down into a compact tray with crisp wet streaks and no mist.',
      colors: ['#d0ebff', '#495057', '#38d9a9', '#ffffff'],
      params: { cubeCount: 5, spillSpeed: 0.75, chuteTilt: 0.82, trayWidth: 0.95, droplets: 6, coldMist: 0 },
      parts: { clatterRing: { off: true } },
    },
    amberLobby: {
      about: 'Warm brass-lit hotel corridor: golden-amber reflections catching crystal cubes and long wet streaks across a wide steel tray.',
      colors: ['#ffd8a8', '#8c5a2b', '#4dabf7', '#fff9db'],
      params: { trayWidth: 1.7, wetStreak: 1.7, spillSpeed: 1.2, cubeCount: 18, droplets: 18 },
    },
    offeringRice: {
      about: 'A shower of tiny ivory rice grains tumbling down onto a broad warm-gold offering tray, with the chute hidden and no wet spray.',
      colors: ['#fff3d6', '#c98a2b', '#ffb347', '#fffbe8'],
      params: { cubeCount: 30, cubeSize: 0.1, spillSpeed: 1.15, chuteTilt: 0.62, trayWidth: 1.55, wetStreak: 0.35, droplets: 0, coldMist: 0 },
      density: 1.5,
      parts: { chute: { off: true }, clatterRing: { off: true }, cubes: { offset: [0.25, 0.05] } },
    },
  },
  source: 'hotel-ice-machine-drop/ice-chute-spill-corridor-alcove',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
