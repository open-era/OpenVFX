// A game's look in words, turned into what a mount needs, and the last touches a found effect's options get.
// Pure: no DOM, no fetch. Themes are named, never imported, so the little that is needed about each is repeated here
// (core/look.test.ts holds the list to themes/). When words or an effect's own data do not clearly say something,
// nothing is added.
import { COLOR_WORDS, ELEMENT_ALIASES, STOP_WORDS, SYNONYMS, THEME_ALIASES, nameWords, stem, words } from './find.ts';
import { drawnOf, lchOf, lightOf, parseColor, readsOnLight, rgbOf } from './style.ts';
import type { Role, Rgb } from './types.ts';

export interface GameLook {
  /** The words given. */
  text: string;
  /** A built-in theme id. */
  theme: string;
  /** '#rrggbb' overrides from the palette named. */
  roles?: Partial<Record<Role, string>>;
  /** For styles['*']. */
  style: { intensity?: number; glow?: number; saturation?: number; brightness?: number; outline?: number };
  backdrop?: 'dark' | 'light';
  /** Words it did not use. */
  unknown: string[];
}

export interface EffectFacts {
  id: string; category?: string; timing?: string; events?: string[]; extent?: number;
  params?: Record<string, { default: number; min: number; max: number; about: string }>;
  variants?: { name: string; about: string; [k: string]: unknown }[];
  parts?: readonly (string | { name: string; [k: string]: unknown })[];
}

export interface FinishedOptions {
  /** Play options with variant, params, parts, scale, intensity, speed and colours filled in. */
  options: Record<string, unknown>;
  /** Meaningful request modifiers or terms that could not be mapped to this effect. */
  unhandled: string[];
  /** One short comment line noting unhandled words, or undefined when everything was covered. */
  note?: string;
}

const set = (list: string): ReadonlySet<string> => new Set(list.split(' '));
const has = <T>(map: Readonly<Record<string, T>>, key: string): boolean => Object.hasOwn(map, key);
const NEGATORS = set('no not without never');

// What the light-backdrop rule needs of each theme: its edge and outline, and its core and main colours.
const THEMES: Readonly<Record<string, { edge: number; outline: number; core: string; primary: string }>> = {
  neon: { edge: 0.9, outline: 0, core: '#fff6e0', primary: '#3fd8ff' },
  toon: { edge: 0.02, outline: 0.16, core: '#fffbe6', primary: '#ffb21e' },
  pixel: { edge: 0, outline: 0, core: '#fff1c1', primary: '#ffcc33' },
  cinematic: { edge: 0.7, outline: 0, core: '#fff9eb', primary: '#ffb969' },
  ink: { edge: 0.55, outline: 0, core: '#f6f1e6', primary: '#c8ccd4' },
  storybook: { edge: 0.92, outline: 0, core: '#fff6ea', primary: '#f59eb8' },
  anime: { edge: 0.01, outline: 0.09, core: '#ffffff', primary: '#ff427a' },
  grim: { edge: 0.78, outline: 0, core: '#d8d0c0', primary: '#86807b' },
};

// Words that pick a theme, as 'theme:weight'. 3 names a style outright, 2 describes one, 1 is a genre or setting that
// only counts when nothing better is said. The highest weight wins, then the word said first.
const STYLE_WORDS: Readonly<Record<string, readonly [string, number]>> = Object.fromEntries(([
  ['neon', 3, 'neon synthwave cyberpunk vaporwave outrun hologram holographic scifi tron'],
  ['neon', 2, 'arcade vector futuristic'],
  ['pixel', 3, 'pixel pixelated pixelart 8bit 16bit gameboy voxel minecraft'],
  ['pixel', 2, 'retro lofi'],
  ['toon', 3, 'toon cartoon cartoony comic kawaii'], ['toon', 2, 'lowpoly'],
  ['toon', 2, 'flat casual chunky bubbly celshaded'],
  ['toon', 1, 'cheerful playful candy kids puzzle party sports'],
  ['anime', 3, 'anime manga jrpg shonen'],
  ['ink', 3, 'ink sumi sumie calligraphy brush brushwork monochrome woodcut inkwash'],
  ['storybook', 3, 'storybook watercolour watercolor pastel picturebook'],
  ['storybook', 2, 'cosy cozy whimsical handpainted handdrawn painted illustrated crayon'],
  ['storybook', 1, 'farming farm gentle wholesome fairytale dreamy'],
  ['grim', 3, 'grim grimdark gothic souls soulslike eldritch'],
  ['grim', 2, 'gritty horror bleak macabre creepy'],
  ['grim', 1, 'zombie haunted postapocalyptic apocalyptic halloween spooky'],
  ['cinematic', 3, 'cinematic realistic photorealistic filmic'],
  ['cinematic', 2, 'realism painterly oil noir steampunk'],
  ['cinematic', 1, 'moody epic fantasy military war simulation dramatic atmospheric western desert underwater elegant luxury'],
] as const).flatMap(([theme, weight, list]) => list.split(' ').map((w) => [w, [theme, weight]] as const)));

// Mood words: style numbers (multiplied together, then held to 0.5..1.2).
const MOODS: Readonly<Record<string, GameLook['style']>> = {
  subtle: { intensity: 0.75, glow: 0.7 }, understated: { intensity: 0.75, glow: 0.7 }, minimal: { intensity: 0.8, glow: 0.7 }, minimalist: { intensity: 0.8, glow: 0.7 },
  moody: { intensity: 0.85, glow: 0.8 }, dark: { intensity: 0.9, glow: 0.85 }, calm: { intensity: 0.85, glow: 0.85 }, quiet: { intensity: 0.8, glow: 0.8 },
  soft: { intensity: 0.85, glow: 0.85 }, gentle: { intensity: 0.85 }, muted: { saturation: 0.75, glow: 0.8 }, faded: { saturation: 0.75 },
  desaturated: { saturation: 0.65 }, gritty: { saturation: 0.85, glow: 0.8 }, realistic: { glow: 0.85 }, vivid: { saturation: 1.15 },
  vibrant: { saturation: 1.15 }, saturated: { saturation: 1.15 }, bright: { brightness: 1.1 }, punchy: { intensity: 1.15 },
  // Low-poly art has flat faces and no ink lines: the toon theme's outline would be the only line in the picture.
  lowpoly: { outline: 0 },
  intense: { intensity: 1.15 }, bold: { intensity: 1.1 }, glowing: { glow: 1.15 }, glow: { glow: 1.1 }, matte: { glow: 0.6 },
};

const DARK = set('dark night nighttime midnight moonlit abyss abyssal underground cave dungeon space noir gloomy shadowy dim');
const LIGHT = set('light bright daylight daytime sunny sunlit paper parchment snowy whiteboard pastel');
/** Looked for when only a mood or a colour is named: never neon. */
const FALLBACK: readonly [ReadonlySet<string>, string][] = [
  [set('calm soft gentle quiet subtle warm pastel peaceful relaxing'), 'storybook'],
  [set('cheerful happy colourful colorful vivid vibrant bright fun'), 'toon'],
];
// Words a description of a look is padded with; they are neither used nor worth reporting.
const FILLER = set('a an and the of with in on at to for game look looks style styled art theme themed colour colours color colors palette vibe feel mood very bit slightly tones tone accents accent like');
const WARM_GOLD = set('yellow gold golden amber brass bronze');
// Colour names a look uses that a search does not take as colours.
const MORE_COLOURS: Readonly<Record<string, string>> = {
  brass: '#c9a227', copper: '#b87333', bronze: '#cd7f32', crimson: '#dc143c', scarlet: '#ff2400', ruby: '#e0115f', coral: '#ff7f50',
  emerald: '#2ecc71', jade: '#00a86b', navy: '#1f3a93', sapphire: '#2563eb', indigo: '#4b32c3', azure: '#2f9bff', lavender: '#b497ff',
  rose: '#ff6f91', ivory: '#fff3d6', sepia: '#a9825a',
};

const hexOf = (value: string): string | undefined => {
  const m = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  return m ? (value.length === 4 ? `#${[...value.slice(1)].map((c) => c + c).join('')}` : value).toLowerCase() : undefined;
};

/** Words of a look or a query, compounds joined ('sci-fi', 'cel shaded', '8-bit') and '#hex' kept whole. */
function lookWords(text: string): string[] {
  const s = text.toLowerCase()
    .replace(/\b(sci)[- ]?(fi)\b/g, 'scifi').replace(/\b(cel)[- ]?(shaded|shading)\b/g, 'celshaded')
    .replace(/\b(8|16)[- ]?bit\b/g, '$1bit').replace(/\b(lo|low)[- ]?(fi|poly)\b/g, (_m, _a, b: string) => (b === 'fi' ? 'lofi' : 'lowpoly'))
    .replace(/\b(hand)[- ]?(painted|drawn)\b/g, '$1$2').replace(/\b(picture)[- ]?book\b/g, 'picturebook').replace(/\b(sumi)-e\b/g, 'sumie')
    .replace(/\b(post)[- ]?apocalyptic\b/g, 'postapocalyptic');
  // Other scripts stay whole, so they are reported as unknown rather than lost.
  return s.match(/#[0-9a-f]+|[\p{L}\p{N}]+/gu) ?? [];
}

/** A look from words such as "dark, painterly, teal and amber". Undefined when no word is recognised. */
export function resolveLook(text: string): GameLook | undefined {
  if (typeof text !== 'string') return undefined;
  const all = lookWords(text.slice(0, 2000));
  const unknown = new Set<string>();
  const colours: { hex: string; word: string }[] = [];
  const style: GameLook['style'] = {};
  const said = new Set<string>();
  let theme = '';
  let weight = 0;
  let backdrop: GameLook['backdrop'];
  for (let i = 0; i < all.length; i += 1) {
    const w = all[i]!;
    // "no neon", "not too bright": the word that follows is refused.
    if (NEGATORS.has(w)) {
      if (all[i + 1] === 'too') i += 1;
      i += 1;
      continue;
    }
    const hex = w.startsWith('#') ? hexOf(w) : has(COLOR_WORDS, w) ? COLOR_WORDS[w] : has(MORE_COLOURS, w) ? MORE_COLOURS[w] : undefined;
    // "white background" says what is behind the effects, not what colour they are.
    if (hex && /^(background|backdrop|paper|bg)$/.test(all[i + 1] ?? '') && (w === 'white' || w === 'black')) {
      backdrop = w === 'white' ? 'light' : 'dark';
      said.add(w);
      i += 1;
      continue;
    }
    if (hex) {
      if (!colours.some((c) => c.hex === hex)) colours.push({ hex, word: w });
      continue;
    }
    const key = has(THEME_ALIASES, w) ? THEME_ALIASES[w]! : w;
    let used = false;
    if (has(STYLE_WORDS, key)) {
      const [id, n] = STYLE_WORDS[key]!;
      if (n > weight) { theme = id; weight = n; }
      used = true;
    }
    if (has(MOODS, w)) {
      for (const [k, v] of Object.entries(MOODS[w]!) as [keyof GameLook['style'], number][]) style[k] = (style[k] ?? 1) * v;
      used = true;
    }
    if (DARK.has(w)) { backdrop = 'dark'; used = true; }
    else if (LIGHT.has(w)) { backdrop ??= 'light'; used = true; }
    if (FALLBACK.some(([list]) => list.has(w))) used = true;
    if (used) said.add(w);
    else if (!FILLER.has(w)) unknown.add(w);
  }
  if (!theme && !said.size && !colours.length) return undefined;
  // "black and white" alone asks for no colour at all, not for white effects.
  if (colours.length === 2 && colours.some((c) => c.word === 'black') && colours.some((c) => c.word === 'white')) {
    colours.length = 0;
    said.add('monochrome');
    style.saturation = 0.6;
    if (weight < 3) theme = 'ink';
  }
  // "painterly" alone is soft paint: watercolour on a light picture, oil on a dark one.
  if (theme === 'cinematic' && backdrop === 'light' && said.has('painterly')) theme = 'storybook';
  if (theme === 'storybook' && backdrop === 'dark' && weight < 3) theme = 'cinematic';
  if (!theme) theme = (backdrop !== 'dark' && FALLBACK.find(([list]) => [...said].some((w) => list.has(w)))?.[1]) || (backdrop === 'light' ? 'storybook' : 'cinematic');
  for (const k of Object.keys(style) as (keyof GameLook['style'])[]) if (k !== 'outline') style[k] = Math.round(Math.min(1.2, Math.max(k === 'saturation' ? 0.5 : 0.65, style[k]!)) * 100) / 100;

  const look: GameLook = { text, theme, style, unknown: [...unknown] };
  // Black cannot be a light's colour, so it takes no role.
  const paint = colours.filter((c) => c.hex !== '#000000');
  if (paint.length) {
    const roles: Partial<Record<Role, string>> = {};
    (['primary', 'secondary', 'accent'] as const).forEach((role, i) => { if (paint[i]) roles[role] = paint[i]!.hex; });
    const gold = paint.find((c) => WARM_GOLD.has(c.word));
    if (gold) roles.gold = gold.hex;
    look.roles = roles;
  }
  // A style that is drawn with lines keeps them ("low-poly anime").
  if (theme !== 'toon' || said.has('cartoon') || said.has('comic') || said.has('celshaded')) delete style.outline;
  if (backdrop) look.backdrop = backdrop;
  return look;
}

const toHex = (c: Rgb): string => `#${c.slice(0, 3).map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`;

/** The overrides as they read over a light backdrop, by the same rule the player uses for colours a game gives. */
function onLightRoles(theme: string, roles: Partial<Record<Role, string>>): Partial<Record<Role, string>> {
  const t = THEMES[theme]!;
  const drawn = drawnOf(t);
  const main = parseColor(roles.primary ?? t.primary)!;
  const given: Partial<Record<Role, string>> = { ...roles };
  // The theme's own light-backdrop core has its old hue, so a new main colour needs a new core.
  if (roles.primary) given.core = t.core;
  const out: Partial<Record<Role, string>> = {};
  for (const [role, value] of Object.entries(given) as [Role, string][]) {
    const c = parseColor(value)!;
    out[role] = role !== 'core' && readsOnLight(c, drawn) ? value : toHex(rgbOf(lightOf(role, lchOf(c), lchOf(main), drawn)));
  }
  return out;
}

const pairs = (o: object): string => Object.entries(o).map(([k, v]) => `${k}: ${typeof v === 'string' ? `'${v}'` : v}`).join(', ');
const literal = (o: object): string => `{ ${pairs(o)} }`;

export type MountEngine = 'canvas' | 'canvas2d' | 'webgl' | 'three' | 'phaser' | 'pixi';

/**
 * The statement(s) that mount a player dressed for this look, defining `host` and `fx` using the classic `OpenVFX`
 * global for the target engine (`canvas2d`, `webgl`, `three`, `phaser`, `pixi`, or `'canvas'` alias for `'webgl'`).
 */
export function mountCode(look?: GameLook, host: MountEngine = 'canvas'): string {
  const id = look && has(THEMES, look.theme) ? look.theme : 'neon';
  const name = `OpenVFX.${id}`;
  const lines: string[] = [];
  if (!look) lines.push("// Neon is only a placeholder: describe your game's look (art style, colours, mood) and use the theme that fits it.");
  // Only known roles, valid colours and finite numbers reach the code.
  const roles: Partial<Record<Role, string>> = {};
  for (const role of ['primary', 'secondary', 'accent', 'gold'] as const) {
    const hex = hexOf(String(look?.roles?.[role] ?? ''));
    if (hex) roles[role] = hex;
  }
  let theme = `theme: ${name}`;
  if (Object.keys(roles).length) {
    lines.push(`const vfxTheme = { ...${name}, roles: { ...${name}.roles, ${pairs(roles)} }, onLight: { ...${name}.onLight, ${pairs(onLightRoles(id, roles))} } };`);
    theme = 'theme: vfxTheme';
  }
  const profile = { maxCover: 0.35, ...(look?.backdrop === 'dark' || look?.backdrop === 'light' ? { backdrop: look.backdrop } : {}) };
  const style: Record<string, number> = {};
  for (const key of ['intensity', 'glow', 'saturation', 'brightness', 'outline'] as const) {
    const v = look?.style?.[key];
    if (typeof v === 'number' && Number.isFinite(v)) style[key] = Math.min(1.2, Math.max(0, v));
  }
  const options = [theme, 'effects: OpenVFX.EFFECTS', 'elements: OpenVFX.ELEMENTS', `profile: ${literal(profile)}`,
    ...(Object.keys(style).length ? [`styles: { '*': ${literal(style)} }`] : [])];
  const opts = options.join(', ');
  if (host === 'three') {
    lines.push(`const host = OpenVFX.mountThree(THREE, { scene, camera, webgl: renderer, ${opts} });`);
    lines.push('// Each frame, before renderer.render(scene, camera): host.update(dt);');
  } else if (host === 'canvas2d') {
    lines.push(`const host = OpenVFX.mountCanvas2D(ctx, { ${opts} });`);
    lines.push('// Each frame: host.update(dt); drawWorld(ctx); host.render(); drawHud(ctx);');
    lines.push('// Or float over an existing canvas without touching ctx: OpenVFX.mountGameOverlay(gameCanvas, { ... });');
  } else if (host === 'phaser') {
    lines.push(`const host = OpenVFX.mountPhaser(this.game, { camera: () => this.cameras.main, ${opts} });`);
    lines.push('// Phaser drives updates and draws automatically; set host.paused = true to pause.');
  } else if (host === 'pixi') {
    lines.push(`const host = OpenVFX.mountPixi(app, { world: () => world, ${opts} });`);
    lines.push('// Pixi ticker drives updates and draws automatically; set host.paused = true to pause.');
  } else {
    lines.push(`const host = OpenVFX.mountCanvas(canvas, { ${opts} });`);
    lines.push('host.start(); // own game loop: omit start() and call host.update(dt); host.render(); each frame');
    lines.push('// To draw over an existing game canvas, use OpenVFX.mountGameOverlay(gameCanvas, { ... }) instead.');
  }
  lines.push('const fx = host.vfx;');
  return lines.join('\n');
}

// ---------------------------------------------------------------- the last touches to a found effect's options

const SMALL: Readonly<Record<string, number>> = { tiny: 0.45, small: 0.65, little: 0.7, mini: 0.55, miniature: 0.5, compact: 0.75 };
const BIG: Readonly<Record<string, number>> = { big: 1.4, large: 1.4, huge: 1.8, massive: 2, giant: 2, gigantic: 2, enormous: 2, colossal: 2 };
const WEAK: Readonly<Record<string, number>> = { faint: 0.55, subtle: 0.65, dim: 0.7, soft: 0.75, gentle: 0.75 };
const STRONG: Readonly<Record<string, number>> = { strong: 1.2, powerful: 1.25, intense: 1.3, fierce: 1.3, violent: 1.35 };
const SLOW_SPEED: Readonly<Record<string, number>> = { slow: 0.5, slowly: 0.5, lingering: 0.45, sluggish: 0.5 };
const FAST_SPEED: Readonly<Record<string, number>> = { fast: 1.6, quick: 1.6, quickly: 1.6, rapid: 1.6, swift: 1.6, swiftly: 1.6, snappy: 1.6, brisk: 1.5 };
/** Pure extended colour adjectives from MORE_COLOURS that unambiguously name colours in effect queries. */
const EXTRA_QUERY_COLOURS = set('crimson scarlet ruby emerald sapphire indigo azure lavender');
/** Where a subtle effect should also be drawn small. */
const SMALL_WHEN_SUBTLE = set('ui pickup loot item coin collect bubble bubbles');
/** Effects that cover the picture have no size to change. */
const SCREEN_WIDE = set('screen transition');

// General words-to-params vocabulary: pure quantity words and physical-dimension modifiers.
const HIGH_QTY = set('lots lot plenty more extra many tons heaps loads abundant additional much');
const LOW_QTY = set('less few fewer slight barely minimal sparse');
type Axis = 'height' | 'length' | 'width' | 'thickness' | 'density' | 'depth';
const DIM_HIGH: Readonly<Record<string, Axis>> = {
  tall: 'height', taller: 'height', high: 'height', higher: 'height',
  long: 'length', longer: 'length', far: 'length', farther: 'length', further: 'length',
  wide: 'width', wider: 'width', broad: 'width', broader: 'width',
  thick: 'thickness', thicker: 'thickness',
  heavy: 'density', heavier: 'density', dense: 'density', denser: 'density',
  deep: 'depth', deeper: 'depth',
};
const DIM_LOW: Readonly<Record<string, Axis>> = {
  low: 'height', lower: 'height',
  short: 'length', shorter: 'length', brief: 'length',
  narrow: 'width', narrower: 'width', slim: 'width', tight: 'width', tighter: 'width', thin: 'width', thinner: 'width',
  light: 'density', lighter: 'density',
  shallow: 'depth',
};
const AXIS_PRIMARY: Readonly<Record<Axis, ReadonlySet<string>>> = {
  height: set('height rise lift'),
  length: set('length range reach span dur duration time'),
  width: set('width thickness spread sweep cone radius'),
  thickness: set('thickness width density size'),
  density: set('density amount count rate strength'),
  depth: set('depth'),
};
const AXIS_WORDS: Readonly<Record<Axis, ReadonlySet<string>>> = {
  height: set('height tall rise lift climb altitude elevation'),
  length: set('length range reach span distance travel dur duration time linger hang flight scar'),
  width: set('width thickness thick thin spread breadth sweep angle radius cone gauge band'),
  thickness: set('thickness width density thick dense heavy size gauge band smoke puff'),
  density: set('density amount count rate strength weight heavy dense'),
  depth: set('depth deep'),
};
const BRIDGE_WORDS = set('of a an the some very really super');
const BOUNDARY_WORDS = set('with without no not zero and or in on at to for over under around by');
const QUANTITY_ABOUT_RE = /\b(?:how many|number of|amount of|per second|count|density|puffs|pieces|0 for none|0 leaves|0 removes)\b/i;
const INT_ABOUT_RE = /\b(?:rounded to a whole number|how many|number of)\b/i;
const EXTRA_FILLER = set('at to in into onto over under up down out off through by as across around along between above below behind front near toward towards it its that this these those is are was were be been has have had does do can will would should some about just only each every all any or but also there here play make give effect effects vfx style styled');
const REPLAY_WORDS = set('reverse reversed reversing backward backwards rewind rewinding rewound twice thrice x2 x3 x4 x5 2x 3x 4x 5x');
const DIRECTION_WORDS = set('upward downward leftward rightward clockwise counterclockwise');
const PRIMARY_TUNING_PARAM = set('radius size scale height width length range reach count amount density speed debris smoke sparks embers dust hops forks cuts shards flames droplets foam bubbles sparkles streaks motes arms flakes thickness spread sweep cone');

// Opposites: a variant that speaks only of the other side from the query contradicts it.
const OPPOSITES: readonly (readonly [ReadonlySet<string>, ReadonlySet<string>])[] = [
  [set('tiny small smaller little mini miniature compact pocket'), set('big bigger large larger huge massive giant gigantic enormous colossal grand vast boss towering wide broad')],
  [set('subtle faint soft gentle quiet calm peaceful serene minimal'),
    set('boss huge massive violent fierce furious powerful intense severe heavy raging wild savage vigorous blazing')],
  [set('slow slowly lazy lazily lingering languid sluggish'), set('fast quick quickly rapid swift brisk snappy sudden')],
  [set('dark night moonlit midnight moody gloomy abyssal'), set('bright sunlit noon daylight daytime sunny')],
  [set('warm hot fire fiery flame flaming lava burning molten ember'), set('cold cool ice icy frost frosty frozen snow glacier chilly')],
];

/** Colour words by family, for telling a variant's colours from the query's. */
const FAMILIES: Readonly<Record<string, string>> = Object.fromEntries(([
  ['red', 'red crimson scarlet ruby vermilion oxblood'], ['gold', 'gold golden amber yellow orange copper brass honey gilded'],
  ['blue', 'blue cyan teal aqua turquoise sapphire azure indigo cobalt'], ['green', 'green emerald jade mint lime'],
  ['purple', 'purple violet lavender amethyst magenta'], ['pink', 'pink rose'], ['white', 'white ivory silver'],
  ['grey', 'grey gray ash'], ['brown', 'brown sepia'], ['black', 'black'],
] as const).flatMap(([family, list]) => list.split(' ').map((w) => [w, family] as const)));

// The words a variant's description may be matched by: colours, light, weather and material. Anything else in a
// query is usually about the game rather than a wish for one variant.
const DESCRIBING = set('warm cold cool icy frost frozen fire flame ember smoke toxic poison water underwater sea ocean sand dust snow rain storm electric lightning holy shadow crystal glass metal steel stone wood paper ink neon moonlit night dawn dusk sunset sunlit forest autumn spring winter summer desert lava plasma ghost spirit blood leaf petal mist fog steam mud chalk');

// Too broad to name a variant by itself.
const VAGUE_NAMES = set('light only last still air edge hour watch pair row bare clean clear high low long short hard open set full one two loose screen board wall floor ground scene');
// A longer query is prose about the game: a word in it is more likely to describe the scene than to ask for something.
const PROSE = 14;
const BROAD_LOOK = set('dark light bright soft warm cool cold calm subtle gentle moody quiet');

const family = (w: string): string | undefined => (has(FAMILIES, w) ? FAMILIES[w] : undefined);
/** A word as evidence: its colour family, else its stem. */
const sense = (w: string): string => family(w) ?? stem(w);

/** Words that are not refused ("no smoke", "without flash"). */
function wanted(text: string): string[] {
  const all = words(text);
  return all.filter((w, i) => !NEGATORS.has(w) && !NEGATORS.has(all[i - 1] ?? ''));
}

function contradicts(about: readonly string[], query: readonly string[]): boolean {
  for (const [a, b] of OPPOSITES) {
    for (const [mine, other] of [[a, b], [b, a]] as const) {
      // "soft" or "light" in a query that also asks for the other side settles nothing.
      if (query.some((w) => mine.has(w)) && !query.some((w) => other.has(w)) && about.some((w) => other.has(w)) && !about.some((w) => mine.has(w))) return true;
    }
  }
  const asked = new Set(query.map(family).filter(Boolean));
  const shown = new Set(about.map(family).filter(Boolean));
  return asked.size > 0 && shown.size > 0 && ![...asked].some((f) => shown.has(f));
}

/** The one variant the words clearly point at: by its whole name, else by two or more describing words of its about. */
function pickVariant(variants: EffectFacts['variants'], query: readonly string[], looked: readonly string[], own: ReadonlySet<string>, prose: boolean): { name: string; said: string[]; about: string[] } | undefined {
  if (!Array.isArray(variants)) return undefined;
  const fresh = (list: readonly string[]) => new Set(list.filter((w) => !own.has(stem(w))).map(stem));
  const inQuery = fresh(query);
  const inLook = fresh(looked);
  const wish = new Set([...inQuery].filter((w) => DESCRIBING.has(w) || family(w)).map(sense));
  const found: { name: string; said: string[]; about: string[]; rank: number }[] = [];
  for (const v of variants) {
    if (typeof v?.name !== 'string') continue;
    const name = words(v.name.replace(/([a-z0-9])([A-Z])/g, '$1 $2'));
    if (!name.length) continue;
    const text = String(v.about ?? '');
    // What the description says it lacks ("no soot or smoke") is not something it offers.
    const about = [...name, ...words(text.replace(/\b(?:no|without)\s+\w+(?:\s+(?:or|and)\s+\w+)?/gi, ' '))];
    if (contradicts(about, [...query, ...looked])) continue;
    const named = !(name.length === 1 && VAGUE_NAMES.has(name[0]!));
    let byQuery = named && name.every((w) => inQuery.has(stem(w)));
    // The game's look never outweighs what the query itself describes.
    const byLook = named && (!wish.size || about.some((w) => wish.has(sense(w)))) && name.every((w) => inLook.has(stem(w)));
    const senses = new Set(about.map(sense));
    const hits = [...wish].filter((w) => senses.has(w)).length;
    // In prose a name alone is not enough: something else the query says must be in the description too.
    if (prose && byQuery) byQuery = [...inQuery].some((w) => !name.some((n) => stem(n) === w) && !STOP_WORDS.has(w) && senses.has(sense(w)));
    // A name in the query beats a description of it, which beats a name only the game's look says.
    const rank = byQuery ? 300 + 10 * name.length + hits : hits >= 2 ? 200 + hits : byLook ? 100 + name.length : 0;
    if (rank) found.push({ name: v.name, said: name, about, rank });
  }
  found.sort((a, b) => b.rank - a.rank);
  // A tie is a guess.
  return found[0] && found[0].rank !== found[1]?.rank ? found[0] : undefined;
}

const fmtNum = (n: number): string => String(Number(Number(n).toFixed(2)));

/** Pick a value cleanly inside [min, max] moved toward the upper or lower end of the parameter's range. */
function paramTargetValue(spec: { default: number; min: number; max: number; about: string }, dir: 'high' | 'low'): number {
  const isInt = ([spec.default, spec.min, spec.max].every(Number.isInteger) && spec.max - spec.min >= 2) || INT_ABOUT_RE.test(spec.about);
  if (dir === 'high') {
    const raw = spec.default + (spec.max - spec.default) * 0.75;
    if (isInt) return Math.min(spec.max, Math.max(spec.default + 1, Math.round(raw)));
    const v = Number(raw.toFixed(2));
    return v > spec.default && v <= spec.max ? v : spec.max;
  }
  const raw = spec.default - (spec.default - spec.min) * 0.7;
  if (isInt) {
    const floor = spec.min === 0 && spec.default >= 2 ? 1 : spec.min;
    return Math.max(floor, Math.min(spec.default - 1, Math.round(raw)));
  }
  const v = Number(raw.toFixed(2));
  return v < spec.default && v >= spec.min ? v : spec.min;
}

interface ParamEntry {
  key: string;
  spec: { default: number; min: number; max: number; about: string };
  idx: number;
  nameStems: Set<string>;
  firstStems: Set<string>;
  aboutStems: Set<string>;
  qtyAbout: boolean;
}

function indexParams(params: EffectFacts['params']): ParamEntry[] {
  if (!params || typeof params !== 'object') return [];
  return Object.entries(params)
    .filter(([, p]) => p && typeof p.default === 'number' && typeof p.min === 'number' && typeof p.max === 'number' && p.max > p.min)
    .map(([key, spec], idx) => {
      const about = String(spec.about ?? '');
      const first = about.split(/[.;:]/)[0] ?? '';
      return {
        key,
        spec,
        idx,
        nameStems: new Set([key.toLowerCase(), stem(key.toLowerCase()), ...nameWords(key).map(stem)]),
        firstStems: new Set(words(first).map(stem)),
        aboutStems: new Set(words(about).map(stem)),
        qtyAbout: QUANTITY_ABOUT_RE.test(about),
      };
    });
}

function matchParamByTarget(
  entries: readonly ParamEntry[],
  target: string,
  dir: 'off' | 'high' | 'low',
  axis: Axis | undefined,
  titled: ReadonlySet<string>,
  qtyMod: boolean,
): ParamEntry | undefined {
  const tLow = target.toLowerCase();
  const tStem = stem(tLow);
  let best: ParamEntry | undefined;
  let bestScore = 0;
  for (const e of entries) {
    if (dir === 'off' && !(e.spec.min <= 0 && e.spec.max >= 0)) continue;
    if (dir === 'high' && !(e.spec.max > e.spec.default)) continue;
    if (dir === 'low' && !(e.spec.min < e.spec.default)) continue;
    let score = 0;
    if (e.key.toLowerCase() === tLow || stem(e.key.toLowerCase()) === tStem) score = 100;
    else if (e.nameStems.has(tStem)) score = 60;
    else if (!titled.has(tStem) && e.firstStems.has(tStem)) score = 40;
    else if (!titled.has(tStem) && e.aboutStems.has(tStem)) score = 25;
    if (!score) continue;
    if (axis) {
      if ([...e.nameStems].some((w) => AXIS_PRIMARY[axis].has(w))) score += 35;
      else if ([...e.nameStems].some((w) => AXIS_WORDS[axis].has(w))) score += 25;
      else if ([...e.firstStems].some((w) => AXIS_WORDS[axis].has(w))) score += 15;
    }
    if ((qtyMod || dir === 'off' || axis === 'density') && e.qtyAbout) score += 10;
    if (dir === 'off' && e.spec.min === 0 && e.spec.default > 0) score += 5;
    if (score > bestScore) { bestScore = score; best = e; }
  }
  return bestScore >= 25 ? best : undefined;
}

function matchParamByAxis(entries: readonly ParamEntry[], axis: Axis, dir: 'high' | 'low'): ParamEntry | undefined {
  let best: ParamEntry | undefined;
  let bestScore = 0;
  for (const e of entries) {
    if (dir === 'high' && !(e.spec.max > e.spec.default)) continue;
    if (dir === 'low' && !(e.spec.min < e.spec.default)) continue;
    let score = 0;
    if ([...e.nameStems].some((w) => AXIS_PRIMARY[axis].has(w))) score = 80;
    else if ([...e.nameStems].some((w) => AXIS_WORDS[axis].has(w))) score = 55;
    else if ([...e.firstStems].some((w) => AXIS_WORDS[axis].has(w))) score = 30;
    if (!score) continue;
    // Earlier declared parameters are usually the primary controls (width, range, height, density).
    const tie = Math.max(0, 6 - e.idx * 0.5);
    if (score + tie > bestScore) { bestScore = score + tie; best = e; }
  }
  return bestScore >= 30 ? best : undefined;
}

function partNamesOf(parts: EffectFacts['parts']): string[] {
  if (!Array.isArray(parts)) return [];
  return parts.map((p) => (typeof p === 'string' ? p : typeof p?.name === 'string' ? p.name : '')).filter(Boolean);
}

function matchPart(parts: readonly string[], target: string): string | undefined {
  const tStem = stem(target.toLowerCase());
  return parts.find((name) => name.toLowerCase() === target.toLowerCase() || stem(name.toLowerCase()) === tStem)
    ?? parts.find((name) => nameWords(name).map(stem).includes(tStem));
}

function variantDetail(variants: EffectFacts['variants'], name: string): { name: string; said: string[]; about: string[]; rawAbout: string } | undefined {
  if (!Array.isArray(variants)) return undefined;
  const v = variants.find((item) => item?.name === name);
  if (!v) return undefined;
  const said = words(v.name.replace(/([a-z0-9])([A-Z])/g, '$1 $2'));
  const rawAbout = String(v.about ?? '');
  const about = [...said, ...words(rawAbout.replace(/\b(?:no|without)\s+\w+(?:\s+(?:or|and)\s+\w+)?/gi, ' '))];
  return { name: v.name, said, about, rawAbout };
}

/**
 * One short comment line naming the 2 or 3 most useful parameters (with ranges) and variant names of THIS ONE effect,
 * so a caller can tune it without a second lookup. Never lists other effects.
 */
export function tuningHint(facts: EffectFacts | undefined | null): string | undefined {
  if (!facts) return undefined;
  const entries = indexParams(facts.params);
  const ranked = entries
    .map((e) => {
      const primary = [...e.nameStems].some((w) => PRIMARY_TUNING_PARAM.has(w)) ? 20 : 0;
      const toggle = e.spec.min === 0 ? 8 : 0;
      const early = Math.max(0, 10 - e.idx * 2);
      return { e, score: primary + toggle + early };
    })
    .sort((a, b) => b.score - a.score || a.e.idx - b.e.idx);
  const topParams = ranked.slice(0, 3).map(({ e }) => `${e.key} (${fmtNum(e.spec.min)}..${fmtNum(e.spec.max)})`);
  const variants = (Array.isArray(facts.variants) ? facts.variants : [])
    .map((v) => (typeof v === 'string' ? v : v?.name))
    .filter((n): n is string => typeof n === 'string' && n.length > 0);
  const segments: string[] = [];
  if (topParams.length) segments.push(`params { ${topParams.join(', ')} }`);
  if (variants.length) {
    const shown = variants.slice(0, 6);
    segments.push(`variants: ${shown.join(', ')}${variants.length > 6 ? ` (+${variants.length - 6})` : ''}`);
  }
  if (!segments.length) return undefined;
  return `// tune: ${segments.join('; ')}`.replace(/[\r\n\u2028\u2029]+/g, ' ');
}

/**
 * One short comment line for a chosen search answer: notes any request words that could not be mapped to this effect
 * (when present) and lists the 2 or 3 most useful parameters (with ranges) and variant names of THIS ONE effect.
 * Guaranteed single line starting with `// `, or undefined when there is nothing to report.
 */
export function answerHint(
  query: string,
  facts: EffectFacts | undefined | null,
  options: Record<string, unknown> = {},
  look?: GameLook,
): string | undefined {
  if (!facts) return undefined;
  const parts: string[] = [];
  if (typeof query === 'string' && query.trim()) {
    const { unhandled } = explainOptions(query, facts, options, look);
    if (unhandled.length) parts.push(`note: ${unhandled.slice(0, 5).join(', ')} not configurable on ${facts.id}`);
  }
  const tune = tuningHint(facts);
  if (tune) parts.push(tune.replace(/^\/\/\s*/, ''));
  return parts.length ? `// ${parts.join('; ')}`.replace(/[\r\n\u2028\u2029]+/g, ' ') : undefined;
}

/**
 * Like finishOptions, and also reports any meaningful request modifiers or terms that could not be mapped to this
 * effect's options, params, variants or parts, formatted as one short comment line in `note`.
 */
export function explainOptions(query: string, facts: EffectFacts, options: Record<string, unknown>, look?: GameLook): FinishedOptions {
  const out: Record<string, unknown> = { ...options };
  if (typeof query !== 'string' || !facts) return { options: out, unhandled: [] };
  const raw = words(query.slice(0, 2000));
  const all = wanted(query.slice(0, 2000));
  // Words that name the effect itself say nothing about which form of it is wanted. A registry row's title, use and
  // find phrases are read too when the caller has them.
  const more = facts as EffectFacts & { title?: string; use?: string; find?: { en?: string[] } };
  const titled = new Set(words(`${facts.id} ${more.title ?? ''}`).map(stem));
  const own = new Set([...titled, ...words([facts.category, ...(facts.events ?? []), more.use, ...(more.find?.en ?? [])].join(' ')).map(stem)]);
  // A palette the game gave must not be painted over by a variant its look words happen to name.
  const looked = look && !look.roles ? wanted(String(look.text ?? '')).filter((w) => !BROAD_LOOK.has(w) && !family(w)) : [];

  const prose = all.length > PROSE;
  const chosen = out.variant === undefined ? pickVariant(facts.variants, all, looked, own, prose) : undefined;
  if (chosen) out.variant = chosen.name;
  const activeVariant = chosen
    ? variantDetail(facts.variants, chosen.name) ?? { ...chosen, rawAbout: '' }
    : typeof out.variant === 'string'
      ? variantDetail(facts.variants, out.variant)
      : undefined;

  // Size, strength, speed, params and colour are read from short queries only. "a little" is not a size.
  const fresh = prose ? [] : all.filter((w, i) => !titled.has(stem(w)) && !(w === 'little' && all[i - 1] === 'a'));
  const first = (map: Readonly<Record<string, number>>): number | undefined => {
    const w = fresh.find((x) => has(map, x));
    return w === undefined ? undefined : map[w];
  };
  const small = first(SMALL);
  const big = first(BIG);
  const weak = first(WEAK);
  const strong = first(STRONG);
  const slow = first(SLOW_SPEED);
  const fast = first(FAST_SPEED);
  if (out.scale === undefined && !SCREEN_WIDE.has(facts.category ?? '') && !activeVariant?.said.some((w) => has(SMALL, w) || has(BIG, w))) {
    if (small !== undefined && big === undefined) out.scale = small;
    else if (big !== undefined && small === undefined) out.scale = big;
    else if (big === undefined && weak !== undefined && [...own].some((w) => SMALL_WHEN_SUBTLE.has(w))) out.scale = 0.75;
  }
  if (out.intensity === undefined && (weak === undefined) !== (strong === undefined)) out.intensity = weak ?? strong;
  if (out.speed === undefined && (slow === undefined) !== (fast === undefined)) {
    const variantFast = activeVariant?.said.some((w) => has(FAST_SPEED, w) || w === 'snap');
    const variantSlow = activeVariant?.said.some((w) => has(SLOW_SPEED, w));
    if (slow !== undefined && !variantSlow) out.speed = slow;
    else if (fast !== undefined && !variantFast) out.speed = fast;
  }

  const colourHex = (w: string): string | undefined =>
    (has(COLOR_WORDS, w) ? COLOR_WORDS[w] : EXTRA_QUERY_COLOURS.has(w) && has(MORE_COLOURS, w) ? MORE_COLOURS[w] : undefined);
  const worn = new Set(activeVariant?.about.map(family).filter(Boolean));
  if (out.colors === undefined) {
    // Not black, not a colour that is part of the effect's name, and not one the chosen variant already wears.
    const named = fresh.filter((w) => colourHex(w) !== undefined && w !== 'black' && !worn.has(family(w)));
    if (named.length) out.colors = [...new Set(named.map((w) => colourHex(w)!))].slice(0, 4);
  }

  // ---- General words-to-params and negations -> params/parts ----
  const paramEntries = indexParams(facts.params);
  const partNames = partNamesOf(facts.parts);
  const existingParams = out.params && typeof out.params === 'object' && !Array.isArray(out.params) ? (out.params as Record<string, unknown>) : undefined;
  const nextParams: Record<string, unknown> = existingParams ? { ...existingParams } : {};
  const existingParts = out.parts && typeof out.parts === 'object' && !Array.isArray(out.parts) ? (out.parts as Record<string, unknown>) : undefined;
  const nextParts: Record<string, unknown> = existingParts ? { ...existingParts } : {};
  let addedParam = false;
  let addedPart = false;
  const consumed = new Set<number>();
  const handledIdx = new Set<number>();
  const unhandled: string[] = [];
  const noteUnhandled = (phrase: string): void => { if (phrase && !unhandled.includes(phrase)) unhandled.push(phrase); };

  if (!prose) {
    // 1. Negations: "no sparks", "without shockwave", "zero dust", "no smoke or sparks".
    for (let i = 0; i < raw.length; i += 1) {
      const w = raw[i]!;
      const isZero = w === 'zero' && raw[i - 1] !== 'at' && raw[i + 1] !== 'gravity';
      if (!NEGATORS.has(w) && !isZero) continue;
      let j = i + 1;
      while (j < raw.length && (raw[j] === 'a' || raw[j] === 'an' || raw[j] === 'the')) j += 1;
      if (j >= raw.length || raw[j] === 'only' || BOUNDARY_WORDS.has(raw[j]!)) continue;
      const targets: { word: string; idx: number }[] = [{ word: raw[j]!, idx: j }];
      consumed.add(i);
      consumed.add(j);
      if (raw[j + 1] === 'or' && j + 2 < raw.length) {
        let k = j + 2;
        while (k < raw.length && (raw[k] === 'a' || raw[k] === 'an' || raw[k] === 'the')) k += 1;
        if (k < raw.length && !BOUNDARY_WORDS.has(raw[k]!)) {
          targets.push({ word: raw[k]!, idx: k });
          consumed.add(j + 1);
          consumed.add(k);
        }
      }
      for (const { word: target, idx: tIdx } of targets) {
        const hitParam = matchParamByTarget(paramEntries, target, 'off', undefined, titled, true);
        if (hitParam) {
          if (!Object.hasOwn(nextParams, hitParam.key)) { nextParams[hitParam.key] = 0; addedParam = true; }
          handledIdx.add(i);
          handledIdx.add(tIdx);
          continue;
        }
        const hitPart = matchPart(partNames, target);
        if (hitPart) {
          const prev = nextParts[hitPart] && typeof nextParts[hitPart] === 'object' ? (nextParts[hitPart] as Record<string, unknown>) : {};
          if (prev.off !== true) { nextParts[hitPart] = { ...prev, off: true }; addedPart = true; }
          handledIdx.add(i);
          handledIdx.add(tIdx);
          continue;
        }
        const lacksRe = new RegExp(`\\b(?:no|without)\\s+(?:\\w+\\s+){0,2}${stem(target)}\\w*\\b`, 'i');
        if (activeVariant && lacksRe.test(activeVariant.rawAbout)) {
          handledIdx.add(i);
          handledIdx.add(tIdx);
          continue;
        }
        noteUnhandled(`${w} ${target}`);
      }
    }

    // 2. Amount and dimension modifiers: "lots of debris", "thick smoke", "more hops", "tall flames", "long laser beam".
    for (let i = 0; i < raw.length; i += 1) {
      if (consumed.has(i)) continue;
      const w = raw[i]!;
      const isHighQty = HIGH_QTY.has(w);
      const isLowQty = LOW_QTY.has(w);
      const highAxis = has(DIM_HIGH, w) ? DIM_HIGH[w] : undefined;
      const lowAxis = has(DIM_LOW, w) ? DIM_LOW[w] : undefined;
      if (!isHighQty && !isLowQty && !highAxis && !lowAxis) continue;
      if (titled.has(stem(w))) continue;
      const dir: 'high' | 'low' = isHighQty || highAxis ? 'high' : 'low';
      const axis = highAxis ?? lowAxis;
      const qtyMod = isHighQty || isLowQty;
      const skipStandalone = w === 'light';

      // Look ahead for a target noun modified by this word (skipping "of"/"the"/articles and colour/manner words).
      let tIdx = -1;
      let sawOf = false;
      for (let j = i + 1; j < Math.min(raw.length, i + 4); j += 1) {
        if (consumed.has(j)) break;
        const next = raw[j]!;
        if (next === 'of') { sawOf = true; continue; }
        if (BRIDGE_WORDS.has(next)) continue;
        if (BOUNDARY_WORDS.has(next)) break;
        if (colourHex(next) !== undefined || has(SMALL, next) || has(BIG, next) || has(WEAK, next) || has(STRONG, next) || has(SLOW_SPEED, next) || has(FAST_SPEED, next) || has(DIM_HIGH, next) || has(DIM_LOW, next)) continue;
        tIdx = j;
        break;
      }
      const target = tIdx >= 0 ? raw[tIdx] : undefined;

      // Skip "light" when it is not followed by a concrete target noun (e.g. "light graze", "light beam").
      if (skipStandalone && (!target || titled.has(stem(target)) || activeVariant?.said.includes(target))) continue;

      let mapped = false;
      if (target) {
        const hit = matchParamByTarget(paramEntries, target, dir, axis, titled, qtyMod);
        if (hit) {
          if (!Object.hasOwn(nextParams, hit.key)) {
            nextParams[hit.key] = paramTargetValue(hit.spec, dir);
            addedParam = true;
          }
          mapped = true;
          handledIdx.add(i);
          handledIdx.add(tIdx);
        }
      }
      if (!mapped && axis && !skipStandalone) {
        const hit = matchParamByAxis(paramEntries, axis, dir);
        if (hit) {
          if (!Object.hasOwn(nextParams, hit.key)) {
            nextParams[hit.key] = paramTargetValue(hit.spec, dir);
            addedParam = true;
          }
          mapped = true;
          handledIdx.add(i);
        }
      }
      if (!mapped) {
        // Check if already satisfied by another play option or the chosen variant.
        const byOption = (axis === 'width' && Array.isArray(out.stretch))
          || (axis === 'density' && typeof out.density === 'number')
          || (activeVariant?.said.includes(w) ?? false);
        if (byOption) {
          handledIdx.add(i);
        } else if (qtyMod && target && !titled.has(stem(target))) {
          noteUnhandled(`${w}${sawOf ? ' of' : ''} ${target}`);
          consumed.add(tIdx);
        } else if (qtyMod) {
          noteUnhandled(w);
        } else if (!skipStandalone && paramEntries.length > 0) {
          noteUnhandled(target && !titled.has(stem(target)) && !own.has(stem(target)) ? `${w} ${target}` : w);
          if (target && !titled.has(stem(target)) && !own.has(stem(target))) consumed.add(tIdx);
        }
      }
    }

    // 3. Report any remaining meaningful request words that neither describe the chosen effect nor mapped to options.
    const knownStems = new Set<string>([
      ...own,
      ...paramEntries.flatMap((e) => [...e.nameStems, ...e.aboutStems]),
      ...partNames.flatMap((n) => nameWords(n).map(stem)),
      ...(activeVariant ? activeVariant.about.map(stem) : []),
    ]);
    for (let i = 0; i < raw.length; i += 1) {
      if (consumed.has(i) || handledIdx.has(i)) continue;
      const w = raw[i]!;
      const ws = stem(w);
      if (w.length <= 1 || /^\d+$/.test(w)) continue;
      if (STOP_WORDS.has(w) || FILLER.has(w) || EXTRA_FILLER.has(w) || BRIDGE_WORDS.has(w) || BOUNDARY_WORDS.has(w)) continue;
      if (knownStems.has(ws)) continue;
      const syns = has(SYNONYMS, w) ? SYNONYMS[w] : has(SYNONYMS, ws) ? SYNONYMS[ws] : undefined;
      if (syns?.some((s) => knownStems.has(stem(s)))) continue;
      if (has(SMALL, w) || has(BIG, w)) { if (out.scale !== undefined || activeVariant?.said.includes(w)) continue; }
      if (has(WEAK, w) || has(STRONG, w)) { if (out.intensity !== undefined || activeVariant?.said.includes(w)) continue; }
      if (has(SLOW_SPEED, w) || has(FAST_SPEED, w)) { if (out.speed !== undefined || activeVariant?.said.includes(w)) continue; }
      if (colourHex(w) !== undefined || w === 'black') { if (out.colors !== undefined || worn.has(family(w))) continue; }
      if (has(THEME_ALIASES, w) || has(THEMES, w)) { if (out.theme !== undefined) continue; }
      const el = has(ELEMENT_ALIASES, w) ? ELEMENT_ALIASES[w] : w;
      if (out.element === el) continue;
      if (REPLAY_WORDS.has(w) && (out.reverse !== undefined || out.repeat !== undefined)) continue;
      if (DIRECTION_WORDS.has(w) && (out.rotation !== undefined || out.spin !== undefined || out.direction !== undefined)) continue;
      if (out.density !== undefined && (w === 'dense' || w === 'sparse')) continue;
      if (out.stretch !== undefined && (w === 'wide' || w === 'narrow')) continue;
      if (has(DIM_HIGH, w) || has(DIM_LOW, w) || HIGH_QTY.has(w) || LOW_QTY.has(w)) continue;
      noteUnhandled(w);
    }
  }

  if (addedParam) out.params = nextParams;
  if (addedPart) out.parts = nextParts;
  const cleanNote = unhandled.length
    ? `// note: ${unhandled.slice(0, 5).join(', ')} not configurable on ${facts.id}`.replace(/[\r\n\u2028\u2029]+/g, ' ')
    : undefined;
  return { options: out, unhandled, ...(cleanNote ? { note: cleanNote } : {}) };
}

/**
 * The options a search chose for one effect, with what the query still asks for: a variant it clearly points at,
 * parameters and part toggles from amount/dimension/negation words, a size, speed and strength, and a colour it names.
 * Returns a new object; what was chosen already is never changed.
 */
export function finishOptions(query: string, facts: EffectFacts, options: Record<string, unknown>, look?: GameLook): Record<string, unknown> {
  return explainOptions(query, facts, options, look).options;
}
