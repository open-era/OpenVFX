// Pure metadata sizing helpers for OpenVFX snippets and search answers: zero runtime, GLSL, Node, or DOM imports.
import type { Variant } from './types.ts';

const MIN_RADIUS_SCALE = 1e-4;
const MAX_RADIUS_SCALE = 1e4;
const DEFAULT_AREA_EXTENT = 2.4;

/** Default character height in pixels for a 1280x720 2D game when callers omit `char`. */
export const DEFAULT_CHAR_HEIGHT = 60;
/** Default character height in world units (meters) for 3D hosts, corresponding to `DEFAULT_CHAR_HEIGHT`. */
export const DEFAULT_CHAR_HEIGHT_3D = 1.8;
/** Minimum accepted `char` parameter (character height in pixels). */
export const MIN_CHAR_HEIGHT = 12;
/** Maximum accepted `char` parameter (character height in pixels). */
export const MAX_CHAR_HEIGHT = 400;

/** What an effect's world size relates to in a game. */
export type SizeRel = 'item' | 'character' | 'area' | 'screen';

const VALID_SIZE_REL: ReadonlySet<string> = new Set(['item', 'character', 'area', 'screen']);

const isPos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
const clamp = (lo: number, hi: number, v: number): number => Math.min(hi, Math.max(lo, v));

/** True when `v` is a valid character height in pixels (`MIN_CHAR_HEIGHT..MAX_CHAR_HEIGHT`). */
export function isValidCharHeight(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= MIN_CHAR_HEIGHT && v <= MAX_CHAR_HEIGHT;
}

/** Records accepted by `isWholeScreenEffect`, `sizeRelOf`, `effectiveExtent` and `areaRadiusHint`: live `EffectDef`, registry JSON records, or search rows. */
export interface AreaRadiusRecord {
  id?: string;
  title?: string;
  category?: string;
  kind?: string | null;
  placement?: string;
  sizeRel?: SizeRel;
  extent?: number;
  extentMax?: number;
  timing?: string;
  target?: boolean;
  moves?: boolean;
  events?: readonly string[];
  params?: Readonly<Record<string, unknown>> | readonly string[];
  variants?: Readonly<Record<string, Variant>> | readonly (string | { readonly name: string; readonly style?: Readonly<Record<string, unknown>>; readonly scale?: unknown; readonly params?: unknown })[];
}

export interface AreaRadiusOptions {
  /** Character height in pixels for 2D hosts (default 60 for 1280x720; scales 3D proportionally from 1.8 world units). */
  char?: number;
  /** Override the host unit (legacy fallback when scaling raw extent units). */
  unit?: number;
  /** Active variant name(s), if already chosen for the snippet. */
  variant?: string | readonly string[];
  /** Explicit parameter overrides, if already chosen for the snippet. */
  params?: Readonly<Record<string, number>>;
}

export interface AreaRadiusHint {
  /** True when the effect is placed in the world and sized via `radiusPx` (2D) or `radius` (3D). */
  area: boolean;
  /** What this effect's size relates to (`'item' | 'character' | 'area'`; `'screen'` effects return `null`). */
  sizeRel: Exclude<SizeRel, 'screen'>;
  /** Option name for the target engine: `'radiusPx'` on 2D hosts, `'radius'` on 3D hosts. */
  option: 'radiusPx' | 'radius';
  /** Suggested default radius in host units (pixels in 2D, world units in 3D). */
  value: number;
  /** Ready-to-insert option snippet, e.g. `'radiusPx: 63'` or `'radius: 1.9'`. */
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
    else if (secondaryUsed && secondaryMax > 0) factor = hasRadial ? Math.max(1, secondaryMax) : secondaryMax;

    if (isPos(record.extentMax) && record.extentMax > base && factor > 1) {
      const maxFactor = (record.extentMax / base) * 1.08;
      if (factor > maxFactor) factor = maxFactor;
    }
  }

  const out = base * factor * (options?.includeVariantScale ? variantScale : 1);
  return isPos(out) ? out : base;
}

// ---------------------------------------------------------------- record-driven world-size hint & sizeRel

// Whole-screen / viewport-space effects do not take radiusPx / radius.
const WHOLE_SCREEN_PLACEMENTS = new Set(['screen', 'screen + camera-facing']);
const WHOLE_SCREEN_CATEGORIES = new Set(['screen', 'transition', 'weather']);
const WHOLE_SCREEN_KINDS = new Set(['wash', 'transition', 'sky', 'jolt', 'shimmer']);

const ITEM_CATEGORIES = new Set(['pickup', 'impact', 'muzzle', 'footstep', 'text', 'ui', 'jump']);
const AREA_CATEGORIES = new Set(['explosion', 'celebration', 'portal', 'summon', 'destruction', 'cosmic', 'wind', 'vehicle']);
const CHARACTER_CATEGORIES = new Set([
  'shield', 'heal', 'aura', 'buff', 'debuff', 'status', 'slash', 'dash', 'charge',
  'spawn', 'teleport', 'reward', 'death', 'beam', 'projectile', 'lightning', 'trail', 'signature',
]);

const AREA_EVENTS = new Set([
  'death.boss', 'explode.large', 'barrel.explode', 'world.quake',
  'portal.open', 'teleport.gate', 'spawn.portal',
  'weather.storm', 'weather.thunder', 'weather.fog', 'weather.rain', 'weather.snow',
]);
const FLOOR_HAZARD_EVENTS = new Set(['fire.burn', 'debuff.poison', 'debuff.slow', 'debuff.freeze']);
const ITEM_EVENTS = new Set([
  'pickup.coin', 'pickup.gem', 'pickup.item', 'pickup.key', 'pickup.health', 'score.gain', 'item.drop',
  'hit.light', 'bullet.impact', 'footstep', 'graze', 'hit.miss',
  'ui.select', 'ui.confirm', 'ui.error', 'ui.target',
]);
const CHARACTER_DEATH_EVENTS = new Set(['death.enemy', 'player.death']);
const MILESTONE_EVENTS = new Set(['levelup', 'achievement', 'reward.big', 'chest.open']);
const AREA_KINDS = new Set(['fog', 'wave', 'flock', 'vortex', 'sky']);
const CONTINUOUS_TIMING_SET = new Set(['loop', 'sustained', 'reactive']);

/**
 * True when an effect is whole-screen / viewport-space so a world radius (`radiusPx` / `radius`) does not apply.
 * Decided strictly from the effect's own record metadata (`placement`, `category`, `kind`), never from request words.
 * Explicit world placements (`floor`, `world`, `camera-facing`, `path`, etc.) are ALWAYS world-placed unless the
 * effect's category itself is whole-screen (`screen`, `transition`, `weather`).
 */
export function isWholeScreenEffect(record: AreaRadiusRecord | null | undefined): boolean {
  if (!record) return true;
  if (record.sizeRel === 'screen') return true;
  const placement = typeof record.placement === 'string' ? record.placement.trim().toLowerCase() : '';
  if (WHOLE_SCREEN_PLACEMENTS.has(placement)) return true;
  const cat = record.category?.toLowerCase() ?? (record.id?.split('.')[0]?.toLowerCase() ?? '');
  if (WHOLE_SCREEN_CATEGORIES.has(cat)) return true;
  if (placement) return false;
  const kind = typeof record.kind === 'string' ? record.kind.toLowerCase() : '';
  if (WHOLE_SCREEN_KINDS.has(kind)) return true;
  return false;
}

/**
 * Derive what an effect's size relates to (`'item' | 'character' | 'area' | 'screen'`) strictly from its record
 * metadata (`placement`, `category`, `kind`, `extent`, `target`, `timing`, `events`), never from query words.
 */
export function sizeRelOf(record: AreaRadiusRecord | null | undefined): SizeRel {
  if (!record || isWholeScreenEffect(record)) return 'screen';
  if (typeof record.sizeRel === 'string' && VALID_SIZE_REL.has(record.sizeRel)) {
    return record.sizeRel as SizeRel;
  }
  const cat = record.category?.toLowerCase() ?? (record.id?.split('.')[0]?.toLowerCase() ?? '');
  const kind = typeof record.kind === 'string' ? record.kind.toLowerCase() : '';
  const placement = typeof record.placement === 'string' ? record.placement.trim().toLowerCase() : '';
  const timing = typeof record.timing === 'string' ? record.timing.toLowerCase() : '';
  const events = Array.isArray(record.events) ? record.events : [];
  const ext = isPos(record.extent) ? record.extent : DEFAULT_AREA_EXTENT;

  // Target-aimed effects (beams, chains, thrown projectiles, pickup streams): length comes from `target`,
  // while `radiusPx`/`radius` sets cross-section thickness & burst scale relative to an item or character.
  if (record.target) return ITEM_CATEGORIES.has(cat) ? 'item' : 'character';

  if (events.some((e) => AREA_EVENTS.has(e))) return 'area';
  if (AREA_CATEGORIES.has(cat)) return 'area';
  if (cat === 'poison' && (placement === 'floor' || CONTINUOUS_TIMING_SET.has(timing) || ext >= 2.6)) return 'area';

  if (ITEM_CATEGORIES.has(cat)) {
    if (ext >= 4.0 && events.some((e) => e === 'victory' || e === 'death.boss')) return 'area';
    return 'item';
  }
  if (CHARACTER_CATEGORIES.has(cat)) {
    return 'character';
  }

  // General / environmental categories (`ambient`, `fire`, `ice`, `earth`, `water`, `smoke`, `nature`, `light`, `shadow`, etc.).
  if (CONTINUOUS_TIMING_SET.has(timing) && ((placement === 'floor' || !placement) && events.some((e) => FLOOR_HAZARD_EVENTS.has(e)) || (placement === 'floor' && ext >= 2.6))) {
    return 'area';
  }
  if (AREA_KINDS.has(kind)) return 'area';
  if (ext >= 3.4) return 'area';
  if (events.some((e) => CHARACTER_DEATH_EVENTS.has(e))) return 'character';
  if ((events.length > 0 && events.every((e) => ITEM_EVENTS.has(e))) || ext <= 1.5) return 'item';
  return 'character';
}

function isThreeEngine(engine: string | undefined): boolean {
  if (!engine) return false;
  const low = engine.toLowerCase().replace(/[\s._-]+/g, '');
  return low === 'three' || low === 'threejs' || low === '3d' || low === 'opengames3d';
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

/** Proportional base multiplier (in multiples of character height) for a world-placed effect's `sizeRel` and base `extent`. */
function charMultiplier(record: AreaRadiusRecord, sizeRel: Exclude<SizeRel, 'screen'>, baseExt: number): number {
  const cat = record.category?.toLowerCase() ?? (record.id?.split('.')[0]?.toLowerCase() ?? '');
  const events = Array.isArray(record.events) ? record.events : [];
  if (sizeRel === 'item') {
    return clamp(0.45, 0.75, 0.65 * Math.pow(baseExt / 1.85, 0.55));
  }
  if (sizeRel === 'character') {
    const milestone = !record.target && (cat === 'reward' || events.some((e) => MILESTONE_EVENTS.has(e)));
    return milestone
      ? clamp(1.25, 1.55, 1.38 * Math.pow(baseExt / 2.5, 0.35))
      : clamp(0.90, 1.25, 1.00 * Math.pow(baseExt / 2.5, 0.35));
  }
  const isBoss = events.includes('death.boss');
  const isRingArea = !isBoss && record.kind === 'rings';
  return isBoss
    ? clamp(3.8, 5.2, 4.4 * Math.pow(baseExt / 4.5, 0.45))
    : isRingArea
      ? clamp(1.25, 2.0, 1.55 * Math.pow(baseExt / 3.5, 0.35))
      : clamp(1.60, 3.20, 2.10 * Math.pow(baseExt / 3.5, 0.55));
}

/**
 * Compute the default `radiusPx` (2D hosts) or `radius` (3D hosts) for any world-placed effect from its own record
 * metadata (`placement`, `sizeRel`, `kind`, `category`, `extent`, `extentMax`, `target`, `events`, `params`, `variants`)
 * scaled linearly to the game's character height `char` (default 60 px in 2D for 1280x720, 1.8 world units in 3D).
 * Returns `null` ONLY for whole-screen / viewport-space effects.
 * The optional `query` parameter is retained for backwards compatibility and explicit numeric unit overrides (e.g. `140px`, `4.5m`);
 * request words never decide whether an effect gets a size.
 */
export function areaRadiusHint(
  query: string | undefined,
  record: AreaRadiusRecord | null | undefined,
  engine?: string,
  options?: AreaRadiusOptions,
): AreaRadiusHint | null {
  if (!record) return null;
  const sizeRel = sizeRelOf(record);
  if (sizeRel === 'screen') return null;

  const three = isThreeEngine(engine);
  const option: 'radiusPx' | 'radius' = three ? 'radius' : 'radiusPx';

  const text = typeof query === 'string' ? query : '';
  const explicit = explicitQueryRadius(text, three);
  let value: number;
  if (explicit !== undefined) {
    value = explicit;
  } else {
    const charPx = isPos(options?.char) ? options.char : DEFAULT_CHAR_HEIGHT;
    const charScale = three ? (charPx / DEFAULT_CHAR_HEIGHT) * DEFAULT_CHAR_HEIGHT_3D : charPx;
    const baseExt = isPos(record.extent) ? record.extent : DEFAULT_AREA_EXTENT;
    const effExt = effectiveExtent(record, {
      variant: options?.variant,
      params: options?.params,
      includeVariantScale: true,
    }) ?? baseExt;
    const varFactor = baseExt > 0 && isPos(effExt) ? effExt / baseExt : 1;
    const raw = charScale * charMultiplier(record, sizeRel, baseExt) * varFactor;
    value = three ? Math.max(0.1, Number(raw.toFixed(2))) : Math.max(1, Math.round(raw));
  }

  return { area: true, sizeRel, option, value, snippet: `${option}: ${value}` };
}
