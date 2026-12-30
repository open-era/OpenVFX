// Working out what one play draws with, from what the game gave: the look of a theme and element, the effect's
// parameters, the styles that apply with their named variants, the floor and the clip area. The player calls these
// when an effect is played and again when it is restyled while it plays.
import { PART_ROLES } from './context.ts';
import { clamp01, hex } from './curve.ts';
import type { ClipArea } from './frame.ts';
import { profileStyle } from './profile.ts';
import { drawnOf, isPicture, mergeStyles, variantAt, variantNames } from './style.ts';
import type { Style } from './style.ts';
import { hash01 } from './rng.ts';
import { PLAY_KEYS, PLAY_OPTION_KEYS, RESERVED_PARAM_KEYS, ROLES } from './types.ts';
import type { EffectDef, Element, Look, PartStyle, PlayOptions, Rgb, Role, Styling, Theme, Vec3, VfxOptions, View } from './types.ts';

export { PLAY_KEYS, PLAY_OPTION_KEYS, RESERVED_PARAM_KEYS };

export function resolveLook(theme: Theme, element: Element | null, backdrop: 'dark' | 'light' = 'dark'): Look {
  const rgb = {} as Record<Role, Rgb>;
  const light = backdrop === 'light';
  for (const role of ROLES) {
    rgb[role] = hex((light ? element?.onLight?.[role] : undefined) ?? element?.roles[role] ?? (light ? theme.onLight?.[role] : undefined) ?? theme.roles[role]);
  }
  return {
    theme, element, backdrop, rgb,
    sprites: { ...theme.sprites, ...(element?.sprites ?? {}) },
    edge: theme.edge, outline: theme.outline, glow: theme.glow * (backdrop === 'light' ? 0.25 : 1), chunk: theme.chunk,
    solid: Math.min(1, Math.max(0, theme.solid ?? 0)),
    lift: element?.lift ?? 0, jitter: element?.jitter ?? 0, gravity: 1, wind: 0,
  };
}

/**
 * Natural healing palette derived from a theme's own `good` role so `heal.*` effects keep fresh healing greens
 * instead of picking up a game look's primary/secondary override.
 */
export function healPalette(theme: Theme): Pick<Element, 'roles' | 'onLight'> {
  return {
    roles: { core: '#f2fff7', primary: theme.roles.good, secondary: '#2aa86b', accent: '#c8ffdc' },
    onLight: { core: '#146b3a', primary: theme.onLight?.good ?? theme.roles.good, secondary: '#127846', accent: '#3bb878' },
  };
}

export type NaturalPalette = Pick<Element, 'roles' | 'onLight'>;

// Natural physical palettes for things with an intrinsic colour (bone/skull, snow, dust, mud, wood, stone, lava,
// smoke, blood, gold/coin). Each provides both dark-backdrop tones (below the 245/255 blown-out white threshold)
// and light-backdrop tones tailored to how the theme draws (inked, flat, soft) so every role reads on paper.
function bonePalette(theme: Theme): NaturalPalette {
  const drawn = drawnOf(theme);
  return {
    roles: { core: '#faf5ea', primary: '#eae1ce', secondary: '#8d7f70', accent: '#e2cc92' },
    onLight: drawn === 'inked'
      ? { core: '#6e5e4b', primary: '#dbd0ba', secondary: '#847463', accent: '#caa248' }
      : drawn === 'flat'
        ? { core: '#574b3d', primary: '#bcb09a', secondary: '#706253', accent: '#b48d3a' }
        : { core: '#463c31', primary: '#918371', secondary: '#5c5044', accent: '#a38542' },
  };
}

function snowPalette(theme: Theme): NaturalPalette {
  const drawn = drawnOf(theme);
  return {
    roles: { core: '#f4f9ff', primary: '#e2eef8', secondary: '#8faec9', accent: '#cde2f5' },
    onLight: drawn === 'inked'
      ? { core: '#355478', primary: '#bfd4e8', secondary: '#6b8eb2', accent: '#8cb2d6' }
      : drawn === 'flat'
        ? { core: '#2c4868', primary: '#9bbad6', secondary: '#597ca0', accent: '#789fc4' }
        : { core: '#243c58', primary: '#6889ab', secondary: '#456485', accent: '#587da1' },
  };
}

function dustPalette(theme: Theme): NaturalPalette {
  const drawn = drawnOf(theme);
  return {
    roles: { core: '#f4e9d2', primary: '#c9af87', secondary: '#80694c', accent: '#decba9' },
    onLight: drawn === 'soft'
      ? { core: '#4f3e29', primary: '#8e7552', secondary: '#5e4b34', accent: '#a3885e' }
      : { core: '#4f3e29', primary: '#b59b74', secondary: '#6c563b', accent: '#c4ac84' },
  };
}

const MUD_PALETTE: NaturalPalette = {
  roles: { core: '#c4a686', primary: '#85603f', secondary: '#4f3622', accent: '#a67f58' },
  onLight: { core: '#3b2615', primary: '#6d4c2f', secondary: '#452e1b', accent: '#8a6440' },
};

const WOOD_PALETTE: NaturalPalette = {
  roles: { core: '#f0d8b0', primary: '#bd8449', secondary: '#6e4724', accent: '#d9aa6f' },
  onLight: { core: '#4f2f14', primary: '#8f5d2c', secondary: '#5c3818', accent: '#ab763c' },
};

const STONE_PALETTE: NaturalPalette = {
  roles: { core: '#e8e4dc', primary: '#a8a299', secondary: '#69645e', accent: '#c7c1b8' },
  onLight: { core: '#3f3c38', primary: '#78736c', secondary: '#524e49', accent: '#948e86' },
};

const LAVA_PALETTE: NaturalPalette = {
  roles: { core: '#fff0a6', primary: '#ff6a14', secondary: '#b81d0a', accent: '#ffb326' },
  onLight: { core: '#7a1600', primary: '#d94800', secondary: '#9c1406', accent: '#cc7a00' },
};

const FIRE_PALETTE: NaturalPalette = {
  roles: { core: '#fff3b0', primary: '#ff9a1f', secondary: '#ff4b14', accent: '#ffd23f', dark: '#4a1c12' },
  onLight: { core: '#c2330a', primary: '#d95b00', secondary: '#b82208', accent: '#c48400', dark: '#4a1c12' },
};

const SMOKE_PALETTE: NaturalPalette = {
  roles: { core: '#eae7e2', primary: '#b5b0aa', secondary: '#6d6965', accent: '#d1ccc5' },
  onLight: { core: '#3d3a37', primary: '#787470', secondary: '#524e4b', accent: '#918d88' },
};

const BLOOD_PALETTE: NaturalPalette = {
  roles: { core: '#ff8a8a', primary: '#d8102e', secondary: '#7a0012', accent: '#ff3a50' },
  onLight: { core: '#5a0010', primary: '#b8001e', secondary: '#7a0012', accent: '#d41a34' },
};

function goldPalette(theme: Theme): NaturalPalette {
  return {
    roles: { core: '#fff5c2', primary: theme.roles.gold, secondary: '#b87a14', accent: '#ffe066' },
    onLight: { core: '#6e4400', primary: theme.onLight?.gold ?? '#b87d00', secondary: '#8a5808', accent: '#c48f12' },
  };
}

// Physical/neutral categories where an effect's subject carries a natural material palette unless overridden.
// Elemental and abstract/energy/UI categories stay controlled by elements or the game's theme.
const NATURAL_CATEGORIES = new Set([
  'death', 'footstep', 'smoke', 'weather', 'destruction', 'liquid', 'impact', 'pickup', 'jump', 'dash', 'spawn', 'vehicle', 'ambient',
]);

// Built-in theme ids where fiery explosions keep their natural fire palette unless the play overrides colour/element.
// Custom themes built with makeTheme / mixThemes / themeFrom keep their own brand colours on explosions.
const BUILTIN_THEMES = new Set(['neon', 'toon', 'pixel', 'cinematic', 'ink', 'storybook', 'anime', 'grim']);

// Categories where explosive/fiery detonation effects carry a natural fire palette unless overridden.
const FIRE_EXPLOSION_CATEGORIES = new Set([
  'ambient', 'death', 'destruction', 'impact', 'projectile', 'vehicle',
]);

// Non-fire explosion subjects that keep theme or element colours instead of natural fire.
const NON_FIRE_EXPLOSION_WORDS = new Set((
  'energy plasma shockwave shockwaves underwater water ice frost snow blizzard ' +
  'poison toxic acid venom arcane void shadow dark holy divine radiant ' +
  'electric lightning sonic emp pulse kinetic magnetic gravity grav ' +
  'confetti heart hearts gold coin coins gravel dust smoke sand mud ' +
  'implosion nova paused seed petal petals flower crystal glass slime blood ' +
  'fireless'
).split(' '));

const FIRE_EXPLOSION_WORDS = new Set((
  'explosion explosions fireball grenade landmine napalm detonation nuke nuclear ' +
  'bomb molotov dynamite tnt warhead'
).split(' '));

const FIRELESS_USE_RE = /\b(?:fireless|no\s+fire|without\s+fire)\b/i;

// Words naming an explicit non-natural hue or supernatural energy tint; effects declaring these keep theme colours.
const EXPLICIT_HUE_WORDS = new Set((
  'red orange yellow green cyan blue violet purple pink magenta teal rainbow prismatic ' +
  'neon cyber hologram plasma arcane spectral ghost ghostly toxic acid poison cursed ' +
  'electric laser crystal emerald crimson amber ruby sapphire indigo jade cobalt turquoise'
).split(' '));

const NATURAL_BONE_PART = /^(?:skull|skulls|bone|bones|backbones|loosebones|skeleton|cranium|ribcage)$/;

/**
 * True when an effect is a natural fiery explosion (not energy/plasma/shockwave/nova/underwater/confetti)
 * so it stays fire-coloured in every built-in theme including default `neon`, while explicit `colors`, `element`,
 * `variant`, `element: null`, or custom themes built with `makeTheme`/`mixThemes`/`themeFrom` still override it.
 */
export function isFireExplosion(def: Pick<EffectDef, 'id' | 'title' | 'category'> & { use?: string }): boolean {
  const cat = def.category;
  if (cat !== 'explosion' && !FIRE_EXPLOSION_CATEGORIES.has(cat)) return false;
  const dot = def.id.indexOf('.');
  const slug = dot >= 0 ? def.id.slice(dot + 1) : def.id;
  const words = `${slug} ${def.title ?? ''}`.toLowerCase().match(/[a-z]+/g) ?? [];
  if (words.length === 0) return false;
  for (const w of words) {
    if (EXPLICIT_HUE_WORDS.has(w) || NON_FIRE_EXPLOSION_WORDS.has(w)) return false;
  }
  if (typeof def.use === 'string' && FIRELESS_USE_RE.test(def.use)) return false;
  if (cat === 'explosion') return true;
  return words.some((w) => FIRE_EXPLOSION_WORDS.has(w));
}

/**
 * Intrinsic natural colour palette for physical effects (skulls, bones, snow, dust, wood, stone, mud, lava, fire
 * explosions, smoke, blood, coins) so a theme's primary/secondary colour (e.g. neon cyan/purple) does not wash
 * natural subjects into unnatural hues. Returns null for abstract/themed effects and for effects whose own name
 * requests an explicit hue.
 */
export function naturalPaletteFor(def: Pick<EffectDef, 'id' | 'title' | 'category'> & { use?: string }, theme: Theme): NaturalPalette | null {
  if (BUILTIN_THEMES.has(theme.id) && isFireExplosion(def)) return FIRE_PALETTE;
  if (!NATURAL_CATEGORIES.has(def.category)) return null;
  const dot = def.id.indexOf('.');
  const slug = dot >= 0 ? def.id.slice(dot + 1) : def.id;
  const words = `${slug} ${def.title ?? ''}`.toLowerCase().match(/[a-z]+/g) ?? [];
  if (words.length === 0) return null;
  const set = new Set(words);
  for (const w of set) if (EXPLICIT_HUE_WORDS.has(w)) return null;
  const has = (...keys: string[]): boolean => keys.some((k) => set.has(k));
  if (has('skull', 'skulls', 'bone', 'bones', 'skeleton', 'skeletal', 'ossuary', 'cranium', 'ribcage')) return bonePalette(theme);
  if (has('lava', 'magma', 'molten')) return LAVA_PALETTE;
  if (has('blood', 'bloody', 'bleed', 'bleeding')) return BLOOD_PALETTE;
  if (has('snow', 'snowfall', 'snowflake', 'snowflakes', 'blizzard')) return snowPalette(theme);
  if (has('mud', 'muddy')) return MUD_PALETTE;
  if (has('wood', 'wooden', 'timber', 'plank', 'planks', 'bark', 'splinter', 'splinters', 'sawdust')) return WOOD_PALETTE;
  if (has('dust', 'dusty', 'dirt', 'sand', 'sandy', 'clay', 'gravel', 'grit')) return dustPalette(theme);
  if (has('stone', 'stones', 'rock', 'rocks', 'boulder', 'boulders', 'rubble', 'pebble', 'pebbles', 'brick', 'bricks', 'concrete', 'masonry')) return STONE_PALETTE;
  if (has('smoke', 'smoky', 'soot', 'ash', 'ashes', 'steam', 'steamy', 'fog', 'foggy', 'mist', 'misty', 'poof')) return SMOKE_PALETTE;
  if (has('coin', 'coins')) return goldPalette(theme);
  return null;
}

/**
 * Natural palette for an unambiguous anatomical/physical object part (such as a `skull` or `bone` part inside an
 * elemental or healing effect), keeping bone ivory while surrounding spell/energy parts keep theme/element colours.
 */
export function naturalPartPalette(partName: string | undefined, theme: Theme): NaturalPalette | null {
  if (!partName) return null;
  if (NATURAL_BONE_PART.test(partName.toLowerCase())) return bonePalette(theme);
  return null;
}

/**
 * Overlay only the colour roles of an element or palette onto a resolved look, leaving sprites, lift, jitter,
 * sound pitch and `look.element` untouched (for non-elemental effects in elemental categories).
 */
export function applyPalette(look: Look, palette: Pick<Element, 'roles' | 'onLight'>): Look {
  const rgb = { ...look.rgb };
  const light = look.backdrop === 'light';
  for (const role of ROLES) {
    const value = (light ? palette.onLight?.[role] : undefined) ?? palette.roles[role];
    if (value !== undefined) rgb[role] = hex(value);
  }
  return { ...look, rgb };
}

/**
 * Enough of an element to draw with. A game may pass one it wrote, or by mistake a name such as 'fire', so what the
 * core reads is checked: `roles` is needed, and `lift`, `jitter` and `sound.pitch` are numbers where they are given.
 */
export function isElement(e: unknown): e is Element {
  if (typeof e !== 'object' || e === null) return false;
  const el = e as { roles?: unknown; lift?: unknown; jitter?: unknown; sound?: unknown };
  const number = (v: unknown): boolean => v === undefined || (typeof v === 'number' && Number.isFinite(v));
  const sound = el.sound as { pitch?: unknown } | null | undefined;
  return typeof el.roles === 'object' && el.roles !== null && number(el.lift) && number(el.jitter) &&
    (sound === undefined || (typeof sound === 'object' && sound !== null && number(sound.pitch)));
}

/** What to tell a game that gave something else as an element, and what is drawn in its place. */
export function notElement(given: unknown, where: string, instead: string): string {
  const what = typeof given === 'string' ? `the name "${given}"` : Array.isArray(given) ? 'a list' : `a ${typeof given}`;
  return `OpenVFX: the element given to ${where} is ${what}, not an element. Pass the object: one imported from elements/index.ts (fire, ice, earth and the rest) or one built with makeElement. Drawn ${instead}.`;
}

/** The camera frame of a flat 2D host. */
export function view2d(yDown: boolean, groundSquash = 1): View {
  const y = yDown ? -1 : 1;
  return { right: [1, 0, 0], up: [0, y, 0], normal: [0, 0, 1], groundX: [1, 0, 0], groundY: [0, y * groundSquash, 0], groundN: [0, 0, 1] };
}

export const dot = (a: Vec3, x: number, y: number, z: number): number => a[0] * x + a[1] * y + a[2] * z;
/** The value when it is a finite number, otherwise the fallback: nothing that is not finite reaches an effect. */
export const finite = (v: number | undefined, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/**
 * Parameters as a play resolves them: the play's own value, else the binding's, else the default. A value that is not
 * a finite number becomes the default; then each is clamped to its declared range. describeEffect uses this too.
 */
export function resolveParams(def: EffectDef, own?: Readonly<Record<string, number>>, bound?: Readonly<Record<string, number>>): Record<string, number> {
  const params: Record<string, number> = {};
  for (const name in def.params) {
    const spec = def.params[name];
    if (!spec) continue;
    const raw = own?.[name] ?? bound?.[name] ?? spec.default;
    params[name] = Math.min(spec.max, Math.max(spec.min, Number.isFinite(raw) ? raw : spec.default));
  }
  return params;
}

/** Intensity as a play resolves it: each factor that is not a finite number counts as 1; the product is held to 0.25..3. */
export function resolveIntensity(own?: number, bound?: number): number {
  return Math.min(3, Math.max(0.25, finite(own, 1) * finite(bound, 1)));
}

/**
 * The style of one play: the styles that apply, outermost first, merged. A named variant is one of the effect's own
 * ready-made restyles (several may be named: each is laid over the one before). They go just under the style that
 * names them, so whatever that style and the nearer ones say is laid over the variants.
 */
export function withVariants(def: EffectDef, styles: readonly (Styling | undefined)[], warn?: (message: string) => void): (Styling | undefined)[] {
  const list = [...styles];
  const from = variantAt(list);
  if (from >= 0) {
    const presets: Styling[] = [];
    for (const named of variantNames(list[from])) {
      const preset = def.variants && Object.hasOwn(def.variants, named) ? def.variants[named] : undefined;
      if (preset) presets.push(preset);
      else if (warn) {
        const have = Object.keys(def.variants ?? {});
        warn(`OpenVFX: effect "${def.id}" has no variant "${named}"${have.length > 0 ? ` (it has: ${have.join(', ')})` : ''}. Played without it.`);
      }
    }
    list.splice(from, 0, ...presets);
  }
  return list;
}

export function resolveStyle(def: EffectDef, styles: readonly (Styling | undefined)[], warn: (message: string) => void, game?: VfxOptions): Style {
  const list = withVariants(def, styles, warn);
  // Styling.vary: a take on the effect by number, laid just under the nearest style that asks for one, so the
  // parameters that style names still win. It starts from what the styles under it give (a variant's included).
  let at = list.length - 1;
  let take: ReturnType<typeof varyOf> = null;
  for (; at >= 0; at -= 1) {
    take = varyOf(list[at]?.vary);
    if (take) break;
  }
  if (take) list.splice(at, 0, { params: varied(def, take.seed, take.amount, mergeStyles(list.slice(0, at)).params) });
  // Expand within each style, before the ordinary part-by-part merge. An explicit name replaces the role's
  // whole PartStyle here, independent of key order. Never change a shared style, binding or variant in place.
  for (const [i, style] of list.entries()) {
    const parts = style?.parts;
    if (!parts || typeof parts !== 'object') continue;
    const selectors = Object.keys(parts).filter((key) => key.startsWith('@'));
    if (!selectors.length) continue;
    const expanded: Record<string, PartStyle> = { ...parts };
    for (const key of selectors) {
      delete expanded[key];
      if (!PART_ROLES.some((role) => key === `@${role}`)) {
        warn(`OpenVFX: unknown part role "${key}". Use @${PART_ROLES.join(', @')}. Ignored.`);
      }
    }
    for (const [name, role] of Object.entries(def.roles ?? {})) {
      const key = `@${role}`;
      if (Object.hasOwn(parts, key) && !Object.hasOwn(parts, name)) {
        const part = parts[key];
        if (part) expanded[name] = part;
      }
    }
    list[i] = { ...style, parts: Object.keys(expanded).length ? expanded : undefined };
  }
  // Styling.objects: false leaves out the effect's object parts, laid over everything so no part style brings one back.
  const off = objectsOff(def, list);
  if (off) list.push(off);
  if (game && (game.profile || game.gravity !== undefined)) {
    const defaults = profileStyle(game, def, list);
    if (defaults) {
      const style = mergeStyles([defaults, ...list]);
      if (defaults.parts) style.profileHidden = defaults.parts;
      return style;
    }
  }
  return mergeStyles(list);
}

/** Whether the nearest style that says so asks for the effect without its objects (Styling.objects). Default: with. */
export function objectsWanted(styles: readonly (Styling | undefined)[]): boolean {
  for (let i = styles.length - 1; i >= 0; i -= 1) {
    const v: unknown = styles[i]?.objects;
    if (typeof v === 'boolean') return v;
  }
  return true;
}

/** The style that switches off the effect's object parts when the styles ask for it without them, else null. */
export function objectsOff(def: EffectDef, styles: readonly (Styling | undefined)[]): Styling | null {
  const names = Array.isArray(def.objects) ? def.objects.filter((n): n is string => typeof n === 'string' && n !== '') : [];
  if (names.length === 0 || objectsWanted(styles)) return null;
  return { parts: Object.fromEntries(names.map((n) => [n, { off: true }])) };
}

/** A shared style (PlayOptions.shared) and the styles it is itself laid over (its own `shared`, and so on), outermost first. */
export function sharedChain(shared: unknown): Styling[] {
  const chain: Styling[] = [];
  for (let s = shared; typeof s === 'object' && s !== null && chain.length < 16; s = (s as { shared?: unknown }).shared) chain.unshift(s as Styling);
  return chain;
}

/** Styling.vary as a seed and an amount held to 0..1 (0.5 when not given); null when it is neither a number nor { seed }. */
export function varyOf(v: unknown): { seed: number; amount: number } | null {
  if (typeof v === 'number') return Number.isFinite(v) ? { seed: v, amount: 0.5 } : null;
  if (typeof v !== 'object' || v === null) return null;
  const { seed, amount } = v as { seed?: unknown; amount?: unknown };
  return typeof seed === 'number' && Number.isFinite(seed) ? { seed, amount: clamp01(finite(amount as number | undefined, 0.5)) } : null;
}

/**
 * Take number `seed` of an effect: each parameter it declares, moved from where it is (`base`, else its default)
 * towards a point of its own range picked by the seed and the parameter's name, `amount` of the way. A parameter
 * keeps its pick when the effect gains or loses others.
 */
export function varied(def: EffectDef, seed: number, amount: number, base?: Readonly<Record<string, number>>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const name of Object.keys(def.params)) {
    const spec = def.params[name];
    if (!spec) continue;
    let named = 2166136261;
    for (let i = 0; i < name.length; i += 1) named = Math.imul(named ^ name.charCodeAt(i), 16777619);
    const given = base?.[name];
    const from = typeof given === 'number' && Number.isFinite(given) ? Math.min(spec.max, Math.max(spec.min, given)) : spec.default;
    out[name] = from + (spec.min + (spec.max - spec.min) * hash01(seed, named, 0x7a6b) - from) * amount;
  }
  return out;
}

/** An event's binding also names its effect (Binding.effect): its own key, not a misspelt option. */
const BINDING_KEYS: Readonly<Record<string, true>> = { ...PLAY_KEYS, effect: true };
const PART_KEYS: Record<keyof PartStyle, true> = {
  off: true, depthLayout: true, particles3d: true, volumetric: true, colors: true, size: true, opacity: true, glow: true, density: true, hue: true, saturation: true, brightness: true,
  delay: true, speed: true, offset: true, rotation: true, stretch: true, sprite: true, blend: true,
};
/** Names people reach for that are spelt otherwise here. */
const OTHER_NAMES: Readonly<Record<string, string>> = {
  color: 'colors', colour: 'colors', colours: 'colors', tint: 'colors', alpha: 'opacity', angle: 'rotation', loudness: 'volume',
  hidden: 'off', visible: 'off', picture: 'sprite', image: 'sprite', shape: 'sprite', duration: 'speed', amount: 'density',
};

/**
 * Recover misplaced effect parameters passed at the top level of play/binding/style options instead of inside `params`.
 * Any unknown top-level key matching one of `def.params` is stripped from the top-level copy, applied as `params[key]`
 * when its value is a finite number and `params[key]` was not already passed explicitly (explicit `params[key]` wins),
 * and warned once per `(def.id, key)`. Never mutates the caller's object; fast path allocates nothing.
 */
export function recoverMisplacedParams<T extends Styling>(
  def: EffectDef,
  style: T,
  warnOnce: (key: string, message: string) => void,
  isBinding = false,
): T {
  if (!style || typeof style !== 'object' || !def.params || typeof def.params !== 'object') return style;
  const known = isBinding ? BINDING_KEYS : PLAY_KEYS;
  let copy: Record<string, unknown> | null = null;
  let nextParams: Record<string, number> | null = null;
  const explicitParams = style.params && typeof style.params === 'object' ? style.params : undefined;
  for (const key of Object.keys(style)) {
    if (Object.hasOwn(known, key) || !Object.hasOwn(def.params, key)) continue;
    if (copy === null) copy = { ...(style as Record<string, unknown>) };
    delete copy[key];
    const val = (style as Record<string, unknown>)[key];
    const hasExplicit = explicitParams !== undefined && Object.hasOwn(explicitParams, key);
    if (typeof val === 'number' && Number.isFinite(val)) {
      if (hasExplicit) {
        warnOnce(
          `misplaced:${def.id}:${key}`,
          `[OpenVFX] "${def.id}": "${key}" is an effect param, not a top-level play option; ignored because params.${key} was also passed. Pass { params: { ${key}: ${explicitParams[key]} } }.`,
        );
      } else {
        nextParams ??= { ...(explicitParams ?? {}) };
        nextParams[key] = val;
        warnOnce(
          `misplaced:${def.id}:${key}`,
          `[OpenVFX] "${def.id}": "${key}" is an effect param, not a top-level play option; applied as params.${key}. Pass { params: { ${key}: ${val} } }.`,
        );
      }
    } else {
      warnOnce(
        `misplaced:${def.id}:${key}`,
        `[OpenVFX] "${def.id}": "${key}" is an effect param, not a top-level play option (expected a finite number). Pass { params: { ${key}: <number> } }.`,
      );
    }
  }
  if (!copy) return style;
  if (nextParams) copy.params = nextParams;
  return copy as T;
}

/** How many letters must be changed, added or dropped to turn one name into the other. */
function edits(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min((row[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1, (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] ?? 0;
}

/** Say so when an option's name is not one: it would be ignored silently (`color` for `colors`). */
function checkKeys(given: object, known: Readonly<Record<string, true>>, where: string, warn: (message: string) => void): void {
  for (const key of Object.keys(given)) {
    if (Object.hasOwn(known, key)) continue;
    const low = key.toLowerCase();
    const other = OTHER_NAMES[low];
    const names = Object.keys(known);
    const meant = other !== undefined && Object.hasOwn(known, other) ? other
      : names.find((n) => n.toLowerCase() === low) ?? names.find((n) => edits(n.toLowerCase(), low) <= (low.length > 4 ? 2 : 1));
    warn(`OpenVFX: "${key}" is not an option of ${where}.${meant ? ` Did you mean "${meant}"?` : ''} Ignored.`);
  }
}

/**
 * A name the effect or the core does not know would be ignored silently (a misspelt one): say so once. Checked: the
 * options themselves, each part's options, and the parameters against those the effect declares. `bound` is the one of
 * `styles` that is an event's binding, when a cue played the effect: it may also name its effect.
 */
export function checkParams(def: EffectDef, styles: readonly (Styling | undefined)[], warn: (message: string) => void, bound?: Styling): void {
  for (const s of styles) {
    if (!s || typeof s !== 'object') continue;
    checkKeys(s, s === bound ? BINDING_KEYS : PLAY_KEYS, `a play of "${def.id}"`, warn);
    if (s.parts && typeof s.parts === 'object') {
      for (const [name, part] of Object.entries(s.parts)) {
        if (part && typeof part === 'object') checkKeys(part, PART_KEYS, `part "${name}" of "${def.id}"`, warn);
      }
    }
    if (!s.params || typeof s.params !== 'object') continue;
    for (const name of Object.keys(s.params)) {
      if (!Object.hasOwn(def.params, name)) warn(`OpenVFX: effect "${def.id}" has no parameter "${name}" (it has: ${Object.keys(def.params).join(', ') || 'none'}). Ignored.`);
    }
  }
}

/**
 * A play's own options after handle.style(changes): each option given takes the place of the one before. `params`
 * are merged by name, and `parts` part by part and option by option, so one option of one part can be changed.
 */
export function restyled<T extends Styling>(own: T, changes: Styling): T {
  const next: T = { ...own, ...changes };
  const hasRadiusPx = typeof changes.radiusPx === 'number' && Number.isFinite(changes.radiusPx) && changes.radiusPx > 0;
  const hasRadius = typeof changes.radius === 'number' && Number.isFinite(changes.radius) && changes.radius > 0;
  if (hasRadiusPx || hasRadius) {
    if (!Object.hasOwn(changes, 'scale')) delete next.scale;
    if (hasRadiusPx && !hasRadius) delete next.radius;
    if (hasRadius && !hasRadiusPx) delete next.radiusPx;
  }
  if (changes.params && typeof changes.params === 'object') next.params = { ...(own.params ?? {}), ...changes.params };
  if (changes.parts && typeof changes.parts === 'object') {
    const parts: Record<string, PartStyle> = { ...(own.parts ?? {}) };
    for (const name of Object.keys(changes.parts)) {
      const part = changes.parts[name];
      if (part && typeof part === 'object') parts[name] = { ...(parts[name] ?? {}), ...part };
    }
    next.parts = parts;
  }
  return next;
}

/** Options that are read as the effect is drawn or as its events are sent: changing them needs no rebuild of its layers. */
const LIVE: ReadonlySet<string> = new Set([
  'level', 'opacity', 'light', 'scale', 'radiusPx', 'radius', 'stretch', 'mirror', 'spin', 'order', 'shake', 'zoom', 'hitstop', 'volume', 'pitch', 'sounds', 'clip', 'speed', 'delay', 'reverse', 'repeat',
]);

/** Whether handle.style(changes) must build the effect's layers again. `floor`: the play has a floor, whose height follows its scale. */
export function needsBuild(changes: Styling, floor: boolean): boolean {
  for (const key of Object.keys(changes)) {
    if (!LIVE.has(key) || (floor && (key === 'scale' || key === 'radiusPx' || key === 'radius' || key === 'stretch'))) return true;
  }
  return false;
}

/**
 * Whether a sim may go on from where it is after handle.style(changes), under its new colours and forces. What may
 * change how many particles it holds or when it runs (density, intensity, parameters, a variant, a take, reduced motion, a
 * part's density, speed or delay, or a part switched on or off) starts it again instead, replayed to this moment.
 */
export function keepsSims(changes: Styling): boolean {
  if ('density' in changes || 'intensity' in changes || 'params' in changes || 'variant' in changes || 'vary' in changes || 'reduced' in changes) return false;
  // Objects switched on or off switch parts on or off.
  if ('objects' in changes) return false;
  for (const part of Object.values(changes.parts ?? {})) {
    if (part && ('density' in part || 'off' in part || 'speed' in part || 'delay' in part)) return false;
  }
  return true;
}

/** The style's floor (Styling.floor, in the game's units from the effect's origin) in the effect's own units; null when none. */
export function floorIn(st: Style, unit: number): { y: number; bounce: number; friction: number } | null {
  const f = st.floor;
  if (!f) return null;
  return { y: f.y / (unit * (st.stretch?.[1] ?? 1)), bounce: f.bounce, friction: f.friction };
}

/** The style's clip (Styling.clip) as a renderer wants it: a centre and half sizes in host x and y. */
export function clipArea(st: Style): ClipArea | null {
  const clip = st.clip;
  if (!clip) return null;
  const soft = Math.max(0, finite(clip.soft, 0));
  const invert = clip.invert === true;
  const b = clip.box;
  if (b && b[2] > 0 && b[3] > 0) {
    const area: ClipArea = { circle: false, cx: b[0] + b[2] / 2, cy: b[1] + b[3] / 2, hx: b[2] / 2, hy: b[3] / 2, soft, invert };
    if (isPicture(clip.mask)) area.mask = clip.mask;
    return area;
  }
  const c = clip.circle;
  return c && c[2] > 0 ? { circle: true, cx: c[0], cy: c[1], hx: c[2], hy: c[2], soft, invert } : null;
}
