import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { blendWave, signBlind, signFace } from '../../shapes/bus-rollsign-name-blend.ts';

type Params = 'nameCount' | 'rollTime' | 'signWidth' | 'signHeight' | 'nameSize' | 'blendWidth' | 'overshoot' | 'dustCount';

/** Seconds for one full cycle of destination names. A multiple of 1/3 s so stepped themes draw whole frames. */
const DURATION = 4;
/** Depth of the solid sign housing, in effect units. */
const DEPTH = 0.48;
/** Chamfer on the solid housing edges. */
const BEVEL = 0.045;
/** Bezel border width and quad margin, in vertical uv units, shared by the face, blind and blend shapes. */
const BORDER = 0.12;
const MARGIN = 0.26;
/** Height of the shader's sign box in uv units (the shader's halfBox.y). */
const BOX_Y = 0.72;
/** Name row spacing as a share of the inner window height, and rendered glyph height per fx.text size unit. */
const SPACING = 0.34;
const GLYPH = 0.375;
const CAP_SHARE = 0.4;

const NAME_ROLES: readonly Role[] = ['primary', 'accent', 'core'];
const MOTE_ROLES: readonly Role[] = ['primary', 'accent', 'core'];
const DEFAULT_NAMES: readonly string[] = ['CENTRAL', 'HARBOUR', 'DEPOT', 'MARKET'];

type HousingSolid = { kind: 'extrude'; outline: readonly (readonly [number, number])[]; depth: number; bevel: number };
type RollerSolid = { kind: 'lathe'; profile: readonly (readonly [number, number])[]; segments: number };
/** Immutable geometry (and its mesh buffers) shared by every build that asks for the same sign size. */
const housingSolids = new Map<string, HousingSolid>();
const rollerSolids = new Map<string, RollerSolid>();

/** Rounded rectangle outline in effect units [right, up], for the solid sign housing. */
function roundedOutline(w: number, h: number, r: number): readonly (readonly [number, number])[] {
  const pts: [number, number][] = [];
  const hw = w / 2;
  const hh = h / 2;
  const seg = 5;
  const corners: readonly (readonly [number, number, number])[] = [
    [hw - r, hh - r, 0],
    [-hw + r, hh - r, Math.PI / 2],
    [-hw + r, -hh + r, Math.PI],
    [hw - r, -hh + r, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= seg; i += 1) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

/** Approximate advance width of a name in cap-height units, so long words still fit the window. */
function nameUnits(word: string): number {
  return Array.from(word).reduce(
    (sum, ch) => sum + (ch.charCodeAt(0) > 255 ? 1.2 : /[0-9]/.test(ch) ? 0.69 : /[MW@%]/.test(ch) ? 1.05 : 0.86),
    0,
  );
}

/** The destinations shown in one loop: the game's label (split on , / |) plus built-in stops to fill `count`. */
function namesOf(label: string, count: number): string[] {
  const clean = label.trim();
  const given = clean === '' ? [] : clean.split(/[,/|]+/).map((s) => s.trim()).filter(Boolean);
  const list = [...given];
  for (const fallback of DEFAULT_NAMES) {
    if (list.length < count && !list.includes(fallback)) list.push(fallback);
  }
  let at = 0;
  while (list.length < count) {
    list.push(DEFAULT_NAMES[at % DEFAULT_NAMES.length]!);
    at += 1;
  }
  return list.slice(0, count);
}

/** Shared builder for the normal and reduced-motion plays so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;

  const W = fx.p.signWidth;
  const H = fx.p.signHeight;
  const halfW = W / 2;
  const halfH = H / 2;

  // The face, blind and blend quads carry the whole sign box inside the shader's uv margin.
  const quadHalfH = halfH / BOX_Y;
  const quadHalfW = halfW + MARGIN * quadHalfH;
  const borderWorld = BORDER * quadHalfH;
  const innerHalfW = Math.max(0.1, halfW - borderWorld);
  const innerHalfH = Math.max(0.1, halfH - borderWorld);
  const innerW = innerHalfW * 2;
  const innerH = innerHalfH * 2;
  const faceZ = DEPTH / 2 + 0.012;
  const blindZ = faceZ + 0.012;
  const textZ = faceZ + 0.034;
  // The solid housing is a ground mesh, so it stands on the floor: everything is lifted by half the sign height.
  const liftY = halfH;

  // Name row spacing in effect units and in the blind shader's uv units (for its printed divider rules).
  const S = innerH * SPACING;
  const slotUv = S / quadHalfH;

  const N = Math.max(2, Math.min(4, Math.round(fx.p.nameCount)));
  const slot = DURATION / N;
  const roll = Math.min(slot * 0.9, Math.max(0.12, fx.p.rollTime));
  const over = calm ? 0 : fx.p.overshoot;
  const names = namesOf(fx.label, N);
  // On release, soft themes fade the names while flat themes shrink them solid, so flat themes never ghost.
  const closeText = flat
    ? {
        size: (e: number) => 1 - ease.inOut(clamp01(e)),
        alpha: (e: number) => (e > 0.82 ? 0 : 1),
      }
    : { alpha: (e: number) => 1 - ease.inOut(clamp01(e)) };

  // One shared letter height for every destination: the parameter, shrunk so the longest name fits the window.
  const fitCap = Math.min(...names.map((word) => (innerW * 0.84) / Math.max(1, nameUnits(word))));
  const nameCap = Math.max(0.06, Math.min(fx.p.nameSize, innerH * CAP_SHARE, fitCap));
  const nameTextSize = nameCap / GLYPH;

  /** Cloth roll position in name spacings within one slot: 0 at rest before the roll, 1 after it, plus a bounce. */
  const clothRoll = (local: number): number => {
    if (local <= 0) return 0;
    if (local < roll) return ease.inOut(clamp01(local / roll)) * (1 + 0.55 * over);
    const h = clamp01((local - roll) / Math.max(0.02, slot - roll));
    return 1 + 0.55 * over * (1 - ease.inOut(h));
  };

  /** One name's pose in its own cycle: entering from below, holding at centre, leaving above. */
  const poseAt = (i: number, t: number): { y: number; alpha: number; scale: number } => {
    const e = (((t - i * slot) % DURATION) + DURATION) % DURATION;
    if (e < roll) {
      const p = clamp01(e / roll);
      const y = (clothRoll(e) - 1) * S;
      if (flat) return { y, alpha: p > 0 ? 1 : 0, scale: ease.out(p) };
      return { y, alpha: ease.inOut(clamp01(p / 0.72)), scale: 1 };
    }
    if (e < slot) {
      return { y: (clothRoll(e) - 1) * S, alpha: 1, scale: 1 };
    }
    if (e < slot + roll) {
      const local = e - slot;
      const p = clamp01(local / roll);
      const y = clothRoll(local) * S;
      if (flat) return { y, alpha: p < 1 ? 1 : 0, scale: 1 - ease.in(p) };
      return { y, alpha: 1 - ease.inOut(clamp01(p / 0.72)), scale: 1 };
    }
    return { y: S, alpha: 0, scale: 0 };
  };

  // ---- 1. Solid bus destination sign housing: a deep rounded block standing upright in the scene.
  const hKey = `${W.toFixed(4)}|${H.toFixed(4)}`;
  let housing = housingSolids.get(hKey);
  if (!housing) {
    housing = {
      kind: 'extrude',
      outline: roundedOutline(W, H, Math.min(0.16, quadHalfH * BORDER)),
      depth: DEPTH,
      bevel: BEVEL,
    };
    housingSolids.set(hKey, housing);
  }
  fx.mesh({
    name: 'housing', geometry: housing, pos: [0, 0, liftY], size: 1, count: 1, variation: 0,
    rot: 0, tilt: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0, dur: DURATION,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.16,
    fallback: 'none',
  });

  // ---- 2. Solid wooden top roller drum across the top edge of the sign: a lathe cylinder tipped to lie along x.
  const drumR = Math.max(0.055, 0.081 * (H / 1.05));
  const drumLen = Math.max(0.6, W - 0.32);
  const drumY = H + drumR * 0.35;
  const rKey = `${drumR.toFixed(4)}|${drumLen.toFixed(4)}`;
  let roller = rollerSolids.get(rKey);
  if (!roller) {
    roller = {
      kind: 'lathe',
      profile: [[0, 0], [drumR, 0], [drumR, drumLen], [0, drumLen]],
      segments: 16,
    };
    rollerSolids.set(rKey, roller);
  }
  fx.mesh({
    name: 'drum', geometry: roller, pos: [-drumLen / 2, 0.01, drumY], size: 1, count: 1, variation: 0,
    rot: 0, tilt: Math.PI / 2, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0, dur: DURATION,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.22,
    fallback: 'none',
  });

  // ---- 3. Drawn front face of the housing: metal bezel, backlit recess, lamp bar and corner screws.
  fx.shape(signFace, {
    name: 'housing', dur: DURATION, pos: [0, liftY, faceZ], facing: 'upright',
    size: [quadHalfW, quadHalfH],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.22 : 0,
    p: { border: BORDER, lamp: (u) => 0.55 + 0.16 * Math.cos(u * Math.PI * 2 * N) },
  });

  // ---- 4. Printed destination blind cloth inside the window: canvas, pinstripes, scrolling divider rules.
  const slotLocal = (t: number): number => ((t % slot) + slot) % slot;
  const scrollAt = (t: number): number => {
    const ph = clothRoll(slotLocal(t));
    return ph - Math.floor(ph);
  };
  fx.shape(signBlind, {
    name: 'blind', dur: DURATION, pos: [0, liftY, blindZ], facing: 'upright',
    size: [quadHalfW, quadHalfH],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.12 : 0,
    p: { border: BORDER, scroll: (u) => scrollAt(u * DURATION), slot: slotUv, seam: 1 },
  });

  // ---- 5. Destination names: each rises from below, holds centred, and rolls out above while blending into the next.
  for (let i = 0; i < N; i += 1) {
    const word = names[i]!;
    const role = NAME_ROLES[i % NAME_ROLES.length]!;
    fx.text({
      name: 'names', text: word, dur: DURATION, color: role, facing: 'upright',
      pos: (u): [number, number, number] => [0, liftY + poseAt(i, u * DURATION).y, textZ],
      size: (u) => nameTextSize * poseAt(i, u * DURATION).scale,
      alpha: (u) => poseAt(i, u * DURATION).alpha,
      close: closeText,
    });
  }

  // ---- 6. Luminous dissolve band sweeping up the window during each roll, blending one name into the next.
  const winUv = BOX_Y - BORDER;
  const bandAt = (t: number): { band: number; width: number } => {
    const local = slotLocal(t);
    if (local >= roll) return { band: 0, width: 0 };
    const p = clamp01(local / roll);
    const e = ease.inOut(p);
    return {
      band: winUv * (2 * e - 1),
      width: ((fx.p.blendWidth * 0.5) / quadHalfH) * Math.pow(Math.sin(Math.PI * p), 0.6),
    };
  };
  fx.shape(blendWave, {
    name: 'blend', dur: DURATION, pos: [0, liftY, textZ + 0.012], facing: 'upright',
    size: [quadHalfW, quadHalfH],
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.55 : 0,
    p: {
      border: BORDER,
      band: (u) => bandAt(u * DURATION).band,
      width: (u) => bandAt(u * DURATION).width,
    },
  });

  // ---- 7. Drifting dust specks filling the air around the sign in 3D.
  const dust = fx.p.dustCount;
  if (dust > 0.5) {
    fx.field({
      name: 'motes', sprite: 'mote', rate: dust * 1.7 * fx.intensity, life: [0.9, 1.8],
      from3d: { shape: 'box', at: [0, liftY, 0], w: W + 0.8, h: H + 0.8, d: 1.5 },
      dir: Math.PI / 2, spread: 1.8, speed: [0.02, 0.1], gravity: -0.06, drag: 0.5,
      flow: { strength: 0.05, scale: 0.8, scroll: 0.8, z: 0.05 },
      size: [0.04 * k, 0.09 * k], sizeOver: (u) => Math.sin(Math.PI * u),
      color: MOTE_ROLES, alphaOver: (u) => Math.pow(Math.sin(Math.PI * u), 0.7), glow: 0.8,
    });
  }

  // Soft mechanical roll sounds: a steady mechanism hum plus the first roll's sweep.
  fx.sound('hum', { loop: true, volume: 0.3, pitch: 0.95 + 0.1 * (0.7 - roll) });
  fx.sound('sweep', { at: 0.01, volume: 0.34, pitch: 0.82 + 0.2 * (0.7 - roll) });
}

export default defineEffect({
  id: 'vehicle.bus-rollsign-name-blend',
  title: 'Bus Rollsign Name Blend',
  category: 'vehicle',
  use: 'A bus or tram destination rollsign cycles through its printed destination names: the blind rolls each name up into the roller while a luminous dissolve band blends the old name into the new one.',
  find: {
    en: [
      'rolling bus sign names blending',
      'bus rollsign names',
      'destination blind blend',
      'bus destination sign',
      'scrolling stop names',
      'transit sign crossfade',
      'rollsign cycling names',
    ],
    zh: ['公交卷轴站名交替', '巴士目的地牌滚动', '站名滚动渐变', '卷帘牌换站名', '公交路牌名字融合'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: DURATION,
  attack: 0.01,
  release: 0.4,
  extent: 2.0,
  extentMax: 2.5,
  center: [0, 0.58],
  kind: 'peel',
  objects: ['housing', 'drum'],
  needs: ['text'],
  params: {
    nameCount: {
      default: 3,
      min: 2,
      max: 4,
      about: 'How many destination names take turns in one loop cycle.',
    },
    rollTime: {
      default: 0.68,
      min: 0.32,
      max: 0.85,
      about: 'Seconds the blind takes to roll one name in while blending the previous name out.',
    },
    signWidth: {
      default: 2.8,
      min: 2.2,
      max: 3.6,
      about: 'Full width of the destination sign housing, in effect units.',
    },
    signHeight: {
      default: 1.05,
      min: 0.9,
      max: 1.35,
      about: 'Full height of the destination sign housing, in effect units.',
    },
    nameSize: {
      default: 0.34,
      min: 0.24,
      max: 0.46,
      about: 'Cap height of the printed destination names in units; long names shrink automatically to fit the window.',
    },
    blendWidth: {
      default: 0.16,
      min: 0.06,
      max: 0.3,
      about: 'Thickness of the luminous dissolve band sweeping up the window as names blend.',
    },
    overshoot: {
      default: 0.05,
      min: 0,
      max: 0.16,
      about: 'How far the blind over-turns and springs back after each roll; 0 for no bounce.',
    },
    dustCount: {
      default: 14,
      min: 0,
      max: 40,
      about: 'Drifting dust specks filling the air around the sign; 0 for none.',
    },
  },
  variants: {
    nightService: {
      about: 'Warm amber night-bus destination blind: deep midnight casing, bright amber print, slower roll and dense lit dust.',
      colors: ['#ffb838', '#1f2336', '#ffe680'],
      speed: 0.9,
      volume: 1.1,
      params: { rollTime: 0.8, dustCount: 26, blendWidth: 0.2, nameSize: 0.36 },
    },
    express: {
      about: 'A compact, bright red express sign: smaller housing, crisp quick roll and a thin fast dissolve band.',
      colors: ['#ff4030', '#2a1818', '#ffe9b0'],
      speed: 1.25,
      params: { signWidth: 2.35, signHeight: 0.95, rollTime: 0.4, blendWidth: 0.1, nameSize: 0.28, dustCount: 8 },
    },
    depotCoach: {
      about: 'A heavy, wide depot coach sign: large casing, thick slow dissolve band, strong over-turn bounce and thick dust.',
      colors: ['#6fe08a', '#1d3328', '#ffd452'],
      speed: 0.85,
      volume: 1.2,
      params: { signWidth: 3.5, signHeight: 1.3, nameSize: 0.4, rollTime: 0.82, blendWidth: 0.26, overshoot: 0.15, dustCount: 34 },
    },
    fourStops: {
      about: 'A cool cyan four-destination sign quickly blending through four stops with large lettering and no dust.',
      colors: ['#4be8ff', '#1b3554', '#ff70c8'],
      volume: 0.8,
      params: { nameCount: 4, nameSize: 0.38, rollTime: 0.56, dustCount: 0, blendWidth: 0.14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
