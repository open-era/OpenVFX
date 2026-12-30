// Job 9: Shared `nothing_fits` fallback (`none` — honest 1-line draw-directly reply).
// Steps 1 (`adapted`), 2 (`combined`), and 3 (`starter` with OpenVFX.blocks) were removed after failing
// the blind 20-request A/B visual quality test (< 70% win+tie vs hand-drawn); only Step 4 (`none`) passed.
// Pure TypeScript: zero Node, DOM, GLSL or runtime-player imports so HTTP /api/search, MCP find_effects,
// and CLI tools/vfx.mjs produce byte-for-byte identical output.

export type FallbackStep = 'none';

export interface FallbackResult {
  readonly step: FallbackStep;
  readonly reason: string;
  readonly code: string;
  readonly effectIds: readonly string[];
  readonly needsBlocks: false;
}

const safeComment = (s: unknown): string => String(s ?? '')
  .replace(/[\r\n\u2028\u2029\s]+/g, ' ')
  .replaceAll('<', '\\u003c')
  .trim();

const MARKS = /[\u0300-\u036f]/g;
const fbWords = (text: unknown): string[] =>
  String(text ?? '').normalize('NFD').replace(MARKS, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];

const fbStem = (w: string): string => {
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && /(ches|shes|xes|sses)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
};

const STOP = new Set([
  'a', 'an', 'the', 'and', 'or', 'of', 'for', 'with', 'on', 'in', 'to', 'at', 'from', 'by', 'as', 'into', 'onto',
  'over', 'under', 'up', 'down', 'out', 'off', 'through', 'around', 'across', 'it', 'its', 'that', 'this', 'is',
  'are', 'when', 'where', 'while', 'vfx', 'effect', 'effects', 'visual', 'fx', 'game', 'in-game', 'style', 'look',
]);

const COLORS = new Set([
  'red', 'crimson', 'scarlet', 'ruby', 'orange', 'amber', 'yellow', 'gold', 'golden',
  'green', 'emerald', 'jade', 'lime', 'mint', 'cyan', 'aqua', 'teal', 'turquoise',
  'blue', 'azure', 'sapphire', 'indigo', 'purple', 'violet', 'lavender', 'magenta',
  'pink', 'rose', 'white', 'silver', 'grey', 'gray', 'brown', 'black',
]);

const SIMPLE_SHAPE_NOUNS = new Set([
  'dot', 'point', 'pixel', 'circle', 'disc', 'disk', 'ring', 'outline', 'line', 'stroke', 'rect', 'rectangle',
  'square', 'box', 'triangle', 'oval', 'ellipse', 'cross', 'plus', 'marker', 'reticle', 'crosshair', 'border',
  'frame', 'flash', 'blink', 'tint', 'bar', 'fill',
]);

const SIMPLE_CUES = new Set([
  'simple', 'plain', 'basic', 'flat', 'solid', 'single', 'just', 'minimal', 'minimalist', 'thin', 'hollow',
  'static', 'bare', '1px', '2px', 'hairline', 'clean', 'small', 'tiny', 'big', 'large', 'quick', 'brief', 'short',
]);

const NON_VFX_TECH = new Set([
  'api', 'rest', 'http', 'https', 'graphql', 'websocket', 'server', 'client', 'backend', 'frontend',
  'netcode', 'multiplayer', 'matchmaking', 'rollback', 'tickrate', 'latency', 'sync', 'serializer', 'serialization',
  'deserializer', 'parser', 'loader', 'scheduler', 'calculator', 'validator', 'validation', 'auth', 'oauth', 'oauth2', 'jwt',
  'database', 'sql', 'sqlite', 'json', 'xml', 'yaml', 'csv', 'excel', 'binary', 'telemetry', 'analytics', 'metrics', 'dps',
  'profiler', 'compiler', 'transpiler', 'bundler', 'router', 'cache', 'queue', 'config', 'configuration', 'plugin',
  'sdk', 'cli', 'algorithm', 'pathfinding', 'navmesh', 'astar', 'heightmap', 'simplex', 'perlin', 'probability',
  'formula', 'pity', 'receipt', 'purchase', 'billing', 'invoice', 'tax', 'spreadsheet', 'ledger', 'accounting',
  'payroll', 'budget', 'report', 'leaderboard', 'standings', 'scoreboard', 'roster', 'morale', 'fatigue',
  'inventory', 'equipment', 'dialogue', 'relationship', 'prerequisite', 'talent', 'questlog', 'calendar', 'login',
  'signup', 'checkout', 'keyboard', 'form', 'widget', 'panel', 'menu', 'slider', 'sliders', 'dropdown', 'checkbox',
  'button', 'modal', 'sidebar', 'navbar', 'toolbar', 'tooltip', 'scrollbar', 'scroll', 'layout', 'dashboard',
  'chart', 'table', 'graph', 'editor', 'inspector', 'debugger', 'scrubber', 'timeline', 'toggle', 'toggles',
  'minimap', 'tilemap', 'tileset', 'hitbox', 'hurtbox', 'collision', 'kinematics', 'ik', 'rigging', 'skeleton',
  'morph', 'blendshape', 'rigidbody', 'buoyancy', 'friction', 'suspension', 'grip', 'handling', 'solver', 'cloth',
  'simulation', 'navigation', 'mesh', 'geometry', 'glb', 'gltf', 'fbx', 'uv', 'atlas', 'ssr', 'reflections',
  'audio', 'sound', 'sounds', 'sfx', 'music', 'song', 'track', 'melody', 'synthesizer', 'synth', 'oscillator',
  'adsr', 'envelope', 'stem', 'crossfader', 'equalizer', 'reverb', 'midi', 'mp3', 'wav', 'ogg', 'foley',
  'soundtrack', 'jingle', 'voice', 'podcast', 'cctv', 'playback', 'strategy', 'tactical', 'middleware', 'migration',
  'exporter', 'script', 'utility', 'token', 'refresh',
]);

const STATIC_ASSET_NOUNS = new Set([
  'building', 'tavern', 'house', 'castle', 'tower', 'bridge', 'chair', 'desk', 'sofa', 'bed', 'cabinet', 'shelf',
  'character', 'npc', 'villager', 'goblin', 'knight', 'wizard', 'portrait', 'avatar', 'logo', 'photograph', 'photo',
  'document', 'book', 'recipe', 'sandwich', 'furniture', 'foliage', 'terrain', 'tree', 'oak', 'car',
  'truck', 'ship', 'boat', 'cape', 'skirt', 'facial', 'expression', 'widget', 'spreadsheet', 'form', 'menu',
]);

const VFX_SIGNAL_WORDS = new Set([
  'fire', 'flame', 'flames', 'fiery', 'blaze', 'ember', 'embers', 'cinder', 'lava', 'magma', 'molten', 'burn',
  'burning', 'ignite', 'inferno', 'pyro', 'torch', 'campfire', 'bonfire', 'candle', 'smoke', 'smoky', 'smog',
  'fume', 'ash', 'soot', 'puff', 'plume', 'exhaust', 'steam', 'vapor', 'vapour', 'mist', 'fog', 'haze', 'cloud',
  'clouds', 'spark', 'sparks', 'sparkle', 'sparkles', 'glint', 'gleam', 'shimmer', 'glitter', 'twinkle',
  'explosion', 'explode', 'blast', 'burst', 'boom', 'detonate', 'nova', 'eruption', 'shockwave', 'ripple', 'wave',
  'pulse', 'pulsing', 'strobe', 'flash', 'flare', 'glow', 'glowing', 'aura', 'halo', 'radiant', 'beam', 'laser',
  'ray', 'rays', 'sunbeam', 'godray', 'lightning', 'thunder', 'electric', 'electrical', 'electricity', 'volt',
  'arc', 'arcs', 'zap', 'static', 'plasma', 'energy', 'charge', 'charging', 'water', 'splash', 'splatter', 'spray',
  'sweat', 'droplet', 'droplets', 'drop', 'drops', 'rain', 'raindrop', 'drizzle', 'waterfall', 'geyser', 'foam',
  'bubble', 'bubbles', 'puddle', 'ice', 'icy', 'frost', 'frosty', 'freeze', 'frozen', 'snow', 'snowfall',
  'snowflake', 'blizzard', 'hail', 'icicle', 'crystal', 'shard', 'shards', 'shatter', 'shattering', 'crack',
  'cracks', 'fissure', 'splinter', 'splinters', 'debris', 'rubble', 'rock', 'rocks', 'stone', 'stones', 'boulder', 'boulders',
  'dust', 'sand', 'grit', 'dirt', 'mud', 'poison', 'toxic', 'acid', 'acidic', 'venom', 'venomous', 'blight',
  'miasma', 'slime', 'ooze', 'goo', 'blood', 'bleed', 'bleeding', 'gore', 'heal', 'healing', 'regen', 'holy',
  'blessing', 'revive', 'shield', 'barrier', 'dome', 'ward', 'portal', 'vortex', 'swirl', 'spiral', 'whirlpool',
  'tornado', 'cyclone', 'whirlwind', 'rift', 'warp', 'teleport', 'blink', 'dash', 'slash', 'swipe', 'slice',
  'cut', 'strike', 'impact', 'hit', 'slam', 'smash', 'punch', 'sweep', 'trail', 'trails', 'streak', 'streaks',
  'ribbon', 'meteor', 'comet', 'fireball', 'projectile', 'bolt', 'missile', 'rocket', 'muzzle', 'thruster',
  'afterburner', 'jet', 'wind', 'gust', 'breeze', 'storm', 'leaf', 'leaves', 'petal', 'petals', 'confetti',
  'firework', 'fireworks', 'mote', 'motes', 'firefly', 'fireflies', 'magic', 'magical', 'arcane', 'spell',
  'rune', 'runes', 'sigil', 'glyph', 'curse', 'cursed', 'shadow', 'void', 'ghost', 'spectral', 'soul', 'spirit',
  'chain', 'chains', 'snap', 'snapping', 'dissolve', 'disintegrate', 'melt', 'evaporate', 'aurora', 'rainbow',
  'glitch', 'scanline', 'chromatic', 'distortion', 'mirage', 'vignette', 'wipe', 'iris', 'transition', 'fade',
  'scorch', 'crater', 'orbit', 'ring', 'rings', 'orb', 'sphere', 'cone', 'fountain', 'shower', 'cascade',
]);

const AMBIGUOUS_TECH_VFX = new Set([
  'wave', 'drop', 'drops', 'fade', 'ring', 'rings', 'bar', 'chain', 'chains', 'cloud', 'clouds', 'flash', 'hit',
  'impact', 'spark', 'wind', 'water', 'dust', 'stream', 'flow', 'grid', 'trail', 'screen', 'light', 'glow',
  'shadow', 'blur', 'bloom', 'smoke', 'fire', 'pulse', 'sweep', 'charge', 'shield', 'heal', 'aura', 'burst',
  'splash', 'ice', 'snow', 'rain', 'fog', 'mist', 'beam', 'laser', 'bolt', 'arc', 'orb', 'slash', 'crack',
]);

/**
 * Classify a plain simple shape/flash/dot OR something that is not a visual effect at all
 * (software, UI widget, database, spreadsheet, audio, physics, static mesh).
 */
export function classifyNone(query: string): { kind: 'simple_shape' | 'not_vfx'; reason: string; code: string } | null {
  const clean = safeComment(query);
  const ws = fbWords(query);
  const content = ws.filter((w) => !STOP.has(w));
  if (content.length === 0) {
    return { kind: 'not_vfx', reason: 'not a visual effect; draw directly', code: `// ${clean} (none — not a visual effect; draw directly)` };
  }

  const nonColorContent = content.filter((w) => !COLORS.has(w));
  const hasSimpleCue = content.some((w) => SIMPLE_CUES.has(w));
  const nonSimpleNonColor = nonColorContent.filter((w) => !SIMPLE_CUES.has(w));
  const hasComplexVfx = content.some((w) => VFX_SIGNAL_WORDS.has(w) && !SIMPLE_SHAPE_NOUNS.has(w) && !SIMPLE_CUES.has(w));

  if (
    nonSimpleNonColor.length >= 1
    && nonSimpleNonColor.length <= 2
    && nonSimpleNonColor.every((w) => SIMPLE_SHAPE_NOUNS.has(w) || SIMPLE_SHAPE_NOUNS.has(fbStem(w)))
    && !hasComplexVfx
    && (hasSimpleCue || content.length <= 2 || nonSimpleNonColor.every((w) => ['dot', 'point', 'pixel', 'circle', 'disc', 'square', 'rect', 'rectangle', 'line', 'box', 'oval', 'triangle'].includes(fbStem(w))))
  ) {
    return {
      kind: 'simple_shape',
      reason: 'simple shape; draw directly',
      code: `// ${clean} (none — simple shape; draw directly)`,
    };
  }

  const techHits = content.filter((w) => NON_VFX_TECH.has(w) || NON_VFX_TECH.has(fbStem(w)));
  const staticAssetHits = content.filter((w) => STATIC_ASSET_NOUNS.has(w) || STATIC_ASSET_NOUNS.has(fbStem(w)));
  const strongVfxHits = content.filter((w) => VFX_SIGNAL_WORDS.has(w) && !AMBIGUOUS_TECH_VFX.has(w) && !NON_VFX_TECH.has(w));
  const anyVfxHits = content.filter((w) => VFX_SIGNAL_WORDS.has(w) && !NON_VFX_TECH.has(w));

  const head = content[content.length - 1] ?? '';
  const headIsTech = NON_VFX_TECH.has(head) || NON_VFX_TECH.has(fbStem(head));
  const headIsAsset = STATIC_ASSET_NOUNS.has(head) || STATIC_ASSET_NOUNS.has(fbStem(head));
  if (headIsTech && strongVfxHits.length === 0) {
    return { kind: 'not_vfx', reason: 'not a visual effect; draw directly', code: `// ${clean} (none — not a visual effect; draw directly)` };
  }
  if (techHits.length >= 2 && strongVfxHits.length === 0) {
    return { kind: 'not_vfx', reason: 'not a visual effect; draw directly', code: `// ${clean} (none — not a visual effect; draw directly)` };
  }
  if (techHits.length >= 1 && anyVfxHits.length === 0) {
    return { kind: 'not_vfx', reason: 'not a visual effect; draw directly', code: `// ${clean} (none — not a visual effect; draw directly)` };
  }
  if (/\b(?:audio|sound\s+effects?|sfx|music\s+stem|synthesizer|oscillator|netcode|pathfinding|navmesh|heightmap|tileset|tilemap|spreadsheet|database|leaderboard|matchmaking|shader\s+pass|buoyancy|friction|kinematics|morph\s+targets?|cloth\s+simulation|crowd\s+navigation|drop\s+table|loot\s+table|dialogue\s+tree|pause\s+menu|equipment\s+screen|replay\s+(?:inspector|telemetry)|scrubber)\b/i.test(query)) {
    return { kind: 'not_vfx', reason: 'not a visual effect; draw directly', code: `// ${clean} (none — not a visual effect; draw directly)` };
  }
  if (headIsAsset && anyVfxHits.length === 0) {
    return { kind: 'not_vfx', reason: 'not a visual effect; draw directly', code: `// ${clean} (none — not a visual effect; draw directly)` };
  }
  if (staticAssetHits.length >= 1 && anyVfxHits.length === 0 && !content.some((w) => COLORS.has(w))) {
    return { kind: 'not_vfx', reason: 'not a visual effect; draw directly', code: `// ${clean} (none — not a visual effect; draw directly)` };
  }
  if (anyVfxHits.length === 0) {
    return { kind: 'not_vfx', reason: 'not a visual effect; draw directly', code: `// ${clean} (none — not a visual effect; draw directly)` };
  }

  return null;
}

/**
 * Resolve a `nothing_fits` query to an honest 1-line `none` comment.
 * (Steps 1–3 `adapted`, `combined`, `starter` were removed after failing the blind A/B test.)
 */
export async function resolveNothingFitsFallback(query: string): Promise<FallbackResult> {
  const none = classifyNone(query);
  if (none) {
    return {
      step: 'none',
      reason: none.reason,
      code: none.code,
      effectIds: [],
      needsBlocks: false,
    };
  }
  const clean = safeComment(query);
  return {
    step: 'none',
    reason: 'no matching effect; draw directly',
    code: `// ${clean} (none — no matching effect; draw directly; contribute after: https://openvfx.ai/prompts/build-an-effect.md)`,
    effectIds: [],
    needsBlocks: false,
  };
}

/** Format a resolved fallback inside a multi-query batch block (strictly 1 line). */
export function formatFallbackForBatch(_query: string, fb: FallbackResult): string {
  return fb.code;
}
