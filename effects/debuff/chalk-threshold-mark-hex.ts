import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { chalkHexStroke, chalkNibSpark, stoneDoorstep } from '../../shapes/debuff-chalk-threshold-mark-hex.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'strokeSpeed' | 'chalkDustCount' | 'stepWidth' | 'strokeWidth' | 'glyphCount' | 'sealGlow' | 'gritCount' | 'doorGap';

const DUR = 1.45;
const UP = Math.PI / 2;

interface DustParticle {
  born: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  rot: number;
  spin: number;
  role: 'primary' | 'core';
}

interface DustState {
  spawned: boolean;
  items: DustParticle[];
}

/** Shared exit envelope so the doorstep and chalk hex fade/close cleanly well before DUR. */
function stepClose(u: number, flat: boolean): number {
  if (u <= 0.71) return 1;
  const s = 1 - ease.in(clamp01((u - 0.71) / 0.19));
  if (flat && s < 0.3) return 0;
  return Math.max(0, s);
}

/** Both normal and reduced-motion versions share one builder so every part and parameter stays aligned. */
function make(fx: Fx<Param>, calm: boolean): void {
  const spd = fx.p.strokeSpeed;
  const dustCount = Math.round(fx.p.chalkDustCount * fx.intensity);
  const stepW = fx.p.stepWidth;
  const strokeW = fx.p.strokeWidth;
  const glyphs = Math.round(fx.p.glyphCount);
  const sGlow = fx.p.sealGlow;
  const gritCount = fx.p.gritCount * fx.intensity;
  const gap = fx.p.doorGap;
  const seed = fx.rand.next();
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Drawing spans from drawStart to drawEnd (faster strokeSpeed finishes sooner and holds the cursed seal longer).
  const drawStart = 0.04;
  const drawSpan = Math.max(0.28, Math.min(0.76, 0.56 / Math.sqrt(spd)));
  const drawEnd = drawStart + drawSpan;
  const drawStartU = drawStart / DUR;
  const drawEndU = drawEnd / DUR;

  const stepHalfW = stepW * 1.1;
  const stepHalfH = 0.98 * gap;
  const lineHalfX = stepHalfW * 0.67;
  const lineBaseY = -0.1 * stepHalfH;

  const progressAt = (tSec: number): number => clamp01((tSec - drawStart) / Math.max(0.05, drawSpan));
  const tipPosAt = (tSec: number): [number, number] => {
    const p = progressAt(tSec);
    const x = -lineHalfX + 2 * lineHalfX * p;
    const wave = (0.026 * Math.sin(p * 9.5 + seed * TAU) + 0.012 * Math.cos(p * 21)) * stepHalfH;
    return [x, wave];
  };
  const sealAt = (u: number): number => {
    if (u < drawEndU) return 0;
    const f = clamp01((u - drawEndU) / 0.16);
    const fadeOut = u > 0.74 ? 1 - ease.in(clamp01((u - 0.74) / 0.18)) : 1;
    return ease.out(f) * fadeOut;
  };
  const exitAlpha = (u: number): number => {
    if (flat) return 1;
    if (u < 0.06) return 0.55 + 0.45 * ease.out(u / 0.06);
    if (u <= 0.71) return 1;
    return 1 - ease.in(clamp01((u - 0.71) / 0.19));
  };

  const gritPaint = fx.look.backdrop === 'light' ? 'accent' : (['core', 'accent', 'accent'] as const);

  // ---- Standing 3D carved doorway jamb plinths flanking the stone doorstep on both sides.
  const jambHalfW = (0.12 * stepHalfW) / stepHalfH;
  const jambH = 0.94;
  const jambDepth = 0.72;
  const jambBevel = Math.min(0.045, jambHalfW * 0.32, jambDepth * 0.25);
  const jambGeo = {
    kind: 'extrude' as const,
    outline: [
      [-jambHalfW, 0] as const,
      [jambHalfW, 0] as const,
      [jambHalfW, jambH] as const,
      [-jambHalfW, jambH] as const,
    ],
    depth: jambDepth,
    bevel: jambBevel,
  };
  const jambExitScale = (u: number): number => {
    if (u <= 0.71) return 1;
    const s = 1 - ease.in(clamp01((u - 0.71) / 0.1));
    return flat && s < 0.3 ? 0 : Math.max(0, s);
  };
  const jambAlpha = (u: number): number => {
    if (flat) return 1;
    if (u < 0.06) return 0.55 + 0.45 * ease.out(u / 0.06);
    if (u <= 0.71) return 1;
    return 1 - ease.in(clamp01((u - 0.71) / 0.1));
  };
  for (const side of [-1, 1] as const) {
    fx.mesh({
      name: 'doorstep', dur: DUR,
      pos: [side * 0.77 * stepHalfW, 0, 0],
      geometry: jambGeo,
      size: (u) => stepHalfH * jambExitScale(u),
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: jambAlpha,
      emissive: soft ? 0.22 : 0.04,
      rim: 0.45,
      fallback: 'none',
    });
  }

  // ---- Weathered stone doorstep flanked by left and right doorway jambs, lying flush on the floor.
  fx.shape(stoneDoorstep, {
    name: 'doorstep', space: 'ground', dur: DUR, pos: [0, -lineBaseY, 0.02],
    size: [
      (u) => stepHalfW * stepClose(u, flat),
      (u) => stepHalfH * stepClose(u, flat),
    ],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.14 : 0.02,
    alpha: exitAlpha,
    p: { seal: sealAt, seed },
  });

  // ---- Hand-drawn crumbly chalk line and occult ward notches sweeping left-to-right across the floor sill.
  fx.shape(chalkHexStroke, {
    name: 'chalkMark', space: 'ground', dur: DUR, pos: [0, -lineBaseY, 0.05],
    size: [
      (u) => stepHalfW * stepClose(u, flat),
      (u) => stepHalfH * stepClose(u, flat),
    ],
    color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.55 * clamp01(0.55 + 0.35 * sGlow) : 0.06,
    alpha: exitAlpha,
    p: {
      progress: (u) => progressAt(u * DUR),
      width: strokeW,
      glyphs,
      seal: sealAt,
      seed,
    },
  });

  // ---- Cursed threshold seal halo expanding across the doorstep when the chalk stroke touches the far jamb.
  const sealRx = stepW * (0.86 + 0.18 * sGlow);
  const sealRy = sealRx * 0.48;
  const sealDur = Math.max(0.28, DUR - drawEnd - 0.14);
  if (flat) {
    fx.shape(solidRing, {
      name: 'hexHalo', space: 'ground', at: drawEnd, dur: sealDur, pos: [0, 0, 0.07], size: [sealRx, sealRy],
      color: 'accent', color2: 'primary', glow: 0,
      p: {
        radius: ramp(0.25, 0.94, ease.outCubic),
        width: (u) => {
          const w = 0.098 * chunk * clamp01(0.6 + 0.3 * sGlow) * (1 - u);
          return w < 0.042 * chunk ? 0 : w;
        },
      },
    });
  } else {
    fx.shape(ring, {
      name: 'hexHalo', space: 'ground', at: drawEnd, dur: sealDur, pos: [0, 0, 0.07], size: [sealRx * 1.15, sealRy * 1.15],
      color: 'accent', color2: 'core', glow: 0.85,
      alpha: keys([0, 0], [0.14, 0.92 * clamp01(0.55 + 0.35 * sGlow)], [0.6, 0.5], [0.92, 0]),
      p: {
        radius: ramp(0.24 / 1.15, 0.92 / 1.15, ease.outCubic),
        width: ramp(0.105 / 1.15, 0.025 / 1.15, ease.out),
      },
    });
  }

  // ---- Ghostly unseen chalk tip gliding steadily across the stone sill while drawing, then vanishing at seal.
  const nibSize = (0.42 + 0.09 * strokeW) * Math.sqrt(stepW / 1.75);
  fx.shape(chalkNibSpark, {
    name: 'chalkTip', at: drawStart, dur: drawSpan + 0.06,
    pos: (u) => {
      const tSec = drawStart + u * (drawSpan + 0.06);
      const [tx, wave] = tipPosAt(Math.min(tSec, drawEnd));
      const lift = u > 0.86 ? ease.in((u - 0.86) / 0.14) * 0.25 : 0;
      return [tx, 0.05 + nibSize * 0.5 + lift, -wave];
    },
    size: (u) => {
      if (u < 0.08) return nibSize * (0.45 + 0.55 * ease.out(u / 0.08));
      if (u <= 0.84) return nibSize;
      const s = 1 - ease.in(clamp01((u - 0.84) / 0.16));
      return flat && s < 0.3 ? 0 : nibSize * s;
    },
    color: 'core', color2: 'accent', color3: 'primary', glow: soft ? 0.72 : 0.06,
    alpha: flat ? 1 : keys([0, 0.6], [0.1, 1], [0.84, 1], [1, 0]),
    p: { tilt: calm ? 0.36 : 0.44 },
  });

  // ---- Fine chalk dust puffs lifting directly behind the moving chalk tip, responding to real gravity, wind & floor.
  if (dustCount > 0) {
    const dustSizeBase = (0.11 + 0.03 * strokeW) / Math.sqrt(chunk);
    const dustRoleAlt: 'primary' | 'core' = fx.look.backdrop === 'light' ? 'primary' : 'core';
    fx.sim<DustState>({
      name: 'chalkDust',
      init() {
        return { spawned: false, items: [] };
      },
      step(state, dt, t, rng, io) {
        if (!state.spawned) {
          state.spawned = true;
          const total = Math.max(1, Math.round(dustCount * io.density));
          for (let i = 0; i < total; i += 1) {
            const frac = (i + rng.next() * 0.7) / total;
            const born = drawStart + frac * drawSpan;
            const [tx, wave] = tipPosAt(born);
            const life = Math.min(0.42 + rng.next() * 0.24, Math.max(0.18, DUR - born - 0.12));
            state.items.push({
              born,
              life,
              x: tx + (rng.next() - 0.5) * 0.1,
              y: 0.14 + rng.next() * 0.1,
              z: -wave + (rng.next() - 0.5) * 0.22,
              vx: -0.35 + (rng.next() - 0.5) * 0.65,
              vy: 0.52 + rng.next() * 0.62,
              vz: (rng.next() - 0.5) * 0.52,
              size: dustSizeBase * (0.75 + rng.next() * 0.55),
              rot: rng.next() * TAU,
              spin: calm ? 0 : (rng.next() - 0.5) * 2.2,
              role: i % 2 === 0 ? dustRoleAlt : 'primary',
            });
          }
        }
        const dragMul = Math.exp(-2.1 * dt);
        for (const p of state.items) {
          if (t >= p.born && t <= p.born + p.life) {
            // Buoyant dust lift scaled by io.gravity plus lateral io.wind push; clamp to game floor if set.
            p.vx = (p.vx + io.wind * dt) * dragMul;
            p.vy = (p.vy + 1.35 * io.gravity * dt) * dragMul;
            p.vz *= dragMul;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            if (io.floor && p.y < io.floor.y) {
              p.y = io.floor.y;
              p.vy = Math.abs(p.vy) * io.floor.bounce;
              p.vx *= 1 - io.floor.friction;
            }
            p.rot += p.spin * dt;
          }
        }
      },
      draw(state, pen, t) {
        for (const p of state.items) {
          if (t >= p.born && t < p.born + p.life) {
            const u = clamp01((t - p.born) / Math.max(p.life, 0.01));
            const sc = flat
              ? (u > 0.82 ? 0 : keys([0, 0.45], [0.22, 1], [0.76, 0.82], [0.82, 0])(u))
              : (0.45 + 0.9 * ease.outCubic(u));
            const al = flat ? 0.84 : (0.58 * fade(0.12, 0.45)(u));
            if (sc > 0.01 && al > 0.01) {
              pen.mark({
                sprite: 'puff',
                x: p.x,
                y: p.y,
                z: p.z,
                size: p.size * sc,
                rot: p.rot,
                color: p.role,
                alpha: al,
                glow: soft ? 0.35 : 0,
              });
            }
          }
        }
      },
    });
  }

  // ---- Crumbled chalk grains & stone grit tumbling onto the worn doorstep edges under positive gravity.
  if (gritCount > 0) {
    fx.sprites({
      name: 'chalkGrit', at: drawStart + 0.02, sprite: 'shard', count: gritCount, emit: drawSpan,
      life: [0.3, 0.54], from: { shape: 'box', w: lineHalfX * 1.85, h: 0.14, at: [0, 0.08] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.55 * (0.3 + 0.7 * p.u),
      dir: UP, spread: 1.9, speed: [0.75, 1.85], gravity: 6.8, drag: 1.3,
      size: [0.042, 0.078], aspect: pix ? [1, 1.3] : [1.2, 2.0], rot: pix ? 0 : [0, TAU],
      spin: calm || pix ? 0 : [-9, 9],
      sizeOver: pix ? keys([0, 0.6], [0.22, 1], [0.76, 0.78], [1, 0]) : fall(0.45),
      alphaOver: pix ? undefined : fade(0.08, 0.42),
      color: gritPaint, glow: 0.82,
    });
  }

  // ---- Threshold light that rises steadily as the line draws and flares when the hex seals.
  fx.light({
    name: 'light', dur: DUR,
    pos: [0, 0.14],
    color: 'primary',
    radius: 2.2 * stepW + 0.7,
    intensity: (u) => {
      if (u < drawStartU) return 0.25;
      if (u <= drawEndU) return 0.55 * clamp01(0.6 + 0.3 * sGlow);
      const after = clamp01((u - drawEndU) / Math.max(0.1, 0.9 - drawEndU));
      return (1.05 * bump(0.2)(after)) * clamp01(0.55 + 0.4 * sGlow);
    },
  });

  // ---- Chalk scrape along stone + eerie threshold seal chime on closure.
  fx.sound('whoosh', { at: drawStart, volume: 0.34, pitch: 1.45 * Math.sqrt(spd) });
  fx.sound('sparkle', { at: drawEnd, volume: 0.44, pitch: 0.86 });
  if (!calm) {
    fx.feel({ at: drawEnd, shake: 0.032 * clamp01(sGlow * 0.75), zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'debuff.chalk-threshold-mark-hex',
  title: 'Chalk Threshold Mark Hex',
  category: 'debuff',
  kind: 'trace',
  use: 'An unseen hand draws a crumbly chalk hex line and ward notches across a worn stone doorstep from jamb to jamb, lifting chalk dust and tumbling grit before sealing the doorway with an eerie halo.',
  find: {
    en: ['chalk line', 'threshold hex', 'doorstep curse', 'chalk ward', 'folk magic', 'cursed doorway', 'chalk dust', 'ward mark', 'doorway seal'],
    zh: ['门槛粉笔咒', '粉笔线', '门槛诅咒', '粉笔灰', '门框结界', '封印符文'],
  },
  events: ['attack.warning', 'ui.select'],
  timing: 'once',
  duration: DUR,
  extent: 2.15,
  center: [0, 0.08],
  // At stepWidth 2.45, doorGap 1.7 and sealGlow 2, the stone sill, seal halo and dust puffs stay inside 3.65 units.
  extentMax: 3.65,
  elemental: true,
  source: 'chalk-threshold-mark-hex/chalk-threshold-stroke-draw',
  params: {
    strokeSpeed: { default: 1, min: 0.55, max: 1.85, about: 'Pace at which the unseen hand draws the chalk line from one doorway jamb to the other.' },
    chalkDustCount: { default: 18, min: 0, max: 38, about: 'Fine chalk dust puffs lifting off behind the gliding chalk tip; 0 for none.' },
    stepWidth: { default: 1.75, min: 1.05, max: 2.45, about: 'Span of the worn stone doorstep between the left and right doorway jambs, in units.' },
    strokeWidth: { default: 1, min: 0.5, max: 1.85, about: 'Thickness and crumbly chalk grain weight of the drawn threshold stroke.' },
    glyphCount: { default: 3, min: 1, max: 5, about: 'Number of occult hex ward notches crossed into the chalk line along the step; rounded to a whole number.' },
    sealGlow: { default: 1, min: 0.35, max: 2, about: 'Brightness and reach of the cursed halo pulsing outward when the chalk line closes.' },
    gritCount: { default: 16, min: 0, max: 36, about: 'Crumbled chalk crumbs and stone grit tumbling onto the worn step edges; 0 for none.' },
    doorGap: { default: 1, min: 0.5, max: 1.7, about: 'Depth of the stone threshold slab and height of the flanking doorway jamb blocks.' },
  },
  variants: {
    ashCottage: {
      about: 'A quiet folk-magic threshold: pale bone-white chalk drawn smoothly across weathered slate stone with eerie grey-teal ward glow.',
      colors: ['#d8e6e2', '#474f5c', '#74e8d8'],
      params: { strokeWidth: 1.15, glyphCount: 3, chalkDustCount: 24, sealGlow: 1.2 },
    },
    brimstoneWard: {
      about: 'A fierce crimson-and-amber doorway curse: fast heavy chalk slash with five sharp hex glyphs, intense seal flash and heavy grit.',
      colors: ['#ff8a3d', '#4f1e28', '#ffe45e'], speed: 1.3,
      params: { strokeSpeed: 1.65, strokeWidth: 1.65, glyphCount: 5, sealGlow: 1.85, gritCount: 32 },
    },
    saltLine: {
      about: 'A narrow purifying salt-and-indigo threshold line: compact step, single central ward cross, tumbling salt grains and no dust puffs.',
      colors: ['#8ec8ff', '#2c3766', '#e0f4ff'],
      params: { stepWidth: 1.25, glyphCount: 1, strokeWidth: 0.65, chalkDustCount: 0, gritCount: 30 },
    },
    widowSill: {
      about: 'A slow haunted violet doorstep mark: wide shadowed stone sill, leisurely eerie stroke, deep halo and zero loose grit.',
      colors: ['#b585ff', '#32224d', '#6ef0ff'], speed: 0.8,
      params: { strokeSpeed: 0.65, stepWidth: 2.3, doorGap: 1.45, gritCount: 0, chalkDustCount: 28 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
