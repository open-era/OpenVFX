// Canonical OpenVFX snippet generator shared by effect records, search answers, get_effect, CLI and pages.
// Pure TypeScript: zero Node, DOM, GLSL or runtime-player imports so it runs identically in Node, browsers and compiled registries.
import {
  DEFAULT_CHAR_HEIGHT,
  DEFAULT_CHAR_HEIGHT_3D,
  MAX_CHAR_HEIGHT,
  MIN_CHAR_HEIGHT,
  areaRadiusHint,
  effectiveExtent,
  isValidCharHeight,
  sizeRelOf,
} from './radius-hint.ts';
import type { AreaRadiusRecord, SizeRel } from './radius-hint.ts';

export { DEFAULT_CHAR_HEIGHT, DEFAULT_CHAR_HEIGHT_3D, MAX_CHAR_HEIGHT, MIN_CHAR_HEIGHT, isValidCharHeight, sizeRelOf };
export type { SizeRel };

export type NaturalMaterialElement = 'fire' | 'ice' | 'poison' | 'lightning' | 'water' | 'blood';
export type SnippetStyle = 'classic' | 'module' | 'opengames';
export type SnippetEngine = 'canvas2d' | 'webgl' | 'three' | 'phaser' | 'pixi' | 'overlay';

export const RADIUS_PX_COMMENT = 'visible radius in pixels; set it to your gameplay radius';
export const RADIUS_WORLD_COMMENT = 'visible radius in world units; set it to your gameplay radius';
export const TARGET_RADIUS_PX_COMMENT = 'beam/bolt thickness & burst scale in px (length comes from target)';
export const TARGET_RADIUS_WORLD_COMMENT = 'beam/bolt thickness & burst scale in world units (length comes from target)';
export const DEFAULT_CHAR_HEADER = `// Sized for ~${DEFAULT_CHAR_HEIGHT}px characters (1280x720); pass char=<px> to match yours`;
export const DEFAULT_CHAR_HEADER_3D = `// Sized for ~${DEFAULT_CHAR_HEIGHT_3D}u characters (char=${DEFAULT_CHAR_HEIGHT}); pass char=<px> to scale`;

export interface SnippetSignal {
  readonly name: string;
  readonly at?: number;
}

export interface SnippetVariant {
  readonly name: string;
  readonly about?: string;
  readonly style?: {
    readonly colors?: unknown;
    readonly element?: unknown;
    readonly [key: string]: unknown;
  };
}

export interface SnippetRecord {
  readonly id: string;
  readonly title?: string;
  readonly category?: string;
  readonly use?: string;
  readonly timing?: string;
  readonly duration?: number;
  readonly elemental?: boolean;
  readonly kind?: string | null;
  readonly needs?: readonly string[];
  readonly target?: boolean;
  readonly inputs?: readonly string[];
  readonly signals?: readonly SnippetSignal[];
  readonly events?: readonly string[];
  readonly variants?: readonly SnippetVariant[];
  readonly extent?: number;
  readonly extentMax?: number;
  readonly placement?: string;
  readonly sizeRel?: SizeRel;
  readonly moves?: boolean;
  readonly params?: Readonly<Record<string, unknown>>;
  readonly snippet?: string;
}

export interface PlaySnippetConfig {
  readonly engine?: string;
  readonly char?: number;
  readonly handleName?: string;
  readonly query?: string;
  readonly callee?: string;
  readonly style?: SnippetStyle;
  readonly position?: string;
  readonly targetExpr?: string;
  readonly defaultRotation?: number;
  readonly directedRotation?: boolean;
  readonly briefHold?: boolean;
  readonly includeInputs?: boolean;
  readonly quoteStrings?: 'json' | 'single';
}

export interface MatchStepLike {
  readonly effect: string;
  readonly options?: Record<string, unknown>;
  readonly after?: unknown;
  readonly q?: string;
  readonly at?: string;
  readonly placement?: string;
}

export interface MatchLike {
  readonly effect: string;
  readonly chain?: boolean;
  readonly timing?: string;
  readonly duration?: number;
  readonly target?: boolean;
  readonly options?: Record<string, unknown>;
  readonly steps?: readonly MatchStepLike[];
}

export interface MatchSnippetConfig extends PlaySnippetConfig {
  readonly fallback?: () => string;
}

export const DIRECTED_CATEGORIES: ReadonlySet<string> = new Set([
  'slash', 'projectile', 'impact', 'dash', 'beam', 'muzzle',
]);

export const CONTINUOUS_TIMINGS: ReadonlySet<string> = new Set([
  'loop', 'sustained', 'reactive',
]);

export const MATERIAL_ELEMENTS: readonly NaturalMaterialElement[] = [
  'fire', 'ice', 'poison', 'lightning', 'water', 'blood',
];

// All Styling and PlayOptions keys: any key in record.params NOT in this set is hoisted into `params: { ... }`
// so generated snippets never place effect-specific setting names bare at top level.
const KNOWN_PLAY_AND_STYLE_KEYS: ReadonlySet<string> = new Set([
  'x', 'y', 'z', 'seed', 'rotation', 'direction', 'target', 'text', 'hold', 'offset', 'anchor', 'follow', 'onEnd',
  'onSignal', 'shared', 'element', 'theme', 'colors', 'hue', 'saturation', 'brightness', 'backdrop', 'edge', 'outline',
  'pixel', 'fps', 'chunk', 'solid', 'font', 'shapes', 'blend', 'scale', 'radiusPx', 'radius', 'stretch', 'mirror',
  'spin', 'order', 'clip', 'depthLayout', 'intensity', 'level', 'speed', 'delay', 'reverse', 'repeat', 'opacity',
  'glow', 'density', 'particleSize', 'gravity', 'wind', 'lift', 'jitter', 'floor', 'volume', 'pitch', 'sounds',
  'shake', 'zoom', 'hitstop', 'flash', 'flashMax', 'light', 'reduced', 'variant', 'parts', 'objects', 'params', 'vary',
]);

const DIRECT_MATERIAL_CATS: ReadonlySet<string> = new Set(MATERIAL_ELEMENTS);
const NATURAL_ELEMENT_COLORS: Readonly<Record<NaturalMaterialElement, readonly [string, string, string]>> = {
  fire: ['#ff9a1f', '#ff4b14', '#ffd23f'],
  ice: ['#8fe6ff', '#3b9dff', '#d5f7ff'],
  poison: ['#a8f02a', '#7a2fd0', '#d8ff5a'],
  lightning: ['#c9b8ff', '#7d5cff', '#fff07a'],
  water: ['#2a8cff', '#1347c8', '#3fe8d8'],
  blood: ['#d8102e', '#7a0012', '#ff3a50'],
};

const ENGINE_ALIASES: Readonly<Record<string, SnippetEngine>> = {
  canvas2d: 'canvas2d',
  canvas: 'canvas2d',
  '2d': 'canvas2d',
  webgl: 'webgl',
  webgl2: 'webgl',
  three: 'three',
  threejs: 'three',
  '3d': 'three',
  phaser: 'phaser',
  phaser3: 'phaser',
  phaser4: 'phaser',
  pixi: 'pixi',
  pixijs: 'pixi',
  overlay: 'overlay',
};

const ID_RE = /^[a-z0-9][a-z0-9-]*\.[a-z0-9][a-z0-9-]*$/;

const SCORE_CURRENCY_QUERY_RE = /\b(?:score|scores|scoring|point|points|pts|coin|coins|currency|cash|money|credit|credits|bounty|earnings?|payout|fare|jackpot|deposit|bank(?:ed|ing)?|xp|exp)\b/i;
const CURRENCY_NOUN_RE = /\b(?:gold|silver|gem|gems|jewel|jewels|treasure|loot)\b/i;
const PICKUP_ACTION_RE = /\b(?:pickup|pick\s*up|collect\w*|gain|drop|grab|pop\s*up|popup|float\w*|number|reward|counter|earn\w*)\b/i;
const DAMAGE_QUERY_RE = /\b(?:damage|dmg|crit|critical|hurt|wound|hp\s*loss|hit\s*number|minus)\b/i;
const HEAL_NUMBER_QUERY_RE = /\b(?:heal|healing|hp|health|restore|regen)\b/i;
const DAMAGE_EFFECT_RE = /\b(?:damage|critical-hit|minus-sign)\b/i;
const SCORE_CURRENCY_EFFECT_RE = /\b(?:coin|score|earnings|fare)\b/i;
const NON_SCORE_TEXT_EFFECT_RE = /\b(?:level-up|extra-life|achievement|game-over|countdown|miss-word|finish-slam|stage-banner|title-reveal|boss-fights|insert-coin|notification|waypoint|error|combo)\b/i;

const EXPLICIT_ONE_SHOT_QUERY_RE = /\b(?:brief|short|quick|momentary|one-?shot|oneshot|single\s+pulse|single\s+burst)\b/i;
const EXPLICIT_CONTINUOUS_QUERY_RE = /\b(?:loop|looping|loops|continuous|continuously|persistent|persisting|sustained|sustain|ongoing|ambient|forever|endless|infinite|steady|constant|idle|aura|auras|weather|rain|snow|snowfall|fog|mist|storm|blizzard|drizzle|cloud|clouds|dome|bubble|field|patch|burning|campfire|torch|candle|candles|fireplace|thruster|afterburner|jetpack|exhaust|vortex|beacon|waypoint|orbit|orbiting|hovering|floating|drifting|zone|barrier|beam|laser|channel|channeling|channelling|prompt|prompts)\b/i;
const BRIEF_USE_QUERY_RE = /\b(?:pulse|pulsing|burst|bursting|flash|flashing|pop|popping|ping|blip|wave|ripple|shockwave|blast|bang|boom|explode|explosion|detonate|strike|hit|impact|slam|slash|swipe|splash|splatter|poof|puff|sparks?|flare|victory|win|won|celebration|celebrate|fanfare|fireworks?|level\s*-?\s*up|levelup|rank\s*-?\s*up|upgrade|upgraded|built|construction|spawn|spawned|death|die|died|kill|killed|destroyed|pickup|pick\s*up|collect\w*|reward|unlock\w*|achievement|break|breaks|shatter\w*|trigger\w*|cast|release|teleport|blink|warp|dash|jump|land|landing|revive|respawn|cleanse|purify|confirm|alert)\b/i;

// Explicit request to react to a signal/moment callback. Never triggered by ordinary gameplay queries like "enemy death".
const SIGNAL_REQUEST_RE = /\b(?:onSignal|on\s+signal|signal\s+callback|callback|callbacks|when\s+(?:it\s+|screen\s+is\s+)?(?:covers?|covered|hits?|impacts?|lands?|peaks?|opens?|closes?|finishes?|triggers?)|react\s+to\s+(?:the\s+|a\s+)?(?:moment|signal|impact|cover|phase|trigger)|swap\s+(?:scenes?|screens?|characters?|sprites?)\s+(?:when|on)|notify\s+(?:when|on)|hook\s+(?:when|on)|moment\s+callback|transition\s+callback)\b/i;

// Explicit colour words in a request (or hex colour) mean the caller chose colours and we should not force a default element.
const QUERY_COLOR_RE = /(?:^|[\s,(])(?:#(?:[0-9a-f]{3}|[0-9a-f]{6})\b|(?:red|crimson|scarlet|ruby|orange|amber|gold|golden|yellow|green|emerald|jade|mint|lime|cyan|teal|aqua|turquoise|blue|azure|sapphire|navy|indigo|cobalt|purple|violet|lavender|magenta|pink|rose|white|ivory|silver|grey|gray|brown|sepia|black|rainbow|prismatic)\b)/i;

// Per-material exclusions when the effect's own slug explicitly asks for an unnatural hue.
const NON_NATURAL_HUE: Readonly<Record<NaturalMaterialElement, RegExp>> = {
  fire: /\b(?:blue|cyan|teal|aqua|green|emerald|lime|toxic|poison|purple|violet|magenta|pink|ice|frost|snow|shadow|void|arcane|ghost|spectral|witch|neon|rainbow|prismatic)\b/i,
  ice: /\b(?:red|crimson|scarlet|orange|amber|gold|golden|yellow|green|emerald|lime|toxic|poison|fire|flame|lava|purple|violet|magenta|pink|rainbow|prismatic|black|shadow|void)\b/i,
  poison: /\b(?:blue|cyan|red|crimson|orange|gold|golden|amber|pink|white|ice|frost|fire|holy)\b/i,
  lightning: /\b(?:green|emerald|red|crimson|orange|pink|black|shadow|blood|poison|toxic|fire|ice)\b/i,
  water: /\b(?:red|crimson|blood|lava|fire|flame|orange|yellow|gold|golden|green|toxic|poison|acid|purple|violet|magenta|pink|ink|oil|mud|tar|black|rainbow|prismatic)\b/i,
  blood: /\b(?:blue|cyan|green|yellow|gold|golden|purple|violet|pink|white|rainbow|ink|paint|dye)\b/i,
};

const BLOOD_RE = /\b(?:blood|bloody|bloodstain\w*|bloodshed|arterial|viscera|hemorrhage)\b/i;
const GORE_RE = /\b(?:gore|gory)\b/i;
const BLEED_RE = /\bbleed(?:ing)?\b/i;
const BLEED_EXCLUDE_RE = /\b(?:ink|paint|dye|seam|postmark|speech|text|colou?r|light|edge|halo|print|paper|book|page)\b/i;
const POISON_RE = /\b(?:poison|poisonous|toxic|toxin|venom|venomous|acid|acidic|blight|plague|miasma|noxious|corrosive|biohazard)\b/i;
const FIRE_RE = /\b(?:fire|fires|fiery|flame|flames|flaming|blaze|blazing|ember|embers|lava|magma|inferno|meteor|meteorite|fireball|burning|burn|flamethrower|campfire|bonfire|torch|candle|candles|napalm|pyro|incinerat\w*|cinder|cinders|molten|volcanic|hearth|brazier|wildfire|furnace|combustion|ignition|ignite|igniting)\b/i;
const FIRE_EXPLOSION_CATS: ReadonlySet<string> = new Set(['ambient', 'cosmic', 'death', 'destruction', 'impact', 'projectile', 'vehicle']);
const FIRE_EXPLOSION_RE = /\b(?:explosion|explosions|fireball|grenade|landmine|napalm|detonation|nuke|nuclear|bomb|molotov|dynamite|tnt|warhead)\b/i;
const NON_FIRE_EXPLOSION_RE = /\b(?:energy|plasma|shockwave|shockwaves|underwater|water|ice|frost|snow|blizzard|poison|toxic|acid|venom|arcane|void|shadow|dark|holy|divine|radiant|electric|lightning|sonic|emp|pulse|kinetic|magnetic|gravity|grav|confetti|heart|hearts|gold|coin|coins|gravel|dust|smoke|sand|mud|implosion|nova|paused|seed|petal|petals|flower|crystal|glass|slime|blood|fireless|no\s+fire|without\s+fire)\b/i;
const DIRECTED_NAME_RE = /\b(?:jet|cone|breath|flamethrower|beam|muzzle)\b/i;
const FIRE_USE_CATS: ReadonlySet<string> = new Set(['explosion', 'cosmic', 'debuff', 'projectile']);
const FIRE_USE_RE = /\b(?:fireball|burning\s+meteor|fiery\s+blast|molten\s+lava|tongues\s+of\s+flame|sheets?\s+of\s+flame)\b/i;
const ICE_RE = /\b(?:ice|icy|frost|frosty|frosted|frozen|freeze|freezing|snow|snowy|snowfall|snowflake|snowflakes|blizzard|glacier|glacial|icicle|icicles|hail|hailstone|sleet|rime|cryo|permafrost|subzero|frostbite)\b/i;
const LIGHTNING_RE = /\b(?:lightning|thunder|thunderbolt|thunderstorm|electric|electrical|electricity|electrocut\w*|voltage|volts?|tesla|taser)\b/i;
const WATER_RE = /\b(?:water|waters|watery|waterfall|raindrop|raindrops|drizzle|downpour|puddle|puddles|tsunami|ocean|oceans|river|rivers|geyser|aquatic|hydro|seawater|tidal|whirlpool|underwater|submerged|drench\w*|monsoon|deluge|surf)\b/i;
const FOUNTAIN_RE = /\bfountains?\b/i;
const FOUNTAIN_EXCLUDE_RE = /\b(?:spark|sparks|light|fire|flame|lava|gold|coin|confetti|blood|slime|acid|poison|magic|arcane|star|stars)\b/i;
const SPLASH_RE = /\bsplash(?:ing|es)?\b/i;
const SPLASH_EXCLUDE_RE = /\b(?:paint|ink|blood|lava|crystal|spark|colou?r|acid|poison|slime|mud|oil|gold|neon|magic|wax)\b/i;
const RAIN_RE = /\brain(?:y|ing)?\b/i;
const RAIN_EXCLUDE_RE = /\b(?:debris|spark|arrow|ash|ember|meteor|acid|petal|gold|coin|star|fire|blood|confetti|laser|bullet|bomb|rock|stone|shard|gem|leaf|leaves|candy|flower)\b/i;

const RESERVED_HANDLES: ReadonlySet<string> = new Set(
  (
    'break case catch class const continue debugger default delete do else '
    + 'enum export extends false finally for function if import in instanceof '
    + 'let new null return static super switch this throw true try typeof '
    + 'var void while with yield await arguments eval '
    + 'host fx x y z tx ty tz rotation value name canvas ctx '
    + 'scene camera app THREE OpenVFX vfxTheme'
  ).split(' '),
);

const safeJsString = (s: unknown): string => String(s)
  .replace(/\\/g, '\\\\')
  .replace(/'/g, "\\'")
  .replace(/\r/g, '\\r')
  .replace(/\n/g, '\\n')
  .replaceAll('<', '\\u003c')
  .replaceAll('\u2028', '\\u2028')
  .replaceAll('\u2029', '\\u2029');

const safeJson = (v: unknown): string => JSON.stringify(v)
  .replaceAll('<', '\\u003c')
  .replaceAll('\u2028', '\\u2028')
  .replaceAll('\u2029', '\\u2029');

const jsKey = (k: string): string => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : safeJson(k));

const worldDirection = (angle: number): [number, number, number] => [
  Number(Math.cos(angle).toFixed(6)),
  -Number(Math.sin(angle).toFixed(6)),
  0,
];

/** Normalize an engine name or alias (e.g. 'three.js', '3d', 'canvas') to a canonical SnippetEngine or null. */
export function normalizeSnippetEngine(raw: unknown): SnippetEngine | null {
  if (typeof raw !== 'string') return null;
  const key = raw.trim().toLowerCase().replace(/[\s._-]+/g, '');
  return Object.hasOwn(ENGINE_ALIASES, key) ? ENGINE_ALIASES[key]! : null;
}

/**
 * Detect the natural material element (fire, ice, poison, lightning, water, blood) of an elemental effect from
 * its shared metadata (category, slug, title, kind, use). Returns null for non-elemental or theme-coloured effects.
 */
export function naturalElement(record: SnippetRecord | null | undefined): NaturalMaterialElement | null {
  if (!record || typeof record.id !== 'string' || !record.id) return null;
  const dot = record.id.indexOf('.');
  const cat = (record.category || (dot > 0 ? record.id.slice(0, dot) : '')).toLowerCase();
  const slug = (dot > 0 ? record.id.slice(dot + 1) : record.id).replace(/-/g, ' ');
  const title = typeof record.title === 'string' ? record.title : '';
  const slugTitle = `${slug} ${title}`;

  if (DIRECT_MATERIAL_CATS.has(cat)) {
    return cat as NaturalMaterialElement;
  }

  const ok = (el: NaturalMaterialElement): boolean => !NON_NATURAL_HUE[el].test(slug);
  if (
    (BLOOD_RE.test(slugTitle)
      || (GORE_RE.test(slugTitle) && !/\bglobe\b/i.test(slugTitle))
      || (BLEED_RE.test(slugTitle) && !BLEED_EXCLUDE_RE.test(slugTitle)))
    && ok('blood')
  ) return 'blood';
  if (POISON_RE.test(slugTitle) && ok('poison')) return 'poison';
  if ((FIRE_RE.test(slugTitle) || record.kind === 'flame') && ok('fire')) return 'fire';
  if (
    (cat === 'explosion' || (FIRE_EXPLOSION_CATS.has(cat) && FIRE_EXPLOSION_RE.test(slugTitle)))
    && !NON_FIRE_EXPLOSION_RE.test(slugTitle)
    && !NON_FIRE_EXPLOSION_RE.test(String(record.use ?? ''))
    && ok('fire')
  ) return 'fire';
  if (ICE_RE.test(slugTitle) && ok('ice')) return 'ice';
  if (LIGHTNING_RE.test(slugTitle) && ok('lightning')) return 'lightning';
  if (!/watercolou?r/i.test(slugTitle) && ok('water')) {
    if (WATER_RE.test(slugTitle)) return 'water';
    if (FOUNTAIN_RE.test(slugTitle) && !FOUNTAIN_EXCLUDE_RE.test(slugTitle)) return 'water';
    if (SPLASH_RE.test(slugTitle) && !SPLASH_EXCLUDE_RE.test(slugTitle)) return 'water';
    if (RAIN_RE.test(slugTitle) && !RAIN_EXCLUDE_RE.test(slugTitle)) return 'water';
  }
  if (FIRE_USE_CATS.has(cat) && FIRE_USE_RE.test(String(record.use ?? '')) && ok('fire')) return 'fire';
  return null;
}

/** True when a variant on `record` already defines its own explicit colour or element override. */
function variantSetsColors(record: SnippetRecord | null | undefined, variantName: unknown): boolean {
  if (typeof variantName !== 'string' || !Array.isArray(record?.variants)) return false;
  const hit = record.variants.find((v) => v?.name === variantName);
  return Boolean(hit?.style && (hit.style.colors !== undefined || hit.style.element !== undefined));
}

/** True when a natural-language request explicitly specifies a colour. */
export function queryGivesColor(query: unknown): boolean {
  if (typeof query !== 'string') return false;
  const q = query.trim();
  if (!q || ID_RE.test(q)) return false;
  return QUERY_COLOR_RE.test(q);
}

/**
 * Resolve the natural material element to include in a snippet, returning null if the caller already provided an
 * element, colours, a colour-setting variant, or a request that explicitly names a colour.
 */
export function resolveNaturalElement(
  record: SnippetRecord | null | undefined,
  options?: Record<string, unknown> | null,
  query?: string,
): NaturalMaterialElement | null {
  if (options && typeof options === 'object') {
    if ('element' in options && options.element !== undefined) return null;
    if (options.colors !== undefined) return null;
    if (variantSetsColors(record, options.variant)) return null;
  }
  if (queryGivesColor(query)) return null;
  return naturalElement(record);
}

/** True when the request explicitly asks to react to a named moment / signal callback. */
export function wantsSignalCallback(query: unknown): boolean {
  if (typeof query !== 'string') return false;
  const q = query.trim();
  if (!q || ID_RE.test(q)) return false;
  return SIGNAL_REQUEST_RE.test(q);
}

/** Safe placeholder onSignal callback for an effect that declares signals. Never calls undefined functions. */
export function signalCallbackCode(record: SnippetRecord | null | undefined): string | null {
  const first = Array.isArray(record?.signals) ? record.signals[0]?.name : undefined;
  if (typeof first !== 'string' || !first) return null;
  const comment = first === 'covered' ? 'swap scene here' : `react to '${safeJsString(first)}'`;
  return `onSignal: (name) => { if (name === '${safeJsString(first)}') { /* ${comment} */ } }`;
}

/** True when the request is specifically about score, points, or currency/coins. */
export function isScoreCurrencyQuery(query: unknown): boolean {
  if (typeof query !== 'string' || !query.trim()) return false;
  return SCORE_CURRENCY_QUERY_RE.test(query) || (CURRENCY_NOUN_RE.test(query) && PICKUP_ACTION_RE.test(query));
}

/**
 * Pick a fitting default `text` option when an effect supports text and the caller did not supply one,
 * or return `null` to omit `text` (letting built-in defaults like 'LEVEL UP' / '1UP' or clean visuals play).
 */
export function resolveSnippetText(record: SnippetRecord | null | undefined, query?: string): string | null {
  const id = String(record?.id ?? '');
  const title = String(record?.title ?? '');
  const events = Array.isArray(record?.events) ? record.events : [];
  const q = typeof query === 'string' ? query.trim() : '';
  const exactId = q !== '' && ID_RE.test(q);
  const meta = `${id} ${title}`;

  if (DAMAGE_EFFECT_RE.test(meta)) {
    if (q && !exactId && HEAL_NUMBER_QUERY_RE.test(q) && !DAMAGE_QUERY_RE.test(q)) return '+25';
    return '-25';
  }
  if (/\bcombo-counter\b/i.test(id)) return '12';
  const isScoreEffect = !NON_SCORE_TEXT_EFFECT_RE.test(id) && (
    events.includes('pickup.coin')
    || events.includes('score.gain')
    || SCORE_CURRENCY_EFFECT_RE.test(meta)
  );
  if (isScoreEffect) {
    if (!q || exactId || isScoreCurrencyQuery(q)) return '+25';
    return null;
  }
  if (q && !exactId && !NON_SCORE_TEXT_EFFECT_RE.test(id) && isScoreCurrencyQuery(q)) {
    return '+25';
  }
  return null;
}

/** True when a query describes a brief/one-shot use rather than a persistent loop or ambient state. */
export function isBriefQuery(query: unknown): boolean {
  if (typeof query !== 'string') return false;
  const q = query.trim();
  if (!q || ID_RE.test(q)) return false;
  if (EXPLICIT_ONE_SHOT_QUERY_RE.test(q)) return true;
  if (EXPLICIT_CONTINUOUS_QUERY_RE.test(q)) return false;
  return BRIEF_USE_QUERY_RE.test(q);
}

/** Sensible `hold` duration (seconds) when playing a continuous effect briefly without calling stop(). */
export function briefHoldSeconds(record: SnippetRecord | null | undefined): number {
  const dur = Number(record?.duration);
  if (!Number.isFinite(dur) || dur <= 0) return 0.8;
  return Number(Math.min(1.5, Math.max(0.8, Math.round(dur * 0.6 * 10) / 10)).toFixed(1));
}

/** Short human-readable timing note for continuous effects. */
export function timingNote(timing: string | undefined): string {
  if (timing === 'loop') return 'loops until stopped';
  if (timing === 'sustained') return 'sustained until stopped';
  if (timing === 'reactive') return 'reactive: loops until stopped';
  return 'when it should end';
}

function stopNoteBody(handleName: string, timing: string | undefined): string {
  const prefix = timing === 'loop'
    ? 'loops: '
    : timing === 'sustained'
      ? 'sustained: '
      : timing === 'reactive'
        ? 'reactive: '
        : '';
  return `${prefix}call ${handleName}.stop() later when it ends`;
}

/** Comment showing when to call `.stop()` later (never as an executable statement right after `play()`). */
export function stopComment(handleName: string, timing: string | undefined): string {
  return `// ${stopNoteBody(handleName, timing)}`;
}

/** Derive a distinct, valid camelCase JS variable name for an effect handle. */
export function handleVarName(effectId: string, used: Set<string> = new Set()): string {
  const [cat = 'fx', rawName = ''] = String(effectId ?? '').split('.');
  const nameParts = rawName.split('-').filter(Boolean);
  const parts = nameParts.length >= 2 && !/^\d/.test(nameParts[0]!)
    ? nameParts
    : [cat, ...nameParts].filter(Boolean);
  let base = parts
    .map((p, i) => (i === 0 ? p.toLowerCase() : p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()))
    .join('')
    .replace(/[^A-Za-z0-9_$]/g, '');
  if (!base || !/^[A-Za-z_$]/.test(base)) base = `fx${base.charAt(0).toUpperCase()}${base.slice(1)}`;
  if (RESERVED_HANDLES.has(base)) base = `${base}Fx`;
  let candidate = base;
  let n = 2;
  while (used.has(candidate) || RESERVED_HANDLES.has(candidate)) {
    candidate = `${base}${n++}`;
  }
  used.add(candidate);
  return candidate;
}

/** Rename the default `handle` identifier across play, set, and stop-comment lines. */
export function renameHandle(code: string, varName: string): string {
  if (!varName || varName === 'handle') return code;
  return String(code)
    .replace(/^const handle = /m, () => `const ${varName} = `)
    .replace(/^handle\./gm, () => `${varName}.`)
    .replace(/(\/\/[^\n]*)\bhandle\.stop\(\)/g, (_, pre: string) => `${pre}${varName}.stop()`);
}

function formatRefValue(kind: 'theme' | 'element', id: string, style: SnippetStyle): string {
  if (style === 'opengames') return `'${safeJsString(id)}'`;
  if (style === 'module') return /^[a-z][a-z0-9]*$/i.test(id) ? id : `'${safeJsString(id)}'`;
  return /^[a-z][a-z0-9]*$/i.test(id)
    ? `OpenVFX.${id}`
    : `OpenVFX.${kind === 'theme' ? 'ALL_THEMES' : 'ELEMENTS'}.find((t) => t.id === '${safeJsString(id)}')`;
}

/** Hoist any bare effect-specific parameter keys from top-level `opts` into `opts.params`. */
function hoistBareParams(record: SnippetRecord | null | undefined, opts: Record<string, unknown>): void {
  const paramSpecs = record?.params;
  if (!paramSpecs || Array.isArray(paramSpecs) || typeof paramSpecs !== 'object') return;
  let paramsObj: Record<string, unknown> | null =
    opts.params && typeof opts.params === 'object' && !Array.isArray(opts.params)
      ? { ...(opts.params as Record<string, unknown>) }
      : null;
  let hoisted = false;
  for (const k of Object.keys(opts)) {
    if (KNOWN_PLAY_AND_STYLE_KEYS.has(k)) continue;
    if (!Object.hasOwn(paramSpecs, k)) continue;
    const val = opts[k];
    if (typeof val !== 'number' || !Number.isFinite(val)) continue;
    paramsObj ??= {};
    if (!Object.hasOwn(paramsObj, k)) paramsObj[k] = val;
    delete opts[k];
    hoisted = true;
  }
  if (hoisted && paramsObj) opts.params = paramsObj;
}

/** Format `params` strictly as clean `{ key: value, ... }`, never bare setting names. */
function formatParamsLiteral(obj: Record<string, unknown>): string | null {
  const entries: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    entries.push(`${jsKey(k)}: ${safeJson(v)}`);
  }
  return entries.length > 0 ? `{ ${entries.join(', ')} }` : null;
}

function formatOptionEntries(
  opts: Record<string, unknown>,
  style: SnippetStyle,
  quoteStrings: 'json' | 'single',
): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(opts)) {
    if (v === undefined || k === 'x' || k === 'y' || k === 'z') continue;
    if ((k === 'theme' || k === 'element') && v === null) continue;
    if (k === 'params' && v && typeof v === 'object' && !Array.isArray(v)) {
      const lit = formatParamsLiteral(v as Record<string, unknown>);
      if (lit) out.push(`params: ${lit}`);
    } else if ((k === 'theme' || k === 'element') && typeof v === 'string') {
      out.push(`${k}: ${formatRefValue(k, v, style)}`);
    } else if (quoteStrings === 'single' && typeof v === 'string') {
      out.push(`${jsKey(k)}: '${safeJsString(v)}'`);
    } else {
      out.push(`${jsKey(k)}: ${safeJson(v)}`);
    }
  }
  return out;
}

function categoryOf(record: SnippetRecord | null | undefined): string {
  if (record?.category) return record.category;
  const id = String(record?.id ?? '');
  const dot = id.indexOf('.');
  return dot > 0 ? id.slice(0, dot) : '';
}

function numericParamsOf(opts: Record<string, unknown>): Record<string, number> | undefined {
  if (!opts.params || typeof opts.params !== 'object' || Array.isArray(opts.params)) return undefined;
  const entries = Object.entries(opts.params as Record<string, unknown>)
    .filter((kv): kv is [string, number] => typeof kv[1] === 'number' && Number.isFinite(kv[1]));
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function radiusCommentFor(option: 'radiusPx' | 'radius' | null, isTarget = false): string | null {
  if (option === 'radiusPx') return isTarget ? TARGET_RADIUS_PX_COMMENT : RADIUS_PX_COMMENT;
  if (option === 'radius') return isTarget ? TARGET_RADIUS_WORLD_COMMENT : RADIUS_WORLD_COMMENT;
  return null;
}

/** Apply record-driven default `radiusPx` (2D) or `radius` (3D) for every world-placed effect, scaled to `char`. */
function applyWorldSize(
  record: SnippetRecord | null | undefined,
  opts: Record<string, unknown>,
  engine: string | undefined,
  query: string | undefined,
  char: number | undefined,
): 'radiusPx' | 'radius' | null {
  if (opts.radiusPx !== undefined) return 'radiusPx';
  if (opts.radius !== undefined) return 'radius';
  if (!record) return null;

  const trimmedQuery = typeof query === 'string' ? query.trim() : '';
  const isExactIdQuery = Boolean(trimmedQuery && ID_RE.test(trimmedQuery));
  const hasNumericScale = typeof opts.scale === 'number' && Number.isFinite(opts.scale) && opts.scale > 0;

  if (opts.scale !== undefined && !(hasNumericScale && trimmedQuery && !isExactIdQuery)) {
    return null;
  }

  const variant = typeof opts.variant === 'string' ? opts.variant : undefined;
  const params = numericParamsOf(opts);
  const hintOpts = {
    ...(char !== undefined ? { char } : {}),
    variant,
    params,
  };
  const areaHint = areaRadiusHint(trimmedQuery, record as AreaRadiusRecord, engine, hintOpts);
  if (!areaHint) return null;

  if (hasNumericScale && trimmedQuery && !isExactIdQuery) {
    const scale = opts.scale as number;
    const baseHint = areaRadiusHint('', record as AreaRadiusRecord, engine, hintOpts);
    const explicitInQuery = baseHint !== null && areaHint.value !== baseHint.value;
    if (explicitInQuery) {
      opts[areaHint.option] = areaHint.value;
    } else {
      // Avoid double-scaling when both a size-changing variant (e.g. `huge` -> 2.2x) and query-inferred `scale` push
      // in the same direction, and keep boss-scale area effects bounded cleanly (~300px at char=60).
      const baseExt = typeof record.extent === 'number' && record.extent > 0 ? record.extent : undefined;
      const effExt = baseExt ? effectiveExtent(record as AreaRadiusRecord, { variant, params, includeVariantScale: true }) : undefined;
      const varFactor = baseExt && effExt ? effExt / baseExt : 1;
      let extraScale = scale;
      if (varFactor > 1.15 && scale > 1) extraScale = Math.max(1, scale / varFactor);
      else if (varFactor < 0.85 && scale < 1) extraScale = Math.min(1, scale / varFactor);
      const isBoss = Array.isArray(record.events) && record.events.includes('death.boss');
      if (isBoss && extraScale > 1) extraScale = Math.min(1.15, extraScale);
      const raw = areaHint.value * extraScale;
      opts[areaHint.option] = areaHint.option === 'radius'
        ? Math.max(0.1, Number(raw.toFixed(2)))
        : Math.max(1, Math.round(raw));
    }
    delete opts.scale;
    return areaHint.option;
  }

  opts[areaHint.option] = areaHint.value;
  return areaHint.option;
}

/**
 * Canonical snippet generator for a single effect play.
 * - One source of truth for effect records, `get_effect`, search answers, CLI and website pages.
 * - Gives every world-placed effect `radiusPx` (2D) or `radius` (3D) from its record metadata, with a clear size comment;
 *   whole-screen effects omit size.
 * - Formats effect parameters strictly inside `params: { key: value }`, never as bare top-level setting names.
 * - Adds `element: OpenVFX.<el>` (or module/opengames equivalent) for natural-material effects unless colours or an overriding element are given.
 * - Emits `onSignal` ONLY when the request explicitly asks to react to a moment, with a safe comment body.
 * - Emits `text: '+25'` only for score/currency (`'-25'` for damage numbers, omitted otherwise).
 * - Uses `hold: <seconds>` for brief uses of continuous effects and comments `handle.stop()` for real loops.
 */
export function buildPlayCode(
  record: SnippetRecord,
  options: Record<string, unknown> = {},
  config: PlaySnippetConfig = {},
): string {
  const {
    engine,
    char,
    handleName = 'handle',
    query,
    callee = 'fx.play',
    style = 'classic',
    position,
    targetExpr,
    defaultRotation,
    directedRotation = true,
    briefHold,
    includeInputs = true,
    quoteStrings = 'json',
  } = config;

  const three = normalizeSnippetEngine(engine) === 'three';
  const timing = record?.timing;
  const isContinuous = Boolean(timing && CONTINUOUS_TIMINGS.has(timing));
  const inputs = includeInputs && Array.isArray(record?.inputs)
    ? record.inputs.filter((n): n is string => typeof n === 'string' && n.length > 0)
    : [];
  const hasLiveSet = inputs.length > 0;

  const opts: Record<string, unknown> = options && typeof options === 'object' ? { ...options } : {};
  hoistBareParams(record, opts);

  const hasExplicitHold = typeof opts.hold === 'number' && Number.isFinite(opts.hold) && opts.hold > 0;
  const useBriefHold = briefHold === false
    ? false
    : isContinuous && !hasLiveSet && (hasExplicitHold || briefHold === true || isBriefQuery(query));
  if (useBriefHold && !hasExplicitHold) {
    opts.hold = briefHoldSeconds(record);
  }
  const needsHandle = !useBriefHold && (hasLiveSet || isContinuous);

  let numericRotationConverted = false;
  if (three && typeof opts.rotation === 'number') {
    opts.direction = worldDirection(opts.rotation);
    delete opts.rotation;
    numericRotationConverted = true;
  } else if (three && 'rotation' in opts) {
    delete opts.rotation;
  }

  const fields: string[] = [position ?? (three ? 'x, y, z' : 'x, y')];

  let hasTarget = Boolean(record?.target) || ('target' in opts && opts.target !== undefined);
  const directed = directedRotation && (
    DIRECTED_CATEGORIES.has(categoryOf(record))
    || (!hasTarget && DIRECTED_NAME_RE.test(`${record?.id ?? ''} ${record?.title ?? ''}`))
  );

  if (three) {
    if (numericRotationConverted && 'direction' in opts && opts.direction !== undefined) {
      fields.push(`direction: ${safeJson(opts.direction)}`);
      delete opts.direction;
    } else if (!hasTarget && (directed || defaultRotation !== undefined) && opts.direction === undefined) {
      fields.push(`direction: ${safeJson(defaultRotation !== undefined ? worldDirection(defaultRotation) : [1, 0, 0])}`);
    }
  } else {
    if ('rotation' in opts && opts.rotation !== undefined) {
      fields.push(`rotation: ${safeJson(opts.rotation)}`);
      delete opts.rotation;
    } else if (directed && !hasTarget && opts.direction === undefined) {
      fields.push(defaultRotation !== undefined ? `rotation: ${safeJson(defaultRotation)}` : 'rotation');
    } else if (defaultRotation !== undefined && !hasTarget && opts.direction === undefined) {
      fields.push(`rotation: ${safeJson(defaultRotation)}`);
    }
  }

  if ('target' in opts && opts.target !== undefined) {
    fields.push(`target: ${safeJson(opts.target)}`);
    delete opts.target;
    hasTarget = true;
  } else if (record?.target) {
    fields.push(`target: ${targetExpr ?? (three ? '[tx, ty, tz]' : '[tx, ty]')}`);
  }

  if ('text' in opts && opts.text !== undefined) {
    fields.push(`text: ${quoteStrings === 'single' && typeof opts.text === 'string' ? `'${safeJsString(opts.text)}'` : safeJson(opts.text)}`);
    delete opts.text;
  } else if (Array.isArray(record?.needs) && record.needs.includes('text')) {
    const defaultText = resolveSnippetText(record, query);
    if (defaultText !== null) fields.push(`text: '${safeJsString(defaultText)}'`);
  }

  const natural = resolveNaturalElement(record, opts, query);
  if (natural) {
    if (record?.elemental === true || categoryOf(record) === natural) opts.element = natural;
    else if (opts.colors === undefined) opts.colors = [...NATURAL_ELEMENT_COLORS[natural]];
  }

  const emittedRadius = applyWorldSize(record, opts, engine, query, char);

  fields.push(...formatOptionEntries(opts, style, quoteStrings));

  if (wantsSignalCallback(query) && !('onSignal' in opts)) {
    const sig = signalCallbackCode(record);
    if (sig) fields.push(sig);
  }

  const playLine = `${needsHandle ? `const ${handleName} = ` : ''}${callee}('${safeJsString(record?.id ?? '')}', { ${fields.join(', ')} });`;
  const out: string[] = [playLine];

  if (!useBriefHold) {
    for (const input of inputs) {
      out.push(`${handleName}.set('${safeJsString(input)}', value);`);
    }
  }

  const sizeNote = radiusCommentFor(emittedRadius, hasTarget);
  if (useBriefHold) {
    const parts = [...(sizeNote ? [sizeNote] : []), 'auto-stops after hold; do not call .stop()'];
    out[0] = `${out[0]} // ${parts.join('; ')}`;
  } else if (needsHandle) {
    if (out.length === 1) {
      const parts = [...(sizeNote ? [sizeNote] : []), stopNoteBody(handleName, timing)];
      out[0] = `${out[0]} // ${parts.join('; ')}`;
    } else {
      if (sizeNote) out[0] = `${out[0]} // ${sizeNote}`;
      out.push(stopComment(handleName, timing));
    }
  } else if (sizeNote) {
    out[0] = `${out[0]} // ${sizeNote}`;
  }

  return out.join('\n');
}

/** Canonical snippet generator for a single-step or multi-step (`fx.sequence` / `fx.compose`) match. */
export function buildMatchCode(
  match: MatchLike,
  records: readonly (SnippetRecord | null | undefined)[] | null | undefined,
  config: MatchSnippetConfig = {},
): string {
  const { engine, char, handleName = 'handle', query, style = 'classic', quoteStrings = 'json', fallback } = config;
  const steps = Array.isArray(match?.steps) ? match.steps : [];
  if (steps.length <= 1) {
    const rec = records?.[0];
    if (rec) return buildPlayCode(rec, match.options, config);
    return fallback ? fallback() : '';
  }

  const three = normalizeSnippetEngine(engine) === 'three';
  const place: string[] = three ? ['x', 'y', 'z'] : ['x', 'y'];
  const anyTarget = Boolean(match.target) || (records ?? []).some((r) => Boolean(r?.target));
  if (anyTarget) {
    const angle = typeof match.options?.rotation === 'number' ? match.options.rotation : 0;
    const [dx, dy] = three
      ? worldDirection(angle)
      : [Math.round(120 * Math.cos(angle)), Math.round(120 * Math.sin(angle))];
    const shift = (d: number): string => (d ? ` ${d > 0 ? '+' : '-'} ${Math.abs(d)}` : '');
    const units = three ? 3 : 1;
    place.push(`target: [x${shift(dx * units)}, y${shift(dy * units)}${three ? ', z' : ''}]`);
  }

  const setLines: string[] = [];
  let emittedRadius: 'radiusPx' | 'radius' | null = null;
  const stepParts = steps.map((s, i) => {
    const rec = records?.[i];
    const stepQuery = s.q ?? query;
    const opts: Record<string, unknown> = s.options && typeof s.options === 'object' ? { ...s.options } : {};
    hoistBareParams(rec, opts);

    if (three && typeof opts.rotation === 'number') {
      opts.direction = worldDirection(opts.rotation);
      delete opts.rotation;
    } else if (three && 'rotation' in opts) {
      delete opts.rotation;
    }

    const fields: string[] = [`effect: '${safeJsString(s.effect)}'`];
    if (three && !match.chain && s.q && s.placement !== 'screen') {
      fields.push(s.at === 'target' ? 'x: x + 3' : 'x', s.placement === 'floor' ? 'y: 0' : 'y', 'z');
    }
    const stepHasTarget = anyTarget || Boolean(rec?.target) || opts.target !== undefined;
    const stepDirected = DIRECTED_CATEGORIES.has(categoryOf(rec))
      || (!stepHasTarget && DIRECTED_NAME_RE.test(`${rec?.id ?? ''} ${rec?.title ?? ''}`));
    if (stepDirected && !stepHasTarget && opts.rotation === undefined && opts.direction === undefined) {
      fields.push(three ? 'direction: [1,0,0]' : 'rotation');
    }
    if (Array.isArray(rec?.needs) && rec.needs.includes('text') && opts.text === undefined) {
      const defaultText = resolveSnippetText(rec, stepQuery);
      if (defaultText !== null) fields.push(`text: '${safeJsString(defaultText)}'`);
    }

    const natural = resolveNaturalElement(rec, opts, stepQuery);
    if (natural) {
      if (rec?.elemental === true || categoryOf(rec) === natural) opts.element = natural;
      else if (opts.colors === undefined) opts.colors = [...NATURAL_ELEMENT_COLORS[natural]];
    }

    const stepRadius = applyWorldSize(rec, opts, engine, stepQuery, char);
    if (stepRadius && !emittedRadius) emittedRadius = stepRadius;

    fields.push(...formatOptionEntries(opts, style, quoteStrings));

    if (wantsSignalCallback(stepQuery) && opts.onSignal === undefined) {
      const sig = signalCallbackCode(rec);
      if (sig) fields.push(sig);
    }
    if (match.chain && s.after !== undefined && s.after !== 'end') {
      fields.push(`after: ${safeJson(s.after)}`);
    }
    if (Array.isArray(rec?.inputs)) {
      for (const input of rec.inputs) {
        if (typeof input === 'string' && input.length > 0) {
          setLines.push(`${handleName}.set('${safeJsString(input)}', value);`);
        }
      }
    }
    return `{ ${fields.join(', ')} }`;
  });

  const continuousRec = match.chain
    ? records?.[records.length - 1]
    : (records ?? []).find((r) => Boolean(r?.timing && CONTINUOUS_TIMINGS.has(r.timing)));
  const effectiveTiming = continuousRec?.timing ?? match.timing;
  const isContinuous = Boolean(effectiveTiming && CONTINUOUS_TIMINGS.has(effectiveTiming));
  const useBriefHold = isContinuous && setLines.length === 0 && isBriefQuery(query);
  const holdRec = continuousRec ?? (typeof match.duration === 'number' && match.duration > 0 ? { id: match.effect, duration: match.duration } : undefined);
  if (useBriefHold) {
    place.push(`hold: ${briefHoldSeconds(holdRec)}`);
  }
  const needsHandle = !useBriefHold && (isContinuous || setLines.length > 0);
  const call = `fx.${match.chain ? 'sequence' : 'compose'}([${stepParts.join(', ')}], { ${place.join(', ')} });`;
  const sizeNote = radiusCommentFor(emittedRadius, anyTarget);

  if (useBriefHold) {
    const parts = [...(sizeNote ? [sizeNote] : []), 'auto-stops after hold; do not call .stop()'];
    return `${call} // ${parts.join('; ')}`;
  }
  if (!needsHandle) {
    return sizeNote ? `${call} // ${sizeNote}` : call;
  }
  if (!setLines.length) {
    const parts = [...(sizeNote ? [sizeNote] : []), stopNoteBody(handleName, effectiveTiming)];
    return `const ${handleName} = ${call} // ${parts.join('; ')}`;
  }
  return [
    `const ${handleName} = ${call}${sizeNote ? ` // ${sizeNote}` : ''}`,
    ...setLines,
    stopComment(handleName, effectiveTiming),
  ].join('\n');
}

export { classifyNone, formatFallbackForBatch, resolveNothingFitsFallback } from './fallback.ts';
export type { FallbackResult, FallbackStep } from './fallback.ts';
