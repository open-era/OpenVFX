import { clamp01, defineEffect, ease, keys, type Fx, type Role, type Vec2, type Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { eggTrayCard } from '../../shapes/egg-tray.ts';

type Knob = 'columns' | 'rows' | 'spacing' | 'eggSize' | 'drop' | 'bounce' | 'stagger' | 'lean';

const DURATION = 2.6;
/** Visual fall gravity of the eggs, units/s squared. */
const GRAV = 16;
/** First row leaves the top of its drop at this time. */
const T0 = 0.12;
const Z_TOP = 0.13;
const Z_LIP = 0.23;
const Z_BOWL = 0.055;
const Z_CUP = 0.02;
const Z_SIT = 0.04;
const RIM = 0.17;
const SEG = 12;
/** Flat hosts foreshorten ground meshes with cos 30°. */
const FLAT_Z = Math.sqrt(0.75);

/** Egg solid in local units: height 1, widest radius 0.40, resting on its base. */
const EGG_PROFILE: readonly Vec2[] = [[0, 0], [0.27, 0.06], [0.4, 0.33], [0.39, 0.56], [0.31, 0.79], [0, 1]];
const EGG_SOLID = { kind: 'lathe' as const, profile: EGG_PROFILE, segments: 10 };

interface TrayBuild {
  geometry: { kind: 'custom'; positions: number[]; indices: number[] };
  halfW: number;
  halfD: number;
  cupR: number;
  gridW: number;
  gridD: number;
}

/** Ground solid [right, away, up]: a shallow moulded tray with one dished cup per grid cell and a rim round it. */
function buildTray(cols: number, rows: number, pitch: number): TrayBuild {
  const cupR = pitch * 0.45;
  const gridW = cols * pitch * 0.5;
  const gridD = rows * pitch * 0.5;
  const halfW = gridW + RIM;
  const halfD = gridD + RIM;
  const positions: number[] = [];
  const indices: number[] = [];
  const tri = (a: Vec3, b: Vec3, c: Vec3): void => {
    const i = positions.length / 3;
    positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    indices.push(i, i + 1, i + 2);
  };
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): void => { tri(a, b, c); tri(a, c, d); };
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cx = (c - (cols - 1) / 2) * pitch;
      const cy = ((rows - 1) / 2 - r) * pitch;
      const bp: Vec3[] = [], rp: Vec3[] = [], mp: Vec3[] = [];
      for (let i = 0; i < SEG; i += 1) {
        const a = Math.PI / 4 + (i / SEG) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const rb = (pitch * 0.5) / Math.max(Math.abs(ca), Math.abs(sa));
        bp.push([cx + ca * rb, cy + sa * rb, Z_TOP]);
        rp.push([cx + ca * cupR, cy + sa * cupR, Z_TOP]);
        mp.push([cx + ca * cupR * 0.6, cy + sa * cupR * 0.6, Z_BOWL]);
      }
      const centre: Vec3 = [cx, cy, Z_CUP];
      for (let i = 0; i < SEG; i += 1) {
        const j = (i + 1) % SEG;
        quad(rp[i]!, bp[i]!, bp[j]!, rp[j]!);
        quad(mp[i]!, rp[i]!, rp[j]!, mp[j]!);
        tri(centre, mp[i]!, mp[j]!);
      }
    }
  }
  // Inner step round the cup grid up to the raised lip, the lip top, then the four outer walls.
  quad([gridW, -gridD, Z_TOP], [-gridW, -gridD, Z_TOP], [-gridW, -gridD, Z_LIP], [gridW, -gridD, Z_LIP]);
  quad([-gridW, gridD, Z_TOP], [gridW, gridD, Z_TOP], [gridW, gridD, Z_LIP], [-gridW, gridD, Z_LIP]);
  quad([-gridW, -gridD, Z_TOP], [-gridW, gridD, Z_TOP], [-gridW, gridD, Z_LIP], [-gridW, -gridD, Z_LIP]);
  quad([gridW, gridD, Z_TOP], [gridW, -gridD, Z_TOP], [gridW, -gridD, Z_LIP], [gridW, gridD, Z_LIP]);
  quad([-halfW, -halfD, Z_LIP], [halfW, -halfD, Z_LIP], [gridW, -gridD, Z_LIP], [-gridW, -gridD, Z_LIP]);
  quad([halfW, halfD, Z_LIP], [-halfW, halfD, Z_LIP], [-gridW, gridD, Z_LIP], [gridW, gridD, Z_LIP]);
  quad([-halfW, halfD, Z_LIP], [-halfW, -halfD, Z_LIP], [-gridW, -gridD, Z_LIP], [-gridW, gridD, Z_LIP]);
  quad([halfW, -halfD, Z_LIP], [halfW, halfD, Z_LIP], [gridW, gridD, Z_LIP], [gridW, -gridD, Z_LIP]);
  quad([-halfW, -halfD, 0], [halfW, -halfD, 0], [halfW, -halfD, Z_LIP], [-halfW, -halfD, Z_LIP]);
  quad([halfW, halfD, 0], [-halfW, halfD, 0], [-halfW, halfD, Z_LIP], [halfW, halfD, Z_LIP]);
  quad([-halfW, halfD, 0], [-halfW, -halfD, 0], [-halfW, -halfD, Z_LIP], [-halfW, halfD, Z_LIP]);
  quad([halfW, -halfD, 0], [halfW, halfD, 0], [halfW, halfD, Z_LIP], [halfW, -halfD, Z_LIP]);
  return { geometry: { kind: 'custom', positions, indices }, halfW, halfD, cupR, gridW, gridD };
}

/** A flat ground ellipse solid for the tray's floor contact shadow. */
function shadowSolid(rx: number, ry: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const n = 20;
  const positions: number[] = [0, 0, 0];
  const indices: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    positions.push(Math.cos(a) * rx, Math.sin(a) * ry, 0);
  }
  for (let i = 0; i < n; i += 1) indices.push(0, 1 + i, 1 + ((i + 1) % n));
  return { kind: 'custom', positions, indices };
}

interface EggState {
  cx: number;
  cy: number;
  at: number;
  ox: number;
  oy: number;
  yaw: number;
  spin: number;
  lean: number;
  tilt0: number;
  wob: number;
  sizeK: number;
  row: number;
  col: number;
}

/** Shared builder for the full motion and its calm version. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const { columns, rows, spacing, eggSize, drop, bounce, stagger, lean } = fx.p as Record<Knob, number>;
  const cols = Math.max(2, Math.min(4, Math.round(columns)));
  const nRows = Math.max(1, Math.min(3, Math.round(rows)));
  const pitch = spacing;
  const tray = buildTray(cols, nRows, pitch);
  const dur = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const gone = dur - 0.03;
  const presence = (t: number): number => (t >= gone ? 0 : ease.smooth(clamp01(t / 0.11)) * ease.smooth(clamp01((gone - t) / 0.27)));
  const grav = fx.look.gravity;
  const dropH = drop * (calm ? 0.52 : 1) * (grav > 0 ? 1 : 0.55);
  const tFall = Math.sqrt((2 * dropH) / GRAV);
  const bounceR = bounce * (calm ? 0.28 : 1);
  const hopDur: number[] = [];
  let hopSum = 0;
  for (let h = 1; h <= 3; h += 1) {
    const th = 2 * (bounceR ** h) * tFall;
    hopDur.push(th);
    hopSum += th;
  }
  const settleWindow = tFall + hopSum + 0.16;
  const colDelay = stagger * 0.2 * (calm ? 0.75 : 1);
  const rowStart = (r: number): number => T0 + r * stagger;

  const eggs: EggState[] = [];
  for (let r = 0; r < nRows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const drift = calm ? 0.35 : 1;
      eggs.push({
        cx: (c - (cols - 1) / 2) * pitch,
        cy: ((nRows - 1) / 2 - r) * pitch,
        at: rowStart(r) + c * colDelay,
        ox: fx.rand.range(-0.28, 0.28) * drift,
        oy: fx.rand.range(-0.2, 0.2) * drift,
        yaw: fx.rand.angle(),
        spin: fx.rand.range(-1.9, 1.9) * (calm ? 0.25 : 1),
        lean: fx.rand.range(-1, 1) * lean * (calm ? 0.65 : 1),
        tilt0: fx.rand.range(-0.85, 0.85) * (calm ? 0.3 : 1),
        wob: fx.rand.range(-0.26, 0.26) * (0.45 + bounceR) * (calm ? 0 : 1),
        sizeK: 1 + fx.rand.range(-0.045, 0.045),
        row: r,
        col: c,
      });
    }
  }

  const heightAt = (tau: number): number => {
    if (tau < tFall) {
      const q = Math.max(0, tau) / tFall;
      return Z_SIT + dropH * (1 - q * q);
    }
    let t = tau - tFall;
    for (let h = 0; h < 3; h += 1) {
      const hd = hopDur[h]!;
      if (t < hd) {
        const v = (bounceR ** (h + 1)) * GRAV * tFall;
        return Z_SIT + Math.max(0, v * t - 0.5 * GRAV * t * t);
      }
      t -= hd;
    }
    return Z_SIT;
  };
  const eggPos = (egg: EggState, tau: number): Vec3 => {
    const q = Math.min(1, Math.max(0, tau) / tFall);
    return [egg.cx + egg.ox * (1 - q), egg.cy + egg.oy * (1 - q), heightAt(tau)];
  };
  const eggTilt = (egg: EggState, tau: number): number => {
    const q = Math.min(1, Math.max(0, tau) / tFall);
    const after = Math.max(0, tau - tFall);
    const wob = egg.wob * Math.exp(-5.2 * after) * Math.sin(25 * after);
    return egg.lean + (egg.tilt0 - egg.lean) * (1 - ease.smooth(q)) + wob;
  };
  const eggRot = (egg: EggState, tau: number): number => {
    const q = Math.min(1, Math.max(0, tau) / tFall);
    return egg.yaw + egg.spin * (1 - ease.smooth(q));
  };

  // Contact shadow lying on the floor under the tray (drawn before it so flat hosts layer it underneath).
  const shRx = tray.halfW * 1.04;
  const shRy = tray.halfD * 1.04;
  const shadowW = (u: number): number => shRx * presence(u * dur);
  const shadowH = (u: number): number => 0.5 * shRy * presence(u * dur);
  fx.mesh({
    name: 'tray', at: 0, dur, geometry: shadowSolid(shRx, shRy), variation: 0, spin: 0,
    pos: [0, 0, 0.004],
    size: (u: number) => presence(u * dur),
    alpha: 0.3,
    color: 'secondary', color2: 'secondary', color3: 'secondary', rim: 0, emissive: 0,
    fallback: {
      shape: disc,
      spec: {
        at: 0, dur, pos: [0, FLAT_Z * 0.004],
        size: [shadowW, shadowH],
        color: 'secondary', color2: 'secondary', alpha: 0.3, glow: 0, p: { radius: 0.86, hole: -0.1, bloom: 0 },
      },
    },
  });

  // Tray solid on the floor; its top-view card stands in during the flat 2D projection.
  const cardW = (u: number): number => tray.halfW * presence(u * dur);
  const cardH = (u: number): number => 0.5 * tray.halfD * presence(u * dur);
  fx.mesh({
    name: 'tray', at: 0, dur, geometry: tray.geometry, variation: 0, spin: 0,
    size: (u: number) => presence(u * dur),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.45, emissive: 0.06,
    fallback: {
      shape: eggTrayCard,
      spec: {
        at: 0, dur,
        pos: [0, FLAT_Z * Z_TOP],
        size: [cardW, cardH],
        color: 'secondary', color2: 'accent', color3: 'primary', glow: 0,
        p: {
          cols, rows: nRows,
          dx: pitch / tray.halfW, dy: pitch / tray.halfD,
          cupU: tray.cupR / tray.halfW, cupV: tray.cupR / tray.halfD,
          aspect: tray.halfW / (0.5 * tray.halfD),
        },
      },
    },
  });

  // One solid egg per cup, dropping in, hopping in its cup and settling with a small wobble.
  for (const egg of eggs) {
    const layerDur = dur - egg.at;
    fx.mesh({
      name: 'eggs', at: egg.at, dur: layerDur, geometry: EGG_SOLID, variation: 0, spin: 0,
      size: (u: number) => eggSize * egg.sizeK * presence(egg.at + u * layerDur),
      pos: (u: number) => eggPos(egg, u * layerDur),
      rot: (u: number) => eggRot(egg, u * layerDur),
      tilt: (u: number) => eggTilt(egg, u * layerDur),
      color: 'primary', color2: 'secondary', color3: 'core',
      rim: 0.74, emissive: 0.12, fallback: 'none',
    });
    fx.sound('tick', { at: egg.at + tFall, pitch: 0.95 + egg.col * 0.09 + egg.row * 0.07, volume: 0.22 });
  }

  // Dust puffs kicked up around each row as its eggs land, spread along the row in space.
  const rowSpan = (cols - 1) * pitch + tray.cupR * 2.2;
  for (let r = 0; r < nRows; r += 1) {
    const awayRow = ((nRows - 1) / 2 - r) * pitch;
    const land = rowStart(r) + tFall;
    const emit = (cols - 1) * colDelay + 0.16;
    const flatRowY = 0.5 * awayRow + FLAT_Z * 0.18;
    const yDust = Math.min(0.42, Math.max(0.18, 0.5 * (flatRowY + 0.2)));
    fx.field({
      name: 'dust', at: Math.max(0, land - 0.02), emit,
      count: Math.max(4, Math.round(cols * 13 * fx.intensity * (calm ? 0.55 : 1))),
      sprite: 'puff', life: [0.3, 0.54], size: [0.05 * k, 0.095 * k],
      from3d: { shape: 'box', at: [0, yDust, -awayRow], w: rowSpan, h: 0.12, d: pitch * 0.7 },
      dir: Math.PI / 2, spread: 2.5, tilt: 0, speed: [0.32 * k, 1.0 * k], drag: 3.0, gravity: 0.85,
      spin: [-3, 3], sizeOver: keys([0, 0.62], [0.16, 1], [0.72, 0.72], [1, 0]),
      alphaOver: keys([0, 0.12], [0.14, 1], [0.66, 0.72], [1, 0]),
      color: ['accent', 'primary', 'secondary'] as Role[], glow: 0.55,
    });
  }

  // A soft twinkle over the finished tray once the last egg has settled.
  const lastRow = nRows - 1;
  const lastAt = rowStart(lastRow) + (cols - 1) * colDelay;
  const lastSettle = lastAt + settleWindow;
  const shineAt = Math.min(lastSettle, dur - 0.5);
  const shineDur = Math.max(0.3, dur - shineAt);
  const shineEmit = Math.min(0.12, shineDur * 0.35);
  const shineMax = Math.min(0.5, Math.max(0.12, shineDur - shineEmit - 0.05));
  fx.field({
    name: 'shine', at: shineAt, emit: shineEmit,
    count: Math.max(6, Math.round(8 * cols * nRows * fx.intensity * (calm ? 0.5 : 1))),
    sprite: 'flare', life: [shineMax * 0.55, shineMax], size: [0.13 * k, 0.25 * k],
    from3d: { shape: 'box', at: [0, 0.3, 0], w: tray.gridW * 1.7, h: 0.34, d: tray.gridD * 1.5 },
    dir: Math.PI / 2, spread: 2.6, tilt: 0, speed: [0.32 * k, 0.95 * k], drag: 1.9, gravity: 0.18,
    spin: [-2.2, 2.2], sizeOver: (u: number) => Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.04)), 0.8),
    alphaOver: keys([0, 0.06], [0.12, 1], [0.68, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'] as Role[], glow: 0.85,
  });
  fx.sound('chime', { at: lastSettle, pitch: 1.1, volume: 0.28 });
}

export default defineEffect({
  id: 'pickup.egg-tray-fill',
  title: 'Egg tray fill',
  category: 'pickup',
  use: 'Play at an egg tray or packing point to bounce a run of eggs row by row into its separate cups.',
  find: {
    en: ['eggs bouncing into tray rows', 'eggs settling in egg tray', 'egg tray fill', 'bouncing eggs into carton cups', 'eggs drop into tray rows'],
    zh: ['鸡蛋弹进蛋托', '鸡蛋落入蛋格', '蛋托装蛋', '鸡蛋弹跳归位', '鸡蛋排列进托'],
  },
  events: ['pickup.item', 'item.drop'],
  timing: 'once', duration: DURATION,
  center: [0, 0.68], extent: 1.85, extentMax: 2.15,
  kind: 'debris', objects: ['tray'],
  params: {
    columns: { default: 3, min: 2, max: 3, about: 'Number of cups across the tray.' },
    rows: { default: 2, min: 1, max: 3, about: 'Number of cup rows from back to front.' },
    spacing: { default: 0.88, min: 0.78, max: 1.02, about: 'Distance between neighbouring cups.' },
    eggSize: { default: 0.62, min: 0.5, max: 0.72, about: 'Height of a settled egg.' },
    drop: { default: 1.45, min: 0.9, max: 1.65, about: 'Height each egg falls from above its cup.' },
    bounce: { default: 0.36, min: 0.14, max: 0.44, about: 'Rebound speed kept after each landing, as a fraction.' },
    stagger: { default: 0.26, min: 0.16, max: 0.28, about: 'Seconds between one row starting its drop and the next row starting.' },
    lean: { default: 0.14, min: 0.03, max: 0.3, about: 'How far a settled egg may lean from upright, in radians.' },
  },
  variants: {
    highBounce: {
      about: 'Eggs fall from high overhead and take tall springy hops before settling into their cups.',
      params: { drop: 1.65, bounce: 0.44, stagger: 0.28, lean: 0.2 },
      speed: 1.05,
    },
    compactFour: {
      about: 'Four big eggs fill a small two-by-two tray with quick, low bounces.',
      params: { columns: 2, rows: 2, spacing: 0.94, eggSize: 0.7, drop: 1.15, bounce: 0.32, stagger: 0.2, lean: 0.1 },
      colors: ['#f2dcae', '#c18744', '#fff6dd'],
    },
    deepRows: {
      about: 'Nine small eggs drop steadily into three full rows of a deeper tray.',
      params: { columns: 3, rows: 3, spacing: 0.86, eggSize: 0.55, stagger: 0.2, drop: 1.35 },
      speed: 0.92,
    },
    quickTumble: {
      about: 'Small eggs rattle in quickly with brisk tumbling hops and a big twinkle at the end.',
      params: { columns: 3, rows: 2, spacing: 0.82, eggSize: 0.54, drop: 0.95, bounce: 0.36, stagger: 0.16, lean: 0.24 },
      speed: 1.15,
      parts: { shine: { size: 1.25 } },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
