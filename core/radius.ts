// Sizing effects by pixel radius (2D hosts) or world-unit radius (3D hosts), calculated from the effect's declared
// `extent`, variants and size-changing parameters. Also provides `areaRadiusHint` for search answers.
import { peakAgeOf } from './describe.ts';
import { Frame, Place } from './frame.ts';
import { MARK_FLOATS, RIBBON_FLOATS } from './glsl.ts';
import { Builder } from './layers.ts';
import type { Run } from './layers.ts';
import { resolveParams, view2d } from './resolve.ts';
import type { EffectDef, Look, ParamSpec, Variant } from './types.ts';

const MIN_RADIUS_SCALE = 1e-4;
const MAX_RADIUS_SCALE = 1e4;
const PROBE_CACHE_CAP = 64;
const DEFAULT_AREA_EXTENT = 2.5;
const DEFAULT_UNIT_2D = 48;
const DEFAULT_UNIT_3D = 1;

const isPos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Records accepted by `effectiveExtent` and `areaRadiusHint`: live `EffectDef`, registry JSON records, or search rows. */
export interface AreaRadiusRecord {
  id?: string;
  title?: string;
  category?: string;
  kind?: string | null;
  placement?: string;
  extent?: number;
  extentMax?: number;
  timing?: string;
  params?: Readonly<Record<string, { default: number; min: number; max: number; about?: string }>> | readonly string[];
  variants?: Readonly<Record<string, Variant>> | readonly (string | { name: string; style?: Record<string, unknown>; [k: string]: unknown })[];
}

export interface AreaRadiusOptions {
  /** Override the host unit (pixels per effect unit in 2D, world units per effect unit in 3D). */
  unit?: number;
  /** Active variant name(s), if already chosen for the snippet. */
  variant?: string | readonly string[];
  /** Explicit parameter overrides, if already chosen for the snippet. */
  params?: Readonly<Record<string, number>>;
}

export interface AreaRadiusHint {
  /** True when the request and effect imply a sized area (spell, aura, explosion, ground patch, zone, dome, etc.). */
  area: boolean;
  /** Option name for the target engine: `'radiusPx'` on 2D hosts, `'radius'` on 3D hosts. */
  option: 'radiusPx' | 'radius';
  /** Suggested default radius in host units (pixels in 2D, world units in 3D). */
  value: number;
  /** Ready-to-insert option snippet, e.g. `'radiusPx: 168'` or `'radius: 3.5'`. */
  snippet: string;
}

/**
 * Pick the active radius request from a resolved style: `radiusPx` on 2D pixel hosts (`yDown`), `radius` on 3D hosts,
 * falling back to whichever one was supplied. Returns `null` when neither was set.
 */
export function desiredRadius(st: { readonly radiusPx: number | null; readonly radius: number | null }, yDown: boolean): number | null {
  if (st.radiusPx !== null && st.radius !== null) return yDown ? st.radiusPx : st.radius;
  return st.radiusPx ?? st.radius;
}

/**
 * Convert a desired host-space radius (`radiusPx` in 2D, `radius` in 3D) into a player `scale` multiplier given the
 * effect's effective extent in effect units and the player's `unit` (host units per effect unit).
 * Returns `undefined` when any input is non-positive or non-finite.
 */
export function scaleForRadius(extent: number, desiredHostRadius: number, unit: number): number | undefined {
  if (!isPos(extent) || !isPos(desiredHostRadius) || !isPos(unit)) return undefined;
  const raw = desiredHostRadius / (unit * extent);
  if (!Number.isFinite(raw) || raw <= 0) return undefined;
  return Math.min(MAX_RADIUS_SCALE, Math.max(MIN_RADIUS_SCALE, raw));
}

// ---------------------------------------------------------------- metadata-based effective extent

const PRIMARY_RADIAL = new Set(['radius', 'diameter', 'size', 'scale', 'area', 'shockwave']);
const SECONDARY_SPATIAL = new Set(['reach', 'range', 'span', 'spread', 'length', 'height', 'width']);
const PARTICLE_DETAIL_RE = /^(?:drop|mote|spark|flake|grain|puff|bead|glint|star|leaf|twinkle|cell|cross|node|flash|ember|chip|petal|shard|bubble|speck|dot|fleck|seed|dust|flame|lamp|sun|orb|band|ring|rim|line|trail|beam|cord|strip|edge|seam|vein|bar|tick|spike)s?(?:Size|Width|Thickness)$/i;
const THICKNESS_ABOUT_RE = /\b(?:thickness|stroke|line width|band width|rim width|ring width)\b/i;

function paramMapOf(record: AreaRadiusRecord): Readonly<Record<string, { default: number; min: number; max: number; about?: string }>> | null {
  const p = record.params;
  if (!p || Array.isArray(p) || typeof p !== 'object') return null;
  return p as Readonly<Record<string, { default: number; min: number; max: number; about?: string }>>;
}

function variantStyleOf(record: AreaRadiusRecord, name: string): { scale?: number; params?: Record<string, number> } | undefined {
  const v = record.variants;
  if (!v) return undefined;
  if (Array.isArray(v)) {
    const hit = v.find((item): item is { name: string; style?: Record<string, unknown>; scale?: unknown; params?: unknown } =>
      typeof item === 'object' && item !== null && item.name === name);
    if (!hit) return undefined;
    const src = (hit.style && typeof hit.style === 'object' ? hit.style : hit) as { scale?: unknown; params?: unknown };
    return {
      scale: isPos(src.scale) ? src.scale : undefined,
      params: src.params && typeof src.params === 'object' ? (src.params as Record<string, number>) : undefined,
    };
  }
  const map = v as Readonly<Record<string, Variant>>;
  if (!Object.hasOwn(map, name)) return undefined;
  const entry = map[name];
  if (!entry) return undefined;
  return { scale: isPos(entry.scale) ? entry.scale : undefined, params: entry.params };
}

function isPrimaryRadialParam(name: string): boolean {
  if (PRIMARY_RADIAL.has(name)) return true;
  return /(?:Radius|Diameter)$/.test(name) && !PARTICLE_DETAIL_RE.test(name);
}

function isSecondarySpatialParam(name: string, about: string | undefined, hasRadial: boolean): boolean {
  if (PARTICLE_DETAIL_RE.test(name)) return false;
  if (hasRadial && (name === 'width' || name === 'thickness' || (about && THICKNESS_ABOUT_RE.test(about)))) return false;
  if (SECONDARY_SPATIAL.has(name)) return true;
  return /(?:Reach|Range|Span|Spread|Length|Height|Width|Rise)$/.test(name);
}

/**
 * Pure metadata calculation of an effect's natural half-size in effect units from `extent`, `extentMax`,
 * size-changing parameters and (optionally) named variants. Works on both `EffectDef` and plain registry JSON records.
 */
export function effectiveExtent(
  record: AreaRadiusRecord | null | undefined,
  options?: { params?: Readonly<Record<string, number>>; variant?: string | readonly string[]; includeVariantScale?: boolean },
): number | undefined {
  if (!record || !isPos(record.extent)) return undefined;
  const base = record.extent;
  const specMap = paramMapOf(record);

  let variantScale = 1;
  const mergedParams: Record<string, number> = {};
  if (options?.variant) {
    const names = typeof options.variant === 'string' ? [options.variant] : options.variant;
    for (const name of names) {
      const vs = variantStyleOf(record, name);
      if (!vs) continue;
      if (isPos(vs.scale)) variantScale *= vs.scale;
      if (vs.params) {
        for (const [k, val] of Object.entries(vs.params)) {
          if (typeof val === 'number' && Number.isFinite(val)) mergedParams[k] = val;
        }
      }
    }
  }
  if (options?.params) {
    for (const [k, val] of Object.entries(options.params)) {
      if (typeof val === 'number' && Number.isFinite(val)) mergedParams[k] = val;
    }
  }

  let factor = 1;
  if (specMap && Object.keys(mergedParams).length > 0) {
    const allNames = Object.keys(specMap);
    const hasRadial = allNames.some(isPrimaryRadialParam);
    let primaryFactor = 1;
    let primaryUsed = false;
    let secondaryMax = 0;
    let secondaryUsed = false;

    for (const [name, raw] of Object.entries(mergedParams)) {
      if (!Object.hasOwn(specMap, name)) continue;
      const spec = specMap[name];
      if (!spec || !isPos(spec.default)) continue;
      const clamped = Math.min(spec.max, Math.max(spec.min, raw));
      if (Math.abs(clamped - spec.default) <= 1e-6) continue;
      const ratio = clamped / spec.default;
      if (!isPos(ratio)) continue;
      if (isPrimaryRadialParam(name)) {
        // Overall radial parameters (e.g. radius + shockwave on explosion.blast) compound cleanly.
        primaryFactor *= ratio;
        primaryUsed = true;
      } else if (isSecondarySpatialParam(name, spec.about, hasRadial)) {
        // Orthogonal spatial axes (width/height/length) govern the bounding half-size via the largest changed ratio.
        if (!secondaryUsed || ratio > secondaryMax) secondaryMax = ratio;
        secondaryUsed = true;
      }
    }

    if (primaryUsed) factor = primaryFactor;
    else if (secondaryUsed && secondaryMax > 0) factor = secondaryMax;

    if (isPos(record.extentMax) && record.extentMax > base && factor > 1) {
      const maxFactor = (record.extentMax / base) * 1.08;
      if (factor > maxFactor) factor = maxFactor;
    }
  }

  const out = base * factor * (options?.includeVariantScale ? variantScale : 1);
  return isPos(out) ? out : base;
}

// ---------------------------------------------------------------- cached frame-probe measurement for live plays

interface ExtentCache {
  base: number;
  byParams: Map<string, number>;
}
const extentCache = new WeakMap<EffectDef, ExtentCache>();

function paramsDiffKey(def: EffectDef, params: Readonly<Record<string, number>>): string {
  let key = '';
  for (const name of Object.keys(def.params)) {
    const spec: ParamSpec | undefined = def.params[name];
    if (!spec) continue;
    const val = params[name];
    if (typeof val === 'number' && Number.isFinite(val) && Math.abs(val - spec.default) > 1e-6) {
      key += `${name}=${Math.round(val * 1e4) / 1e4};`;
    }
  }
  return key;
}

function fieldReach(data: Float32Array, cx: number, cy: number): number {
  const ox = data[8] ?? 0;
  const oy = data[9] ?? 0;
  const w = data[10] ?? 0;
  const h = data[11] ?? 0;
  const shape = data[12] ?? 0;
  const originR = shape === 4 || shape === 8 ? 0.5 * Math.hypot(w, h) : shape === 5 ? Math.hypot(w, h) : Math.max(Math.abs(w), Math.abs(h));
  const lifeMax = Math.max(0, data[17] ?? 0);
  const speedMax = Math.max(Math.abs(data[18] ?? 0), Math.abs(data[19] ?? 0));
  const drag = Math.max(0, data[23] ?? 0);
  const ax = data[24] ?? 0;
  const ay = data[25] ?? 0;
  const sizeMax = Math.max(Math.abs(data[36] ?? 0), Math.abs(data[37] ?? 0));
  const travel = drag > 1e-4 ? (1 - Math.exp(-drag * lifeMax)) / drag : lifeMax;
  const accel = drag > 1e-4 ? (lifeMax - travel) / drag : 0.5 * lifeMax * lifeMax;
  const dist = speedMax * travel + Math.hypot(ax, ay) * accel;
  return Math.max(Math.abs(ox - cx), Math.abs(oy - cy)) + originR + dist + sizeMax;
}

function frameReach(frame: Frame, cx: number, cy: number): number {
  let reach = 0;
  const m = frame.marks;
  for (let i = 0; i < frame.markCount; i += 1) {
    const o = i * MARK_FLOATS;
    const a = m[o + 15] ?? 0;
    if (!(a > 0.004)) continue;
    const rx = Math.abs(m[o + 4] ?? 0) + Math.abs(m[o + 8] ?? 0);
    const ry = Math.abs(m[o + 5] ?? 0) + Math.abs(m[o + 9] ?? 0);
    const dx = Math.abs((m[o] ?? 0) - cx) + rx;
    const dy = Math.abs((m[o + 1] ?? 0) - cy) + ry;
    if (dx > reach) reach = dx;
    if (dy > reach) reach = dy;
  }
  const v = frame.verts;
  for (let i = 0; i < frame.vertCount; i += 1) {
    const o = i * RIBBON_FLOATS;
    if (!((v[o + 11] ?? 0) > 0.004)) continue;
    const dx = Math.abs((v[o] ?? 0) - cx);
    const dy = Math.abs((v[o + 1] ?? 0) - cy);
    if (dx > reach) reach = dx;
    if (dy > reach) reach = dy;
  }
  const quad = (pos: readonly [number, number, number], u: readonly [number, number, number], vv: readonly [number, number, number], alpha: number): void => {
    if (!(alpha > 0.004)) return;
    const dx = Math.abs(pos[0] - cx) + Math.abs(u[0]) + Math.abs(vv[0]);
    const dy = Math.abs(pos[1] - cy) + Math.abs(u[1]) + Math.abs(vv[1]);
    if (dx > reach) reach = dx;
    if (dy > reach) reach = dy;
  };
  for (const item of frame.items) {
    if (item.kind === 'shape') {
      if (!item.screen) quad(item.pos, item.u, item.v, item.t[3]);
    } else if (item.kind === 'text') {
      quad(item.pos, item.u, item.v, item.rgba[3]);
    } else if (item.kind === 'volume') {
      if (!item.fallback.screen) quad(item.fallback.pos, item.fallback.u, item.fallback.v, item.fallback.t[3]);
    } else if (item.kind === 'field') {
      const r = fieldReach(item.data, cx, cy);
      if (r > reach) reach = r;
    } else if (item.kind === 'mesh') {
      if (item.fallback && !item.fallback.screen) quad(item.fallback.pos, item.fallback.u, item.fallback.v, item.fallback.t[3]);
      const inst = item.instances;
      for (let j = 0; j < inst.length; j += 12) {
        const px = inst[j + 3] ?? 0;
        const py = inst[j + 7] ?? 0;
        const r = Math.max(
          Math.hypot(inst[j] ?? 0, inst[j + 4] ?? 0, inst[j + 8] ?? 0),
          Math.hypot(inst[j + 1] ?? 0, inst[j + 5] ?? 0, inst[j + 9] ?? 0),
        );
        const dx = Math.abs(px - cx) + r;
        const dy = Math.abs(py - cy) + r;
        if (dx > reach) reach = dx;
        if (dy > reach) reach = dy;
      }
    }
  }
  return reach;
}

function probeReach(def: EffectDef, params: Readonly<Record<string, number>>, look: Look): number {
  const probeLook: Look = look.floor ? { ...look, floor: undefined } : look;
  const builder = new Builder({
    def, look: probeLook, params, intensity: 1, text: '', seed: 1, density: 1, reduced: false,
    inputs: new Map(), aim: { target: null },
  });
  try {
    def.build(builder);
  } catch {
    return 0;
  }
  const hasSim = builder.layers.some((l) => l.mem !== undefined);
  const dur = isPos(def.duration) ? def.duration : 1;
  const maxAge = hasSim ? Math.min(dur, 1.0) : dur;
  const peak = Math.min(maxAge, Math.max(0.01, peakAgeOf(def)));
  const rawSamples = [maxAge * 0.05, maxAge * 0.18, peak, maxAge * 0.42, maxAge * 0.68, maxAge * 0.9];
  const samples = [...new Set(rawSamples.map((t) => Math.min(maxAge * 0.99, Math.max(0.005, t))))].sort((a, b) => a - b);

  const frame = new Frame();
  const view = view2d(false, 1);
  const plView = new Place();
  const plGround = new Place();
  const cx = def.center?.[0] ?? 0;
  const cy = def.center?.[1] ?? 0;
  const motion = builder.motionFn;

  const run: Run = {
    def,
    look: probeLook,
    seed: 1,
    intensity: 1,
    inputs: new Map(),
    target: null,
    age: 0,
    rawAge: 0,
    stopAge: Infinity,
    env: 1,
    end: 0,
    rise: 1,
    opacity: 1,
    lightGain: 1,
    flashMax: 1,
    seamless: false,
    reduced: false,
    lights: false,
    sceneImage: false,
    frame,
    view,
    ox: 0,
    oy: 0,
    oz: 0,
    s: 1,
    place(ground: boolean, flat: boolean): Place {
      return (ground ? plGround : plView).set(view, ground, flat, 0, run.ox, run.oy, run.oz, 1);
    },
    originAt(age: number, out: [number, number, number]): void {
      if (motion) {
        const p = motion(Math.max(0, age));
        out[0] = p[0];
        out[1] = p[1];
        out[2] = p.length === 3 ? p[2] : 0;
      } else {
        out[0] = 0;
        out[1] = 0;
        out[2] = 0;
      }
    },
    flashOn: () => false,
  };

  let maxReach = 0;
  const o: [number, number, number] = [0, 0, 0];
  for (const t of samples) {
    run.age = t;
    run.rawAge = t;
    run.originAt(t, o);
    run.ox = o[0];
    run.oy = o[1];
    run.oz = o[2];
    frame.begin();
    for (const layer of builder.layers) {
      try {
        layer.draw(run);
      } catch {
        // Ignore a single broken layer while probing extent.
      }
    }
    const r = frameReach(frame, cx, cy);
    if (r > maxReach) maxReach = r;
  }
  return maxReach;
}

/**
 * Effective half-size of `def` in effect units under resolved `params`.
 * - At default parameters, returns `def.extent` directly with zero probing.
 * - When parameters differ from defaults (from explicit `params`, a `variant` or `vary`), measures the exact reach
 *   ratio `reach(params) / reach(defaults)` once (cached per effect + param diff) and multiplies `def.extent`, falling
 *   back to metadata-based `effectiveExtent` if probing yields zero.
 */
export function measureExtent(def: EffectDef, params: Readonly<Record<string, number>>, look: Look): number {
  const hasExtent = isPos(def.extent);
  const diffKey = paramsDiffKey(def, params);
  if (hasExtent && diffKey === '') return def.extent;

  let entry = extentCache.get(def);
  if (!entry) {
    entry = { base: probeReach(def, resolveParams(def), look), byParams: new Map() };
    extentCache.set(def, entry);
  }
  let measured = diffKey === '' ? entry.base : entry.byParams.get(diffKey);
  if (measured === undefined) {
    measured = probeReach(def, params, look);
    if (entry.byParams.size >= PROBE_CACHE_CAP) entry.byParams.clear();
    entry.byParams.set(diffKey, measured);
  }

  if (hasExtent && entry.base > 1e-4 && measured > 1e-4) {
    let ratio = measured / entry.base;
    if (Number.isFinite(ratio) && ratio > 0) {
      // Ignore tiny <4% particle-count RNG jitter when metadata says no spatial parameter changed.
      const meta = effectiveExtent(def, { params });
      if (Math.abs(ratio - 1) < 0.04 && meta !== undefined && Math.abs(meta - def.extent) < 1e-6) ratio = 1;
      ratio = Math.min(20, Math.max(0.05, ratio));
      return def.extent * ratio;
    }
  }
  if (!hasExtent && measured > 1e-4) return measured;
  return effectiveExtent(def, { params }) ?? (hasExtent ? def.extent : 0);
}

// ---------------------------------------------------------------- search answer helper

const SCREEN_WIDE_CATEGORIES = new Set(['screen', 'transition', 'weather', 'ui', 'text']);
const SCREEN_WIDE_KINDS = new Set(['transition', 'wash', 'sky', 'jolt', 'hud', 'glyph', 'shimmer']);
const AREA_CATEGORIES = new Set(['explosion', 'aura', 'shield']);
const AREA_KINDS = new Set(['rings', 'rim', 'vortex', 'creep', 'growth']);
const NON_AREA_CATEGORIES = new Set([
  'pickup', 'reward', 'slash', 'projectile', 'muzzle', 'beam', 'dash', 'jump', 'footstep', 'trail', 'ui', 'text',
  'screen', 'transition', 'weather',
]);

// Words in a search query that explicitly imply a sized area (spell, aura, explosion, ground patch, zone, dome, etc.).
const STRONG_AREA_WORDS = new Set([
  'aoe', 'area', 'radius', 'explosion', 'explode', 'exploding', 'blast', 'detonation', 'detonate', 'nova', 'supernova',
  'shockwave', 'aura', 'spell', 'patch', 'zone', 'field', 'puddle', 'pool', 'spill', 'dome', 'barrier', 'ward',
  'circle', 'crater', 'vortex', 'whirlpool', 'sanctuary', 'consecrate', 'hazard', 'napalm', 'wildfire', 'territory',
  'mire', 'swamp', 'bomb', 'grenade', 'mine', 'ground', 'floor', 'cloud', 'ring', 'rings', 'bubble', 'shield',
  'portal', 'summon', 'ripple', 'blizzard', 'meteor', 'scorch', 'burning', 'rune',
]);
const NON_AREA_SUBJECTS = new Set([
  'coin', 'gem', 'loot', 'pickup', 'slash', 'sword', 'blade', 'arrow', 'bullet', 'shot', 'missile', 'beam', 'laser',
  'ray', 'muzzle', 'footstep', 'step', 'dash', 'jump', 'trail', 'spark', 'sparks', 'text', 'damage', 'number', 'label',
  'button', 'click', 'cursor', 'hover', 'dart', 'bolt', 'spear',
]);
const AREA_ID_WORDS = new Set([
  'ground', 'patch', 'pool', 'puddle', 'cloud', 'aura', 'ring', 'rings', 'circle', 'nova', 'blast', 'dome', 'zone',
  'field', 'crater', 'vortex', 'shield', 'bubble', 'shockwave', 'ripple', 'sanctuary', 'ward', 'spill', 'mire',
]);
const CJK_AREA_RE = /范围|区域|爆炸|光环|护盾|结界|法阵|新星|冲击波|地面|火海|毒雾|毒池|水洼|漩涡|传送门|灼烧|焦土/;

function isThreeEngine(engine: string | undefined): boolean {
  if (!engine) return false;
  const low = engine.toLowerCase();
  return low === 'three' || low === '3d' || low === 'opengames3d';
}

function queryTokens(query: string): string[] {
  return query.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

function explicitQueryRadius(query: string, three: boolean): number | undefined {
  const unitRe = three
    ? /\b(\d+(?:\.\d+)?)\s*(?:m|meters?|metres?|units?)\b/i
    : /\b(\d+(?:\.\d+)?)\s*(?:px|pixels?)\b/i;
  const m = unitRe.exec(query);
  if (m && m[1]) {
    const n = Number(m[1]);
    if (isPos(n)) return three ? Number(n.toFixed(2)) : Math.round(n);
  }
  const rad = /\bradius\s*(?:of\s*)?(\d+(?:\.\d+)?)(?!\s*(?:s|ms|fps|deg|%|[a-z]))/i.exec(query);
  if (rad && rad[1]) {
    const n = Number(rad[1]);
    if (isPos(n)) return three ? Number(n.toFixed(2)) : Math.round(n);
  }
  return undefined;
}

/**
 * Determine whether a search query + matched effect imply a sized area (spell, aura, explosion, ground patch, dome,
 * pool, zone, ring, etc.) and return the clean default `radiusPx` (2D hosts) or `radius` (3D hosts) to show in search
 * answers. Returns `null` for non-area and screen-wide effects.
 */
export function areaRadiusHint(
  query: string,
  record: AreaRadiusRecord | null | undefined,
  engine?: string,
  options?: AreaRadiusOptions,
): AreaRadiusHint | null {
  const cat = record?.category?.toLowerCase() ?? (record?.id?.split('.')[0]?.toLowerCase() ?? '');
  const kind = record?.kind?.toLowerCase() ?? '';
  if (SCREEN_WIDE_CATEGORIES.has(cat) || SCREEN_WIDE_KINDS.has(kind) || record?.placement === 'screen') return null;

  const text = typeof query === 'string' ? query : '';
  const tokens = queryTokens(text);
  const queryHasStrongArea = tokens.some((w) => STRONG_AREA_WORDS.has(w)) || CJK_AREA_RE.test(text);
  const queryHasNonAreaSubject = tokens.some((w) => NON_AREA_SUBJECTS.has(w));
  const idParts = (record?.id ?? '').toLowerCase().split(/[.-]/);

  let isArea = false;
  if (AREA_CATEGORIES.has(cat)) {
    isArea = true;
  } else if (NON_AREA_CATEGORIES.has(cat)) {
    // Only show area radius on a non-area category if the user explicitly asked for an area radius / AoE / blast.
    isArea = tokens.some((w) => w === 'aoe' || w === 'area' || w === 'radius');
  } else {
    const recordFloorArea = record?.placement === 'floor' && cat !== 'impact';
    const recordKindArea = AREA_KINDS.has(kind);
    const recordIdArea = idParts.some((p) => AREA_ID_WORDS.has(p));
    if (queryHasStrongArea && !queryHasNonAreaSubject) isArea = true;
    else if (queryHasStrongArea && (recordFloorArea || recordKindArea || recordIdArea)) isArea = true;
    else if (!queryHasNonAreaSubject && (recordFloorArea || recordKindArea || recordIdArea)) isArea = true;
  }

  if (!isArea) return null;

  const three = isThreeEngine(engine);
  const option: 'radiusPx' | 'radius' = three ? 'radius' : 'radiusPx';
  const unit = isPos(options?.unit) ? options.unit : (three ? DEFAULT_UNIT_3D : DEFAULT_UNIT_2D);

  const explicit = explicitQueryRadius(text, three);
  let value: number;
  if (explicit !== undefined) {
    value = explicit;
  } else {
    const ext = effectiveExtent(record, {
      variant: options?.variant,
      params: options?.params,
      includeVariantScale: true,
    }) ?? DEFAULT_AREA_EXTENT;
    const raw = ext * unit;
    value = three ? Math.max(0.1, Number(raw.toFixed(2))) : Math.max(1, Math.round(raw));
  }

  return { area: true, option, value, snippet: `${option}: ${value}` };
}
