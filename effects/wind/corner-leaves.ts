import { clamp01, defineEffect, ease, fade, fall, hash01, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, MarkShape, Role, SimIo, Vec2 } from '../../core/index.ts';
import { cornerWall } from '../../shapes/corner-wall.ts';

type Params =
  | 'count'
  | 'windSpeed'
  | 'leafSize'
  | 'pileSize'
  | 'eddyHeight'
  | 'gustWidth'
  | 'span'
  | 'dust';

// Four-second seamless loop: exact whole frames in stepped themes (60 at 15 fps toon, 48 at 12 fps pixel).
const PERIOD = 4;
const RELEASE = 1.0;
const DRAG = 2.8;
const LEAF_GRAV = 4.6;

interface BlowLeaf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  homeX: number;
  homeY: number;
  initVx: number;
  initVy: number;
  size: number;
  aspect: number;
  phase: number;
  spinRate: number;
  eddyBias: number;
  pileX: number;
  pileY: number;
  color: Role;
}

interface PileLeaf {
  baseX: number;
  baseY: number;
  depth: number;
  size: number;
  aspect: number;
  baseRot: number;
  phase: number;
  liftScale: number;
  color: Role;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const span = fx.p.span;
  const windSpd = fx.p.windSpeed;
  const leafScale = fx.p.leafSize;
  const pileSize = fx.p.pileSize;
  const eddyH = fx.p.eddyHeight;
  const gustW = fx.p.gustWidth;
  const dustAmt = fx.p.dust;
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Soft themes blur edges, so stretched diamonds read fuller and crisper; flat themes use pointed petals directly.
  const shape: MarkShape = soft ? 'diamond' : 'petal';
  const shapeSize = soft ? 0.68 : 1.0;
  const shapeAspect = soft ? 1.85 : 1.0;
  const softBoost = 1 + 0.34 * fx.look.edge;
  const sizeMul = leafScale * softBoost * shapeSize;
  const baseAspect: readonly [number, number] = [1.08 * shapeAspect, 1.48 * shapeAspect];

  // Corner geometry in effect units: wind sweeps from leftX toward the corner at (cornerX, cornerY).
  const cornerX = span * 0.54;
  const cornerY = -(0.72 + 0.14 * span);
  const leftX = -span * 0.78;
  const wallH = Math.max(2.45, eddyH + 1.05);

  // ---- 1. Architectural corner (object part: hidden when a game sets objects: false) ----
  const quadLeft = leftX - 0.12;
  const quadRight = cornerX + 0.34;
  const quadBot = cornerY - 0.28;
  const quadTop = cornerY + wallH + 0.16;
  const quadCx = (quadLeft + quadRight) * 0.5;
  const quadCy = (quadBot + quadTop) * 0.5;
  const quadHw = (quadRight - quadLeft) * 0.5;
  const quadHh = (quadTop - quadBot) * 0.5;
  const uvCx = (cornerX - quadCx) / Math.max(0.01, quadHw);
  const uvCy = (cornerY - quadCy) / Math.max(0.01, quadHh);

  const cornerClose = { size: keys([0, 1], [0.36, 0]) };
  fx.shape(cornerWall, {
    name: 'corner',
    dur: PERIOD,
    pos: [quadCx, quadCy],
    size: [quadHw, quadHh],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.32 : 0,
    p: {
      cx: uvCx,
      cy: uvCy,
      thick: pix ? 0.13 : 0.11,
      seam: 0.96,
      bloom: soft ? 0.4 : 0,
    },
    close: cornerClose,
  });

  // ---- 2. Wind gusts sweeping across the ground and curling up the corner wall ----
  if (gustW > 0) {
    const ribbonClose = {
      size: keys([0, 1], [0.34, 0]),
      alpha: keys([0, 1], [0.34, 1], [0.38, 0]),
    };

    const gustPath = (s: number, yBase: number, curlScale: number, wavePh: number): Vec2 => {
      // First 64% sweeps across from left to the corner; final 36% banks up the wall and curls back in a tight eddy.
      if (s < 0.64) {
        const t = s / 0.64;
        const x = lerp(leftX, cornerX - 0.12, ease.out(t) * 0.35 + t * 0.65);
        const dip = Math.sin(t * Math.PI * 2 + wavePh) * (calm ? 0.05 : 0.14);
        const y = cornerY + yBase * (1 - 0.38 * t) + dip;
        return [x, y];
      }
      const c = (s - 0.64) / 0.36;
      const ang = -Math.PI * 0.5 + c * Math.PI * 1.48;
      const radX = (0.38 + 0.24 * curlScale) * (1 - 0.34 * c);
      const radY = eddyH * (0.48 + 0.22 * curlScale);
      const cx = cornerX - 0.12 - radX;
      const cy = cornerY + yBase * 0.62 + radY;
      return [cx + Math.cos(ang) * radX, cy + Math.sin(ang) * radY];
    };

    const bands = calm
      ? [
          { yBase: 0.45, curl: 0.8, ph: 0.2, start: 0.04, end: 0.78, wMul: 0.9, col: ['accent', 'core', 'primary'] as readonly Role[] },
          { yBase: 1.05, curl: 1.05, ph: 2.1, start: 0.28, end: 0.96, wMul: 0.78, col: ['primary', 'accent', 'core'] as readonly Role[] },
        ]
      : [
          { yBase: 0.34, curl: 0.85, ph: 0.0, start: 0.0, end: 0.56, wMul: 1.05, col: ['accent', 'core', 'primary'] as readonly Role[] },
          { yBase: 0.92, curl: 1.15, ph: 1.9, start: 0.22, end: 0.8, wMul: 0.9, col: ['primary', 'accent', 'core'] as readonly Role[] },
          { yBase: 0.58, curl: 1.0, ph: 3.7, start: 0.46, end: 0.98, wMul: 0.95, col: ['secondary', 'accent', 'core'] as readonly Role[] },
        ];

    for (let i = 0; i < bands.length; i += 1) {
      const b = bands[i];
      if (b) {
        const wBase = (soft ? 0.12 : pix ? 0.165 : 0.135) * gustW * b.wMul * (0.85 + 0.15 * windSpd);
        const spanU = Math.max(0.01, b.end - b.start);
        const env = keys([0, 0], [0.16, 1], [0.82, 1], [1, 0]);
        fx.ribbon({
          name: 'gusts',
          dur: PERIOD,
          segments: 36,
          path: (s) => gustPath(s, b.yBase, b.curl, b.ph),
          head: (u) => {
            const local = clamp01((u - b.start) / spanU);
            return ease.out(clamp01(local * 1.45));
          },
          tail: (u) => {
            const local = clamp01((u - b.start) / spanU);
            return ease.in(clamp01((local - 0.22) / 0.78));
          },
          width: (u) => {
            if (u <= b.start || u >= b.end) return 0;
            const local = (u - b.start) / spanU;
            return wBase * env(local);
          },
          taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.55,
          color: b.col,
          alpha: flat ? 1 : 0.66,
          glow: soft ? 0.55 : 0.08,
          close: ribbonClose,
        });
      }
    }

    fx.light({
      name: 'gusts',
      pos: [cornerX - 0.45, cornerY + eddyH * 0.45],
      color: 'accent',
      intensity: (u) => 0.38 + (calm ? 0 : 0.12 * Math.sin(u * TAU * 2)),
      radius: span * 0.95 + 0.8,
      close: { alpha: fall(0, ease.out) },
    });
  }

  // ---- 3. Accumulated leaf drift nestled in the corner pocket ----
  if (pileSize > 0) {
    const pileSeed = fx.rand.int(0x7fffffff);
    const pileW = Math.min(span * 0.72, 0.85 + 0.52 * pileSize);
    const pileH = Math.min(wallH * 0.52, 0.38 + 0.34 * pileSize);
    const pileCount = Math.max(10, Math.round((14 + 14 * pileSize) * Math.sqrt(n) * (calm ? 0.75 : 1)));
    const pileRoles: readonly Role[] = ['secondary', 'primary', 'accent', 'core'];

    fx.sim<{ leaves?: PileLeaf[] }>({
      name: 'leafPile',
      init: () => ({}),
      step(s, _dt, _t, _rng, io) {
        if (!s.leaves) {
          const total = io.density > 0 ? Math.max(4, Math.round(pileCount * io.density)) : 0;
          s.leaves = Array.from({ length: total }, (_, i) => {
            const h = (j: number): number => hash01(pileSeed, i, j);
            // Bias leaves toward the corner vertex so the drift banks cleanly up against the wall.
            const t = Math.pow(h(1), 0.72);
            const depth = h(2);
            const bankTop = pileH * Math.pow(t, 1.55);
            const x = cornerX - 0.08 - (1 - t) * pileW;
            const y = cornerY + 0.05 + bankTop * depth;
            // Deeper leaves lean toward secondary/primary; top leaves show primary/accent/core.
            const roleIdx = depth > 0.72 ? (i % 3 === 0 ? 3 : 2) : (i % 2 === 0 ? 1 : 0);
            return {
              baseX: x,
              baseY: y,
              depth,
              size: lerp(0.18, 0.3, h(3)) * sizeMul,
              aspect: lerp(baseAspect[0], baseAspect[1], h(4)),
              baseRot: lerp(-0.55, 0.65, t) + (h(5) - 0.5) * 0.45,
              phase: h(6) * TAU,
              liftScale: 0.35 + 0.65 * depth,
              color: pileRoles[roleIdx] ?? 'primary',
            };
          });
        }
      },
      draw(s, pen, t, io) {
        if (!s.leaves) return;
        const open = ease.smooth(clamp01(t / 0.2));
        const end = io.stopped ? 1 - ease.smooth(clamp01(io.sinceStop / (RELEASE * 0.44))) : 1;
        const vis = open * end;
        if (vis <= 0.01) return;

        // Twice-per-period gust wave rustles the upper leaves of the corner drift.
        const gustWave = calm ? 0.25 : 0.5 + 0.5 * Math.sin((t / PERIOD) * TAU * 2);
        const gravFloat = clamp01(1 - io.gravity) * 0.55;
        const windPress = clamp01(Math.abs(io.wind) / 30) * Math.sign(io.wind) * 0.22;
        const floorY = io.floor ? io.floor.y + 0.04 : -Infinity;

        for (const lf of s.leaves) {
          const flutter = (calm ? 0.025 : 0.085) * gustWave * lf.liftScale * (0.6 + 0.4 * windSpd);
          const rustle = Math.sin((t / PERIOD) * TAU * 4 + lf.phase);
          const x = Math.min(cornerX - 0.06, lf.baseX + windPress * lf.liftScale + rustle * flutter * 0.55);
          const rawY = lf.baseY + gravFloat * lf.liftScale + Math.abs(rustle) * flutter * 1.15;
          const y = Math.max(floorY, rawY);
          const tilt = lf.baseRot + rustle * (calm ? 0.08 : 0.26) * lf.liftScale;
          const flatScale = 0.56 + 0.36 * lf.depth;
          const w = Math.max(0.055, lf.size * flatScale * (flat ? Math.sqrt(vis) : vis));
          pen.mark({
            x,
            y,
            sprite: shape,
            color: lf.color,
            size: w,
            aspect: Math.min(3.4, (lf.size * lf.aspect) / Math.max(0.04, lf.size * flatScale)),
            rot: tilt,
            rand: lf.phase / TAU,
            alpha: flat ? 1 : (0.82 + 0.14 * lf.depth) * vis,
            glow: soft ? 0.24 : 0.04,
          });
        }
      },
    });
  }

  // ---- 4. Blowing leaves: skitter across the ground, hit the corner, swirl up in the eddy, and settle ----
  const blowSeed = fx.rand.int(0x7fffffff);
  const blowCount = Math.max(8, Math.round(fx.p.count * Math.sqrt(n) * (calm ? 0.65 : 1)));
  const blowRoles: readonly Role[] = ['primary', 'secondary', 'accent', 'core'];
  const eddyZone = Math.min(span * 0.44, 0.95 + 0.25 * eddyH);
  const windForce = (2.2 + 2.35 * windSpd) * (span / 2.8);

  const advanceLeaf = (b: BlowLeaf, dt: number, io: SimIo): void => {
    const floorBase = io.floor ? Math.max(cornerY, io.floor.y) : cornerY;
    const wallX = cornerX - 0.07;
    const distWall = wallX - b.x;
    const u = clamp01(b.age / PERIOD);

    // Settling phase: late in life inside the corner zone, let gravity drop the leaf onto the corner heap.
    const settling = u > 0.64 && distWall < eddyZone * 1.15;

    let ax = windForce + io.wind - DRAG * b.vx;
    let ay = fx.look.lift - LEAF_GRAV * io.gravity - DRAG * b.vy;

    // Gentle breeze flutter while skittering toward the corner.
    if (!settling) {
      const gustPulse = Math.sin(b.age * (calm ? 2.2 : 5.2) + b.phase);
      ay += (calm ? 0.6 : 2.1) * gustPulse * (0.5 + 0.5 * windSpd);
    }

    // Corner eddy: as wind strikes the right wall, it redirects upward and curls back slightly.
    if (!settling && distWall < eddyZone) {
      const prox = clamp01(1 - distWall / eddyZone);
      const heightRatio = clamp01((b.y - floorBase) / Math.max(0.35, eddyH * (0.75 + 0.4 * b.eddyBias)));
      const liftBoost = (calm ? 3.5 : 8.5) * prox * (1 - heightRatio) * (0.65 + 0.45 * eddyH) * (0.6 + 0.4 * windSpd);
      const curlBack = (calm ? 2.2 : 6.2) * prox * heightRatio * (0.6 + 0.4 * windSpd);
      ay += liftBoost;
      ax -= curlBack;
    }

    if (settling) {
      // Pull gently toward the leaf's corner drift resting pocket while still obeying gravity/wind.
      const kSettle = 3.2;
      const targetX = wallX - b.pileX;
      const targetY = floorBase + 0.05 + b.pileY * clamp01(pileSize * 0.7 + 0.25);
      ax += (targetX - b.x) * kSettle - 2.2 * b.vx;
      ay += (targetY - b.y) * (kSettle * clamp01(Math.abs(io.gravity))) - 2.0 * b.vy;
    }

    b.vx += ax * dt;
    b.vy += ay * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    // Wall collision: deflect smoothly off the corner wall without passing through.
    if (b.x > wallX) {
      b.x = wallX;
      b.vx = -Math.abs(b.vx) * 0.35 - 0.15;
      if (!settling && !calm) {
        b.vy += (0.85 + 0.65 * b.eddyBias) * (0.55 + 0.45 * eddyH);
      }
    }

    // Floor collision / skitter hop: leaves bounce lightly along the ground until settling in the corner.
    const groundY = floorBase + 0.05;
    if (b.y < groundY) {
      b.y = groundY;
      const bounce = io.floor ? io.floor.bounce : 0.32;
      if (!settling && !calm && distWall > 0.35) {
        b.vy = Math.abs(b.vy) * Math.max(0.35, bounce) + (0.75 + 0.55 * b.eddyBias) * Math.min(1.4, windSpd);
      } else {
        b.vy = Math.abs(b.vy) * Math.min(0.25, bounce);
        b.vx *= io.floor ? 1 - io.floor.friction : 0.82;
      }
    }
  };

  fx.sim<{ leaves?: BlowLeaf[] }>({
    name: 'blowingLeaves',
    init: () => ({}),
    step(s, dt, _t, _rng, io) {
      if (!s.leaves) {
        const total = io.density > 0 ? Math.max(3, Math.round(blowCount * io.density)) : 0;
        const floorBase = io.floor ? Math.max(cornerY, io.floor.y) : cornerY;
        s.leaves = Array.from({ length: total }, (_, i) => {
          const h = (j: number): number => hash01(blowSeed, i, j);
          const age = PERIOD * (i + h(1)) / total;
          const homeX = leftX - 0.12 + h(2) * 0.65;
          const homeY = floorBase + 0.18 + h(3) * (1.55 + 0.5 * eddyH);
          const initVx = (1.25 + 1.2 * h(4)) * windSpd;
          const initVy = lerp(-0.3, 0.55, h(5));
          const leaf: BlowLeaf = {
            x: homeX,
            y: homeY,
            vx: initVx,
            vy: initVy,
            age,
            homeX,
            homeY,
            initVx,
            initVy,
            size: lerp(0.2, 0.33, h(6)) * sizeMul,
            aspect: lerp(baseAspect[0], baseAspect[1], h(7)),
            phase: h(8) * TAU,
            spinRate: (calm ? 0.35 : 0.95) * lerp(0.65, 1.55, h(9)) * (0.7 + 0.3 * windSpd),
            eddyBias: h(10),
            pileX: Math.pow(h(11), 1.3) * Math.min(span * 0.55, 0.75 + 0.45 * pileSize),
            pileY: Math.pow(1 - Math.pow(h(11), 1.3), 1.4) * (0.28 + 0.25 * pileSize),
            color: blowRoles[i % blowRoles.length] ?? 'primary',
          };
          // Pre-advance in fixed 1/30 s substeps so initial state matches stepped frames closely.
          const steps = Math.max(1, Math.ceil(age * 30));
          const subDt = age / steps;
          for (let k = 0; k < steps; k += 1) advanceLeaf(leaf, subDt, io);
          return leaf;
        });
      }

      for (const b of s.leaves) {
        b.age += dt;
        if (b.age >= PERIOD && !io.stopped) {
          b.age -= PERIOD;
          b.x = b.homeX;
          b.y = b.homeY;
          b.vx = b.initVx;
          b.vy = b.initVy;
          if (b.age > 0) advanceLeaf(b, b.age, io);
        } else if (b.age < PERIOD) {
          advanceLeaf(b, dt, io);
        }
      }
    },
    draw(s, pen, t, io) {
      if (!s.leaves) return;
      const open = ease.smooth(clamp01(t / 0.2));
      const end = io.stopped ? 1 - ease.smooth(clamp01(io.sinceStop / (RELEASE * 0.48))) : 1;
      const floorClamp = io.floor ? io.floor.y + 0.03 : -Infinity;
      const maxY = cornerY + wallH + 0.55;
      const minX = leftX - 0.35;

      for (const b of s.leaves) {
        const u = clamp01(b.age / PERIOD);
        const lifeVis = clamp01(u / 0.08) * clamp01((1 - u) / 0.14);
        const boxVis =
          clamp01((b.x - minX) / 0.35) *
          clamp01((maxY - b.y) / 0.45) *
          clamp01((cornerX + 0.2 - b.x) / 0.2);
        const vis = open * end * lifeVis * ease.smooth(boxVis);
        if (vis > 0.01) {
          const y = Math.max(floorClamp, b.y);
          const flip = b.age * b.spinRate * TAU + b.phase;
          const face = Math.abs(Math.cos(flip));
          const narrow = lerp(calm ? 0.62 : 0.32, 1, face);
          const rot = Math.atan2(b.vy, Math.max(0.6, Math.abs(b.vx))) * 0.45 + Math.sin(flip * 0.7) * (calm ? 0.25 : 0.75);
          const edgeGlint = face < 0.2 ? 'core' : b.color;
          const sz = Math.max(0.05, b.size * narrow * (flat ? Math.sqrt(vis) : 1));
          pen.mark({
            x: b.x,
            y,
            sprite: shape,
            color: edgeGlint,
            size: sz,
            aspect: Math.min(3.8, b.aspect / narrow),
            rot,
            rand: b.phase / TAU,
            alpha: flat ? 1 : vis * (0.85 + 0.13 * face),
            glow: soft ? 0.46 : 0.06,
          });
        }
      }
    },
  });

  // ---- 5. Corner eddy leaves: loose leaves whipped up the corner wall and arcing back down ----
  const eddyClose = {
    size: keys([0, 1], [0.36, 0]),
    alpha: keys([0, 1], [0.36, 0.85], [0.5, 0]),
  };
  const eddyRate = (calm ? 3.5 : 7.5) * (fx.p.count / 28) * (0.55 + 0.45 * windSpd) * Math.sqrt(n);
  const eddyBaseY = Math.max(cornerY + 0.32, (fx.look.floor?.y ?? -Infinity) + 0.32);
  fx.sprites({
    name: 'eddyLeaves',
    sprite: shape,
    rate: eddyRate,
    life: [0.8, 1.0],
    from: { shape: 'box', w: 0.62, h: 0.55, at: [cornerX - 0.36, eddyBaseY] },
    dir: Math.PI * 0.62,
    spread: 0.58,
    speed: [1.1 * eddyH * (0.65 + 0.35 * windSpd), 1.85 * eddyH * (0.65 + 0.35 * windSpd)],
    drag: 1.55,
    gravity: [0.95 * windSpd, -2.75],
    size: [0.16 * sizeMul, 0.26 * sizeMul],
    sizeOver: keys([0, 0.3], [0.18, 1], [0.76, 0.88], [1, 0]),
    aspect: baseAspect,
    rot: [0, TAU],
    spin: calm ? [-2, 2] : [-9, 9],
    wobble: { amp: calm ? 0.06 : 0.18, freq: calm ? 0.9 : 2.4 },
    color: ['accent', 'primary', 'core'],
    alpha: flat ? 1 : 0.9,
    alphaOver: fade(0.1, 0.25),
    glow: soft ? 0.48 : 0.06,
    close: eddyClose,
  });

  // ---- 6. Dry autumn dust puffs & leaf flecks swept along the ground into the corner ----
  if (dustAmt > 0) {
    const dustClose = {
      size: keys([0, 1], [0.34, 0]),
      alpha: keys([0, 1], [0.34, 0.8], [0.48, 0]),
    };
    const dustY = Math.max(cornerY + 0.18, (fx.look.floor?.y ?? -Infinity) + 0.18);
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      rate: (calm ? 3 : 6) * dustAmt * Math.sqrt(n),
      life: [0.7, 1.0],
      from: { shape: 'box', w: span * 0.85, h: 0.3, at: [(leftX + cornerX) * 0.5, dustY] },
      dir: 0.22,
      spread: 0.45,
      speed: [0.7 * windSpd, 1.5 * windSpd],
      drag: 1.9,
      gravity: [0.55 * windSpd, -0.45],
      size: [0.13 * softBoost, 0.24 * softBoost],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.75, 0.8], [1, 0]),
      color: ['accent', 'secondary', 'core'],
      alpha: flat ? 1 : 0.38,
      alphaOver: fade(0.15, 0.35),
      glow: soft ? 0.28 : 0,
      close: dustClose,
    });

    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      rate: (calm ? 4 : 9) * dustAmt * Math.sqrt(n),
      life: [0.8, 1.0],
      from: { shape: 'box', w: span * 0.55, h: eddyH * 0.85, at: [cornerX - span * 0.28, Math.max(cornerY + eddyH * 0.48, (fx.look.floor?.y ?? -Infinity) + 0.2)] },
      dir: 1.35,
      spread: 1.5,
      speed: [0.35 * windSpd, 1.05 * windSpd],
      drag: 1.6,
      gravity: [0.5 * windSpd, -0.75],
      size: [0.055 * softBoost, 0.095 * softBoost],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.78, 0.85], [1, 0]),
      wobble: { amp: calm ? 0.05 : 0.16, freq: calm ? 0.6 : 1.6 },
      color: ['core', 'accent', 'primary'],
      alpha: flat ? 1 : 0.82,
      alphaOver: fade(0.15, 0.3),
      glow: soft ? 0.55 : 0.08,
      close: dustClose,
    });
  }

  // ---- Sound ----
  fx.sound('rain', { loop: true, pitch: 1.38, volume: Math.min(0.4, 0.14 + 0.08 * windSpd) });
  fx.sound('whoosh', { at: 0.25, pitch: 0.94, volume: Math.min(0.45, 0.18 + 0.1 * windSpd) });
  fx.sound('whoosh', { at: 2.25, pitch: 1.08, volume: Math.min(0.4, 0.16 + 0.09 * windSpd) });
}

export default defineEffect({
  id: 'wind.corner-leaves',
  title: 'Corner leaves',
  category: 'wind',
  use: 'Autumn leaves blow across the ground, bank up against a corner wall in a swirling eddy and gather into a corner drift: place it where a wall meets the ground or pass objects: false to layer over your own corner.',
  find: {
    en: [
      'autumn leaves blowing into corner',
      'leaves blowing into corner',
      'corner leaves',
      'leaf drift',
      'leaves in corner',
      'windblown autumn leaves',
      'leaf pile corner',
      'corner eddy leaves',
      'blowing autumn leaves',
      'leaves gathering in corner',
    ],
    zh: [
      '秋叶吹进角落',
      '落叶吹向墙角',
      '墙角落叶',
      '落叶堆积角落',
      '秋风扫落叶',
      '角落旋风落叶',
    ],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  extent: 2.65,
  extentMax: 4.8,
  kind: 'motes',
  objects: ['corner'],
  params: {
    count: {
      default: 28,
      min: 10,
      max: 60,
      about: 'Number of leaves blowing across the ground into the corner.',
    },
    windSpeed: {
      default: 1,
      min: 0.4,
      max: 2.2,
      about: 'Strength of the gusts sweeping leaves into the corner: 0.4 a gentle drift, 2.2 a brisk gale.',
    },
    leafSize: {
      default: 1,
      min: 0.55,
      max: 1.7,
      about: 'Size of the blowing, swirling and piled leaves relative to the default.',
    },
    pileSize: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Size and fullness of the leaf drift heaped in the corner; 0 leaves an empty corner with only blowing leaves.',
    },
    eddyHeight: {
      default: 1.7,
      min: 0.5,
      max: 2.8,
      about: 'How high the corner updraft lifts and curls leaves along the wall, in units.',
    },
    gustWidth: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Thickness of the visible wind ribbons sweeping into the corner; 0 hides the wind ribbons.',
    },
    span: {
      default: 2.8,
      min: 1.8,
      max: 4.4,
      about: 'Reach of the ground path from where leaves enter on the left to the corner wall, in units.',
    },
    dust: {
      default: 1,
      min: 0,
      max: 2.2,
      about: 'Amount of dry dust and leaf flecks kicked up by the breeze; 0 for none.',
    },
  },
  variants: {
    autumn: {
      about: 'Warm burnt orange, deep crimson and golden ochre leaves sweeping briskly into a rich corner drift.',
      colors: ['#e8681a', '#9e2315', '#f7c548', '#fff0b8'],
      params: { count: 38, pileSize: 1.45, leafSize: 1.15, windSpeed: 1.2 },
    },
    gale: {
      about: 'A fierce blustery squall whipping dense leaves high up the corner wall with bold wind ribbons and heavy dust.',
      colors: ['#d68332', '#6e3214', '#ffe184'],
      speed: 1.3,
      params: { count: 50, windSpeed: 2.0, eddyHeight: 2.3, gustWidth: 1.8, dust: 1.9 },
    },
    sakura: {
      about: 'Soft cherry blossom petals drifting gently into a pale courtyard corner with light air streaks and no dust.',
      colors: ['#ff9bc4', '#d44c88', '#fff2f7'],
      speed: 0.8,
      params: { count: 34, windSpeed: 0.65, leafSize: 0.82, pileSize: 1.2, dust: 0 },
      parts: { dust: { off: true } },
    },
    bareWall: {
      about: 'Loose leaves blowing across an open floor into a clean corner with no standing pile and no wind ribbons.',
      colors: ['#74c947', '#2b7a38', '#d4f570'],
      params: { count: 24, pileSize: 0, gustWidth: 0, eddyHeight: 1.6 },
      parts: { leafPile: { off: true }, gusts: { off: true } },
    },
    dusk: {
      about: 'Deep twilight violet and amber leaves curling slowly in a shadowed alley corner.',
      colors: ['#9b52d6', '#3d1c66', '#f29c4b'],
      speed: 0.72,
      params: { count: 22, windSpeed: 0.55, leafSize: 1.25, pileSize: 1.5, eddyHeight: 0.9, dust: 0.6 },
    },
    scraps: {
      about: 'Pale paper and muted tan litter scraps skittering low across a dusty pavement into a weathered stone corner.',
      colors: ['#d6cebe', '#6e6860', '#aba08e'],
      glow: 0.3,
      params: { count: 38, windSpeed: 1.12, leafSize: 0.72, pileSize: 0.88, eddyHeight: 0.72, gustWidth: 0.55, span: 3.0, dust: 1.1 },
      parts: {
        corner: { colors: ['#8e9299', '#62666e', '#b5b9c0'] },
        gusts: { colors: ['#a6a095', '#78736a', '#cfc9bc'], brightness: 0.65 },
      },
    },
    leatherScraps: {
      about: 'Thick, heavy leather offcuts in warm browns and oxblood skitter low across a dark workshop floor into a corner heap.',
      colors: ['#7d4421', '#3c1f13', '#b06a2c', '#d9a768'],
      glow: 0.1,
      speed: 0.9,
      params: { count: 30, windSpeed: 0.96, leafSize: 1.12, pileSize: 1.2, eddyHeight: 0.55, gustWidth: 0.5, span: 2.9, dust: 0.7 },
      parts: {
        corner: { colors: ['#6e5a48', '#44382c', '#947a60'] },
        gusts: { colors: ['#b09a80', '#7d6a56', '#d6c2a4'], brightness: 0.62 },
      },
    },
    cornerDust: {
      about: 'A low gust sweeps tan dust across the floor and curls it up the wall in a tight corner eddy.',
      colors: ['#b89672', '#907258', '#d2ae82', '#e3c8a2'],
      glow: 0.08,
      density: 2,
      params: { pileSize: 0, windSpeed: 1.26, eddyHeight: 1.08, gustWidth: 0.85, span: 2.35, dust: 2.2 },
      parts: {
        corner: { colors: ['#aba9a7', '#858183', '#d2cabc'], brightness: 1.25 },
        blowingLeaves: { off: true },
        leafPile: { off: true },
        eddyLeaves: { off: true },
        dust: { size: 0.86 },
      },
    },
    glintEddy: {
      about: 'Small metallic mica flakes tumbling and flashing bright glints as they circle in a swirling wind eddy.',
      colors: ['#96b0ca', '#495b70', '#f5e6ba', '#ffffff'],
      glow: 1.55,
      speed: 1.12,
      params: { count: 52, windSpeed: 1.05, leafSize: 0.56, pileSize: 0, eddyHeight: 1.45, gustWidth: 0.9, span: 2.0, dust: 1.05 },
      parts: {
        corner: { off: true },
        leafPile: { off: true },
        gusts: { colors: ['#6683a1', '#3b5069', '#bad4ed'], brightness: 0.6 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
