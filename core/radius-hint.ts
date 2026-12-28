// Pure metadata sizing helpers for OpenVFX snippets and search answers: zero runtime, GLSL, Node, or DOM imports.
import type { Variant } from './types.ts';

const MIN_RADIUS_SCALE = 1e-4;
const MAX_RADIUS_SCALE = 1e4;
const DEFAULT_AREA_EXTENT = 2.5;
const DEFAULT_UNIT_2D = 48;
const DEFAULT_UNIT_3D = 1;

const isPos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Records accepted by `isWholeScreenEffect`, `effectiveExtent` and `areaRadiusHint`: live `EffectDef`, registry JSON records, or search rows. */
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
  /** True when the effect is placed in the world and sized via `radiusPx` (2D) or `radius` (3D). */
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

// ---------------------------------------------------------------- record-driven world-size hint

// Whole-screen / viewport-space effects do not take radiusPx / radius; matches core/profile.ts screenWide().
const WHOLE_SCREEN_PLACEMENTS = new Set(['screen', 'screen + camera-facing']);
const WHOLE_SCREEN_CATEGORIES = new Set(['screen', 'transition', 'weather']);
const WHOLE_SCREEN_KINDS = new Set(['wash', 'transition', 'sky', 'jolt', 'shimmer']);

/**
 * True when an effect is whole-screen / viewport-space so a world radius (`radiusPx` / `radius`) does not apply.
 * Decided strictly from the effect's own record metadata (`placement`, `category`, `kind`), never from request words.
 */
export function isWholeScreenEffect(record: AreaRadiusRecord | null | undefined): boolean {
  if (!record) return true;
  const placement = typeof record.placement === 'string' ? record.placement.toLowerCase() : '';
  if (WHOLE_SCREEN_PLACEMENTS.has(placement)) return true;
  const cat = record.category?.toLowerCase() ?? (record.id?.split('.')[0]?.toLowerCase() ?? '');
  if (WHOLE_SCREEN_CATEGORIES.has(cat)) return true;
  const kind = typeof record.kind === 'string' ? record.kind.toLowerCase() : '';
  if (WHOLE_SCREEN_KINDS.has(kind)) return true;
  return false;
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

/**
 * Compute the default `radiusPx` (2D hosts) or `radius` (3D hosts) for any world-placed effect from its own record
 * metadata (`placement`, `kind`, `category`, `extent`, `extentMax`, `params`, `variants`).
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
  if (!record || isWholeScreenEffect(record)) return null;

  const three = isThreeEngine(engine);
  const option: 'radiusPx' | 'radius' = three ? 'radius' : 'radiusPx';
  const unit = isPos(options?.unit) ? options.unit : (three ? DEFAULT_UNIT_3D : DEFAULT_UNIT_2D);

  const text = typeof query === 'string' ? query : '';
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
