// Finding effects by words: the one resolver every OpenVFX search uses. Pure: no DOM, no fetch, no files.
//   rank(rows, 'red explosion', { input })         -> matches, best first, with calibrated p, outcome and options
//   buildIndex(rows, { links, kinds, aliases })    -> postings for a split keyword index
//   findIndexed('red explosion', store)            -> same ranking read lazily from a split index
//   playOptions(match, { x, y }, THEMES, ELEMENTS) -> options for vfx.play(match.effect, ...)
// Data-driven word roles (main, action, element_color, scene, size_speed) and IDF unrequested-word penalties separate
// candidate ordering from one calibrated probability p (FIND_CALIBRATION, fit via tools/calibrate-find.mjs).
// tools/vfx.mjs embeds a copy of this file standalone (sync with `node tools/find-sync.mjs`).

import type { ContextFit, Fit, Profile } from './context.ts';

/** Search can name a theme alongside the player's context, without importing a theme object. */
export type SearchProfile = Profile & { theme?: string };
export interface FindOptions {
  /** Prefer this language. Omit to detect scripts and compare vocabulary coverage. */
  lang?: string;
  limit?: number;
  /** Only an explicit profile enables fit ranking. An empty one checks the theme of each play. */
  profile?: SearchProfile;
  /** Theme id to use with a profile, overriding its theme and the words or link. */
  theme?: string | { id: string };
  /** Game art style / aesthetic look words (e.g. "medieval storybook", "dark gothic") for style-clash penalties. */
  look?: string;
  /** Minimum match probability to return; weaker matches and unmatched kind fallbacks are dropped. */
  minP?: number;
}
export type SearchFit = ContextFit & { themes?: Readonly<Record<string, Fit>> };
type FitTable = Readonly<Record<string, SearchFit>>;

/** Version of the search keys and the split index layout. Keep v1 readable: exact phrase weights are still ordinary numeric postings. */
export const FIND_FORMAT = 1;
/** The CLI strong-match threshold in keywords/required.json. */
export const WEAK_P = 0.5;
/** Sensible minimum probability for a near match; below this, callers should report "no good match". */
export const MIN_NEAR_P = 0.35;

/** Three-way search outcome exposed for API, MCP, CLI and website consumers. */
export type FindOutcome = 'match' | 'closest' | 'nothing_fits';
/** Structural scope of an effect: standalone reusable core, narrow special twist, or multi-prop/domain scene. */
export type EffectScope = 'plain' | 'special' | 'scene';
/** Alternative effect suggested on a closest answer. */
export interface ClosestAlternative { id: string; summary: string; p?: number }
/** Data-driven role assigned to each query token from library data and corpus frequencies. */
export type WordRole = 'main' | 'action' | 'element_color' | 'scene' | 'size_speed';
export interface FindCalibration {
  v: number; matchP: number; closestP: number; fitP?: number;
  rank: Readonly<Record<string, number>>;
  prob: { b: number; w: Readonly<Record<string, number>> };
  fit?: { b: number; w: Readonly<Record<string, number>> };
}
export interface OutcomeClassification { outcome: FindOutcome; match?: Match; differs?: string; missed?: string[]; alternatives?: ClosestAlternative[] }

/** Default 5-fold cross-validated weights (refit with `node tools/calibrate-find.mjs`). */
export const FIND_CALIBRATION: FindCalibration = {
  v: 3, matchP: 0.86, closestP: 0.32, fitP: 0.61,
  rank: {
    topIdfCov: 2.2814, phenomCov: 1.0081, mainNpCov: 1.7064, meaningCovKnown: 2.691, matchedFrac: 2.4195,
    titleHitCov: -0.2923, semTitleCov: 1.8743, fullMultiTitle: 0.4558, pidsQueryCov: 0.8971,
    exactFeat: 1.4272, subExact: 1.7047, singleExact: 1.1331, exLink: 1.7494, linkEv: 0.9212, evtHit: 0.5229,
    ngSim: 0.9393, varMatch: 1.2954, unreqMass: -0.6504, maxUnreq: -0.9381, elemMis: -0.2518, catMis: -0.3585, isHighQ: 0.3203,
    headCov: 0.3158, isPlain: 0.6026, shortPlain: -0.0488,
  },
  prob: {
    b: -5.1693,
    w: {
      rarestCovAll: 0.3969, meaningCov: 0.3817, semTitleCov: 0.3254, unreqMass: -0.5239, lead12: 0.1171, leadMed: 0.3141,
      headUnknown: -0.6301, unkRatio: -0.5439, rankNorm: 1.3545,
      headCov: 0.3426, headNonVfxNoTitle: -0.8238, headTitleMissed: -0.1366, shortWeakHead: -0.554, logQlen: 0.3313,
    },
  },
  fit: {
    b: -4.0738,
    w: {
      rankNorm: 1.119, top3EffNorm: 1.1565, oovRankPenalty: -1.0884, meaningCov: 0.2243, unreqMass: -0.5717,
      headCov: 0.4014, headNonVfxNoTitle: -1.2348, headTitleMissed: -0.3329, headUnknown: -0.4718, unkRatio: -0.4921,
      shortWeakHead: -0.7398, logQlen: 0.1803,
    },
  },
};

const SCOPE_STOP = new Set(['a', 'an', 'the', 'and', 'of', 'for', 'with', 'on', 'in', 'to', 'at', 'from', 'over', 'under', 'into', 'by', 'as', 'up', 'down', 'off', 'out']);
const scopeWords = (s: unknown): string[] => words(s).filter((w) => !SCOPE_STOP.has(w));
const scopeWordMatch = (a: string, b: string): boolean => {
  const sa = stem(a), sb = stem(b);
  return sa === sb || (sa.length >= 4 && (sb.startsWith(sa) || sb.includes(sa))) || (sb.length >= 4 && (sa.startsWith(sb) || sa.includes(sb)));
};
const scopeOverlap = (a: readonly string[], b: readonly string[]): boolean => a.some((x) => b.some((y) => scopeWordMatch(x, y)));

/**
 * Derive an effect's structural scope ('plain' | 'special' | 'scene') from its record fields alone
 * (objects, bare, source, id/title overlap, find.en[0], events, category, and optional catalog domain flag).
 */
export function deriveScope(row: FindRow & { source?: string | null; isDomainSlug?: boolean }): EffectScope {
  if (row.scope === 'plain' || row.scope === 'special' || row.scope === 'scene') return row.scope;
  const dot = row.id.indexOf('.');
  const cat = dot >= 0 ? row.id.slice(0, dot) : (row.category ?? '');
  const slug = dot >= 0 ? row.id.slice(dot + 1) : row.id;
  const sw = scopeWords(slug), tw = scopeWords(row.title), idWords = scopeWords(`${cat} ${slug}`);
  const f0 = scopeWords(row.find?.en?.[0] ?? '');
  const findAllExact = new Set((row.find?.en ?? []).map((p) => String(p).toLowerCase().trim()));
  const objs = Array.isArray(row.objects) ? row.objects : [];
  const bare = row.bare ?? null;
  const src = typeof row.source === 'string' && row.source ? row.source : null;
  const srcDom = src ? src.split('/')[0] : null;
  const isDom = Boolean(row.isDomainSlug);

  const slugMatchesTitle = scopeOverlap(sw, tw);
  const idMatchesTitle = scopeOverlap(idWords, tw);
  const f0MatchesIdOrTitle = !f0.length || scopeOverlap(f0, [...idWords, ...tw]);
  const selfWords = [...idWords, ...tw];
  const foreignObjs = objs.filter((o) => !scopeOverlap(scopeWords(String(o).replace(/([a-z0-9])([A-Z])/g, '$1 $2')), selfWords));
  const domainStyleTitle = /,/.test(row.title ?? '') || (/\band\b/i.test(row.title ?? '') && tw.length >= 3);

  const coreSingleWordObj = cat !== 'ambient' && !src && sw.length === 1 && tw.length === 1 && slugMatchesTitle && objs.length === 2;
  const multiProp = objs.length >= 3 || (objs.length >= 2 && !coreSingleWordObj);
  const bareBlocked = bare === 'n' && !coreSingleWordObj && (foreignObjs.length >= 1 || objs.length >= 2 || cat === 'ambient' || sw.length >= 3);
  const coreNonAmbSlugInFind = cat !== 'ambient' && sw.length === 1 && objs.length <= 1
    && (findAllExact.has(slug) || scopeOverlap(sw, (row.find?.en ?? []).slice(0, 2).flatMap(scopeWords)));
  const domainShowcase = (
    (!idMatchesTitle && (isDom || Boolean(src) || cat === 'ambient') && !coreNonAmbSlugInFind)
    || /-games$/.test(slug)
    || (srcDom === slug && !slugMatchesTitle && !coreNonAmbSlugInFind)
    || (cat === 'ambient' && isDom && (srcDom === slug || domainStyleTitle || !slugMatchesTitle))
    || (isDom && !f0MatchesIdOrTitle)
    || (domainStyleTitle && (cat === 'ambient' || isDom))
  );
  if (multiProp || bareBlocked || domainShowcase || (cat === 'ambient' && objs.length >= 1) || (srcDom === slug && foreignObjs.length >= 1)) {
    return 'scene';
  }
  const f0Len = f0.length;
  if (objs.length === 0) {
    if (cat === 'ambient') return sw.length <= 2 && tw.length <= 2 && f0Len <= 2 && !src && f0MatchesIdOrTitle ? 'plain' : 'special';
    if (srcDom === slug) return sw.length === 1 && tw.length === 1 && f0Len <= 1 && slugMatchesTitle && f0MatchesIdOrTitle ? 'plain' : 'special';
    if (sw.length <= 2 && tw.length <= 2 && f0Len <= 3 && f0MatchesIdOrTitle) return 'plain';
    if (sw.length === 1 && tw.length <= 3 && !src && slugMatchesTitle && f0MatchesIdOrTitle) return 'plain';
    if (f0Len >= 1 && f0Len <= 2 && tw.length <= 2 && f0MatchesIdOrTitle && (row.events?.length ?? 0) >= 1 && !src) return 'plain';
    return 'special';
  }
  if (coreSingleWordObj && f0Len <= 2 && f0MatchesIdOrTitle) return 'plain';
  if (objs.length === 1 && cat !== 'ambient' && !src && sw.length <= 2 && tw.length <= 2) {
    if ((foreignObjs.length === 0 && f0Len <= 3) || sw.length === 1 || (foreignObjs.length === 0 && f0Len <= 2 && bare !== 'c')) return 'plain';
  }
  return 'special';
}

/** Deterministic scope fallback for legacy index rows that lack a stored scope code. */
export function fallbackScope(entry: Pick<EffectEntry, 'id' | 'title'>): EffectScope {
  const dot = entry.id.indexOf('.');
  const cat = dot >= 0 ? entry.id.slice(0, dot) : '';
  const slug = dot >= 0 ? entry.id.slice(dot + 1) : entry.id;
  const sw = scopeWords(slug), tw = scopeWords(entry.title), idWords = scopeWords(`${cat} ${slug}`);
  const idMatchesTitle = scopeOverlap(idWords, tw);
  const domainStyleTitle = /,/.test(entry.title ?? '') || (/\band\b/i.test(entry.title ?? '') && tw.length >= 3);
  const settingPrep = cat === 'ambient' && /(?:^|-)(?:in|on|at|by|under|over|through|across|around|near)-/.test(slug);
  if (!idMatchesTitle || domainStyleTitle || settingPrep || /-games$/.test(slug)) return 'scene';
  if (cat === 'ambient') return sw.length <= 2 && tw.length <= 2 ? 'plain' : 'special';
  return sw.length <= 2 && tw.length <= 2 ? 'plain' : 'special';
}

const SCOPE_TO_CODE: Record<EffectScope, 'p' | 's' | 'c'> = { plain: 'p', special: 's', scene: 'c' };
const CODE_TO_SCOPE: Readonly<Record<string, EffectScope>> = { p: 'plain', s: 'special', c: 'scene' };

/** Concise plain-English description of what an effect is (2-5 words, capped for compact comments). */
export function effectSummary(title: string, use?: string, kind?: string, maxChars = 18): string {
  const raw = String(title ?? '').replace(/[\r\n\s]+/g, ' ').replace(/[.!?:;,\s]+$/, '').trim();
  const formatCase = (s: string) => (/^[A-Z0-9]{2,}\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
  const trimWords = (s: string, cap = maxChars) => {
    const clean = s.replace(/[\r\n\s]+/g, ' ').trim();
    const rawCut = clean.length <= cap ? clean : (clean.slice(0, cap).replace(/\s+\S*$/, '').trim() || clean.slice(0, cap).trim());
    return rawCut.replace(/(?:\s+(?:to|of|in|on|at|for|with|from|by|as|into|onto|a|an|the|and|or))+$/i, '').trim() || rawCut;
  };
  const titleWords = raw ? raw.split(/\s+/) : [];
  if (titleWords.length >= 2) return trimWords(formatCase(raw), maxChars);
  if (use) {
    const clause = String(use).replace(/[\r\n\s]+/g, ' ').trim().split(/[.:;—]/, 1)[0]?.split(',')[0]?.trim() ?? '';
    const m = /^(?:an?\s+)?(.+)$/i.exec(clause);
    if (m?.[1]) {
      const ws = m[1].trim().split(/\s+/);
      if (ws.length >= 2 && ws.length <= 5) return trimWords(formatCase(m[1].trim()), maxChars);
      if (ws.length > 5 && /^(?:a|an)\s/i.test(clause)) {
        const short = ws.slice(0, 4).join(' ').replace(/\b(?:of|with|in|on|at|to|from|that|which|for|and|or)$/i, '').trim();
        if (short.split(/\s+/).length >= 2) return trimWords(formatCase(short), maxChars);
      }
    }
  }
  if (raw && kind && kind !== 'other' && stem(raw.toLowerCase()) !== stem(kind.toLowerCase())) {
    return trimWords(`${formatCase(raw)} ${kind}`, maxChars);
  }
  return trimWords(formatCase(raw || kind || 'effect'), maxChars);
}

const ONE_SHOT_SUFFIX = /(?:^|-)(?:burst|flash|blast|break|release|pulse|pop|strike|splash|ignite|shock)$/;
const CONTINUOUS_TIMING_SET = new Set(['loop', 'sustained', 'reactive']);

/** Pick a plain one-shot companion in the same concept for a continuous effect, or undefined (caller suggests `hold`). */
export function pickOneShot(
  winner: Pick<Match, 'effect' | 'timing' | 'p' | 'steps' | 'title'>,
  shortlist: readonly Match[] | undefined,
  info?: ReadonlyMap<string, { timing?: string; category?: string; scope?: EffectScope; title?: string }>,
): string | undefined {
  const meta = info?.get(winner.effect);
  const timing = (winner.steps?.length ?? 0) > 1 ? winner.timing : (meta?.timing ?? winner.timing);
  if (!CONTINUOUS_TIMING_SET.has(timing)) return undefined;
  const cat = meta?.category ?? winner.effect.split('.')[0] ?? '';
  const scopeOf = (id: string, m?: Match): EffectScope => info?.get(id)?.scope ?? m?.scope ?? fallbackScope({ id, title: info?.get(id)?.title ?? m?.title ?? '' });
  for (const suffix of ['burst', 'release']) {
    const id = `${cat}.${suffix}`;
    const direct = info?.get(id);
    if (direct && direct.timing === 'once' && id !== winner.effect && scopeOf(id) === 'plain') return id;
  }
  const winStems = new Set(scopeWords(`${winner.effect.slice(winner.effect.indexOf('.') + 1)} ${winner.title}`).map(stem));
  const cands = (shortlist ?? []).filter((m) => {
    if (m.effect === winner.effect || (m.steps?.length ?? 0) > 1) return false;
    if (m.outcome === 'nothing_fits' || m.p < Math.max(0.45, (winner.p ?? 0) - 0.30)) return false;
    const mInfo = info?.get(m.effect);
    const mTiming = mInfo?.timing ?? m.timing;
    if (mTiming !== 'once') return false;
    if ((mInfo?.category ?? m.effect.split('.')[0]) !== cat) return false;
    if (scopeOf(m.effect, m) !== 'plain') return false;
    const slug = m.effect.split('.')[1] ?? '';
    const cWords = scopeWords(`${slug} ${mInfo?.title ?? m.title}`);
    return ONE_SHOT_SUFFIX.test(slug) || cWords.some((w) => winStems.has(stem(w)));
  });
  if (!cands.length) return undefined;
  cands.sort((a, b) => {
    const aSlug = a.effect.split('.')[1] ?? '', bSlug = b.effect.split('.')[1] ?? '';
    const aBurst = ONE_SHOT_SUFFIX.test(aSlug) ? 1 : 0, bBurst = ONE_SHOT_SUFFIX.test(bSlug) ? 1 : 0;
    if (aBurst !== bBurst) return bBurst - aBurst;
    const aWords = aSlug.split('-').length, bWords = bSlug.split('-').length;
    if (aWords !== bWords) return aWords - bWords;
    return b.p - a.p;
  });
  return cands[0]!.effect;
}

/** Classify the top matches into match, closest (with what-it-is + next-2 distinct alternatives), or nothing_fits. */
export function classifyOutcome(matches: readonly Match[], _query?: string): OutcomeClassification {
  const best = matches[0];
  const missed = best?.missed?.length ? best.missed : undefined;
  if (!best || best.outcome === 'nothing_fits') return { outcome: 'nothing_fits', ...(missed ? { missed } : {}) };
  if (best.outcome === 'match') return { outcome: 'match', match: best, ...(missed ? { missed } : {}) };
  const what = effectSummary(best.effectTitle ?? best.title);
  const differs = missed ? `${what}; missing: ${missed.slice(0, 2).join(', ')}` : what;
  const alternatives: ClosestAlternative[] = [];
  const seen = new Set<string>([best.effect]);
  for (const m of matches.slice(1)) {
    if (alternatives.length >= 2) break;
    if (!m.effect || seen.has(m.effect)) continue;
    if (m.chain || (m.steps?.length ?? 0) > 1) continue;
    if (m.level === 'kind' && m.matched === 0) continue;
    seen.add(m.effect);
    alternatives.push({ id: m.effect, summary: effectSummary(m.effectTitle ?? m.title, undefined, undefined, 15), p: m.p });
  }
  return {
    outcome: 'closest', match: best, differs,
    ...(missed ? { missed } : {}),
    ...(alternatives.length ? { alternatives } : {}),
  };
}

/** Words players and agents use that the effects' own phrases may not. */
export const SYNONYMS: Readonly<Record<string, readonly string[]>> = {
  boom: ['explosion'], explode: ['explosion'], bomb: ['explosion'], grenade: ['explosion'], kaboom: ['explosion'],
  destroy: ['death', 'explosion', 'destruction'], destroyed: ['death', 'explosion', 'destruction'], destruction: ['explosion', 'death'],
  poof: ['puff'], puff: ['poof'], built: ['build'], constructed: ['build', 'construct'],
  jetpack: ['thruster', 'afterburner'], afterburner: ['thruster'], thruster: ['exhaust', 'afterburner'], boost: ['thruster', 'afterburner'],
  rotating: ['sweeping', 'spinning'],
  coin: ['coin', 'pickup'], money: ['coin'], gold: ['coin'], loot: ['pickup'], gem: ['coin'], score: ['coin'],
  hit: ['impact'], damage: ['impact'], punch: ['impact'], sword: ['slash'], blade: ['slash'], attack: ['slash'],
  shatter: ['break'], shattered: ['break'], smash: ['break', 'impact'], upgrade: ['level', 'levelup'],
  tire: ['tyre'], tyre: ['tire'], vapor: ['vapour'], vapour: ['vapor'],
  bullet: ['projectile'], gun: ['projectile'], missile: ['projectile'], arrow: ['projectile'], spell: ['projectile', 'lightning'],
  health: ['heal'], hp: ['heal'], potion: ['heal'], electric: ['lightning'], electricity: ['lightning'], shock: ['lightning'],
  teleport: ['portal'], gate: ['portal'], barrier: ['shield'], protect: ['shield'], armor: ['shield', 'armour'], armour: ['shield', 'armor'],
  wipe: ['transition'], fade: ['transition'], scene: ['transition'], storm: ['rain', 'lightning'], water: ['rain'],
  爆炸: ['explosion'], 爆: ['explosion'], 金币: ['coin'], 硬币: ['coin'], 钱: ['coin'], 拾取: ['pickup'], 打击: ['impact'],
  命中: ['impact'], 受伤: ['impact'], 刀: ['slash'], 剑: ['slash'], 斩: ['slash'], 子弹: ['projectile'], 射击: ['projectile'],
  治疗: ['heal'], 加血: ['heal'], 闪电: ['lightning'], 雷: ['lightning'], 护盾: ['shield'], 传送: ['portal'], 雨: ['rain'],
  转场: ['transition'], 过场: ['transition'],
};

/** Colour words and the colour each asks for. */
export const COLOR_WORDS: Readonly<Record<string, string>> = {
  red: '#ff3030', orange: '#ff8800', yellow: '#ffff00', gold: '#ffd700', green: '#22dd55',
  cyan: '#00ffff', blue: '#0080ff', violet: '#8800ff', purple: '#9800ff', pink: '#ff66c4',
  white: '#ffffff', black: '#000000', silver: '#c0c0c0', teal: '#00b3b3', magenta: '#ff00ff',
  brown: '#99552b', grey: '#888888', gray: '#888888',
  golden: '#ffd700', lime: '#bfff00', amber: '#ffbf00', turquoise: '#40e0d0', aqua: '#00ffff',
};
/** Words that ask for an art style by another name. */
export const THEME_ALIASES: Readonly<Record<string, string>> = { cartoon: 'toon', pixelated: 'pixel' };
/** Words that ask for an element by another name. */
export const ELEMENT_ALIASES: Readonly<Record<string, string>> = {
  electric: 'lightning', electrical: 'lightning', electricity: 'lightning', fiery: 'fire', flaming: 'fire',
  icy: 'ice', frost: 'ice', frozen: 'ice', toxic: 'poison', acid: 'poison', acidic: 'poison', venom: 'poison', venomous: 'poison', magical: 'arcane',
};
// Material vocabulary is intentionally separate from the installed element ids. For now use the closest
// available element, or a tint on a non-elemental lead. Never send an unrecognised material option to play.
const MATERIALS: Readonly<Record<string, { element: string; tint: string }>> = {
  fire: { element: 'fire', tint: '#ff881a' }, smoke: { element: 'shadow', tint: '#999999' },
  sparks: { element: 'lightning', tint: '#ffcc55' }, electricity: { element: 'lightning', tint: '#aa99ff' },
  ice: { element: 'ice', tint: '#99eeff' }, water: { element: 'water', tint: '#3399ff' },
  steam: { element: 'water', tint: '#dceeff' }, dust: { element: 'earth', tint: '#ca9966' },
  poison: { element: 'poison', tint: '#99dd22' }, holy: { element: 'holy', tint: '#ffdd77' },
  shadow: { element: 'shadow', tint: '#7755aa' }, blood: { element: 'blood', tint: '#cc1122' },
};
const own = <T>(map: Readonly<Record<string, T>>, key: string): T | undefined => (Object.hasOwn(map, key) ? map[key] : undefined);
function materialId(word: string): string | undefined {
  const id = own(ELEMENT_ALIASES, word) ?? word;
  return id === 'lightning' ? 'electricity' : Object.hasOwn(MATERIALS, id) ? id : undefined;
}
function materialOf(all: readonly string[]): string | undefined {
  for (const word of all) {
    const id = materialId(word);
    if (id) return id;
  }
  return undefined;
}

// Multipliers are play options, not effect parameters. Direction assumes a screen with y increasing down.
const MANNER: Readonly<Record<string, PlainStyle>> = {
  tiny: { scale: 0.35 }, small: { scale: 0.65 }, big: { scale: 1.5 }, huge: { scale: 2 }, giant: { scale: 2.5 },
  slow: { speed: 0.5 }, fast: { speed: 1.6 }, quick: { speed: 2 }, lingering: { speed: 0.4 },
  faint: { intensity: 0.45, opacity: 0.5 }, soft: { intensity: 0.7, edge: 0.8 }, intense: { intensity: 1.6 }, violent: { intensity: 2 },
  sparse: { density: 0.4 }, dense: { density: 1.8 }, wide: { stretch: [1, 1.6] }, narrow: { stretch: [1, 0.55] },
  upward: { rotation: -Math.PI / 2 }, downward: { rotation: Math.PI / 2 }, leftward: { rotation: Math.PI }, rightward: { rotation: 0 },
  clockwise: { spin: 2 }, counterclockwise: { spin: -2 },
};
const manner = (w: string): boolean => Object.hasOwn(MANNER, w);

// ---------------------------------------------------------------- game events

/**
 * Ways to say that something happened, for every event of events/vocabulary.ts (the test keeps the two in step; this
 * file is embedded alone, so it cannot import it). Phrases are split by '|'. An event without a phrase is one whose
 * only words are ordinary subjects ("rain", "portal"): searching those words already finds it.
 */
export const EVENT_WORDS: Readonly<Record<string, string>> = {
  'hit.light': 'hit|hits|struck', 'hit.heavy': 'hit|hits|struck|smack|wallop', 'hit.crit': 'crit|critical hit',
  'hit.blocked': 'parry|parried|deflect|deflected|blocked', 'hit.miss': 'dodged|evade|evaded',
  'bullet.impact': 'ricochet', 'attack.slash': 'slash|slashes|slashing', 'attack.melee': 'melee', 'attack.heavy': 'heavy attack',
  'attack.shoot': 'shoot|shoots|shooting', 'projectile.fire': 'launch|launched|fires a', 'spell.cast': 'cast|casts|casting',
  'spell.lightning': '', 'strike.lightning': '', 'explode.small': 'explode|explodes|exploding|detonate|detonates|blow up|blows up',
  'explode.large': 'explode|explodes|exploding|detonate|detonates|blow up|blows up', 'barrel.explode': '',
  'attack.warning': 'telegraph|incoming attack', spawn: 'spawn|spawns|spawned|spawning|appears',
  'spawn.enemy': 'enemy spawn|enemy spawns|enemy appears', 'spawn.portal': '',
  'death.enemy': 'dies|died|dying|death|killed|kill|slain|defeated|defeat|destroyed|destroy|destroying|destruction|perish|perishes', 'death.boss': 'boss dies|boss death|boss killed|boss defeated|boss destroyed',
  'player.hurt': 'hurt|hurts|damaged|wounded|injured|take damage|takes damage|taking damage',
  'player.lowhealth': 'low health|low hp|near death', 'player.death': 'player dies|player death|you died|you die',
  respawn: 'respawn|respawns|respawning|revive|revived|resurrect|resurrection', 'enemy.alert': 'alerted|enemy spots|spotted',
  'enemy.lost': 'loses sight|loses track', heal: 'heal|heals|healed|healing|recover|recovers|restore health',
  'buff.regen': 'regen|regenerate|regeneration', 'buff.defense': 'defence up|defense up', 'buff.attack': 'attack up|enrage|enraged',
  'buff.speed': 'speed up|speed boost|haste', 'buff.luck': 'luck up', 'debuff.poison': 'poisoned', 'debuff.slow': 'slowed',
  'debuff.burn': 'set on fire|catches fire', 'debuff.freeze': 'frozen solid|freezes', 'debuff.stun': 'stunned',
  'debuff.sleep': 'asleep|falls asleep', 'debuff.confuse': 'confused', 'debuff.charm': 'charmed', 'debuff.silence': 'silenced',
  'debuff.curse': 'cursed', 'debuff.bleed': 'bleeding', 'debuff.blind': 'blinded', 'debuff.petrify': 'petrified|turned to stone',
  'debuff.clear': 'cleanse|cleansed|purify', 'shield.on': 'shield up', 'shield.hit': 'shield hit', 'shield.break': 'shield break|shield breaks',
  invincible: 'invincible|invulnerable', levelup: 'level up|levels up|levelup|leveled up|rank up', 'charge.gather': 'charging up|charge up',
  'charge.release': 'charged release', absorb: 'absorb|absorbs|absorbing', graze: 'graze|near miss',
  'pickup.coin': 'pickup|pick up|picked up|collect|collects|collected|collecting|obtain|acquire',
  'pickup.gem': 'pickup|pick up|picked up|collect|collects|collected|collecting|obtain|acquire',
  'pickup.health': 'health pickup', 'pickup.item': 'pickup|pick up|picked up|collect|collects|collected|collecting|obtain|acquire',
  'pickup.key': 'pickup|pick up|picked up|collect|collects|collected|collecting|obtain|acquire',
  'pickup.powerup': 'power up|powerup', 'score.gain': 'bank|banks|banked|banking|deposit|deposits|deposited|deliver|delivers|delivered|delivery|cash in|cashed in|turn in|score points|points scored',
  combo: 'combo', 'chest.open': 'open chest|chest opens|opening chest', 'reward.big': 'reward|jackpot|bank|banked|banking|deposit|deposited|cash in|cashed in',
  achievement: 'achievement|unlock|unlocked|unlocks', 'item.drop': 'item drop|loot drop', jump: 'jump|jumps|jumping|leap|leaps|double jump',
  land: 'land|lands|landing|touchdown', 'land.heavy': 'ground pound|hard landing', dash: 'dash|dashes|dashing|dodge roll',
  footstep: 'footstep|footsteps', slide: 'slides|sliding', 'teleport.out': 'teleport|teleports|blink away|vanishes',
  'teleport.in': 'teleport|teleports|warp in', 'teleport.gate': '', 'portal.open': '', 'weather.rain': '', 'weather.storm': '',
  'weather.snow': '', 'weather.thunder': '', 'weather.fog': '', 'world.quake': 'earthquake|quake', 'ambient.dust': '',
  'ambient.fireflies': '', 'fire.burn': '', 'water.splash': 'splash|splashes|splashing', 'break.wood': 'smash|smashed|shatter|shatters',
  'break.glass': 'smash|smashed|shatter|shatters', 'break.stone': 'smash|smashed|shatter|shatters',
  'scene.change': 'scene change|change scene', 'level.start': 'level start|wave start|round start',
  'level.complete': 'level complete|level clear|stage clear|wave clear|level cleared|stage cleared',
  'game.over': 'game over|lose|lost the game|defeat', victory: 'victory|win|wins|won|winning|victorious',
  checkpoint: 'checkpoint|save point', 'ui.confirm': 'confirm|confirmed', 'ui.error': 'invalid|denied|not allowed',
  'ui.select': 'selected|hover', 'ui.ready': 'cooldown ready|ability ready|recharged', 'ui.target': 'lock on|locked on',
  objective: 'objective',
};

/**
 * Words for how it looks, not what happened. They stop being subjects only in a query that names an event, so none of
 * them may be a thing an effect could be ("flat", "deep", "sea" and "warm" can).
 */
const LOOK_WORDS: ReadonlySet<string> = new Set((
  'soft moody painterly cinematic elegant subtle gentle dreamy gritty grim cute stylised stylized realistic retro ' +
  'dark dim bright vivid pastel dramatic calm cozy cosy muted atmospheric juicy satisfying beautiful pretty'
).split(' '));
/** Also only looks in a later clause, where the event is already said: light, mood, place and art-style words. */
const LATER_LOOK_WORDS: ReadonlySet<string> = new Set((
  'glow glowing light shimmer sheen sparkle sparkles sparkly shine shiny art mood style styled look nice clean crisp ' +
  'minimal flat warm cool cold deep sea lowpoly anime fantasy scifi noir vintage watercolor watercolour handdrawn comic ' +
  'colour color colored coloured tone toned palette theme themed'
).split(' '));

/**
 * The events a query's words name. `said` are the words that stand for an event without being its own name ("bank",
 * "hurt", "killed"), and `events` the events those stand for: only they add anything to a search, since an event's own
 * word ("jump", "splashing") is already a search word of the effects that declare it.
 */
function eventsSaid(all: readonly string[]): { events: string[]; said: string[] } | undefined {
  const text = ` ${all.join(' ')} `;
  const events = new Set<string>();
  const said = new Set<string>();
  let named = false;
  for (const [name, phrases] of Object.entries(EVENT_WORDS)) {
    const own = name.split('.');
    for (const phrase of phrases ? phrases.split('|') : []) {
      if (!text.includes(` ${phrase} `)) continue;
      named = true;
      const content = phrase.split(' ').filter((w) => !STOP_WORDS.has(w) && !FUNCTION_WORDS.has(w));
      if (content.some((w) => own.some((part) => w.startsWith(part)))) continue;
      events.add(name);
      for (const w of content) said.add(w);
    }
  }
  return named ? { events: [...events], said: [...said] } : undefined;
}

/**
 * "bank treasure, soft warm gold glow": the first comma clause says what happened and every later word says only how
 * it looks, so the first clause alone chooses the effect. Otherwise undefined, and the query is read whole.
 */
function eventClause(query: string, themes: readonly string[]): string | undefined {
  const [first = '', ...rest] = query.split(/[,;]/);
  if (!rest.length || !eventsSaid(words(first))) return;
  const later = words(rest.join(' '));
  const look = (w: string): boolean => STOP_WORDS.has(w) || Object.hasOwn(COLOR_WORDS, w) || manner(w) ||
    themes.includes(own(THEME_ALIASES, w) ?? w) || LOOK_WORDS.has(w) || LATER_LOOK_WORDS.has(w);
  return later.length && later.every(look) ? first.trim() : undefined;
}

/** Words that never name what is searched for. */
export const STOP_WORDS: ReadonlySet<string> = new Set(['a', 'an', 'the', 'and', 'of', 'for', 'with', 'on', 'vfx', 'effects', 'effect']);

// Written as escapes in strings, so this file and the prebuilt files made from it stay ASCII in these ranges.
const CJK = '[\\u3400-\\u9fff\\uf900-\\ufaff]';
const CJK_RUN = new RegExp(`${CJK}+`, 'g');
const HAS_CJK = new RegExp(CJK);
/** Longest find.zh phrase whose every substring is a key; longer phrases still match whole. */
const ZH_SUB_MAX = 12;

/** Lower-case latin words and digits, accents dropped: "Café-Boom 2" -> ['cafe', 'boom', '2']. */
const MARKS = new RegExp('[\\u0300-\\u036f]', 'g');
export const words = (text: unknown): string[] => String(text ?? '').normalize('NFD').replace(MARKS, '').toLowerCase().match(/[a-z0-9]+/g) ?? [];

/** A light English stem: plurals only. */
export function stem(w: string): string {
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && /(ches|shes|xes|sses)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

/** A part, parameter or variant name as words: the whole name ('sparkspeed') and its camelCase words ('spark', 'speed'). */
export const nameWords = (name: string): string[] => [...new Set([...words(name), ...words(String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2'))])];

/** A phrase as one key: lower case, single spaces. */
const phraseOf = (text: unknown): string => String(text ?? '').toLowerCase().trim().replace(/\s+/g, ' ');

// Only explicitly selected locales use these tokens. Keep words(), including its English stem callers,
// and CJK_RUN unchanged: they also determine default posting caps, ties, style options and link sizes.
const LOCAL_STOP: Readonly<Record<string, readonly string[]>> = {
  es: ['que', 'se', 'efecto', 'a', 'al', 'con', 'de', 'del', 'el', 'en', 'la', 'las', 'los', 'para', 'por', 'un', 'una', 'y'],
  pt: ['se', 'ao', 'aos', 'efeito', 'por', 'ate', 'nas', 'que', 'numa', 'a', 'as', 'com', 'da', 'das', 'de', 'do', 'dos', 'e', 'em', 'na', 'no', 'o', 'os', 'para', 'um', 'uma'],
  fr: ['qui', 'se', 'dans', 's', 'effet', 'a', 'au', 'aux', 'avec', 'd', 'de', 'des', 'du', 'en', 'et', 'l', 'la', 'le', 'les', 'pour', 'un', 'une'],
  de: ['sich', 'einem', 'einer', 'beim', 'wird', 'eines', 'vom', 'werden', 'effekt', 'am', 'an', 'auf', 'aus', 'das', 'dem', 'den', 'der', 'des', 'die', 'ein', 'eine', 'im', 'in', 'mit', 'und', 'von', 'zu', 'zum'],
  ru: ['в', 'от', 'по', 'и', 'с', 'из', 'при', 'со', 'эффект'], ar: ['من', 'في', 'مع', 'عند', 'عن'],
  ja: [], ko: ['이펙트', '효과'],
};
const LOCAL_RUNS: Readonly<Record<string, RegExp>> = {
  ja: new RegExp(`[${CJK.slice(1, -1)}\\u3040-\\u30ff\\u31f0-\\u31ff]+`, 'g'),
  ko: new RegExp(`[${CJK.slice(1, -1)}\\u1100-\\u11ff\\u3130-\\u318f\\uac00-\\ud7af]+`, 'g'),
};
const phraseLanguage = (locale?: string): string | undefined => {
  const lang = locale?.toLowerCase().split('-')[0];
  return lang && Object.hasOwn(LOCAL_STOP, lang) ? lang : undefined;
};

/** Per-effect phrase tokens for a page's own text filters. No locale means no extra words. */
export function localWords(text: string, locale: string): string[] {
  const lang = phraseLanguage(locale);
  if (!lang) return [];
  const p = text.normalize('NFKC').toLowerCase();
  const keep = (w: string) => !LOCAL_STOP[lang]!.includes(w);
  if (lang === 'ru') return (p.replace(/\u0451/g, '\u0435').match(/[\p{Script=Cyrillic}0-9]+/gu) ?? []).filter(keep);
  if (lang === 'ar') return (p.replace(/[\p{M}\u0640]/gu, '').match(/[\p{Script=Arabic}0-9]+/gu) ?? []).filter(keep);
  const runs = LOCAL_RUNS[lang];
  if (runs) return (p.match(runs) ?? []).filter(keep);
  return words(p.replace(/\u00df/g, 'ss').replace(/\u0153/g, 'oe')).filter(keep);
}

// ---------------------------------------------------------------- rows

/** What search reads of an effect: the registry's index.json entry has every field. */
export interface FindRow {
  id: string; title: string; category?: string; use?: string;
  find?: Readonly<Record<string, readonly string[] | undefined>>; events?: readonly string[]; parts?: readonly string[];
  params?: readonly string[] | Readonly<Record<string, unknown>>;
  variants?: readonly (string | { name: string; about?: string })[];
  timing?: string; duration?: number; needs?: readonly string[]; elemental?: boolean; target?: boolean; quality?: number;
  aliases?: readonly string[]; aliasVariants?: Readonly<Record<string, string>>;
  objects?: readonly string[]; bare?: string; source?: string | null; scope?: EffectScope; isDomainSlug?: boolean; fit?: SearchFit;
}
export type PlainStyle = Record<string, unknown>;
export type Level = 'own' | 'judged' | 'compiled' | 'kind';
export interface LinkRow {
  id: string; e: string | readonly string[]; o?: PlainStyle | readonly PlainStyle[];
  k: readonly string[]; more?: readonly string[]; p: number; level: 'judged' | 'compiled';
}
export interface KindRow { id: string; words: readonly string[]; lead: string; modes?: readonly string[] }
export interface Priors { own: number; kind: number; none: number }
export const PRIORS: Priors = { own: 0.8, kind: 0.2, none: 0.05 };

const variantsOf = (row: FindRow): { name: string; about: string }[] =>
  (Array.isArray(row.variants) ? row.variants : []).map((v) => (typeof v === 'string' ? { name: v, about: '' } : { name: String(v?.name ?? ''), about: String(v?.about ?? '') }));
const paramNames = (row: FindRow): string[] => (Array.isArray(row.params) ? [...(row.params as readonly string[])] : Object.keys(row.params ?? {}));
const paramAbouts = (row: FindRow): string[] =>
  Array.isArray(row.params)
    ? []
    : Object.values(row.params ?? {}).map((v) => (v && typeof v === 'object' && 'about' in v ? String((v as { about?: unknown }).about ?? '') : ''));
const positiveAbout = (text: string): string => text.replace(/\b(?:no|without)\s+\w+(?:\s+(?:or|and)\s+\w+)?/gi, ' ');
const unit = (x: unknown, fallback: number): number => (typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : fallback);

function put(keys: Map<string, number>, key: string, weight: number): void {
  if (key && (keys.get(key) ?? 0) < weight) keys.set(key, weight);
}
function putZh(keys: Map<string, number>, phrase: string, ns = ''): void {
  put(keys, `${ns}Z:${phrase}`, 10);
  if (phrase.length > ZH_SUB_MAX) return;
  for (let i = 0; i < phrase.length; i += 1) for (let j = i + 1; j <= phrase.length; j += 1) put(keys, `${ns}z:${phrase.slice(i, j)}`, 8);
}

// Distinguish a former id with a preserved preset from an ordinary search phrase in either index.
const PRESET_ID = 101;

/** Every search key of an effect with its weight. Latin keys are stems; '=' keys whole phrases; 'z:'/'Z:' Chinese. */
function standardKeys(row: FindRow): Map<string, number> {
  const keys = new Map<string, number>();
  const latin = (list: string[], weight: number): void => { for (const w of list) if (!STOP_WORDS.has(w)) put(keys, stem(w), weight); };
  latin([...words(row.id.replace(/[.-]/g, ' ')), ...words(row.title)], 10);
  latin((row.find?.en ?? []).flatMap(words), 8);
  latin([...(row.events ?? []).flatMap(words), ...words(row.category)], 6);
  latin([...paramNames(row), ...variantsOf(row).map((v) => v.name)].flatMap(nameWords), 5);
  latin((Array.isArray(row.parts) ? row.parts : []).flatMap(nameWords), 4);
  latin([...variantsOf(row).flatMap((v) => words(v.about)), ...paramAbouts(row).flatMap((t) => words(positiveAbout(t)))], 3);
  latin(words(row.use), 2);
  put(keys, `=${phraseOf(row.id)}`, 100);
  for (const alias of row.aliases ?? []) put(keys, `=${phraseOf(alias)}`, row.aliasVariants?.[alias] ? PRESET_ID : 100);
  // Keep the distinction on the existing whole-phrase posting, including in a split index. A phrase
  // corroborated by the effect's own id ("snow" on weather.snow, "laser beam" on beam.laser, "flame"
  // on fire.flame) scores 22 so the canonical effect beats incidental mentions.
  const idSegs = row.id.split('.');
  const short = idSegs.length === 2 ? words(idSegs[1]).join(' ') : '';
  const idParts = idSegs.length === 2 ? words(row.id.replace(/[.-]/g, ' ')) : [];
  const idStemKey = idParts.length ? [...new Set(idParts.map(stem))].sort().join(' ') : '';
  if (row.title) put(keys, `=${phraseOf(row.title)}`, 20);
  for (const p of [...(row.find?.en ?? []), ...(row.find?.zh ?? [])]) {
    const key = phraseOf(p);
    if (!key) continue;
    const pw = words(key);
    const matchesId = !!(short && (key === short || (pw.length === idParts.length && [...new Set(pw.map(stem))].sort().join(' ') === idStemKey)));
    put(keys, `=${key}`, matchesId ? 22 : 20);
  }
  for (const first of [row.find?.en?.[0], row.find?.zh?.[0]]) {
    if (first) put(keys, `=${phraseOf(first)}`, phraseOf(first) === short ? 22 : 21);
  }
  for (const p of row.find?.zh ?? []) putZh(keys, phraseOf(p));
  return keys;
}

function addLocalKeys(keys: Map<string, number>, lang: string, phrases: readonly string[]): void {
  const ns = `${lang}:`;
  for (const phrase of phrases) {
    const parts = localWords(phrase, lang);
    if (!parts.length) continue;
    put(keys, `${ns}=${parts.join(' ')}`, phrase === phrases[0] ? 22 : 20);
    for (const word of parts) {
      if (LOCAL_RUNS[lang]) putZh(keys, word, ns);
      else {
        put(keys, ns + word, 8);
        if (word.length >= 3) put(keys, ns + '~' + formOf(word, lang), 8);
      }
    }
  }
}

export function effectKeys(row: FindRow): Map<string, number> {
  const keys = standardKeys(row);
  for (const [lang, phrases] of Object.entries(row.find ?? {})) {
    if (Object.hasOwn(LOCAL_STOP, lang) && phrases) addLocalKeys(keys, lang, phrases);
  }
  return keys;
}

/** Every search key of a link with its weight. */
export function linkKeys(l: Pick<LinkRow, 'k' | 'more'>): Map<string, number> {
  const keys = new Map<string, number>();
  for (const phrase of l.k) {
    for (const w of words(phrase)) if (!STOP_WORDS.has(w)) put(keys, stem(w), 10);
    put(keys, `=${phraseOf(phrase)}`, 20);
    for (const run of phraseOf(phrase).match(CJK_RUN) ?? []) putZh(keys, run);
  }
  for (const w of (l.more ?? []).flatMap(words)) if (!STOP_WORDS.has(w)) put(keys, stem(w), 4);
  return keys;
}

/** The keys a blocked term (a brand, a game, a character) would make: none of them is ever indexed. */
export function blockedKeys(terms: readonly string[]): Set<string> {
  const out = new Set<string>();
  for (const term of terms) {
    const phrase = phraseOf(term);
    if (!phrase) continue;
    out.add(`=${phrase}`);
    const latin = words(phrase);
    if (latin.length === 1) out.add(stem(latin[0] as string));
    for (const run of phrase.match(CJK_RUN) ?? []) { out.add(`Z:${run}`); out.add(`z:${run}`); }
  }
  return out;
}

const cmp = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const effectsOf = (l: Pick<LinkRow, 'e'>): string[] => (typeof l.e === 'string' ? [l.e] : [...l.e].map(String));
/** The order effects are numbered in: fewest id words first, then by id. The number is the last tie-break of a rank. */
export const effectOrder = (a: FindRow, b: FindRow): number => words(a.id.replace(/[.-]/g, ' ')).length - words(b.id.replace(/[.-]/g, ' ')).length || cmp(a.id, b.id);
/** The order links are numbered in: shortest title first, then by keyword, then by effect. */
const linkTie = (a: LinkRow, b: LinkRow): number => cmp(a.id, b.id) || cmp(typeof a.e === 'string' ? a.e : a.e.join(' '), typeof b.e === 'string' ? b.e : b.e.join(' '));
export const linkOrder = (a: LinkRow, b: LinkRow): number => words(a.k[0]).length - words(b.k[0]).length || linkTie(a, b);

/** `objects: false` as per-part `off` for an effect whose object parts are known; other options unchanged. */
export function expandObjects(o: PlainStyle, objects: readonly string[] | undefined): PlainStyle {
  if (o.objects !== false || !objects || objects.length === 0) return o;
  const { objects: _off, ...rest } = o;
  const parts: Record<string, unknown> = { ...(rest.parts && typeof rest.parts === 'object' ? (rest.parts as Record<string, unknown>) : {}) };
  for (const name of objects) parts[name] = { ...(parts[name] && typeof parts[name] === 'object' ? (parts[name] as object) : {}), off: true };
  return { ...rest, parts };
}

// ---------------------------------------------------------------- the index

/** What a ranked match needs of an effect: one row of an effect page. `q` is its quality. */
export interface EffectEntry {
  id: string; title: string; timing: string; duration: number; needs: string[]; elemental: boolean; variants: string[]; target: boolean; q: number;
  scope: EffectScope;
  aliasVariants?: Readonly<Record<string, string>>;
}
/** What a ranked match needs of a link: one row of a link page. `e` holds its effects' numbers (one, or a pair). */
export interface LinkEntry { id: string; e: number[]; o: PlainStyle[]; title: string; p: number; level: 'judged' | 'compiled' }
/** A kind as the index keeps it: its words as stems and its lead effect's number. */
export interface KindEntry { id: string; words: string[]; lead: number; modes?: string[] }

/** At most this many links are kept under one key: the most probable, then the shortest-titled. */
export const LINK_CAP = 256;
/**
 * At most this many effects are kept under one key: the highest weight, then the lowest number. Only a word in very
 * many effects reaches it (with 20,000 effects, a word of their descriptions), and those it drops scored least.
 */
export const EFFECT_CAP = 2048;
/**
 * A posting is [number, value]. For an effect, value = weight * 1000 + its q in thousandths. For a link, value =
 * (weight * 16 + the words of its title, at most 15) * 1000 + its p * q in thousandths: a query naming only some of
 * a link's words is a weaker answer ("coin" is not "rain of coins"), so its p counts at the share named.
 */
export const PRIOR_SCALE = 1000;
const encode = (weight: number, prior: number, size = 0): number => (size > 0 ? weight * 16 + Math.min(15, size) : weight) * PRIOR_SCALE + Math.round(unit(prior, 0) * (PRIOR_SCALE - 1));
/** How many subject words a link's title has (colour words style, they are not subject), for the share a query names. */
export const titleSize = (title: string): number => Math.max(1, words(title).filter((w) => !STOP_WORDS.has(w) && !Object.hasOwn(COLOR_WORDS, w)).length + (phraseOf(title).match(CJK_RUN) ?? []).length);

export interface FindIndex {
  hints?: LanguageHints; clues?: Map<string, string[]>; dictionaries?: Dictionaries; fit?: FitTable;
  effects: EffectEntry[]; links: LinkEntry[]; kinds: KindEntry[]; postings: Map<string, number[]>;
  aliases: Record<string, string>; priors: Priors; dropped: { id: string; e: string }[];
}
export type Dictionary = Readonly<Record<string, readonly string[]>>;
export type Dictionaries = Readonly<Record<string, Dictionary>>;
export interface IndexInput {
  phrases?: { routes: PhraseRoutes; require(lang: string): void }; dictionaries?: Dictionaries;
  links?: readonly LinkRow[]; kinds?: readonly KindRow[]; aliases?: Readonly<Record<string, string>>;
  block?: readonly string[]; i18n?: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>>;
  priors?: Partial<Priors>; cap?: number;
}

const findEntryOf = (row: FindRow): EffectEntry => ({
  id: row.id, title: row.title, timing: String(row.timing ?? 'once'), duration: Number(row.duration ?? 1),
  needs: [...(row.needs ?? [])], elemental: row.elemental === true, variants: variantsOf(row).map((v) => v.name), target: row.target === true,
  q: unit(row.quality, 1),
  scope: row.scope ?? deriveScope(row),
  ...(row.aliasVariants ? { aliasVariants: row.aliasVariants } : {}),
});

/** Effects with quality 0 (unverified or rejected) are never served: buildIndex leaves them out. */
export function buildIndex(rows: readonly FindRow[], input: IndexInput = {}): FindIndex {
  return buildParts(rows.filter((r) => r.quality !== 0).sort(effectOrder), input, true);
}

// The writer needs all languages. Interactive lookup starts with standard keys only.
function buildParts(sorted: FindRow[], input: IndexInput, complete: boolean): FindIndex {
  const number = new Map(sorted.map((r, i) => [r.id, i]));
  const aliases: Record<string, string> = {};
  const alias = (from: string, to: string): void => { if (!number.has(from) && number.has(to)) aliases[from] = to; };
  for (const row of sorted) for (const a of row.aliases ?? []) alias(String(a), row.id);
  for (const [from, to] of Object.entries(input.aliases ?? {})) alias(from, String(to));
  const ordOf = (id: string): number | undefined => number.get(id) ?? number.get(aliases[id] ?? '');
  const blocked = blockedKeys(input.block ?? []), postings = new Map<string, number[]>();
  const add = (into: Map<string, [number, number][]>, key: string, ord: number, value: number, cap: number): void => {
    if (cap === 0 || blocked.has(key)) return;
    let list = into.get(key);
    if (!list) into.set(key, (list = []));
    list.push([ord, value]);
    if (cap > 0 && list.length >= cap * 2) list.sort(postingOrder).length = cap;
  };
  const addEffects = (keysOfRow: (row: FindRow) => Map<string, number>): void => {
    const byKey = new Map<string, [number, number][]>();
    sorted.forEach((row, ord) => { for (const [key, w] of keysOfRow(row)) add(byKey, key, ord, encode(w, unit(row.quality, 1)), EFFECT_CAP); });
    for (const [key, list] of byKey) postings.set(key, capped(list, EFFECT_CAP));
  };
  addEffects(complete ? effectKeys : standardKeys);
  const entries = sorted.map(findEntryOf), dropped: { id: string; e: string }[] = [], kept: { row: LinkRow; ords: number[]; length: number }[] = [];
  for (const row of input.links ?? []) {
    const ids = effectsOf(row), ords = ids.map(ordOf), unknown = ids.find((_, i) => ords[i] === undefined);
    if (unknown !== undefined || ids.length === 0 || ids.length > 2) dropped.push({ id: row.id, e: unknown ?? ids.join('+') });
    else kept.push({ row, ords: ords as number[], length: words(row.k[0]).length });
  }
  kept.sort((a, b) => a.length - b.length || linkTie(a.row, b.row));
  const extra = new Map<string, [number, number][]>(), cap = Math.max(0, Math.trunc(input.cap ?? LINK_CAP));
  let previous: LinkRow | undefined, keys = new Map<string, number>(), size = 0;
  const links: LinkEntry[] = kept.map(({ row, ords }, i) => {
    const title = String(row.k[0] ?? ''), p = unit(row.p, 0), prior = p * ords.reduce((q, ord) => q * (entries[ord] as EffectEntry).q, 1);
    if (row.k !== previous?.k || row.more !== previous.more) { keys = linkKeys(row); size = titleSize(title); previous = row; }
    for (const [key, w] of keys) add(extra, key, sorted.length + i, encode(w, prior, size), cap);
    const given = Array.isArray(row.o) ? row.o : [row.o ?? {}];
    return {
      id: row.id, e: ords, title, p, level: row.level === 'judged' ? 'judged' : 'compiled',
      o: ords.map((ord, j) => {
        const o: PlainStyle = { ...((given[j] ?? {}) as PlainStyle) };
        const former = entries[ord]?.aliasVariants?.[effectsOf(row)[j]!];
        if (former && o.variant === undefined) o.variant = former;
        if (sorted[ord]?.bare === 'n' && o.objects === false) delete o.objects;
        return expandObjects(o, sorted[ord]?.objects);
      }),
    };
  });
  kept.length = 0;
  for (const [key, list] of extra) postings.set(key, [...(postings.get(key) ?? []), ...capped(list, cap)]);
  extra.clear();
  addTranslations(postings, input.i18n, blocked, EFFECT_CAP + cap);
  let kinds: KindEntry[] = [];
  for (const k of input.kinds ?? []) {
    const lead = ordOf(k.lead);
    if (lead === undefined) dropped.push({ id: `kind:${k.id}`, e: k.lead });
    else {
      const vocabulary = [...words(k.id), ...k.words.flatMap(words)];
      const modes = k.modes?.map((mode) => words(mode).map(stem).join(' ')).filter(Boolean).sort((a, b) => b.length - a.length);
      kinds.push({ id: k.id, words: [...new Set(vocabulary.filter((w) => !STOP_WORDS.has(w)).map(stem))], lead, ...(modes?.length ? { modes } : {}) });
    }
  }
  if (kinds.length === 0) {
    const lead = new Map<string, number>();
    entries.forEach((e, ord) => {
      const cat = String(sorted[ord]?.category ?? e.id.split('.')[0]), best = lead.get(cat);
      if (best === undefined || e.q > (entries[best] as EffectEntry).q) lead.set(cat, ord);
    });
    kinds = [...lead].sort((a, b) => cmp(a[0], b[0])).map(([cat, ord]) => ({ id: cat, words: words(cat).map(stem), lead: ord }));
  }
  const graded = sorted.filter((r) => r.fit), fit = graded.length ? Object.fromEntries(graded.map((r) => [r.id, r.fit!])) : undefined;
  const index: FindIndex = { effects: entries, links, kinds, postings, aliases, priors: { ...PRIORS, ...input.priors }, dropped, ...(fit ? { fit } : {}) };
  if (complete) {
    const hints = languageHints(sorted, input.dictionaries);
    if (Object.keys(hints).length) { index.hints = hints; index.clues = tieClues(sorted, input, postings, entries.length); }
    if (input.dictionaries) index.dictionaries = input.dictionaries.ja ? { ...input.dictionaries, ja: japaneseDictionary(sorted, input.dictionaries.ja) } : input.dictionaries;
  } else {
    const loaded = new Set<string>();
    const load = (lang: string) => {
      if (loaded.has(lang)) return;
      input.phrases?.require(lang);
      addEffects((row) => { const k = new Map<string, number>(); if (row.find?.[lang]) addLocalKeys(k, lang, row.find[lang]!); return k; });
      loaded.add(lang);
    };
    if (input.dictionaries) {
      const dictionaries = input.dictionaries;
      let ja: Dictionary | undefined;
      const lazy: Record<string, Dictionary> = {};
      for (const lang of Object.keys(dictionaries)) Object.defineProperty(lazy, lang, { enumerable: true, get: () => lang === 'ja' ? ja ??= japaneseDictionary(sorted, dictionaries.ja!) : dictionaries[lang] });
      index.dictionaries = lazy;
    }
    pending.set(index, { sorted, input, load });
  }
  return index;
}

// A stored Japanese run can be a segment in a longer query. Keep it distinct
// from [] (an explicit stop) and never modify the caller's dictionary.
function japaneseDictionary(rows: readonly FindRow[], dictionary: Dictionary): Dictionary {
  const ja: Record<string, readonly string[]> = { ...dictionary };
  for (const row of rows) for (const phrase of row.find?.ja ?? []) {
    for (const run of localWords(phrase, 'ja')) ja[run] ??= [''];
  }
  return ja;
}

const pending = new WeakMap<FindIndex, { sorted: FindRow[]; input: IndexInput; load(lang: string): void }>();

/**
 * Translated terms as keys. A term's stem (one latin word) or Chinese run holds the candidates of its English tokens'
 * stems (those found by every token when there are several and any are, else by any) at the best value a token gave;
 * its whole phrase holds what the English phrase holds, or for several words those same candidates. A key the index
 * already has keeps its own candidates and gains these.
 */
function addTranslations(postings: Map<string, number[]>, tables: IndexInput['i18n'], blocked: Set<string>, cap: number): void {
  const put = (key: string, found: readonly (readonly [number, number])[]): void => {
    if (blocked.has(key) || found.length === 0) return;
    const merged = new Map<number, number>(found);
    const had = postings.get(key) ?? [];
    for (let i = 0; i + 1 < had.length; i += 2) merged.set(had[i] as number, Math.max(merged.get(had[i] as number) ?? 0, had[i + 1] as number));
    postings.set(key, capped([...merged], cap));
  };
  const pairs = (list: readonly number[] = []): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i + 1 < list.length; i += 2) out.push([list[i] as number, list[i + 1] as number]);
    return out;
  };
  for (const table of Object.values(tables ?? {})) {
    for (const [term, tokens] of Object.entries(table ?? {})) {
      if (!Array.isArray(tokens)) continue;
      const english = tokens.flatMap(words).filter((w) => !STOP_WORDS.has(w));
      if (english.length === 0) continue;
      const best = new Map<number, number>();
      const seen = new Map<number, number>();
      for (const w of english) {
        for (const [ord, v] of pairs(postings.get(stem(w)))) {
          seen.set(ord, (seen.get(ord) ?? 0) + 1);
          if (v > (best.get(ord) ?? -1)) best.set(ord, v);
        }
      }
      const every = [...best].filter(([ord]) => seen.get(ord) === english.length);
      const found = every.length > 0 ? every : [...best];
      const phrase = phraseOf(term);
      const latin = words(phrase);
      const exact = pairs(postings.get(`=${phraseOf(tokens.join(' '))}`));
      if (HAS_CJK.test(phrase)) for (const run of phrase.match(CJK_RUN) ?? []) put(`Z:${run}`, found);
      else if (latin.length === 1 && !STOP_WORDS.has(latin[0] as string)) {
        const key = stem(latin[0] as string);
        // Never let a foreign cognate's extra glosses (e.g. German "Explosion" -> ["burst", "explosion"]) inflate an English key.
        if (!english.some((w) => stem(w) === key)) put(key, found);
      }
      put(`=${phrase}`, exact.length > 0 || latin.length <= 1 ? exact : found);
    }
  }
}

const postingOrder = (a: [number, number], b: [number, number]): number => b[1] - a[1] || a[0] - b[0];

/** Postings as a flat [number, value, ...] list: highest value first, then lowest number, at most `cap`. */
function capped(list: [number, number][], cap: number): number[] {
  list.sort(postingOrder);
  const out: number[] = [];
  for (const [ord, value] of list.slice(0, cap)) out.push(ord, value);
  return out;
}

/** FNV-1a over UTF-16 code units: the bucket a key lives in, and a file's content hash. */
export function fnv1a(text: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
const hex8 = (n: number): string => n.toString(16).padStart(8, '0');
/** The bucket of a key. Chinese keys go by their first character, so the substrings of one query run share buckets. */
export const bucketOf = (key: string, buckets: number): number => {
  // Keep a run's substring lookups together by namespace and initial character.
  const start = /^(?:ja:|ko:)?[zZ]:/.exec(key)?.[0];
  return fnv1a(start ? start.toLowerCase() + key.charAt(start.length) : key) % buckets;
};

// ---------------------------------------------------------------- queries

/** Role of a query term in Job 5 visible-first classification: what you SEE vs how it LOOKS vs WHEN it plays. */
export type QueryTermRole = 'visible' | 'look' | 'occasion' | 'extra';
/** Aesthetic/era family parsed from a game's `look` or style words for symmetric style-clash checks. */
export type LookFamily = 'medieval_fantasy' | 'cozy_cartoon' | 'dark_gothic' | 'scifi_neon' | 'pixel_retro' | 'anime_bright' | 'ink_brush';

export interface QueryRoleClassification {
  /** True when the query names BOTH a gameplay occasion and a visible visual phenomenon. */
  hasVisibleAndOccasion: boolean;
  /** Every non-stop query token with its assigned role. */
  terms: { word: string; stem: string; role: QueryTermRole }[];
  /** Visible phenomenon tokens (what you see, including colours/materials/manners modifying it). */
  visible: string[];
  /** Raw visible slice preserving modifier connectors (`with`, `featuring`, `plus`, `having`) for head-noun precedence. */
  visibleRaw?: string[];
  /** Visual look / aesthetic style tokens found in the query. */
  look: string[];
  /** Gameplay occasion / trigger / actor / structure tokens (when/who/what triggered it). */
  occasion: string[];
  /** Focused visible-phenomenon phrase (for visible-first matching and dense reranking). */
  visibleQuery: string;
}

// Pure art-style / aesthetic medium words inside a query (never physical VFX materials like ink/fire/ice).
const QUERY_LOOK_WORDS: ReadonlySet<string> = new Set((
  'medieval storybook fairytale painterly handpainted handdrawn illustrated cartoon cartoony toon comic kawaii ' +
  'cozy cosy whimsical anime manga jrpg shonen celshaded pixel pixelated pixelart retro 8bit 16bit lofi voxel ' +
  'scifi cyber cyberpunk synthwave vaporwave futuristic steampunk gothic grim grimdark noir gritty cinematic ' +
  'filmic realistic photoreal photorealistic lowpoly minimalist vintage rustic sumi sumie watercolor watercolour ' +
  'calligraphy woodcut monochrome'
).split(' '));

// Strong visible phenomenon nouns (particles, vapours, sparks, lights, debris, liquids, organic particles)
// derived systematically from OpenVFX's kinds/ vocabulary and visual descriptors.
const STRONG_VISIBLE_HEADS: ReadonlySet<string> = new Set((
  'puff poof smoke dust mist fog haze steam vapor vapour cloud plume billow ash soot cinder ember pollen spore mote speck fleck wisp ' +
  'spark sparkle glint glitter twinkle shimmer starburst flare flash glow aura halo pillar beam ray shaft ripple shockwave arc bolt ' +
  'lightning flame blaze inferno tendril ribbon streak swirl vortex whirl whirlwind tornado cyclone spiral glare sheen radiance caustic ' +
  'afterimage mirage debris rubble clod chunk shard fragment splinter chip pebble gravel splash splatter splat droplet drip foam froth ' +
  'bubble spray shower fountain geyser ooze confetti petal leaf feather flutter firefly butterfly moth snowflake flake flurry swarm drift ' +
  'snowfall blizzard hail firework'
).split(' '));

// Context-dependent visible heads: act as visible heads when paired with a visible modifier/material/color or after an occasion boundary.
const CONTEXT_VISIBLE_HEADS: ReadonlySet<string> = new Set((
  'burst ring wave shock pulse star pop shatter crumble drop trail orb sphere dome light fire ice frost snow rain water ink blood ' +
  'mud dirt sand stone rock wood glass crystal metal shadow energy plasma poison toxic acid arcane slime coin rune sigil glyph slash ' +
  'swipe crack fissure rift vine root thorn stream jet spill puddle explosion blast'
).split(' '));

// Visual modifiers (colours, manners, motion participles, materials) that belong inside a visible phenomenon phrase.
const VISIBLE_MODIFIERS: ReadonlySet<string> = new Set((
  'red orange yellow gold golden green cyan blue violet purple pink white black silver teal magenta brown grey gray ' +
  'crimson scarlet ruby emerald jade sapphire indigo azure lavender ivory bronze brass copper turquoise amber lime ' +
  'pastel rainbow prismatic iridescent chromatic warm cool cold hot bright dark dim pale deep vivid vibrant muted ' +
  'faint soft gentle subtle fiery icy frosty frozen molten ' +
  'tiny small big huge giant slow fast quick lingering intense violent sparse dense wide narrow upward downward leftward rightward clockwise counterclockwise ' +
  'radial expanding floating falling rising drifting swirling spinning rotating glowing shimmering flaming blazing burning smoldering ' +
  'cracking shattering splashing bursting popping flickering pulsing sparkling glittering cascading billowing wispy thick thin heavy light sharp jagged ' +
  'wet muddy dusty sandy smoky misty foggy steamy metallic wooden stony rocky glassy crystalline healing soothing ' +
  'ethereal spectral ghostly shadowy mystic magical magic holy sacred divine celestial cosmic solar lunar astral static kinetic electric electrical ' +
  'toxic acidic venomous poisonous ' +
  'dust smoke steam ash sand dirt mud water foam ice frost snow fire flame ember spark metal wood stone rock glass crystal ' +
  'ink blood slime poison acid venom shadow light energy plasma lightning leaf petal feather pollen firefly coin star bubble shock shimmer glitter confetti rune sigil glyph arcane void wind earth nature lava magma iron steel'
).split(' '));

// Concrete 1-word particle/substance nouns that unambiguously stand alone as a visible phenomenon tail
// (excludes generic 1-word suffixes like "glow", "flash", "beam", "pillar", "sparkle(s)", "spark(s)", "embers", "ring", "burst", "dust", "smoke"
// which commonly embellish canonical occasion/UI effects like "gem pickup sparkles", "boss death flash", "start button glow").
const STANDALONE_VISIBLE_TAIL: ReadonlySet<string> = new Set((
  'petals confetti bubbles droplets splinters shards debris feathers leaves ' +
  'fireflies snowflakes ripples tendrils wisps motes cinders pollen spores poof puff'
).split(' '));

// Explicit gameplay trigger / lifecycle / event verbs & action nouns (WHEN it happens).
// Words that commonly appear in natural/non-occasion phrases (drop, spring, burn, freeze, bleed, bloom, fade, cut, start, mine, roll, slide, dive, break, open, ring, light, pop, explosion, shatter, burst, water, up)
// are handled contextually in isContextualOccTrigger so "water drop", "spring breeze", "start button glow", "fireball explosion with burning embers" never falsely split.
const OCCASION_TRIGGERS: ReadonlySet<string> = new Set((
  'build built building construct constructed construction place placed placement deploy deployed deployment erect erected install installed ' +
  'upgrade upgraded upgrading repair repaired repairing fix fixed craft crafted crafting smelt smelted smelting brew brewed brewing ' +
  'finish finished finishing complete completed completing online ready awaken awakened awakening hatch hatched hatching ' +
  'plant planted planting socket socketed enchant enchanted enchanting learn learned research researched summon summoned summoning ' +
  'spawn spawned spawning appear appeared appearing entrance enter entered entering lit activate activated activating activation ' +
  'trigger triggered triggering proc procced tick ticking ' +
  'death die died dying defeat defeated kill killed slay slain destroy destroyed destruction banish banished vanish vanished ' +
  'collapse collapsed collapsing defuse defused clear cleared capture captured drain drained ' +
  'consume consumed drink drank chop chopped harvest harvested catch caught collect collected pickup picked ' +
  'unlock unlocked unlocking pull pulled bounce bounced dock docked launch launched ' +
  'boil boiled boiling read pray prayed rest rested smite success succeed reach reached ' +
  'attack strike struck hit crit critical parry parried block blocked counter counterattack cast casting shot shoot reload reloaded ' +
  'overcharge overcharged raise raised jump jumped land landed landing dash dashed sprint sprinted dodge dodged ' +
  'step stepped blink teleport teleported attach attached slam slammed revive revived resurrect resurrected ' +
  'levelup respawn respawned stun stunned'
).split(' '));

// Pure unambiguous single-word gameplay occasions (never an OpenVFX effect category or visual noun).
const PURE_SINGLE_OCCASION_TRIGGERS: ReadonlySet<string> = new Set((
  'counterattack upgrade upgraded built constructed construction deployed deployment placement defeated destroyed ' +
  'unlocked triggered parried resurrected crafted harvested levelup respawn checkpoint waypoint achievement lockpick overcharge'
).split(' '));

// Gameplay actors, structures, props, containers, gear and game mechanics (WHO/WHAT triggered it).
const OCCASION_ACTORS_OBJECTS: ReadonlySet<string> = new Set((
  'player hero ally teammate character unit npc entity actor caster fighter warrior knight mage wizard archer rogue paladin priest alchemist ranger assassin monk druid pet mount companion ' +
  'enemy foe mob minion creep monster boss goblin orc troll skeleton zombie slime golem demon ghost phantom spirit vampire spider dragon drone mech robot elemental creature bandit raider guard sentinel soldier troop squad horde decoy bee fish sniper ' +
  'tower turret building base castle fortress fort outpost barracks farmhouse windmill shrine altar temple bridge wall gate door hatch ' +
  'chest crate barrel box pot urn jar mirror statue furnace forge anvil workshop sawmill reactor generator mine ore quarry ' +
  'tree crop seed garden hive camp campfire cauldron beacon lantern bell scroll book card deck flag banner wagon boat ship vehicle tank car ' +
  'trap spike lever switch button pressure plate lock lockpick key checkpoint waypoint portal warp egg puddle pit cliff ledge ' +
  'weapon sword blade bow gun rifle cannon bomb grenade armor armour shield barrier potion elixir gem item loot bounty quest mission ' +
  'stage wave round level rank skill talent ability spell curse rune ritual achievement trade research combo ultimate mana health hp stamina status alchemy grapple stealth secret ground iron rare double heavy tool rockslide landslide avalanche earthquake quake'
).split(' '));

// Allowed modifiers inside an occasion prefix (elements/materials/states modifying an occasion noun, e.g. "frost spell cast", "mud pit step", "burn status tick").
const OCCASION_PREFIX_MODS: ReadonlySet<string> = new Set((
  'fire frost ice snow water wind earth mud sand stone wood iron steel crystal poison toxic burn freeze bleed arcane holy shadow lightning healing dark light big small large heavy light rare epic common magic magical fireball'
).split(' '));

// Prepositions that explicitly introduce a temporal gameplay occasion clause ("dust puff on tower build", "sparks when enemy dies").
const OCCASION_PREPS: ReadonlySet<string> = new Set(['on', 'when', 'upon', 'after', 'during', 'for']);
// Trailing modifier connectors introducing secondary/embellishment features ("<main thing> with/featuring/plus/having <extra>").
const MODIFIER_CONJ: ReadonlySet<string> = new Set(['with', 'featuring', 'plus', 'having']);
const SPATIAL_NON_OCC_PREPS: ReadonlySet<string> = new Set('under over above below around behind near beside beneath underneath across inside outside from into onto through between against where'.split(' '));
const NON_OCCASION_PREPS: ReadonlySet<string> = new Set([...SPATIAL_NON_OCC_PREPS, ...MODIFIER_CONJ]);
const SPATIAL_SURFACE_WORDS: ReadonlySet<string> = new Set('ground floor screen surface water ice wall ceiling air sky roof table desk'.split(' '));
const SPATIAL_OBJECT_ENDINGS: ReadonlySet<string> = new Set('sword blade weapon staff bow axe spear shield armor armour helmet button icon card tile slot tower wall door gate chest floor ground surface water ice character hero player enemy boss unit building tree rock stone plant crop flower pot anvil forge bridge boat ship'.split(' '));
const TRIGGER_CONJ_WORDS: ReadonlySet<string> = new Set(['and']);
const PURE_SUFFIX_TRIGGERS: ReadonlySet<string> = new Set('build built upgrade upgraded death defeat defeated unlock unlocked spawn spawned'.split(' '));
const NARRATIVE_CLAUSE_RE = /\b(?:the|a|an)\s+[a-z]+\s+[a-z]{3,}s\b.*\band\b.*\b[a-z]{3,}s\b|\bis\s+an?\b|\band\s+(?:reappears|disappears|spreads|fades|vanishes)\b/i;

function isStrongVisWord(w: string): boolean {
  if (w === 'leaves' || w === 'leaf') return true;
  if (w === 'leave') return false; // verb "leave", not noun "leaves"
  const st = stem(w);
  return STRONG_VISIBLE_HEADS.has(w) || STRONG_VISIBLE_HEADS.has(st);
}
function isContextVisWord(w: string): boolean {
  const st = stem(w);
  return CONTEXT_VISIBLE_HEADS.has(w) || CONTEXT_VISIBLE_HEADS.has(st);
}
function isVisModWord(w: string): boolean {
  if (w === 'leaves' || w === 'leaf') return true;
  if (w === 'leave') return false;
  const st = stem(w);
  return VISIBLE_MODIFIERS.has(w) || VISIBLE_MODIFIERS.has(st) || Object.hasOwn(COLOR_WORDS, w) || manner(w) || Object.hasOwn(ELEMENT_ALIASES, w);
}
function isOccasionObjWord(w: string): boolean {
  const st = stem(w);
  return OCCASION_ACTORS_OBJECTS.has(w) || OCCASION_ACTORS_OBJECTS.has(st);
}
function isDirectOccTrigger(w: string, allowThirdPersonS = false): boolean {
  if (OCCASION_TRIGGERS.has(w)) return true;
  // Avoid treating finite 3rd-person narrative verbs ("lightning triggers expanding dust ring", "water cannon hits flame spray")
  // as unmarked occasion prefixes; allow them inside explicit temporal clauses ("when enemy dies", "when tool breaks").
  if (allowThirdPersonS) return OCCASION_TRIGGERS.has(stem(w));
  return false;
}
function isContextualOccTrigger(tokens: readonly string[], idx: number): boolean {
  const w = tokens[idx]!, st = stem(w), prev = idx > 0 ? tokens[idx - 1]! : '', next = idx + 1 < tokens.length ? tokens[idx + 1]! : '';
  if (w === 'up' && (prev === 'level' || prev === 'rank' || prev === 'power')) return true;
  if (st === 'drop' && (prev === 'loot' || prev === 'item' || prev === 'coin' || prev === 'boss' || prev === 'enemy' || prev === 'supply' || prev === 'air')) return true;
  if (st === 'break' || w === 'broken' || w === 'breaking') {
    if (idx > 0 && (prev === 'shield' || prev === 'guard' || prev === 'armor' || prev === 'armour' || prev === 'barrier' || prev === 'mirror' || prev === 'wall' || prev === 'gate' || prev === 'door' || prev === 'crate' || prev === 'barrel' || prev === 'pot' || prev === 'lock' || prev === 'tool' || prev === 'weapon')) return true;
  }
  if (st === 'open' || w === 'opened' || w === 'opening') {
    if (idx > 0 && (prev === 'chest' || prev === 'door' || prev === 'gate' || prev === 'wall' || prev === 'portal' || prev === 'crate' || prev === 'box' || prev === 'vault' || prev === 'hatch')) return true;
  }
  if (st === 'spring' && (prev === 'trap' || prev === 'spike' || prev === 'snare' || prev === 'plate' || prev === 'lock')) return true;
  if (st === 'bloom' && (prev === 'tree' || prev === 'flower' || prev === 'crop' || prev === 'plant' || prev === 'vine' || prev === 'bush')) return true;
  if (st === 'fade' && (prev === 'spirit' || prev === 'ghost' || prev === 'phantom' || prev === 'enemy' || prev === 'boss' || prev === 'minion' || prev === 'ally' || prev === 'hero' || prev === 'vampire')) return true;
  if (st === 'cut' && (prev === 'sawmill' || prev === 'wood' || prev === 'tree' || prev === 'gem' || prev === 'sword' || prev === 'blade')) return true;
  if (st === 'start' && (prev === 'dash' || prev === 'wave' || prev === 'level' || prev === 'round' || prev === 'battle' || prev === 'match' || prev === 'race' || prev === 'sprint' || prev === 'stage')) return true;
  if (st === 'mine' && (prev === 'crystal' || prev === 'ore' || prev === 'gold' || prev === 'gem' || prev === 'rock' || prev === 'stone' || next === 'ore' || next === 'crystal' || next === 'gem' || next === 'gold' || next === 'rock' || next === 'stone')) return true;
  if (st === 'roll' && (prev === 'dodge' || prev === 'tumble' || prev === 'dice')) return true;
  if (st === 'slide' && (prev === 'wall' || prev === 'ground' || prev === 'dash' || prev === 'power')) return true;
  if (st === 'dive' && (prev === 'water' || prev === 'dodge' || prev === 'sky' || prev === 'air' || prev === 'bomb')) return true;
  if (st === 'ring' && (prev === 'bell' || prev === 'alarm' || prev === 'gong')) return true;
  if (st === 'light' && (prev === 'lantern' || prev === 'torch' || prev === 'candle' || prev === 'beacon' || prev === 'lamp' || prev === 'campfire' || prev === 'brazier')) return true;
  if (st === 'pop' && (prev === 'decoy' || prev === 'balloon' || prev === 'trap')) return true;
  if (st === 'explosion' && idx > 0 && isOccasionObjWord(prev) && !Object.hasOwn(ELEMENT_ALIASES, prev) && prev !== 'fire' && prev !== 'energy' && prev !== 'plasma' && prev !== 'magic') return true;
  if (st === 'shatter' && idx > 0 && (prev === 'armor' || prev === 'armour' || prev === 'shield' || prev === 'barrier' || prev === 'mirror' || prev === 'wall' || prev === 'gate' || prev === 'door' || prev === 'statue')) return true;
  if (st === 'burst' && idx > 0 && (prev === 'sprint' || prev === 'dash' || prev === 'speed')) return true;
  if (w === 'water' && (next === 'garden' || next === 'crop' || next === 'crops' || next === 'plant' || next === 'plants' || next === 'farm' || next === 'flower' || next === 'flowers')) return true;
  return false;
}

function isValidVisibleSlice(slice: readonly string[], kindStems?: ReadonlySet<string>, allowSingleGeneric = false): boolean {
  // Never start a visible slice on a preposition/conjunction like "with" or "and".
  if (!slice.length || slice[0] === 'with' || slice[0] === 'and' || NON_OCCASION_PREPS.has(slice[0]!)) return false;
  const content = slice.filter((w) => !STOP_WORDS.has(w) && !TRIGGER_CONJ_WORDS.has(w) && !MODIFIER_CONJ.has(w) && !QUERY_LOOK_WORDS.has(w));
  if (!content.length) return false;
  const nonManner = content.filter((w) => !manner(w));
  if (!nonManner.length) return false;
  if (nonManner.length === 1 && !allowSingleGeneric && !STANDALONE_VISIBLE_TAIL.has(nonManner[0]!)) return false;
  let hasStrong = false, hasContextHead = false, hasVisMod = false;
  for (const w of content) {
    const st = stem(w);
    const strong = isStrongVisWord(w) || Boolean(kindStems?.has(st));
    const ctx = isContextVisWord(w);
    const mod = isVisModWord(w);
    if (!strong && !ctx && !mod) return false;
    if (strong) hasStrong = true;
    if (ctx) hasContextHead = true;
    if (mod && !strong) hasVisMod = true;
  }
  if (hasStrong) return true;
  if (nonManner.length >= 2 && hasContextHead && (hasVisMod || nonManner.filter(isContextVisWord).length >= 2)) {
    return true;
  }
  return false;
}

function isKnownOccasionPrefixWord(tokens: readonly string[], idx: number, allowThirdPersonS = false): boolean {
  const w = tokens[idx]!;
  if (STOP_WORDS.has(w) || QUERY_LOOK_WORDS.has(w)) return true;
  if (isDirectOccTrigger(w, allowThirdPersonS) || isContextualOccTrigger(tokens, idx) || isOccasionObjWord(w)) return true;
  const st = stem(w);
  return OCCASION_PREFIX_MODS.has(w) || OCCASION_PREFIX_MODS.has(st);
}

function isValidOccasionPrefix(tokens: readonly string[], end: number): boolean {
  if (end <= 0) return false;
  const rawPrefix = tokens.slice(0, end);
  // Every word in the prefix must belong to the occasion/context vocabulary (never silently discard unknown OOV concepts!).
  for (let i = 0; i < end; i++) {
    if (!isKnownOccasionPrefixWord(tokens, i)) return false;
  }
  const prefix = rawPrefix.filter((w) => !STOP_WORDS.has(w) && !QUERY_LOOK_WORDS.has(w));
  if (!prefix.length) return false;
  if (prefix.length === 1) {
    return PURE_SINGLE_OCCASION_TRIGGERS.has(prefix[0]!) || PURE_SINGLE_OCCASION_TRIGGERS.has(stem(prefix[0]!));
  }
  const last = prefix.at(-1)!, lastIdx = end - 1;
  // Never let an occasion prefix absorb a natural weather/element compound like "fire explosion" or "lightning strike".
  if (last === 'strike' && (prefix[0] === 'lightning' || prefix[0] === 'meteor' || prefix[0] === 'orbital' || prefix[0] === 'air')) return false;
  // Case 1: prefix ends directly on a gameplay trigger (e.g. "tower build", "enemy death", "shield break", "frost spell cast", "level up", "bell ring", "mech explosion").
  if (isDirectOccTrigger(last) || isContextualOccTrigger(tokens, lastIdx)) {
    return true;
  }
  // Case 2: verb + occasion-object (e.g. "build tower", "chop tree", "mine ore", "harvest crop", "plant seed", "water garden", "revive hero", "reload gun").
  if (isOccasionObjWord(last)) {
    for (let i = 0; i < end - 1; i++) {
      if (isDirectOccTrigger(tokens[i]!) || isContextualOccTrigger(tokens, i)) return true;
    }
  }
  return false;
}

function isValidOccasionSuffix(tokens: readonly string[], start: number): boolean {
  // Restrict unmarked reversed "<visible> <occasion>" strictly to compact 2-word pure lifecycle suffixes
  // ("dust puff tower build", "smoke puff enemy death"), never absorbing descriptive clauses like "wall collapsing" or "wave of lantern light".
  if (start > 0 && (NON_OCCASION_PREPS.has(tokens[start - 1]!) || tokens[start - 1] === 'of')) return false;
  const suffix = tokens.slice(start).filter((w) => !STOP_WORDS.has(w) && !QUERY_LOOK_WORDS.has(w));
  if (suffix.length !== 2) return false;
  if (suffix.some((w) => isStrongVisWord(w) || w.endsWith('ing'))) return false;
  const [a, b] = suffix as [string, string];
  return (isOccasionObjWord(a) && (PURE_SUFFIX_TRIGGERS.has(b) || (a === 'level' && b === 'up')))
    || (PURE_SUFFIX_TRIGGERS.has(a) && isOccasionObjWord(b));
}

/**
 * Shared visible-first query role classifier: separates query words into
 *   - `visible`:  what you SEE (particles, vapours, sparks, lights, debris, splashes, colours/materials)
 *   - `look`:     art style / aesthetic look words
 *   - `occasion`: WHEN it happens or WHO/WHAT triggered it (tower build, enemy death, level up, shield break, ...)
 * Only activates `hasVisibleAndOccasion` when BOTH an occasion AND a visible phenomenon are present.
 * Pure occasion queries ("enemy death", "level up", "coin pickup") and pure visual queries ("dust puff") stay intact.
 */
export function classifyQueryRoles(
  input: string | readonly string[],
  themes: readonly string[] = [],
  kindStems?: ReadonlySet<string>,
): QueryRoleClassification {
  const rawStr = typeof input === 'string' ? input : input.join(' ');
  const raw = typeof input === 'string' ? words(input) : [...input];
  const themeSet = new Set(themes);
  const isLook = (w: string) => QUERY_LOOK_WORDS.has(w) || themeSet.has(own(THEME_ALIASES, w) ?? w);
  const defaultResult = (): QueryRoleClassification => {
    const terms: QueryRoleClassification['terms'] = [];
    const visible: string[] = [], look: string[] = [];
    for (const w of raw) {
      if (STOP_WORDS.has(w) || FUNCTION_WORDS.has(w)) continue;
      const role: QueryTermRole = isLook(w) ? 'look' : 'visible';
      terms.push({ word: w, stem: stem(w), role });
      (role === 'look' ? look : visible).push(w);
    }
    return { hasVisibleAndOccasion: false, terms, visible, look, occasion: [], visibleQuery: visible.join(' ') };
  };

  if (raw.length < 2 || HAS_CJK.test(rawStr) || /^[a-z0-9-]+\.[a-z0-9-]+$/i.test(rawStr.trim())) return defaultResult();
  if (NARRATIVE_CLAUSE_RE.test(rawStr)) return defaultResult();

  let visSlice: string[] | null = null;
  let occSlice: string[] | null = null;

  // 1. Prepositional temporal occasion clause: "<visible> on/when/upon/after/during/for <occasion>"
  for (let p = 1; p < raw.length - 1; p++) {
    const prep = raw[p]!;
    if (!OCCASION_PREPS.has(prep)) continue;
    const left = raw.slice(0, p);
    const right = raw.slice(p + 1);
    const rightContent = right.filter((w) => !STOP_WORDS.has(w) && !FUNCTION_WORDS.has(w) && !isLook(w));
    if (!rightContent.length) continue;
    if (prep === 'on') {
      if (rightContent.every((w) => SPATIAL_SURFACE_WORDS.has(w) || SPATIAL_SURFACE_WORDS.has(stem(w)))) continue;
      // Spatial "sparkles on enchanted sword" / "glow on upgrade button" ends on a physical/UI object, not a trigger event!
      const lastRight = rightContent.at(-1)!;
      if (SPATIAL_OBJECT_ENDINGS.has(lastRight) || SPATIAL_OBJECT_ENDINGS.has(stem(lastRight))) continue;
    }
    const allowThirdPerson = prep === 'when' || prep === 'upon' || prep === 'after';
    const rightAllKnownOcc = rightContent.every((_, idx) => isKnownOccasionPrefixWord(rightContent, idx, allowThirdPerson));
    const rightHasTrig = rightContent.some((w, idx) => isDirectOccTrigger(w, allowThirdPerson) || isContextualOccTrigger(rightContent, idx));
    const allowSingle = allowThirdPerson;
    if (rightAllKnownOcc && rightHasTrig && isValidVisibleSlice(left, kindStems, allowSingle)) {
      visSlice = left;
      occSlice = right;
      break;
    }
  }

  // 2. Leading preposition ("on tower build dust puff", "when enemy dies smoke puff") -> strip leading prep for prefix split
  const body = !visSlice && OCCASION_PREPS.has(raw[0]!) && raw.length >= 4 ? raw.slice(1) : raw;

  // 3. Unmarked "<occasion prefix> <visible suffix>" (skip if a spatial/descriptive preposition splits the query;
  // trailing modifier connectors like "with"/"featuring"/"plus"/"having" inside the visible suffix are allowed).
  const hasSpatialPrep = body.some((w) => SPATIAL_NON_OCC_PREPS.has(w) || w === 'of');
  if (!visSlice && !hasSpatialPrep && body.length >= 2) {
    let bestK = -1;
    for (let k = 1; k < body.length; k++) {
      if (body.slice(0, k).some((w) => MODIFIER_CONJ.has(w))) break;
      const tailSlice = body.slice(k);
      const modIdxInTail = tailSlice.findIndex((w) => MODIFIER_CONJ.has(w));
      const visHeadCheck = modIdxInTail > 0 ? tailSlice.slice(0, modIdxInTail) : tailSlice;
      if (isValidOccasionPrefix(body, k) && isValidVisibleSlice(visHeadCheck, kindStems, false)) {
        bestK = k;
      }
    }
    if (bestK > 0) {
      occSlice = body.slice(0, bestK);
      visSlice = body.slice(bestK);
    }
  }

  // 4. Reversed unmarked "<visible prefix> <occasion suffix>" (e.g. "dust puff tower build", "smoke puff enemy death")
  // Never run when any preposition is present (Step 1 already handled temporal prepositions, and spatial prepositions like "on sword" / "of lantern light" must stay whole).
  if (!visSlice && !raw.some((w) => NON_OCCASION_PREPS.has(w) || OCCASION_PREPS.has(w) || w === 'of') && raw.length >= 3) {
    for (let k = 1; k <= raw.length - 2; k++) {
      if (isValidVisibleSlice(raw.slice(0, k), kindStems, false) && isValidOccasionSuffix(raw, k)) {
        visSlice = raw.slice(0, k);
        occSlice = raw.slice(k);
        break;
      }
    }
  }

  if (!visSlice || !occSlice) return defaultResult();

  const visible: string[] = [], look: string[] = [], occasion: string[] = [];
  const terms: QueryRoleClassification['terms'] = [];
  for (const w of occSlice) {
    if (STOP_WORDS.has(w) || FUNCTION_WORDS.has(w)) continue;
    const role: QueryTermRole = isLook(w) ? 'look' : 'occasion';
    terms.push({ word: w, stem: stem(w), role });
    (role === 'look' ? look : occasion).push(w);
  }
  for (const w of visSlice) {
    if (STOP_WORDS.has(w) || FUNCTION_WORDS.has(w) || MODIFIER_CONJ.has(w)) continue;
    const role: QueryTermRole = isLook(w) ? 'look' : 'visible';
    terms.push({ word: w, stem: stem(w), role });
    (role === 'look' ? look : visible).push(w);
  }
  if (!visible.length || !occasion.length) return defaultResult();
  return { hasVisibleAndOccasion: true, terms, visible, visibleRaw: visSlice, look, occasion, visibleQuery: visible.join(' ') };
}

// ---------------------------------------------------------------- aesthetic look families & style-clash penalty

const LOOK_FAMILY_KEYWORDS: Readonly<Record<LookFamily, ReadonlySet<string>>> = {
  medieval_fantasy: new Set('medieval storybook fantasy fairytale feudal knightly rustic parchment painted handpainted illustrated pastoral woodland tavern castle kingdom watercolor watercolour'.split(' ')),
  cozy_cartoon: new Set('cozy cosy cartoon cartoony toon kawaii cute whimsical cheerful wholesome kids playful candy bubbly celshaded comic farming'.split(' ')),
  dark_gothic: new Set('gothic grim grimdark horror souls soulslike eldritch macabre bleak creepy haunted noir gritty occult vampire'.split(' ')),
  scifi_neon: new Set('scifi cyber cyberpunk neon synthwave vaporwave futuristic hologram holographic tron mecha outrun tech digital'.split(' ')),
  pixel_retro: new Set('pixel pixelated pixelart retro 8bit 16bit gameboy voxel lofi chiptune'.split(' ')),
  anime_bright: new Set('anime manga jrpg shonen'.split(' ')),
  ink_brush: new Set('ink sumi sumie brush brushwork calligraphy woodcut inkwash ukiyo'.split(' ')),
};

const CLASH_SCIFI_TECH = new Set('tech hologram holographic cyber cyberpunk scifi neon glitch circuit circuitry digital laser hud scanline wireframe matrix synthwave vaporwave tron keycard terminal crt lcd binary telemetry radar drone mech robot cyborg spaceship starship arcade vhs cctv modem microchip'.split(' '));
const CLASH_SCIFI_TECH_COZY = new Set('tech hologram holographic cyber cyberpunk glitch circuit digital matrix wireframe scanline crt keycard terminal binary'.split(' '));
const CLASH_GORE_HORROR = new Set('gore gory blood bloody skull skulls horror demonic demon hellish eldritch macabre corpse viscera grimdark necrotic gruesome brutal'.split(' '));
const CLASH_GORE_GRITTY = new Set('gore gory horror skull skulls gritty realism realistic photoreal photorealistic rustic corpse viscera macabre bleak grimdark'.split(' '));
const CLASH_FESTIVE_COZY = new Set('confetti rainbow candy pastel kawaii cute cheerful party balloon balloons unicorn birthday pinata bubblegum cupcake lollipop cartoon toon'.split(' '));
const CLASH_PAINTERLY_PHOTO = new Set('watercolor watercolour oil photoreal photorealistic sumi sumie calligraphy brushstroke gouache impasto fresco charcoal etching woodcut photographic'.split(' '));
const CLASH_MEDIEVAL_RUSTIC = new Set('medieval parchment woodcut rustic hay haystack storybook fairytale feudal quill thatch barn plough wagon tavern peasant cottage pastoral farmhouse windmill cauldron heraldic catapult trebuchet'.split(' '));
const CLASH_PIXEL_DIGITAL = new Set('pixel pixelated pixelart 8bit 16bit voxel lowpoly'.split(' '));

function normalizeStyleText(text: string): string[] {
  const s = String(text ?? '').toLowerCase()
    .replace(/\bsci[- ]?fi\b/g, 'scifi')
    .replace(/\bcel[- ]?(?:shaded|shading)\b/g, 'celshaded')
    .replace(/\b(8|16)[- ]?bit\b/g, '$1bit')
    .replace(/\blo[- ]?fi\b/g, 'lofi')
    .replace(/\blow[- ]?poly\b/g, 'lowpoly')
    .replace(/\bhand[- ]?(painted|drawn)\b/g, 'hand$1')
    .replace(/\bsumi[- ]?e\b/g, 'sumie')
    .replace(/\bink[- ]?brush\b/g, 'ink brush')
    .replace(/\boil[- ]?paint(?:ing|ed)?\b/g, 'oil')
    .replace(/\bpixel[- ]?art\b/g, 'pixelart');
  return words(s);
}

/** Parse a game's `look` string (e.g. "medieval storybook", "dark gothic") into aesthetic families. */
export function parseLookFamilies(lookText?: string): Set<LookFamily> {
  const fams = new Set<LookFamily>();
  if (!lookText || typeof lookText !== 'string') return fams;
  const ws = normalizeStyleText(lookText);
  const wSet = new Set(ws);
  for (const [fam, vocab] of Object.entries(LOOK_FAMILY_KEYWORDS) as [LookFamily, ReadonlySet<string>][]) {
    if (ws.some((w) => vocab.has(w))) fams.add(fam);
  }
  // "dark" paired without sci-fi/cozy/anime indicates dark gothic tone; "cel" + "bright" indicates anime bright.
  if (wSet.has('dark') && !fams.has('scifi_neon') && !fams.has('cozy_cartoon') && !fams.has('anime_bright')) {
    if (fams.has('dark_gothic') || !fams.size) fams.add('dark_gothic');
  }
  if (wSet.has('cel') && wSet.has('bright')) fams.add('anime_bright');
  return fams;
}

/** Collect aesthetic markers that clash with the requested `look`, exempting anything explicitly asked for in `query`. */
export function forbiddenClashMarkers(lookText?: string, queryText = ''): Set<string> {
  const fams = parseLookFamilies(lookText);
  if (!fams.size) return new Set();
  const forbidden = new Set<string>();
  const addAll = (s: ReadonlySet<string>) => { for (const x of s) forbidden.add(x); };
  if (fams.has('medieval_fantasy') && !fams.has('scifi_neon')) addAll(CLASH_SCIFI_TECH);
  if (fams.has('cozy_cartoon')) {
    if (!fams.has('scifi_neon')) addAll(CLASH_SCIFI_TECH_COZY);
    if (!fams.has('dark_gothic')) addAll(CLASH_GORE_HORROR);
  }
  if (fams.has('dark_gothic')) {
    if (!fams.has('scifi_neon')) addAll(CLASH_SCIFI_TECH);
    if (!fams.has('cozy_cartoon')) addAll(CLASH_FESTIVE_COZY);
  }
  if (fams.has('scifi_neon') && !fams.has('medieval_fantasy')) addAll(CLASH_MEDIEVAL_RUSTIC);
  if (fams.has('pixel_retro') && !fams.has('ink_brush') && !fams.has('medieval_fantasy')) addAll(CLASH_PAINTERLY_PHOTO);
  if (fams.has('anime_bright') && !fams.has('dark_gothic')) addAll(CLASH_GORE_GRITTY);
  if (fams.has('ink_brush')) {
    if (!fams.has('scifi_neon')) addAll(CLASH_SCIFI_TECH);
    if (!fams.has('pixel_retro')) addAll(CLASH_PIXEL_DIGITAL);
  }
  // Never forbid any marker or stem that the user's own query explicitly requested!
  if (queryText) {
    const qNorm = normalizeStyleText(queryText);
    const qSet = new Set<string>();
    for (const w of qNorm) {
      qSet.add(w);
      qSet.add(stem(w));
      for (const s of own(SYNONYMS, w) ?? own(SYNONYMS, stem(w)) ?? []) { qSet.add(s); qSet.add(stem(s)); }
    }
    for (const m of [...forbidden]) {
      if (qSet.has(m) || qSet.has(stem(m))) forbidden.delete(m);
    }
    if (qSet.has('hologram') || qSet.has('cyber') || qSet.has('scifi') || qSet.has('neon') || qSet.has('tech') || qSet.has('laser') || qSet.has('glitch') || qSet.has('circuit') || qSet.has('digital')) {
      for (const x of CLASH_SCIFI_TECH) forbidden.delete(x);
    }
    if (qSet.has('blood') || qSet.has('bleed') || qSet.has('skull') || qSet.has('gore') || qSet.has('horror') || qSet.has('demon')) {
      for (const x of CLASH_GORE_HORROR) forbidden.delete(x);
    }
    if (qSet.has('confetti') || qSet.has('rainbow') || qSet.has('candy') || qSet.has('pastel')) {
      for (const x of CLASH_FESTIVE_COZY) forbidden.delete(x);
    }
    if (qSet.has('mud') || qSet.has('rustic')) forbidden.delete('rustic');
  }
  return forbidden;
}

/**
 * Measure style-clash severity (0 = compatible, 1.0 = direct category/slug/title clash, 0.6 = secondary text clash)
 * between an effect candidate and the game's `look`, respecting explicit requests in `query`.
 */
export function effectStyleClash(
  cand: { id: string; title?: string; category?: string; text?: string },
  lookText?: string,
  queryText = '',
  precomputedForbidden?: ReadonlySet<string>,
): number {
  const forbidden = precomputedForbidden ?? forbiddenClashMarkers(lookText, queryText);
  if (!forbidden.size) return 0;
  const dot = cand.id.indexOf('.');
  const cat = (cand.category ?? (dot >= 0 ? cand.id.slice(0, dot) : '')).toLowerCase();
  if (cat && (forbidden.has(cat) || forbidden.has(stem(cat)))) return 1.0;
  const slug = dot >= 0 ? cand.id.slice(dot + 1) : cand.id;
  const primary = normalizeStyleText(`${slug.replace(/-/g, ' ')} ${cand.title ?? ''}`);
  for (const w of primary) {
    if (forbidden.has(w) || forbidden.has(stem(w))) return 1.0;
  }
  if (cand.text) {
    const secondary = normalizeStyleText(cand.text);
    for (const w of secondary) {
      if (forbidden.has(w) || forbidden.has(stem(w))) return 0.6;
    }
  }
  return 0;
}

interface Alt { key: string; factor: number; value?: number; group: 'a' | 'b' | 's'; prefix?: boolean }
/** A query read once: its subject words, how each can score, and the words that ask for a style. */
export interface Plan {
  phrase: string; ns?: string; translated?: boolean; gloss?: boolean; core?: string; all: string[];
  tokens: { token: string; alts: Alt[]; optional?: boolean; alternatives?: string[]; queryRole?: QueryTermRole }[];
  excluded?: string[]; phrases?: string[]; subPhrases?: string[];
  sources?: { word: string; index: number }[];
  events?: { events: string[]; said: string[] };
  occasionEvents?: { events: string[]; said: string[] };
  roles?: QueryRoleClassification;
  visibleCore?: string;
  /** Main noun phrase words before a trailing modifier connector (`with`, `featuring`, `plus`, `having`). */
  modMain?: string[];
  /** Secondary embellishment words after a trailing modifier connector (refine / break ties only). */
  modExtra?: string[];
  /** Cleaned main phrase text for exact/stage-1 probing when a modifier split is active. */
  mainCore?: string;
  context?: string[];
}

// A comma alone often lists colours or parts. Only cut at an explicit hand-off, never at bare
// "into" or "and". Adjacent hand-offs ("on impact, then ...") describe the same boundary.
const STAGE = new RegExp([
  /-+>|=>|→|;/,
  /\b(?:(?:and\s+)?then|and\s+(?:finally|lastly)|after\s+that|followed\s+by|(?:ending|finishing)\s+(?:in|with))\b/,
  /\bon\s+(?:impact|hit)\b|\bwhen\s+it\s+(?:hits|lands)\b/,
  /\bleaving\s+behind\b|\b(?:and\s+leaves?|(?:that|which)\s+leaves)(?:\s+behind)?(?=\s+(?:an?|the)\b)/,
  /\b(?:that|which)\s+(?:(?:splits|bursts|explodes|shatters)\s+into|makes|creates|spawns|triggers|releases|kicks\s+up)\b/,
  /\bbefore(?:\s+(?:releasing|firing|launching|casting|triggering))?(?=\s+an?\s+(?!(?:second|moment|minute|hour|beat|pause|delay|while)\b))/,
  /\bto\s+reveal(?=\s+an?\s)/,
  /\band\s+(?:on|upon)\s+hitting(?:\s+[\w'-]+){1,3}?(?=[,:]|\s+an?\b)/,
  /\bon\s+(?:death|landing|contact|expiry|destruction),?\s+leaving(?=\s+(?:an?|the)\b)/,
].map((cue) => cue.source).join('|'), 'gi');

// These can describe a single motion. Only use them *inside* an established sequence.
const EXTRA_STAGE = /,?\s+(?:leaving(?=\s+(?:an?|the)\b)|and(?=\s+(?:landing|takeoff|arrival|departure)\s+\w))\s+/i;
const hasStageSubject = (part: string): boolean => words(part).some((w) => !STOP_WORDS.has(w));
const stageModifier = (w: string): boolean => Object.hasOwn(COLOR_WORDS, w) || manner(w) || /^(?:bright|dark|dim|pale)$/.test(w);

// Two modifiers can share a subject: "a red then blue glow", "pulses red then blue again".
function sharedStageSubject(before: string, right: string): boolean {
  const left = words(before).filter((w) => !STOP_WORDS.has(w));
  const next = words(right.replace(/\s+again$/i, '')).filter((w) => !STOP_WORDS.has(w));
  return (left.length > 0 && left.every(stageModifier)) || (next.length > 0 && next.every(stageModifier));
}

/** Explicit English stages, in order. Search additionally checks the selected query language. */
export function splitQuery(query: string): string[] {
  let text = query.trim();
  const whole = [text];
  if (/[^\x00-\x7f\s→’“”–—]/u.test(text)) return whole;
  // Move a final cue next to its verb without changing the subject's spelling or case.
  text = text.replace(/\bleaving\s+((?:an?|the)(?:\s+[\w'-]+){1,6})\s+behind$/i, 'leaving behind $1')
    .replace(/\band\s+((?:an?|the)(?:\s+[\w'-]+){1,6})\s+afterwards?$/i, 'and finally $1');
  const clauses: string[] = [];
  let start = 0;
  for (const match of text.matchAll(STAGE)) {
    const before = text.slice(start, match.index).trim();
    const end = match.index + match[0].length;
    // A bare "then" can just describe a change of state, not a new subject. Be conservative
    // about continuations of a participle and short, verb-like tails. A comma makes it explicit.
    if (/^then$/i.test(match[0]) && !before.endsWith(',')) {
      const right = text.slice(end, end + 100).trim().split(/[,;]|\bthen\b/i, 1)[0]!.trim();
      // Verb inflection or paired changes of light/motion are weak evidence for another effect.
      if (/^(?:resume\b|darkness$|(?:fade|dim|flicker|flatten|stop|return|scatter|recede|reappear|darken|brighten|disappear)s?$)/i.test(right)) continue;
      if (sharedStageSubject(before, right)) continue;
      if (/\s\w+s$/i.test(before) && /^\w+s(?:\s+\w+)?$/i.test(right)) continue;
      if (/^(?:\w+ing|dark|bright|dim|light)\s/i.test(before) && /^(?:bright|dark|dim|light|flash)\b/i.test(right)) continue;
      if (/\s\w+ing\b/i.test(before) && /^(?!lightning\b)\w+ing\b/i.test(right)) continue;
    }
    if (/^(?:on\s+(?:impact|hit)|when)\b/i.test(match[0])) {
      const after = text.slice(end);
      // "On impact resistant glass" uses a modifier, not a trigger.
      if (/^(?:-\w|\s+(?:with|against|from|of|by|in|at|to|the|for|resistant|proof|absorbing|sensitive|activated|testing)\b)/i.test(after)) continue;
      // A postposed trigger can time a second subject ("and a ring when it lands").
      // Require a timing cue on the left or another stage after it, not just "with a tail on impact".
      if (/\b(?:at|on)\s+\w+\s+and\b/i.test(before) || /^,?\s+and\s+(?:finally|lastly|then)\b/i.test(after)) {
        const timed = before.split(/\s+(?:and|with)\s+(?=(?:an?|the)(?:\s+[\w'-]+){1,6}$)/i);
        if (timed.length === 2 && timed.every(hasStageSubject)) {
          clauses.push(...timed);
          start = end;
          continue;
        }
      }
    }
    if (before) clauses.push(before);
    start = end;
  }
  if (!start) return whole;
  clauses.push(text.slice(start));
  const parts = clauses.map((part) => part.trim().replace(/^[,:\s]+|[,:\s]+$/g, '')
    .replace(/^(?:and\s+)?(?:it\s+)?(?:(?:splits|bursts|explodes)\s+into|leaves(?:\s+behind)?)\s+/i, ''))
    .filter(hasStageSubject);
  if (parts.length < 2) return whole;
  return parts.flatMap((part) => {
    const extra = part.split(EXTRA_STAGE);
    return extra.every(hasStageSubject) ? extra : [part];
  });
}

const FUNCTION_WORDS = new Set(('at to in into onto from over under up down out off through by as across around along between above below behind front near toward towards it its itself that this these those them their they he she his her him you your we our me my then where when while if before after during until once upon which who is are was were be being been has have had does do can will would should some few about just only each every all any or but also there here').split(' '));
const ACTOR_SCENE = new Set('player hero heroes mage wizard knight enemy monster boss zombie character ally caster opponent npc unit units entity actor creature foe mob minion fighter avatar teammate'.split(' '));
const PLACE_SCENE = new Set('arena room level scene world battlefield path floor ground screen sky target'.split(' '));
const SCENE_WORDS = new Set([...ACTOR_SCENE, ...PLACE_SCENE]);
const SPATIAL_PREP = new Set('around over under above below behind near beside beneath underneath across inside outside against during at'.split(' '));
const CLAUSE_SPLIT_PREP = new Set([...SPATIAL_PREP, 'from', 'off', 'onto', 'into', 'through', ...MODIFIER_CONJ, 'on']);
const NP_END_PREP = new Set([...CLAUSE_SPLIT_PREP, 'for', 'in', 'of', 'by', 'to', 'toward', 'towards', 'between', 'after', 'before', 'while', 'when', 'as', 'until', 'upon', 'that', 'which']);
const STYLE_PREP = new Set('to from into in'.split(' '));
const COUNT = /^(?:\d+(?:ms|s|sec|min)?|one|two|three|four|five|six|seven|eight|nine|ten|several|couple|seconds?|secs?|milliseconds?|ms|minutes?|times)$/;
const UK_NORM: Readonly<Record<string, string>> = { tyre: 'tire', tire: 'tyre', vapour: 'vapor', vapor: 'vapour', armour: 'armor', armor: 'armour', colour: 'color', color: 'colour', centre: 'center', grey: 'gray' };
const NON_PARTICIPLE_ING = new Set('lightning ring spring string wing king thing sing sting swing bling fling cling sling wring'.split(' '));

function forms(word: string): string[] {
  const base = stem(word), out = [base], alt = own(UK_NORM, base);
  if (alt) out.push(alt);
  if (/^[a-z]{3,}(?:ing|ed)$/.test(base)) { const r = base.replace(/(?:ing|ed)$/, ''); out.push(r, /(.)\1$/.test(r) ? r.slice(0, -1) : r + 'e'); }
  else if (/^[a-z]{4,}y$/.test(base) && !/(?:ey|ay|oy|uy|ly)$/.test(base)) { const r = base.slice(0, -1); out.push(r, /(.)\1$/.test(r) ? r.slice(0, -1) : r + 'e'); }
  return [...new Set(out)];
}

const scene = (w: string) => SCENE_WORDS.has(w) || SCENE_WORDS.has(stem(w));
const framing = (w: string) => FUNCTION_WORDS.has(w) || scene(w) || COUNT.test(w);

const isContent = (w: string) => !STOP_WORDS.has(w) && !FUNCTION_WORDS.has(w) && !manner(w) && !Object.hasOwn(COLOR_WORDS, w);
function spatialTail(all: readonly string[]): Set<string> {
  const span = new Set<string>();
  for (let i = 0, seen = 0; i < all.length; i++) {
    const w = all[i]!;
    if (SPATIAL_PREP.has(w) && (seen >= 2 || (seen >= 1 && all.slice(i + 1).length > 0 && all.slice(i + 1).every((u) => STOP_WORDS.has(u) || scene(u))))) {
      for (let j = i; j < all.length && all[j] !== 'with'; j++) span.add(all[j]!); break;
    }
    if (isContent(w)) seen++;
  }
  return span;
}

function probePhrases(all: readonly string[], tokens: Plan['tokens'], prose: boolean): string[] {
  const phrases = new Set<string>(), slice = all.slice(0, 32), max = prose ? 48 : 24;
  const content = slice.filter((w) => !STOP_WORDS.has(w) && !FUNCTION_WORDS.has(w) && !COUNT.test(w) && (prose || !Object.hasOwn(COLOR_WORDS, w)));
  const req = new Set(tokens.flatMap((t) => (t.optional ? [] : t.alternatives ?? [t.token])));
  if (prose) for (const w of req) if (phrases.size < 16) { phrases.add(w); for (const f of forms(w)) phrases.add(f); }
  for (let i = 0; i + 1 < slice.length && phrases.size < max; i++) {
    const a = slice[i]!, b = slice[i + 1]!;
    if (!STOP_WORDS.has(a) && !STOP_WORDS.has(b) && (req.has(a) || req.has(b))) {
      phrases.add(`${a} ${b}`); phrases.add(`${stem(a)} ${stem(b)}`);
      const sa = own(SYNONYMS, a) ?? own(SYNONYMS, stem(a)), sb = own(SYNONYMS, b) ?? own(SYNONYMS, stem(b));
      if (sa?.length === 1) phrases.add(`${stem(sa[0]!)} ${stem(b)}`);
      if (sb?.length === 1) phrases.add(`${stem(a)} ${stem(sb[0]!)}`);
    }
    if (i + 2 < slice.length && req.has(a) && !STOP_WORDS.has(slice[i + 2]!)) phrases.add(`${stem(a)} ${b} ${stem(slice[i + 2]!)}`);
  }
  for (const gap of [1, 2]) for (let i = gap; i < content.length && phrases.size < max; i++) {
    const a = content[i - gap]!, b = content[i]!;
    if (req.has(a) || req.has(b)) { phrases.add(`${stem(a)} ${stem(b)}`); if (gap === 1 || prose) phrases.add(`${stem(b)} ${stem(a)}`); }
  }
  return [...phrases].slice(0, max);
}

const alternatives = /\b(?:[a-z0-9]+,\s*)*[a-z0-9]+,?\s+or\s+(?:(?:an?|the)\s+)?[a-z0-9]+\b/gi;
const AMOUNT_WORDS = new Set('lots lot plenty more less fewer few many extra tons heaps loads much bit little slight barely minimal abundant additional higher lower stronger weaker heavier lighter thicker thinner longer shorter taller wider narrower deeper farther further faster slower'.split(' '));
const DIM_WORDS = new Set('tall long short thick thin heavy high low subtle gentle massive large enormous colossal mini miniature compact rapid swift snappy brisk'.split(' '));
const QUERY_NEG = /\b(?:no|without)\s+(?:(?:an?|the)\s+)?(?!only\b)([a-z0-9]+)(?:\s+or\s+(?:(?:an?|the)\s+)?([a-z0-9]+))?/gi;

function sentence(p: Plan): Plan {
  const excluded = [...(p.excluded ?? [])];
  const positive = p.phrase.replace(/['’]s\b/g, '').replace(/\bnot\s+(?:(?:an?|the)\s+)?(?!only\b)([a-z0-9]+)\b/gi, (_, w: string) => { excluded.push(w); return ' '; });
  if (excluded.length > (p.excluded?.length ?? 0)) {
    p.all = words(positive); p.tokens = p.tokens.filter(({ token }) => p.all.includes(token));
    p.excluded = [...new Set(excluded)].filter((w) => !p.all.includes(w));
  }
  for (const list of positive.matchAll(alternatives)) {
    const choices = words(list[0]).filter((w) => w !== 'or' && !STOP_WORDS.has(w)), group = p.tokens.filter(({ token }) => choices.includes(token));
    if (group.length < 2) continue;
    group[0]!.alts = group.flatMap((t) => t.alts); group[0]!.alternatives = choices;
    const drop = new Set(group.slice(1)); p.tokens = p.tokens.filter((t) => !drop.has(t));
  }
  const intros = new Set([...positive.matchAll(/\b([a-z]+) (casts?|raises?|creates?|summons?) (?:an?|the)\b/g)].filter((m) => SCENE_WORDS.has(m[1]!)).map((m) => m[2]!));
  const tail = spatialTail(p.all);
  for (const t of p.tokens) if (!t.alternatives && (framing(t.token) || intros.has(t.token) || tail.has(t.token) || t.token === 'plus')) {
    t.optional = true;
    if (t.queryRole === 'extra') delete t.queryRole;
  }
  if (p.tokens.every((t) => t.optional)) { const s = p.tokens.find((t) => scene(t.token)) ?? p.tokens[0]; if (s) delete s.optional; }
  for (const t of p.tokens) if (!t.optional) for (const w of t.alternatives ?? [t.token]) for (const key of forms(w).slice(1)) t.alts.push({ key, factor: 0.9, group: 's' });
  const basePhrases = probePhrases(p.roles?.hasVisibleAndOccasion ? p.roles.visible : p.all, p.tokens, true);
  p.phrases = p.modMain ? [...new Set([...basePhrases, ...probePhrases(p.modMain, p.tokens, true)])] : basePhrases;
  return p;
}

export function plan(query: string, themes: readonly string[] = []): Plan {
  const phrase = phraseOf(query), all = words(phrase);
  return queryPlan(query, themes, phrase.split(' ').length > 5 || (all.length >= 4 && spatialTail(all).size > 0));
}
function clausePlan(query: string, themes: readonly string[] = []): Plan {
  const p = plan(query, themes);
  return p.phrases === undefined && p.tokens.some(({ token }) => framing(token)) ? queryPlan(query, themes, true) : p;
}

function queryPlan(query: string, themes: readonly string[], prose: boolean): Plan {
  const phrase = phraseOf(query), cjk = [...new Set(phrase.match(CJK_RUN) ?? [])], excluded: string[] = [];
  let positivePhrase = phrase;
  if (!cjk.length) {
    const found: string[] = [], stripped = phrase.replace(QUERY_NEG, (_, a: string, b?: string) => { found.push(a); if (b) found.push(b); return ' '; });
    if (found.length && words(stripped).some((w) => !STOP_WORDS.has(w))) { positivePhrase = phraseOf(stripped); excluded.push(...found); }
  }
  const all = words(prose ? positivePhrase.replace(/['’]s\b/g, '') : positivePhrase), themeSet = new Set(themes);
  const roles = cjk.length ? undefined : classifyQueryRoles(all, themes);
  const hasOccSplit = Boolean(roles?.hasVisibleAndOccasion);
  const visWordSet = hasOccSplit ? new Set(roles!.visible) : undefined;
  const occWordSet = hasOccSplit ? new Set(roles!.occasion) : undefined;
  const lookWordSet = hasOccSplit ? new Set(roles!.look) : undefined;
  const events = cjk.length ? undefined : eventsSaid(hasOccSplit ? roles!.visible : all);
  const occasionEvents = hasOccSplit ? eventsSaid(roles!.occasion) : undefined;
  const isStyle = (w: string) => STOP_WORDS.has(w) || Object.hasOwn(COLOR_WORDS, w) || themeSet.has(own(THEME_ALIASES, w) ?? w) || (!!events && LOOK_WORDS.has(w));
  const isMod = (w: string) => (AMOUNT_WORDS.has(w) || DIM_WORDS.has(w)) && !events?.said.includes(w);
  // Head-noun precedence: split "<main thing> with/featuring/plus/having <extra>" so the main phrase decides the
  // primary match while trailing extras refine and break ties only among candidates matching the main phrase.
  const modSource = hasOccSplit ? (roles!.visibleRaw ?? roles!.visible) : all;
  let modSplitAt = -1;
  if (modSource.length <= 5 && !cjk.length && !/^[a-z0-9-]+\.[a-z0-9-]+$/i.test(query.trim())) {
    const isMainContent = (w: string) => !STOP_WORDS.has(w) && !FUNCTION_WORDS.has(w) && !MODIFIER_CONJ.has(w) && !isStyle(w) && !manner(w) && !isMod(w);
    const isExtraContent = (w: string) => !STOP_WORDS.has(w) && !FUNCTION_WORDS.has(w) && !MODIFIER_CONJ.has(w);
    const BARE_INSTRUMENTAL = new Set('hit strike attack impact cast shoot cut burn freeze slash blast burst effect vfx magic energy particle particles spell power glow flash ring aura beam wave trail screen'.split(' '));
    for (let i = 1; i < modSource.length - 1; i++) {
      if (!MODIFIER_CONJ.has(modSource[i]!)) continue;
      const leftMain = modSource.slice(0, i).filter(isMainContent);
      const rightRaw = modSource.slice(i + 1);
      const rightExtra = rightRaw.filter(isExtraContent);
      if (!leftMain.length || !rightExtra.length) continue;
      // Only treat a SHORT trailing clause (1-3 content words, no further `and` coordination) as a secondary
      // embellishment; longer multi-clause sentences after `with` carry full primary description.
      if (rightExtra.length > 3 || rightRaw.includes('and')) continue;
      if (leftMain.every((w) => SCENE_WORDS.has(w) || framing(w) || isOccasionObjWord(w))) continue;
      if (leftMain.length === 1 && (hasOccSplit || BARE_INSTRUMENTAL.has(leftMain[0]!))) continue;
      modSplitAt = i;
      break;
    }
  }
  const hasModSplit = modSplitAt > 0;
  const modMainRaw = hasModSplit ? modSource.slice(0, modSplitAt) : undefined;
  const modExtraRaw = hasModSplit ? modSource.slice(modSplitAt + 1).filter((w) => !MODIFIER_CONJ.has(w)) : undefined;
  const modMainSet = modMainRaw ? new Set(modMainRaw) : undefined;
  const modExtraSet = modExtraRaw ? new Set(modExtraRaw) : undefined;
  const modConnIdx = new Set<number>();
  if (hasModSplit) {
    for (let i = 0; i < all.length; i++) if (MODIFIER_CONJ.has(all[i]!)) modConnIdx.add(i);
  }
  const latin = [...new Set(all)], hasSubject = latin.some((w) => !isStyle(w) && !manner(w) && !isMod(w) && !(hasModSplit && MODIFIER_CONJ.has(w)));
  const search = (w: string) => !isStyle(w) && !(hasSubject && manner(w)) && !(hasModSplit && MODIFIER_CONJ.has(w));
  const dangling = new Set<number>();
  if (hasSubject) for (let i = 0; i < all.length; i++) if (STYLE_PREP.has(all[i]!)) {
    let j = i + 1; while (j < all.length && STOP_WORDS.has(all[j]!)) j++;
    if (j < all.length && !STOP_WORDS.has(all[j]!) && !search(all[j]!)) dangling.add(i);
  }
  const active = all.filter((w, i) => !dangling.has(i) && !modConnIdx.has(i) && search(w));
  const subject = active.length ? [...new Set(active)] : latin.filter(search);
  const terms = subject.length || cjk.length ? [...subject, ...cjk] : latin;
  const tokens: Plan['tokens'] = terms.map((token) => {
    const isOccOnly = Boolean(hasOccSplit && occWordSet!.has(token) && !visWordSet!.has(token));
    const isLookOnly = Boolean(hasOccSplit && lookWordSet!.has(token) && !visWordSet!.has(token));
    const isModTok = hasSubject && isMod(token);
    const isExtraOnly = Boolean(hasModSplit && !isOccOnly && !isLookOnly && !isModTok && modExtraSet!.has(token) && !modMainSet!.has(token));
    const queryRole: QueryTermRole | undefined = isExtraOnly ? 'extra' : hasOccSplit ? (isOccOnly ? 'occasion' : isLookOnly ? 'look' : 'visible') : undefined;
    const opt = isOccOnly || isLookOnly || isExtraOnly || isModTok;
    return { token, alts: altsOf(token), ...(opt ? { optional: true } : {}), ...(queryRole ? { queryRole } : {}) };
  });
  if (!cjk.length && tokens.length >= 2) {
    const stems = new Set(terms.map(stem));
    for (const t of tokens) { const st = stem(t.token); t.alts = t.alts.filter((a) => a.group !== 's' || a.key === st || !stems.has(a.key)); }
  }
  if (!prose && !cjk.length && !hasOccSplit && !hasModSplit) for (let req = tokens.filter((t) => !t.optional).length, i = 0; i < tokens.length; i++) {
    if (!tokens[i]!.optional && req >= 4 && scene(tokens[i]!.token)) { tokens[i]!.optional = true; req--; }
  }
  const kept: string[] = [];
  for (let i = 0; i < all.length; i++) {
    const w = all[i]!; if (dangling.has(i) || (hasSubject && isMod(w))) continue;
    if (search(w)) kept.push(w); else if (STOP_WORDS.has(w) && kept.length && !STOP_WORDS.has(kept.at(-1)!)) kept.push(w);
  }
  while (kept.length > 1 && STOP_WORDS.has(kept[0]!)) kept.shift();
  while (kept.length > 1 && STOP_WORDS.has(kept.at(-1)!)) kept.pop();
  const coreText = kept.join(' '), core = !cjk.length && coreText && coreText !== phrase ? coreText : undefined;
  const visibleKept = hasOccSplit ? roles!.visible.filter((w) => search(w) && !isMod(w) && !QUERY_LOOK_WORDS.has(w)) : [];
  const visibleCore = hasOccSplit ? (visibleKept.join(' ') || roles!.visibleQuery) : undefined;
  const mainKept = modMainRaw ? modMainRaw.filter((w) => search(w) && !isMod(w) && !QUERY_LOOK_WORDS.has(w)) : [];
  const mainCore = modMainRaw ? (mainKept.join(' ') || modMainRaw.filter((w) => !STOP_WORDS.has(w)).join(' ')) : undefined;
  const cleanExcluded = excluded.length ? [...new Set(excluded)].filter((w) => !all.includes(w)) : [];
  const baseProbeSource = hasOccSplit ? roles!.visible : all;
  const baseSubPhrases = !prose && !cjk.length && (hasOccSplit ? baseProbeSource.length >= 2 : tokens.filter((t) => !t.optional || t.queryRole === 'extra').length >= 2)
    ? probePhrases(baseProbeSource, tokens, false)
    : [];
  const mainSubPhrases = !prose && !cjk.length && modMainRaw && modMainRaw.length >= 2
    ? probePhrases(modMainRaw, tokens, false)
    : [];
  const subPhrases = [...new Set([...baseSubPhrases, ...mainSubPhrases])];
  const p: Plan = {
    phrase, all, tokens,
    ...(core ? { core } : {}),
    ...(events ? { events } : {}),
    ...(occasionEvents ? { occasionEvents } : {}),
    ...(hasOccSplit ? { roles, visibleCore } : {}),
    ...(hasModSplit ? { modMain: modMainRaw, modExtra: modExtraRaw, ...(mainCore ? { mainCore } : {}) } : {}),
    ...(cleanExcluded.length ? { excluded: cleanExcluded } : {}),
    ...(subPhrases.length ? { subPhrases } : {}),
  };
  return prose && !cjk.length ? sentence(p) : p;
}

function latinAlts(word: string, factor: number, group: 'a' | 's'): Alt[] {
  const s = stem(word);
  return [{ key: s, factor, group }, ...(s.length >= 3 ? [{ key: s, factor: factor / 3, group, prefix: true }] : [])];
}

function altsOf(token: string): Alt[] {
  if (!HAS_CJK.test(token)) {
    const syns = own(SYNONYMS, token) ?? own(SYNONYMS, stem(token)) ?? [];
    return [...latinAlts(token, 1, 'a'), ...syns.flatMap((syn) => latinAlts(syn, 0.7, 's'))];
  }
  const alts = runAlts(token, '');
  for (const [key, syns] of Object.entries(SYNONYMS)) {
    if (/^[a-z]/.test(key) || !token.includes(key)) continue;
    for (const syn of syns) alts.push(...latinAlts(syn, 0.7, 's'));
  }
  return alts;
}

function runAlts(token: string, ns: string): Alt[] {
  const alts: Alt[] = [{ key: `${ns}Z:${token}`, factor: 1, group: 'a' }, { key: `${ns}z:${token}`, factor: 1, group: 'a' }];
  if (token.length <= ZH_SUB_MAX + 8) {
    for (let i = 0; i < token.length; i += 1) for (let j = i + 1; j <= token.length; j += 1) {
      if (j - i < token.length) alts.push({ key: `${ns}Z:${token.slice(i, j)}`, factor: 0, value: 8, group: 'a' });
    }
  }
  for (let i = 0; i + 2 <= token.length; i += 1) alts.push({ key: `${ns}z:${token.slice(i, i + 2)}`, factor: 0, value: 3, group: 'b' });
  return alts;
}

/** Do not infer a language from a shared spelling or interpret translated words as English styles. */
function localPlan(query: string, locale?: string): Plan | undefined {
  const lang = phraseLanguage(locale);
  if (!lang || /^[a-z0-9-]+\.[a-z0-9-]+$/i.test(query.trim())) return;
  const parts = localWords(query, lang);
  if (!parts.length) return;
  const ns = `${lang}:`;
  const tokens = [...new Set(parts)].map((token) => ({ token, alts: localAlts(token, lang) }));
  return { ns, phrase: parts.join(' '), all: [], tokens };
}

// Secondary keys only: a literal name always keeps its original posting and weight.
function formOf(w: string, lang: string): string {
  if (lang === 'ar') return w.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  if (w.length < 4) return w;
  if (lang === 'ru') return w.replace(/(?<=.{3})(?:иями|ами|ями|ого|его|ому|ему|ая|яя|ое|ее|ие|ые|ий|ый|ой|ую|юю|ах|ях|ов|ев|ей|ом|ем|ам|ям|ым|им|ых|их|а|я|ы|и|е|у|ю|о|ь)$/u, '');
  if (lang === 'de') return w.replace(/(?<=.{3})(?:en|er|e|n|s)$/, '');
  if (lang === 'fr') return w.replace(/(?<!e)aux$/, 'al').replace(/[sx]$/, '').replace(/(?<=.{3})e$/, '');
  if (lang === 'pt') w = w.replace(/(?:oes|aes)$/, 'ao');
  if (lang === 'es' || lang === 'pt') return w.replace(/(?<=[lnrsz])es$|s$/, '').replace(/(?<=.{3})[ao]$/, '');
  return w;
}

function localAlts(word: string, lang: string): Alt[] {
  const ns = `${lang}:`;
  if (LOCAL_RUNS[lang]) return runAlts(word, ns);
  const alts: Alt[] = [{ key: ns + word, factor: 1, group: 'a' }];
  if (word.length >= 3) alts.push({ key: `${ns}~${formOf(word, lang)}`, factor: 0.94, group: 'a' });
  return alts;
}

function wordParts(word: string, lang: string, map: Map<string, string[]>): string[] {
  if (map.has(word)) return [word];
  if (lang === 'ja') return segments(word, map);
  if (lang === 'ko') {
    const base = word.replace(/(?:으로|은|는|이|가|을|를|의|에|로|와|과|도)$/, '');
    if (map.has(base)) return [base];
    if (map.get(base + '색')?.some((w) => Object.hasOwn(COLOR_WORDS, w))) return [base + '색'];
  } else if (lang === 'ar') {
    const norm = formOf(word, lang);
    for (const prefix of ['ال', 'وال', 'فال', 'بال', 'كال', 'لل', 'و', 'ف', 'ب', 'ل', 'ك']) {
      if (!norm.startsWith(prefix)) continue;
      const base = norm.slice(prefix.length);
      if (map.has(base) || map.has('~' + base)) return [base];
    }
  } else if (lang === 'de') {
    for (let i = word.length - 3; i >= 3; i--) {
      const right = word.slice(i), left = word.slice(0, i);
      if (!map.has(right)) continue;
      for (const base of [left, left.replace(/[ns]$/, ''), left.replace(/en$/, '')]) if (map.has(base)) return [base, right];
    }
  }
  return [word];
}

const prepared = new WeakMap<Dictionary, Map<string, string[]>>();
function vocabulary(dict: Dictionary, lang: string): Map<string, string[]> {
  let map = prepared.get(dict);
  if (map) return map;
  map = new Map();
  for (const [foreign, english] of Object.entries(dict)) {
    const key = localWords(foreign, lang).join(' ');
    if (!key) continue;
    const keys = !LOCAL_RUNS[lang] && !key.includes(' ') && english.length ? [key, '~' + formOf(key, lang)] : [key];
    for (const k of keys) {
      if (!english.length || !map.has(k)) map.set(k, [...english]);
      else if (map.get(k)!.length) map.set(k, [...new Set([...map.get(k)!, ...english])]);
    }
  }
  prepared.set(dict, map);
  return map;
}

function segments(word: string, map: Map<string, string[]>): string[] {
  const out: string[] = [];
  let unknown = 0;
  for (let at = 0; at < word.length;) {
    let end = Math.min(at + 32, word.length);
    while (end > at && !map.has(word.slice(at, end))) end--;
    if (end === at) { at++; continue; }
    if (unknown < at) out.push(word.slice(unknown, at));
    out.push(word.slice(at, end));
    unknown = at = end;
  }
  if (unknown < word.length) out.push(word.slice(unknown));
  return out;
}

function dictionaryGroups(phrase: string, lang: string, map: Map<string, string[]>) {
  const parts = phrase.split(' '), groups: { word: string; english: string[] }[] = [];
  for (let i = 0; i < parts.length; i++) {
    const pair = parts[i] + ' ' + (parts[i + 1] ?? ''), ws = map.has(pair) ? [pair] : wordParts(parts[i]!, lang, map);
    if (ws[0] === pair) i++;
    for (const word of ws) {
      const english = map.get(word) ?? map.get('~' + formOf(word, lang));
      if (english?.length !== 0) groups.push({ word, english: english?.filter(Boolean) ?? [] });
    }
  }
  return groups;
}

/** Words without an English alternative, for diagnosing gaps in translated search. */
export function unmappedWords(query: string, lang: string, dict?: Dictionary): string[] {
  const parts = localWords(query, lang);
  if (!dict || !parts.length) return parts;
  return dictionaryGroups(parts.join(' '), lang, vocabulary(dict, lang)).filter((g) => !g.english.length).map((g) => g.word);
}

function translate(p: Plan, dict: Map<string, string[]> | undefined, themes: readonly string[]): Plan {
  if (!p.ns || !dict) return p;
  const lang = p.ns.slice(0, -1);
  const groups = dictionaryGroups(p.phrase, lang, dict);
  if (!groups.length) return { ...p, tokens: [] };
  const modifier = (w: string) => manner(w) || Object.hasOwn(COLOR_WORDS, w) || themes.includes(own(THEME_ALIASES, w) ?? w);
  const subjects = groups.filter((g) => !g.english.some(modifier));
  const search = subjects.length ? subjects : groups;
  const all = groups.flatMap(({ english }) => {
    const style = english.find(modifier) ?? english.find((w) => materialId(w) || Object.hasOwn(ELEMENT_ALIASES, w));
    return style ? [style] : english;
  });
  const tokens = search.map(({ word, english }) => {
    // A mapped run is already segmented: use its whole-run and substring
    // postings without splitting the segment into still smaller fragments.
    const alts: Alt[] = word.split(' ').flatMap((w) =>
      LOCAL_RUNS[lang] && english.length ? localAlts(w, lang).slice(0, 2) : localAlts(w, lang));
    for (const w of english) for (const alt of altsOf(w)) {
      if (!alt.prefix) alts.push({ ...alt, factor: alt.factor * 0.98, group: 's' });
    }
    return { token: english[0] ?? word, alts };
  });
  const core = search.map((g) => g.word).join(' ');
  const sources = search.map(({ word }, index) => ({ word, index }));
  return { ...p, translated: true, all, tokens, sources, ...(core !== p.phrase ? { core } : {}) };
}

/** A literal translated phrase keeps its own ranking. For Spanish and Portuguese,
 * read other queries as English, attaching senses to a single subject token. */
function glossPlan(raw: Plan, map: Map<string, string[]>, themes: readonly string[], lookup: Lookup): Plan | undefined {
  const code = raw.ns!.slice(0, -1);
  if ((code === 'es' || code === 'pt') && !lookup.get(exactKey(raw))) {
    const source = dictionaryGroups(raw.phrase, code, map);
    const groups = source.filter((g) => g.english.length);
    const english = queryPlan(groups.map((g) => g.english[0]).join(' '), themes, false);
    if (english.tokens.length) {
      for (const token of english.tokens) for (const g of groups) {
        if (g.english[0] !== token.token) continue;
        for (const w of g.english.slice(1)) token.alts.push(...altsOf(w));
      }
      const positions = new Map(english.tokens.map(({ token }, i) => [token, i]));
      const sources = source.flatMap(({ word, english: [term] }) => {
        const index = term ? positions.get(term) : -1;
        return index === undefined ? [] : [{ word, index }];
      });
      return { ...english, ns: raw.ns!, translated: true, gloss: true, sources };
    }
  }
}

function scriptLanguage(query: string): string | undefined {
  if (/\p{Script=Cyrillic}/u.test(query)) return 'ru';
  if (/\p{Script=Arabic}/u.test(query)) return 'ar';
  if (/\p{Script=Hangul}/u.test(query)) return 'ko';
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(query)) return 'ja';
  return undefined;
}

// Only languages with overlapping scripts need membership tests. Each filter uses four
// double-hashed probes into a printable six-bits-per-character bitmap (JSON and browser safe).
const LATIN_LANGS = ['es', 'pt', 'fr', 'de'];
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
type LanguageHints = Record<string, string>;
function probes(word: string, length: number): number[] {
  const h = fnv1a(word);
  const step = (fnv1a(word, 0x9e3779b9) | 1) >>> 0;
  return [0, 1, 2, 3].map((i) => (h + i * step) % length);
}
function membership(tokens: Set<string>, bitsPerWord: number): string {
  const bits = new Uint8Array(Math.max(64, Math.ceil(tokens.size * bitsPerWord / 6)));
  for (const word of tokens) for (const at of probes(word, bits.length * 6)) bits[Math.floor(at / 6)]! |= 1 << (at % 6);
  return Array.from(bits, (b) => ALPHABET[b]).join('');
}
function containsWord(bits: string, word: string): boolean {
  return probes(word, bits.length * 6).every((at) =>
    (ALPHABET.indexOf(bits[Math.floor(at / 6)]!) & (1 << (at % 6))) !== 0);
}

/** Routing only: positive whole-phrase probes must still be checked against the actual text. */
export interface PhraseRoutes { words: LanguageHints; literals: LanguageHints; overlap: LanguageHints }
const literalProbes = (key: string) => [key, '!' + key, '#' + key];
const routeKey = (alts: Alt[]) => fnv1a(alts.at(-1)!.key).toString(36);
export function phraseRoutes(rows: readonly FindRow[]): PhraseRoutes {
  const live = rows.filter((r) => r.quality !== 0);
  const literals: LanguageHints = {}, overlap: LanguageHints = {};
  for (const code of [...LATIN_LANGS, 'ja']) {
    const phrases = tieClues(live, {}, new Map(), live.length, [code], 'phrase');
    if (phrases.size) literals[code] = membership(new Set([...phrases.keys()].flatMap(literalProbes)), 9);
    if (code === 'ja') continue;
    live.forEach((row, i) => {
      // One slot per effect modulo 1024. Hash and slot collisions only overestimate overlap.
      const slot = String.fromCharCode(0x400 + i % 1024);
      for (const phrase of row.find?.[code] ?? []) for (const word of localWords(phrase, code)) {
        const key = routeKey(localAlts(word, code));
        if (!(overlap[key] ??= '').includes(slot)) overlap[key] += slot;
      }
    });
  }
  return { words: languageHints(live), literals, overlap };
}

// Each literal Latin word also has its normalized key (or is too short to have one).
// A phrase hit requires all tokens; otherwise each token contributes at most 8.
function couldBeat(p: Plan, routes: PhraseRoutes, own: number, best: number): boolean {
  const counts = new Map<string, number>();
  let high = 0;
  for (const token of p.tokens) for (const slot of routes.overlap[routeKey(token.alts)] ?? '') {
    const count = (counts.get(slot) ?? 0) + 1;
    counts.set(slot, count);
    high = Math.max(high, count);
  }
  return high === p.tokens.length || own * ownFit(high * 8, p.tokens.length) ** 2 > best;
}

function languageHints(rows: readonly FindRow[], dictionaries?: Dictionaries, languages = [...LATIN_LANGS, 'ja']): LanguageHints {
  const hints: LanguageHints = {};
  for (const lang of languages) {
    const tokens = new Set<string>(), short = new Set<string>();
    const add = (phrase: string): void => { for (const w of localWords(phrase, lang)) if (lang !== 'ja' || /^\p{Script=Han}+$/u.test(w)) tokens.add(w); };
    for (const row of rows) for (const phrase of row.find?.[lang] ?? []) {
      add(phrase);
      if (lang !== 'ja') { const literal = localWords(phrase, lang).join(' '); if (literal && literal.length <= 3) short.add(literal); }
    }
    if (short.size) hints[lang + 'Short'] = [...short].sort().join(' ');
    for (const key of Object.keys(dictionaries?.[lang] ?? {})) add(key);
    if (!tokens.size) continue;
    for (const word of LOCAL_STOP[lang]!) tokens.add(formOf(word, lang));
    hints[lang] = membership(tokens, 7);
  }
  return hints;
}
function knows(hints: LanguageHints, lang: string, word: string): boolean {
  const bits = hints[lang];
  return !!bits && (LOCAL_STOP[lang]!.includes(word) || containsWord(bits, word));
}

// Link ordinals are not effects and may be interleaved by a legacy table.
function rareStem(list: readonly number[] | undefined, effects: number): boolean {
  if (!list) return false;
  let count = 0;
  for (let i = 0; i < list.length && count < 2; i += 2) if (list[i]! < effects) count++;
  return count < 2;
}

/** Small annotations travel in the standard bucket already fetched for a phrase or stem.
 * Keep the original words (including articles) for deciding whole-phrase ties. */
function tieClues(rows: readonly FindRow[], input: IndexInput, postings: Map<string, number[]>, effects: number,
  languages = [...LATIN_LANGS, 'ja'], part?: 'phrase' | 'style') {
  const clues = new Map<string, string[]>();
  const add = (key: string, value: string) => {
    const list = clues.get(key) ?? [];
    if (!list.includes(value)) list.push(value);
    clues.set(key, list);
  };
  for (const lang of languages) {
    if (part !== 'style') for (const row of rows) for (const phrase of row.find?.[lang] ?? []) {
      const literal = phraseOf(phrase);
      if (lang === 'ja' && !/^[\p{Script=Han}\s]+$/u.test(literal)) continue;
      if (localWords(phrase, lang).length) add('=' + literal, lang);
    }
    if (lang === 'ja' || part === 'phrase') continue;
    for (const [foreign, english] of Object.entries(input.dictionaries?.[lang] ?? {})) {
      const word = localWords(foreign, lang).join(' ');
      if (!english[0] || !word || word.includes(' ') || foreign.includes(' ')) continue;
      const key = stem(word);
      if (!rareStem(postings.get(key), effects)) continue;
      add(key, `${word}:${lang}:${english[0]}`);
    }
  }
  // Existing translation-table phrases are part of the standard vocabulary.
  for (const table of Object.values(input.i18n ?? {})) for (const term of Object.keys(table ?? {})) {
    clues.set('=' + phraseOf(term), ['en']);
  }
  return clues;
}

function styleWord(w: string, themes: readonly string[], elements: readonly string[]): boolean {
  return manner(w) || Object.hasOwn(COLOR_WORDS, w) || !!materialId(w) ||
    themes.includes(own(THEME_ALIASES, w) ?? w) || elements.includes(own(ELEMENT_ALIASES, w) ?? w);
}

interface Decision { codes: string[]; covered: boolean; standardLeads: boolean; style?: string }
function languageCheck(query: string, standard: Plan, lookup: Lookup, themes: readonly string[], elements: readonly string[], deferClues = false) {
  if (/^[a-z0-9-]+\.[a-z0-9-]+$/i.test(query.trim())) return;
  const han = /^[\p{Script=Han}\s]+$/u.test(query);
  if (!han && !/\p{Script=Latin}/u.test(query)) return;
  const tokens = han ? standard.tokens.map((t) => t.token) : words(query.toLowerCase().replace(/ß/g, 'ss').replace(/œ/g, 'oe'));
  if (!tokens.length || lookup.get(exactKey(standard))) return;
  const exact = deferClues ? [] : lookup.clues?.(exactKey(standard)) ?? [];
  if (exact.includes('en')) return;
  const content = new Set(standard.tokens.map((t) => t.token));
  const known = (word: string) => han ? !!lookup.get(`Z:${word}`) || !!lookup.get(`z:${word}`) :
    !content.has(word) || !!lookup.get(stem(word)) || STOP_WORDS.has(word);
  const accented = !han && /[^\x00-\x7f]/.test(query.replace(/[^\p{Script=Latin}]/gu, ''));
  const count = tokens.filter(known).length;
  const covered = count === tokens.length && !accented;
  const styles = new Map<string, Set<string>>();
  if (!han && tokens.length > 1) for (const word of content) {
    if (styleWord(word, themes, elements)) continue;
    for (const entry of lookup.clues?.(stem(word)) ?? []) {
      const [source, code, primary] = entry.split(':');
      if (source !== word || !code || !primary || !styleWord(primary, themes, elements)) continue;
      if (!styles.has(word)) styles.set(word, new Set());
      styles.get(word)!.add(code);
    }
  }
  if (!deferClues && covered && !exact.length && !styles.size) return;
  return { tokens, han, covered, exact, styles, count: accented && tokens.length > 1 ? Math.min(count, tokens.length - 1) : count };
}
function identify(hints: LanguageHints, check: NonNullable<ReturnType<typeof languageCheck>>): Decision {
  const { tokens, exact, covered, styles } = check;
  const candidates = [{ code: 'en', hits: check.count }];
  for (const code of check.han ? ['ja'] : LATIN_LANGS) {
    if (!hints[code]) continue;
    if (!check.han && tokens.length === 1 && tokens[0]!.length <= 3 && !hints[code + 'Short']?.split(' ').includes(tokens[0]!)) continue;
    const hits = tokens.filter((word) => {
      if (knows(hints, code, word)) return true;
      if (code === 'de') for (let i = 3; i <= word.length - 3; i++) {
        if (knows(hints, code, word.slice(i)) && knows(hints, code, word.slice(0, i))) return true;
      }
      return false;
    }).length;
    if (hits) candidates.push({ code, hits });
  }
  const high = Math.max(...candidates.map((c) => c.hits));
  const tied = candidates.filter(({ hits }) => hits >= high - 1);
  const unique = new Set<string>();
  for (const codes of styles.values()) {
    const matching = tied.filter(({ code }) => codes.has(code));
    if (matching.length === 1) unique.add(matching[0]!.code);
  }
  const style = unique.size === 1 ? [...unique][0] : undefined;
  // Prioritize literal matches when more than three languages overlap. Stable sort
  // retains standard, es, pt, fr, de order for equal coverage.
  const codes = tied.sort((a, b) => Number(exact.includes(b.code)) - Number(exact.includes(a.code)) || b.hits - a.hits)
    .slice(0, 3).map((c) => c.code);
  if (tied.some((c) => c.code === 'en') && !codes.includes('en')) codes[2] = 'en';
  if (style && !codes.includes(style)) codes[codes[2] === 'en' ? 1 : 2] = style;
  const standardLeads = candidates.slice(1).every((c) => c.hits < check.count);
  return { codes, covered, standardLeads, ...(style ? { style } : {}) };
}

interface Candidate { code: string; out: Match[]; exact: boolean; best: number }
function candidate(code: string, out: Match[], exact: boolean): Candidate {
  return { code, out, exact, best: out.reduce((p, m) => Math.max(p, m.p), 0) };
}
function choose(decision: Decision, answers: Candidate[]): Match[] {
  const standard = answers.find((a) => a.code === 'en');
  const order = ['en', ...LATIN_LANGS, 'ja'];
  const best = answers.sort((a, b) => Number(b.exact) - Number(a.exact) || b.best - a.best ||
    order.indexOf(a.code) - order.indexOf(b.code))[0];
  // A lower-coverage reading of the same effect isn't evidence of a language
  // switch. Preserve the standard options and alternatives unless it adds style.
  const same = decision.standardLeads && !best?.exact && best?.out[0]?.effect === standard?.out[0]?.effect;
  if (standard && (same || best === standard || (decision.covered && (!best?.exact || standard.best >= WEAK_P)))) {
    return answers.find((a) => a.code === decision.style)?.out ?? standard.out;
  }
  return best?.out ?? [];
}

function searchPlans(query: string, standard: Plan, lang: string | undefined, decision?: Decision): Plan[] {
  if (decision) return decision.codes.map((code) => code === 'en' ? standard : localPlan(query, code))
    .filter((p): p is Plan => !!p);
  const preferred = localPlan(query, lang);
  return preferred ? [preferred, standard] : [standard];
}

const exactKey = (p: Plan, phrase = p.phrase): string => `${p.gloss ? '' : p.ns ?? ''}=${phrase}`;

/** Singular exact-phrase probe when a single-subject English query is plural ("flames", "tall flames"). */
function singularCore(p: Plan): string {
  if (p.ns || subjectCount(p) !== 1) return '';
  const single = p.core ?? p.phrase;
  if (!single || single.includes(' ')) return '';
  const s = stem(single);
  return s !== single ? s : '';
}

/** Every key a plan reads (prefix scans aside): what a split index must fetch the buckets of. */
export function keysOf(p: Plan): string[] {
  const keys = new Set<string>([exactKey(p), ...(p.core ? [exactKey(p, p.core)] : [])]);
  if (p.roles?.hasVisibleAndOccasion) {
    if (p.roles.visibleQuery) keys.add(exactKey(p, p.roles.visibleQuery));
    if (p.visibleCore) {
      keys.add(exactKey(p, p.visibleCore));
      if (!p.visibleCore.includes(' ')) {
        const s = stem(p.visibleCore);
        if (s !== p.visibleCore) keys.add(exactKey(p, s));
      }
    }
  }
  if (p.modMain?.length) {
    const mainRaw = p.modMain.join(' ');
    if (mainRaw) keys.add(exactKey(p, mainRaw));
    if (p.mainCore) {
      keys.add(exactKey(p, p.mainCore));
      if (!p.mainCore.includes(' ')) {
        const s = stem(p.mainCore);
        if (s !== p.mainCore) keys.add(exactKey(p, s));
      }
    }
  }
  const singular = singularCore(p);
  if (singular) keys.add(exactKey(p, singular));
  for (const pr of [...(p.phrases ?? []), ...(p.subPhrases ?? [])]) keys.add('=' + pr);
  for (const w of p.excluded ?? []) keys.add(stem(w));
  for (const t of p.tokens) {
    for (const a of t.alts) if (!a.prefix) keys.add(a.key);
    if (!p.ns && !HAS_CJK.test(t.token)) {
      for (const f of forms(t.token)) { keys.add(f); keys.add('=' + f); }
      keys.add('=' + t.token);
      const el = own(ELEMENT_ALIASES, t.token) ?? own(ELEMENT_ALIASES, stem(t.token));
      if (el) keys.add(stem(el));
    }
  }
  if (!p.ns) {
    const textPad = ` ${p.all.join(' ')} `;
    for (const w of p.all) { const el = own(ELEMENT_ALIASES, w) ?? own(ELEMENT_ALIASES, stem(w)); if (el) keys.add(stem(el)); }
    for (const [ev, phs] of Object.entries(EVENT_WORDS)) if (phs && phs.split('|').some((ph) => textPad.includes(` ${ph} `))) for (const part of ev.split('.')) keys.add(stem(part));
  }
  for (const name of [...(p.events?.events ?? []), ...(p.occasionEvents?.events ?? [])]) for (const w of name.split('.')) keys.add(stem(w));
  if (p.events?.events.length || p.occasionEvents?.events.length) keys.add('ambient');
  return [...keys];
}

/** Postings by key. `prefixes`, when given, lists the latin keys that start with a stem (an in-memory index only). */
export interface Lookup {
  clues?(key: string): readonly string[] | undefined;
  get(key: string): readonly number[] | undefined;
  prefixes?(stem: string): Iterable<string>;
}

/**
 * One ranked candidate: its number, how many query words it matched, its score and its unweighted `pq`: p * q, where
 * an effect's own p is the `own` prior scaled by how strongly its words matched (all query words in its id or title
 * is full strength) and a link's p is its own times `share`, the share of its title's words the query named.
 */
export interface Scored {
  ord: number; matched: number; score: number; pq: number; order: number; share: number; exact: boolean;
  preserved?: boolean; sentenceP?: number; mainCovered?: boolean; outcome?: FindOutcome; corpusMissed?: string[];
}

/** The most a link counts for when the query is not its keyword exactly: it was judged for other words. */
export const NEAR_LINK = 0.5;

/** How strongly an effect's own words answered: 1 when the query's words all hit its id, title or exact phrase. */
export const ownFit = (score: number, tokens: number): number => Math.min(1, score / (10 * Math.max(1, tokens)));

// Ordering only. Whole phrases beat incidental mentions, especially an effect's primary keyword (21),
// even more so when its short id agrees (22), or the literal id or alias was requested (100).
const specificity = (weight: number): number => weight >= 22 ? 4 : weight === 21 ? 2.5 : weight ? 1.5 : 1;

/**
 * Score every candidate of a plan, best first: specificity-weighted p * q, then the most query words
 * matched, then the whole query being its id, title or keyword, then the highest
 * score, then the lowest number. `effects` is how many numbers are effects (the rest are links).
 */
export function score(p: Plan, lookup: Lookup, effects = Infinity, priors: Priors = PRIORS): Scored[] {
  return scoring(p, lookup, effects, priors).top;
}

// Retain the per-token winners just until we have explained the returned matches.
type LinkTarget = { s: Scored; link: LinkEntry; target: EffectEntry };
interface Ranking {
  top: Scored[]; hits: Map<number, number>[];
  titles?: {
    candidates: Scored[];
    linkCandidates: Scored[];
    keysFor: (rows: EffectEntry[], linkTargets: LinkTarget[]) => string[];
    apply: (rows: EffectEntry[], elements?: readonly string[], linkTargets?: LinkTarget[]) => void;
  };
}
const subjectCount = (p: Plan): number => p.tokens.filter((t) => !t.optional).length || p.tokens.length;
const isIdWord = (w: string) => !STOP_WORDS.has(w) && !FUNCTION_WORDS.has(w) && !manner(w) && !DIM_WORDS.has(w) && !Object.hasOwn(COLOR_WORDS, w);
const sigmoid = (z: number): number => (z >= 0 ? 1 / (1 + Math.exp(-z)) : Math.exp(z) / (1 + Math.exp(z)));

let revSynMap: Map<string, Set<string>> | undefined;
function revSynonyms() {
  if (!revSynMap) {
    revSynMap = new Map();
    for (const [k, list] of Object.entries(SYNONYMS)) if (/^[a-z]/.test(k)) for (const s of list) {
      const ss = stem(s); (revSynMap.get(ss) ?? revSynMap.set(ss, new Set()).get(ss)!).add(stem(k));
    }
  }
  return revSynMap;
}

let eventActionCache: Set<string> | undefined, baseCatTrigs: Map<string, Set<string>> | undefined;
function eventVocab() {
  if (!eventActionCache || !baseCatTrigs) {
    eventActionCache = new Set(); baseCatTrigs = new Map();
    const add = (c: string, st: string) => (baseCatTrigs!.get(c) ?? baseCatTrigs!.set(c, new Set()).get(c)!).add(st);
    for (const [ev, phrases] of Object.entries(EVENT_WORDS)) {
      const parts = ev.split('.'), prefix = parts[0]!;
      for (const part of parts) add(prefix, stem(part));
      for (const ph of phrases ? phrases.split('|') : []) {
        const ws = words(ph); for (const w of ws) add(prefix, stem(w));
        if (ws.length === 1) eventActionCache.add(stem(ws[0]!));
      }
    }
  }
  return { eventActionStems: eventActionCache, baseCatTrigs };
}

/** One role-annotated query token derived from library data and index frequencies. */
export interface RoleToken {
  w: string; st: string; fs: string[]; i: number; inMainNp: boolean;
  df: { all: number; title: number; evt: number; idfAll: number; idfTitle: number };
  inKind: boolean; elId?: string; colTheme: boolean; isManner: boolean; isScene: boolean; isPart: boolean; isOov: boolean; role: WordRole;
}

type DfEntry = { all: number; title: number; evt: number; strong: number; idfAll: number; idfTitle: number };
function makeCorpusStats(lookup: Lookup, effects: number) {
  const dfCache = new Map<string, DfEntry>(), qStrong = new Map<string, Set<number>>(), pidsCache = new Map<string, number>(), logN = Math.log(effects + 1);
  const dfInfo = (st: string): DfEntry => {
    const hit = dfCache.get(st); if (hit) return hit;
    const list = lookup.get(st); let all = 0, title = 0, evt = 0, strong = 0;
    if (list) for (let i = 0; i + 1 < list.length; i += 2) if (list[i]! < effects) {
      const raw = Math.floor(list[i + 1]! / PRIOR_SCALE);
      all++; if (raw >= 6) strong++; if (raw >= 10) title++; else if (raw === 6) evt++;
    }
    const info = { all, title, evt, strong, idfAll: Math.log((effects + 1) / (all + 1)) / logN, idfTitle: Math.log((effects + 1) / (title + 1)) / logN };
    dfCache.set(st, info); return info;
  };
  const qSetOf = (qs: string) => {
    let s = qStrong.get(qs);
    if (!s) { s = new Set(); const list = lookup.get(qs); if (list) for (let i = 0; i + 1 < list.length; i += 2) { const ord = list[i]!, val = list[i + 1]!; if (ord < effects) { if (val < 6000) break; s.add(ord); } } qStrong.set(qs, s); }
    return s;
  };
  const distSim = (qs: string, st: string): number => {
    if (qs === st) return 1;
    const key = `${qs}\0${st}`, cached = pidsCache.get(key); if (cached !== undefined) return cached;
    const qa = qSetOf(qs), bSize = dfInfo(st).strong, list = lookup.get(st);
    if (!qa.size || !bSize || !list) { pidsCache.set(key, 0); return 0; }
    let inter = 0;
    for (let i = 0; i + 1 < list.length; i += 2) { const ord = list[i]!, val = list[i + 1]!; if (ord < effects) { if (val < 6000) break; if (qa.has(ord)) inter++; } }
    const pmi = (inter >= 2 || (inter === 1 && Math.min(qa.size, bSize) <= 3)) ? Math.log((inter * effects) / (qa.size * bSize + 1)) : 0;
    const val = pmi > 0.4 ? Math.min(1, (inter / Math.sqrt(qa.size * bSize)) * Math.min(2.5, pmi) * 1.1) : 0;
    pidsCache.set(key, val); return val;
  };
  return { dfInfo, distSim };
}

function ngramVec(wordList: readonly string[]) {
  const v = new Map<string, number>(); let sq = 0;
  for (const w of wordList) if (w.length >= 3) { const s = `^${stem(w)}$`; for (let i = 0; i + 4 <= s.length; i++) { const g = s.slice(i, i + 4); v.set(g, (v.get(g) ?? 0) + 1); } }
  for (const x of v.values()) sq += x * x;
  return { v, mag: Math.sqrt(sq) || 1 };
}
const ngramCos = (a: { v: Map<string, number>; mag: number }, b: { v: Map<string, number>; mag: number }) => {
  let dot = 0; for (const [k, x] of a.v) { const y = b.v.get(k); if (y) dot += x * y; } return dot / (a.mag * b.mag);
};

/** Assign each query word a data-driven role using library kinds, events, elements, themes and posting DFs. */
export function assignWordRoles(
  rawWords: readonly string[], lookup: Lookup, effects: number,
  kinds: readonly KindEntry[] = [], themes: readonly string[] = [], elements: readonly string[] = [],
) {
  const { dfInfo, distSim } = makeCorpusStats(lookup, effects), { eventActionStems, baseCatTrigs } = eventVocab();
  const kindStems = new Set<string>(), catTriggers = new Map<string, Set<string>>();
  for (const [c, set] of baseCatTrigs) catTriggers.set(c, new Set(set));
  const addTrig = (c: string, st: string) => (catTriggers.get(c) ?? catTriggers.set(c, new Set()).get(c)!).add(st);
  for (const k of kinds) for (const w of [k.id, ...k.words, ...(k.modes ?? []).flatMap(words)]) if (!STOP_WORDS.has(w)) { const st = stem(w); kindStems.add(st); addTrig(k.id, st); }
  for (const [f, ts] of [['hud', ['ui', 'text']], ['glyph', ['text']], ['transition', ['screen']], ['wash', ['screen']], ['jolt', ['screen']]] as const) {
    for (const st of catTriggers.get(f) ?? []) for (const t of ts) addTrig(t, st);
  }
  const elemSet = new Set(elements), themeSet = new Set(themes), elemWordMap = new Map<string, string>();
  for (const el of elements) { elemWordMap.set(el, el); elemWordMap.set(stem(el), el); }
  for (const [al, el] of Object.entries(ELEMENT_ALIASES)) if (elemSet.has(el)) { elemWordMap.set(al, el); elemWordMap.set(stem(al), el); }

  const rawAll: string[] = [];
  for (const w of rawWords) {
    let split: [string, string] | null = null;
    const wDf = dfInfo(stem(w));
    if (w.length >= 7 && wDf.title <= 1 && wDf.all <= 6) for (let i = 3; i <= w.length - 3; i++) {
      const minT = (i === 3 || w.length - i === 3) ? 5 : 3;
      if (dfInfo(stem(w.slice(0, i))).title >= minT && dfInfo(stem(w.slice(i))).title >= minT) { split = [w.slice(0, i), w.slice(i)]; break; }
    }
    if (split) rawAll.push(...split); else rawAll.push(w);
  }
  const isColorOrTheme = (w: string) => Object.hasOwn(COLOR_WORDS, w) || themeSet.has(own(THEME_ALIASES, w) ?? w);
  const elementOf = (w: string, i: number) => (w === 'fire' && (GUNFIRE_BEFORE.has(rawAll[i - 1] ?? '') || rawAll[i + 1] === 'rate')) ? undefined : (elemWordMap.get(w) ?? elemWordMap.get(stem(w)));
  const isParticiple = (w: string) => w.length >= 5 && w.endsWith('ing') && !NON_PARTICIPLE_ING.has(w) && !kindStems.has(stem(w));
  let splitIdx = rawAll.length, prepIdx = rawAll.length, seenHead = 0, seenC = 0;
  const inPrepTail = new Array<boolean>(rawAll.length).fill(false);
  for (let i = 0; i < rawAll.length; i++) {
    const w = rawAll[i]!;
    if (prepIdx === rawAll.length && seenHead >= 1 && NP_END_PREP.has(w)) prepIdx = i;
    if (splitIdx === rawAll.length && seenHead >= 1 && (CLAUSE_SPLIT_PREP.has(w) || isParticiple(w))) splitIdx = i;
    if (seenC >= 2 && SPATIAL_PREP.has(w) && !inPrepTail[i]) for (let j = i; j < rawAll.length && rawAll[j] !== 'with'; j++) inPrepTail[j] = true;
    if (!STOP_WORDS.has(w) && !FUNCTION_WORDS.has(w) && !manner(w) && !isColorOrTheme(w)) { seenC++; if (!isParticiple(w)) seenHead++; }
  }
  const textPad = ` ${rawAll.join(' ')} `, declaredEvents = new Set<string>(), eventProtected = new Set<string>();
  for (const [ev, phrases] of Object.entries(EVENT_WORDS)) for (const ph of phrases ? phrases.split('|') : []) if (textPad.includes(` ${ph} `)) {
    declaredEvents.add(ev); for (const pw of ph.split(' ')) eventProtected.add(pw);
  }
  const isLong = rawAll.filter((w) => !STOP_WORDS.has(w) && !FUNCTION_WORDS.has(w)).length >= 5;
  const tokens: RoleToken[] = [], seenSt = new Set<string>();
  for (let i = 0; i < rawAll.length; i++) {
    const w = rawAll[i]!; if (STOP_WORDS.has(w) || FUNCTION_WORDS.has(w)) continue;
    const st = stem(w); if (seenSt.has(st)) continue; seenSt.add(st);
    const fs = forms(w); let df = dfInfo(st);
    for (const f of fs.slice(1)) { const fi = dfInfo(f); if (fi.title > df.title || (fi.title === df.title && fi.all > df.all)) df = fi; }
    const inKind = fs.some((f) => kindStems.has(f)), elId = elementOf(w, i) ?? fs.map((f) => elementOf(f, i)).find(Boolean);
    const colTheme = isColorOrTheme(w), isManner = manner(w), isPart = isParticiple(w);
    const isActor = ACTOR_SCENE.has(w) || ACTOR_SCENE.has(st) || (df.evt >= 30 && df.title <= 2);
    const isScene = !eventProtected.has(w) && !inKind && ((inPrepTail[i] && !elId) || (isLong && (isActor || PLACE_SCENE.has(w) || PLACE_SCENE.has(st))) || (!isLong && isActor && rawAll.length >= 3));
    const isEvtAct = fs.some((f) => eventActionStems.has(f)) || (df.evt >= 50 && df.evt > df.title * 2);
    const isOov = df.title <= 1 && df.all <= 6 && !elId && !colTheme && !isManner && !inKind && !Object.hasOwn(SYNONYMS, w) && !Object.hasOwn(SYNONYMS, st);
    const role: WordRole = isManner ? 'size_speed' : colTheme ? 'element_color' : isScene ? 'scene' : elId ? 'element_color' : (isEvtAct || isPart) ? 'action' : 'main';
    tokens.push({ w, st, fs, i, inMainNp: i < splitIdx, df, inKind, elId, colTheme, isManner, isScene, isPart, isOov, role });
  }
  if (!tokens.some((t) => t.role === 'main')) for (const t of tokens) if (!t.isManner && !t.colTheme && !t.isScene) t.role = 'main';
  const nonScene = tokens.filter((t) => !t.isManner && !t.colTheme && t.role !== 'scene'), mainNp = nonScene.filter((t) => t.inMainNp);
  const isNounHead = (t: RoleToken) => !t.isPart && !DIM_WORDS.has(t.w) && !AMOUNT_WORDS.has(t.w) && !(t.w.length >= 5 && t.w.endsWith('ly'));
  const preSplitHead = mainNp.filter(isNounHead).at(-1) ?? mainNp.at(-1) ?? nonScene.at(-1);
  const prePrepHead = nonScene.filter((t) => t.i < prepIdx && isNounHead(t)).at(-1) ?? preSplitHead;
  const headTok = (preSplitHead && (preSplitHead.inKind || preSplitHead.elId || preSplitHead.df.title >= 15))
    ? preSplitHead
    : (prePrepHead ?? preSplitHead);
  const isUnk = (t?: RoleToken) => Boolean(t && !t.isPart && t.df.title <= 1 && t.df.all <= 7 && !t.inKind && !t.elId && !Object.hasOwn(SYNONYMS, t.w) && !Object.hasOwn(SYNONYMS, t.st));
  return { rawAll, tokens, splitIdx, headTok, declaredEvents, catTriggers, elemSet, elemWordMap, dfInfo, distSim, headUnknown: isUnk(headTok), oovCount: nonScene.filter((t) => t.isOov).length };
}

/** Corpus-scale (effects >= 50) feature snapshot exported for reproducible calibration (tools/calibrate-find.mjs). */
export interface CandidateFeatures {
  ord: number; id: string; title: string; scope: EffectScope; scopeBias: number; rank: Record<string, number>; prob: Record<string, number>;
  fit: Record<string, number>; rankScore: number; p: number; pFit: number; mainCovered: boolean; outcome: FindOutcome;
}
/** Build the element vocabulary map from the index's installed elements + ELEMENT_ALIASES. */
function makeElemWordMap(elements: readonly string[]): { elemSet: Set<string>; elemWordMap: Map<string, string> } {
  const elemSet = new Set(elements);
  const elemWordMap = new Map<string, string>();
  for (const el of elements) { elemWordMap.set(el, el); elemWordMap.set(stem(el), el); }
  for (const [al, el] of Object.entries(ELEMENT_ALIASES)) if (elemSet.has(el)) { elemWordMap.set(al, el); elemWordMap.set(stem(al), el); }
  return { elemSet, elemWordMap };
}

/** Elements named by a word sequence (ignoring gunfire compounds like "rapid fire"). */
function wordsElementsOf(ws: readonly string[], elemWordMap: ReadonlyMap<string, string>): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i]!;
    if (w === 'fire' && (GUNFIRE_BEFORE.has(ws[i - 1] ?? '') || ws[i + 1] === 'rate')) continue;
    const el = elemWordMap.get(w) ?? elemWordMap.get(stem(w)) ?? forms(w).map((f) => elemWordMap.get(f)).find(Boolean);
    if (el) out.add(el);
  }
  return out;
}

/** Elements named by an effect's category, title or slug (ignoring gunfire compounds like "rapid fire"). */
function effectElementsOf(
  e: Pick<EffectEntry, 'id' | 'title'>,
  elemSet: ReadonlySet<string>,
  elemWordMap: ReadonlyMap<string, string>,
): Set<string> {
  const dot = e.id.indexOf('.');
  const cat = dot >= 0 ? e.id.slice(0, dot) : e.id;
  const slug = dot >= 0 ? e.id.slice(dot + 1) : e.id;
  const out = wordsElementsOf([...words(e.title), ...words(slug.replace(/-/g, ' '))], elemWordMap);
  if (elemSet.has(cat)) out.add(cat);
  return out;
}

/** True when a candidate effect carries an unrequested element that directly contradicts the query's requested elements. */
function isDirectElementConflict(
  e: Pick<EffectEntry, 'id' | 'title'>,
  reqElems: ReadonlySet<string>,
  elemSet: ReadonlySet<string>,
  elemWordMap: ReadonlyMap<string, string>,
  coveredStem?: (st: string) => boolean,
): boolean {
  if (!reqElems.size) return false;
  const effElems = effectElementsOf(e, elemSet, elemWordMap);
  if (!effElems.size) return false;
  let hasUnasked = false;
  let hasReq = false;
  for (const el of effElems) {
    if (reqElems.has(el)) hasReq = true;
    else if (!coveredStem?.(stem(el))) hasUnasked = true;
  }
  return hasUnasked && !hasReq;
}

type CorpusScan = {
  analysis: ReturnType<typeof assignWordRoles>; tokMaps: Map<number, number>[];
  fullEx: Map<number, number>; subEx: Map<number, number>; singleEx: Map<number, number>; eventOrdHits: Set<number>; coveredStem: (st: string) => boolean;
  hasOccSplit?: boolean;
  occWords?: readonly string[];
  occMaps?: Map<number, number>[];
  occEventOrdHits?: Set<number>;
  occCoveredStem?: (st: string) => boolean;
  hasModSplit?: boolean;
  extraMaps?: Map<number, number>[];
  extraWords?: { w: string; elId?: string }[];
  extraCoveredStem?: (st: string) => boolean;
  forbiddenClash?: ReadonlySet<string>;
};

function corpusRankAndCalibrate(
  scan: CorpusScan, shortlist: Scored[], rows: EffectEntry[], allOut: Scored[], effects: number,
  linkTargets: LinkTarget[], calibration: FindCalibration, capture?: (items: CandidateFeatures[]) => void,
) {
  const { analysis, tokMaps, fullEx, subEx, singleEx, eventOrdHits, coveredStem, hasOccSplit = false, occWords, occMaps = [], occEventOrdHits, occCoveredStem, hasModSplit = false, extraMaps = [], extraWords = [], extraCoveredStem, forbiddenClash } = scan;
  const { rawAll, tokens, splitIdx, headTok, catTriggers, elemSet, elemWordMap, dfInfo, distSim, headUnknown, oovCount } = analysis;
  const nonScene = tokens.filter((t) => !t.isManner && !t.colTheme && t.role !== 'scene'), knownNonScene = nonScene.filter((t) => !t.isOov);
  const topSpecToks = [...knownNonScene].sort((a, b) => b.df.idfAll - a.df.idfAll).slice(0, Math.min(2, knownNonScene.length));
  const phenomToks = nonScene.filter((t) => !t.isOov && (t.inKind || t.df.title >= 25));
  const mainNpToks = splitIdx < rawAll.length ? nonScene.filter((t) => t.inMainNp && !t.isOov) : [];
  const rarestAll = [...nonScene].sort((a, b) => b.df.idfAll - a.df.idfAll).slice(0, Math.min(2, nonScene.length));
  const unkRatio = nonScene.length ? oovCount / nonScene.length : 0, reqElems = new Set(tokens.filter((t) => t.elId).map((t) => t.elId!));
  if (hasModSplit && reqElems.size === 0) {
    for (const ew of extraWords) if (ew.elId) reqElems.add(ew.elId);
  }
  if (hasOccSplit && reqElems.size === 0 && occWords?.length) {
    for (const el of wordsElementsOf(occWords, elemWordMap)) reqElems.add(el);
  }
  const headIdx = headTok ? tokens.indexOf(headTok) : -1;
  const isShortQuery = hasOccSplit ? nonScene.length <= 3 : (!hasModSplit && nonScene.length <= 3 && !tokens.some((t) => t.role === 'scene'));
  const isShortQ = nonScene.length <= 2 ? 1 : 0;
  const logQlen = Math.log(nonScene.length + 1);
  const shortHasOov = nonScene.length <= 3 && oovCount >= 1 ? 1 : 0;

  const exactLinkByEff = new Map<number, number>(), linkScoreByEff = new Map<number, number>(), judgedCustomLink = new Map<number, LinkTarget>();
  const byOrd = new Map<number, { s: Scored; e: EffectEntry }>();
  shortlist.forEach((s, i) => { if (rows[i]) byOrd.set(s.ord, { s, e: rows[i]! }); });
  for (const lt of linkTargets) {
    const { s, link, target } = lt; if (link.e.length !== 1 || !target) continue;
    const eOrd = link.e[0]!, lvl = link.level === 'judged' ? 1.0 : 0.72;
    if (s.exact) {
      if (lvl * link.p > (exactLinkByEff.get(eOrd) ?? 0)) exactLinkByEff.set(eOrd, lvl * link.p);
      if (link.level === 'judged' && Object.keys(link.o[0] ?? {}).length > 0) judgedCustomLink.set(eOrd, lt);
    } else { const adj = Math.min(1, s.share * 2) * link.p * lvl; if (adj > (linkScoreByEff.get(eOrd) ?? 0)) linkScoreByEff.set(eOrd, adj); }
    if (!byOrd.has(eOrd)) { const added: Scored = { ord: eOrd, matched: s.matched, score: s.score, pq: s.pq, order: s.order, share: 1, exact: false }; allOut.push(added); byOrd.set(eOrd, { s: added, e: target }); }
  }

  const queryTriggeredCat = (cat: string) => coveredStem(stem(cat)) || Boolean(catTriggers.get(cat) && tokens.some((t) => t.fs.some((f) => catTriggers.get(cat)!.has(f))));
  const qNg = ngramVec(nonScene.map((t) => t.w)), qDistStems = nonScene.map((t) => t.st), saidSpace = ` ${rawAll.join(' ')} `;
  const rw = calibration.rank, pw = calibration.prob, fw = calibration.fit;
  const scoredItems: { s: Scored; e: EffectEntry; cat: string; slugCovCnt: number; scope: EffectScope; scopeBias: number; unaskedSpecial: number; unreqSpecialWords: number; styleClash: number; directElemConflict: boolean; visMissed: boolean; weakVisOnlyMatch: boolean; f: Record<string, number>; rankScore: number; rawMainCov: number; rarestCovAll: number; meaningCov: number; semTitleCov: number; unreqMass: number; headCov: number; headTitleHit: number; headNonVfxNoTitle: number; headTitleMissed: number; headNoTitle: number; headTitleShare: number; headLowDfMiss: number; shortMinTokCov: number; candHeadUnk: number; missed: string[] }[] = [];

  for (const { s, e } of byOrd.values()) {
    const dot = e.id.indexOf('.'), cat = dot >= 0 ? e.id.slice(0, dot) : e.id, slug = dot >= 0 ? e.id.slice(dot + 1) : e.id;
    const titleWords = words(e.title).filter(isContent), slugWords = words(slug.replace(/-/g, ' ')).filter(isContent);
    const titleStems = [...new Set(titleWords.map(stem))], slugStems = [...new Set(slugWords.map(stem))], checkStems = titleStems.length ? titleStems : slugStems;
    const fe = fullEx.get(s.ord) ?? 0, se = subEx.get(s.ord) ?? 0, sge = singleEx.get(s.ord) ?? 0;
    const exLink = exactLinkByEff.get(s.ord) ?? 0, linkEv = linkScoreByEff.get(s.ord) ?? 0, evtHit = eventOrdHits.has(s.ord) ? 1 : 0;
    const styleClash = fe >= 100 || !forbiddenClash?.size ? 0 : effectStyleClash({ id: e.id, title: e.title, category: cat }, undefined, '', forbiddenClash);

    // Scope alignment: short everyday queries strongly prefer plain; scenes & specials win only when requested.
    const scope = e.scope ?? fallbackScope(e);
    const idMatchesTitle = scopeOverlap(scopeWords(`${cat} ${slug}`), scopeWords(e.title));
    const slugCovCnt = slugStems.filter((st) => coveredStem(st)).length;
    const titleCovCnt = checkStems.filter((st) => coveredStem(st)).length;
    const slugCovWithOcc = hasOccSplit ? slugStems.filter((st) => coveredStem(st) || Boolean(occCoveredStem?.(st))).length : slugCovCnt;
    const titleCovWithOcc = hasOccSplit ? checkStems.filter((st) => coveredStem(st) || Boolean(occCoveredStem?.(st))).length : titleCovCnt;
    const effSlugCovCnt = slugCovCnt > 0 ? slugCovWithOcc : slugCovCnt;
    const effTitleCovCnt = titleCovCnt > 0 ? titleCovWithOcc : titleCovCnt;
    const slugCovFrac = slugStems.length ? effSlugCovCnt / slugStems.length : 0;
    const titleCovFrac = checkStems.length ? effTitleCovCnt / checkStems.length : 0;
    const unreqSlugCnt = slugStems.length - effSlugCovCnt;
    const catUnreqElem = elemSet.has(cat) && !reqElems.has(cat) && !coveredStem(stem(cat)) ? 1 : 0;
    const unreqSpecialWords = unreqSlugCnt + catUnreqElem;
    // Exact 2-word core compound (<cat>.<w1>-<w2> whose full slug is requested in a short query): never demote as an unrequested special.
    const exactCoreCompound = scope !== 'scene' && isShortQuery && slugStems.length === 2 && unreqSlugCnt === 0 && nonScene.length <= 3;
    const domainMismatchScene = scope === 'scene' && !idMatchesTitle && fe < 100 && nonScene.length <= 4
      && !(isShortQuery ? slugStems.length >= 2 && slugCovFrac >= 0.5 : slugCovFrac >= 0.5);
    const propScenePartial = scope === 'scene' && idMatchesTitle && isShortQuery && fe < 100
      && !(slugCovFrac >= 0.75 && titleCovFrac >= 0.75);
    const propSceneStrongOverlap = propScenePartial && unreqSlugCnt <= 1 && slugCovFrac >= 0.5 && (effSlugCovCnt >= 2 || titleCovFrac >= 0.5);
    const shortPropScene = propScenePartial && !propSceneStrongOverlap;
    const unaskedScene = domainMismatchScene || shortPropScene ? 1.0 : 0;
    const specialRequestedShort = exactCoreCompound
      || (slugStems.length > 0 && unreqSlugCnt === 0 && catUnreqElem === 0 && titleCovFrac >= 0.65)
      || (effSlugCovCnt >= 2 && slugCovFrac >= 0.65 && catUnreqElem === 0);
    const specialUncovered = scope === 'special' && fe < 100 && (isShortQuery
      ? !specialRequestedShort
      : !(slugCovFrac >= 0.75 && titleCovFrac >= 0.75) && !(slugCovFrac >= 1 && titleCovFrac >= 0.65));
    const unaskedSpecial = specialUncovered ? (isShortQuery ? 1.0 : 0.25) : 0;

    const effElems = effectElementsOf(e, elemSet, elemWordMap);
    const unaskedElems = [...effElems].filter((el) => !reqElems.has(el) && !coveredStem(stem(el)));
    const hasReqElemInCand = [...reqElems].some((el) => effElems.has(el));
    const anyElemConflict = unaskedElems.length > 0;
    const directElemConflict = fe < 100 && reqElems.size > 0 && anyElemConflict && !hasReqElemInCand;
    const exactTrusted = fe >= 100 || (styleClash === 0 && !directElemConflict && ((scope === 'plain' && (fe >= 20 || exLink >= 0.6)) || (!unaskedScene && !unaskedSpecial && (fe >= 22 || exLink >= 0.6))));
    const tokVal = (ti: number, t: RoleToken) => {
      let v = tokMaps[ti]!.get(s.ord) ?? 0;
      if (v < 8 && t.elId && !anyElemConflict && (e.elemental || e.variants.some((vn) => vn.toLowerCase() === t.elId))) v = Math.max(v, 8);
      return exactTrusted ? Math.max(v, 10) : v;
    };
    let mainNum = 0, mainDen = 0, meanNum = 0, meanDen = 0, meanKnownDen = 0, titleHitNum = 0, matchedKnownCnt = 0, minNonSceneCov = 1;
    const missedWords: string[] = [];
    for (let ti = 0; ti < tokens.length; ti++) {
      const t = tokens[ti]!; if (t.isManner || t.colTheme || t.role === 'scene') continue;
      const wIdf = 0.35 + 1.25 * t.df.idfAll, wt = wIdf * (t.role === 'main' ? 1.25 : t.role === 'element_color' ? 0.9 : 0.72), v = tokVal(ti, t), frac = Math.min(1, v / 10);
      meanDen += wt; meanNum += wt * frac;
      if (frac < minNonSceneCov) minNonSceneCov = frac;
      if (!t.isOov) { meanKnownDen += wt; if (v >= 6) matchedKnownCnt++; }
      if (v >= 9.2) titleHitNum += wt;
      if (t.role === 'main') { mainDen += wIdf; mainNum += wIdf * frac; }
      if (v < 4 && !t.elId && !exactTrusted) missedWords.push(t.w);
    }
    const mainCov = mainDen ? mainNum / mainDen : (meanDen ? meanNum / meanDen : 0), meaningCov = meanDen ? meanNum / meanDen : 0;
    const meaningCovKnown = meanKnownDen ? Math.min(1, meanNum / meanKnownDen) : 0, titleHitCov = meanDen ? titleHitNum / meanDen : 0;
    const matchedFrac = knownNonScene.length ? matchedKnownCnt / knownNonScene.length : 0;
    const headRawVal = headTok && headIdx >= 0 ? tokVal(headIdx, headTok) : 10;
    const headCov = headTok && headIdx >= 0 ? Math.min(1, headRawVal / 10) : meaningCov;
    const headTitleHit = headTok && headIdx >= 0 ? (headRawVal >= 9.2 ? 1 : 0) : 1;
    // A rare real VFX word (e.g. "emp" -> energy.emp) that literally matches the candidate's title/slug is NOT unknown.
    const candHeadUnk = headUnknown && !(headRawVal >= 9.2 || fe >= 21) ? 1 : 0;
    const headLowDfMiss = headTok && !headTok.inKind && !headTok.elId && !headTok.isPart && headTok.df.title <= 4 && headRawVal < 6 ? 1 : 0;
    const headTitleMissed = headTok && headRawVal < 6 ? 1 : 0;
    const headNoTitle = headTok && headRawVal < 9.2 ? 1 : 0;
    const headTitleShare = headTok ? Math.min(1, ((headTok.df.title + 0.5) / (headTok.df.all + 5)) * 4) : 1;
    const shortMinTokCov = nonScene.length <= 3 ? minNonSceneCov : 1;
    const covFor = (list: readonly RoleToken[], fb: number) => {
      let num = 0, den = 0;
      for (const t of list) { const wt = 0.35 + 1.25 * t.df.idfAll; den += wt; num += wt * Math.min(1, tokVal(tokens.indexOf(t), t) / 10); }
      return den ? num / den : fb;
    };
    const topIdfCov = covFor(topSpecToks, meaningCovKnown), rarestCovAll = covFor(rarestAll, meaningCov), mainNpCov = covFor(mainNpToks, mainCov), phenomCov = covFor(phenomToks, mainCov);

    const visStrong = !hasOccSplit || (meaningCov >= 0.55 && headCov >= 0.55);
    let maxVisDirect = 0;
    if (hasOccSplit) {
      for (let ti = 0; ti < tokens.length; ti++) {
        const t = tokens[ti]!;
        if (t.isManner || t.colTheme || t.role === 'scene') continue;
        const rawV = tokMaps[ti]!.get(s.ord) ?? 0;
        if (rawV > maxVisDirect) maxVisDirect = rawV;
      }
    }
    let occCov = 0;
    let occEvtHit = false;
    if (hasOccSplit && fe < 100) {
      let occHitSum = 0;
      for (const om of occMaps) occHitSum += Math.min(1, (om.get(s.ord) ?? 0) / 10);
      occCov = occMaps.length ? occHitSum / occMaps.length : 0;
      occEvtHit = Boolean(occEventOrdHits?.has(s.ord));
    }
    // An effect genuinely IS BOTH when it directly names the visible thing in its own id/title (>= 9.5) AND strongly matches the occasion.
    const isBothMatch = hasOccSplit && fe < 100 && styleClash === 0 && maxVisDirect >= 9.5 && (occCov >= 0.45 || (occCov >= 0.25 && occEvtHit));
    const visMissed = hasOccSplit && fe < 100 && !isBothMatch && (meaningCov < 0.35 || (headCov < 0.35 && fe < 20));
    let extraCov = 0;
    if (hasModSplit && fe < 100 && extraMaps.length) {
      let extraSum = 0;
      for (let ei = 0; ei < extraMaps.length; ei++) {
        const ev = extraMaps[ei]!.get(s.ord) ?? 0;
        extraSum += Math.min(1, ev / 10);
        const ew = extraWords[ei];
        if (ew && ev < 4 && !ew.elId && !exactTrusted) missedWords.push(ew.w);
      }
      extraCov = extraSum / extraMaps.length;
    }
    const mainStrong = !hasModSplit || (meaningCov >= 0.50 && headCov >= 0.50);
    const mainMissed = hasModSplit && fe < 100 && meaningCov < 0.25 && headCov < 0.25 && rarestCovAll < 0.25 && fe < 20;
    let unreqMass = 0, matchedTitle = 0, maxUnreq = 0, semTitleSum = 0;
    const titleSet = new Set(titleStems);
    const scoreUnreq = (st: string, weight: number, inTitle: boolean) => {
      if (coveredStem(st)) { if (inTitle) { matchedTitle++; semTitleSum += 1; } return; }
      const info = dfInfo(st), r = 0.35 * info.idfAll + 0.65 * info.idfTitle;
      let bestDist = 0; for (const qs of qDistStems) { const d = distSim(qs, st); if (d > bestDist) bestDist = d; }
      if (inTitle) semTitleSum += bestDist;
      let disc = 1 - Math.min(0.85, bestDist * 1.4);
      // When a candidate already strongly matches the visible phenomenon (or is a true BOTH match), do not heavily penalize its occasion words.
      if (hasOccSplit && (visStrong || isBothMatch) && occCoveredStem?.(st)) disc *= 0.25;
      // When a candidate strongly matches the main thing before `with`/`featuring`/`plus`/`having`, do not penalize its matching extra words.
      if (hasModSplit && mainStrong && (titleCovCnt > 0 || slugCovCnt > 0 || fe >= 20) && extraCoveredStem?.(st)) {
        if (inTitle) semTitleSum += Math.max(0, 0.85 - bestDist);
        disc *= 0.05;
      }
      unreqMass += weight * disc * r * r; if (disc * r > maxUnreq) maxUnreq = disc * r;
    };
    for (const st of checkStems) scoreUnreq(st, 1.0, true);
    for (const st of slugStems) if (!titleSet.has(st)) scoreUnreq(st, 0.45, false);
    if (exactTrusted) { unreqMass *= 0.15; maxUnreq *= 0.15; }
    const semTitleCov = checkStems.length ? semTitleSum / checkStems.length : 0, fullMultiTitle = checkStems.length >= 2 && matchedTitle === checkStems.length ? 1 : 0;
    const headNonVfxNoTitle = headTok && !headTok.inKind && !headTok.elId && !headTok.isPart && headTok.df.title <= 5 && (headRawVal < 9.2 || unreqMass >= 0.6) ? 1 : 0;

    let qSemNum = 0, qSemDen = 0;
    const candStems = [...new Set([...checkStems, ...slugStems, stem(cat)])];
    for (const t of nonScene) {
      const wIdf = 0.35 + 1.25 * t.df.idfAll; qSemDen += wIdf;
      if (candStems.includes(t.st)) { qSemNum += wIdf; continue; }
      let best = 0; for (const cs of candStems) { const d = distSim(t.st, cs); if (d > best) best = d; }
      qSemNum += wIdf * best;
    }
    let elemMis = 0, catMis = 0;
    if (!exactTrusted) {
      for (const _el of unaskedElems) elemMis += reqElems.size > 0 ? 1.0 : 0.45;
      if ((cat === 'debuff' || cat === 'status' || cat === 'transition' || cat === 'footstep') && !queryTriggeredCat(cat)) catMis += 1.0;
      if ((cat === 'screen' || cat === 'ui' || cat === 'text') && !queryTriggeredCat(cat) && titleCovFrac < 0.5) catMis += 0.6;
    }
    const rawExactFeat = fe >= 100 ? 3.0 : fe >= 22 ? 1.0 : fe === 21 ? 0.85 : fe >= 20 ? 0.72 : 0;
    const exactFeat = fe < 100 && unaskedScene > 0 ? rawExactFeat * 0.25 : rawExactFeat;
    const ngSim = ngramCos(qNg, ngramVec([...titleWords, ...slugWords, ...e.variants.flatMap(nameWords), cat]));
    const varMatch = e.variants.some((v) => {
      const vp = words(String(v).replace(/([a-z0-9])([A-Z])/g, '$1 $2'));
      return vp.length > 0 && !vp.every((w) => manner(w) || Object.hasOwn(COLOR_WORDS, w)) && saidSpace.includes(` ${vp.join(' ')} `);
    }) ? 1 : 0;
    const effectivePlain = scope === 'plain' || (exactCoreCompound && !catUnreqElem);
    const f: Record<string, number> = {
      topIdfCov, phenomCov, mainNpCov, meaningCovKnown, matchedFrac, titleHitCov, semTitleCov, fullMultiTitle,
      pidsQueryCov: qSemDen ? qSemNum / qSemDen : 0, exactFeat, subExact: se, singleExact: sge, exLink, linkEv, evtHit, ngSim, varMatch,
      unreqMass: Math.min(3.5, unreqMass), maxUnreq, elemMis: Math.min(2.0, elemMis), catMis: Math.min(1.5, catMis), isHighQ: e.q >= 0.85 ? 1 : 0,
      headCov, isPlain: effectivePlain ? 1 : 0, shortPlain: isShortQuery && effectivePlain ? 1 : 0, unaskedScene,
    };
    const compoundBoost = exactCoreCompound && !catUnreqElem && nonScene.length >= 2 ? 0.45 : 0;
    const elemConflictBias = directElemConflict ? -2.2 : 0;
    // Occasion tie-break ONLY for candidates that genuinely match the visible phenomenon (so "both" beats "visible-only",
    // which decisively beats "occasion-only"); heavy penalty for occasion-only candidates.
    let occAdj = 0;
    if (hasOccSplit && fe < 100) {
      if (visMissed) {
        occAdj = -2.8;
      } else if (isBothMatch) {
        occAdj = Math.min(1.6, 1.35 * occCov + (occEvtHit ? 0.35 : 0));
      } else if (visStrong) {
        occAdj = Math.min(0.55, 0.45 * occCov + (occEvtHit ? 0.18 : 0));
      }
    }
    // Trailing-extra tie-break ONLY for candidates that genuinely match the main phrase; candidates that miss the
    // main phrase (matching only the trailing extra after `with`/`featuring`/`plus`/`having`) are strongly demoted.
    // A candidate that strongly matches BOTH the main phrase AND names the trailing extra in its own title/slug
    // (e.g. `water.fish-scatter-trails` for "scattering fish with green trails") wins over a main-only sibling.
    const extraDirectMatch = hasModSplit && fe < 100 && mainStrong && (titleCovCnt > 0 || slugCovCnt > 0 || fe >= 20)
      && (checkStems.some((st) => extraCoveredStem?.(st)) || slugStems.some((st) => extraCoveredStem?.(st)));
    let extraAdj = 0;
    if (hasModSplit && fe < 100) {
      if (mainMissed) {
        extraAdj = -2.6;
      } else if (extraDirectMatch && extraCov >= 0.35) {
        extraAdj = Math.min(1.5, 1.35 * extraCov);
      } else if (mainStrong && (titleCovCnt > 0 || slugCovCnt > 0 || fe >= 20)) {
        extraAdj = Math.min(0.65, 0.65 * extraCov);
      }
    }
    const clashBias = styleClash > 0 ? -2.8 * styleClash : 0;
    const weakVisOnlyMatch = hasOccSplit && fe < 100 && !isBothMatch && occCov === 0 && !occEvtHit && titleHitCov < 0.45 && fe < 21;
    const scopeBias = fe >= 100 ? 20
      : (isShortQuery ? (domainMismatchScene ? -2.4 : shortPropScene ? -2.0 : propSceneStrongOverlap ? -0.7 : unaskedSpecial > 0 ? -0.6 : compoundBoost)
      : domainMismatchScene ? -1.0 : 0) + elemConflictBias + occAdj + extraAdj + clashBias;
    let rankScore = scopeBias;
    for (const [k, w] of Object.entries(rw)) rankScore += w * (f[k] ?? 0);
    scoredItems.push({ s, e, cat, slugCovCnt, scope, scopeBias, unaskedSpecial, unreqSpecialWords, styleClash, directElemConflict, visMissed: visMissed || false, weakVisOnlyMatch, f, rankScore, rawMainCov: mainCov, rarestCovAll, meaningCov, semTitleCov, unreqMass: f.unreqMass!, headCov, headTitleHit, headNonVfxNoTitle, headTitleMissed, headNoTitle, headTitleShare, headLowDfMiss, shortMinTokCov, candHeadUnk, missed: missedWords });
  }

  scoredItems.sort((a, b) => b.rankScore - a.rankScore || b.e.q - a.e.q || a.s.ord - b.s.ord);
  const s0 = scoredItems[0]?.rankScore ?? 0, s1 = scoredItems[1]?.rankScore ?? s0 - 1, sMed = scoredItems[Math.min(4, scoredItems.length - 1)]?.rankScore ?? s0 - 1;
  const top3Slice = scoredItems.slice(0, 3);
  const top3AvgNorm = top3Slice.length ? Math.max(-2, Math.min(4, (top3Slice.reduce((sum, x) => sum + x.rankScore, 0) / top3Slice.length) / 3)) : -2;
  const inspectedOrds = new Set(scoredItems.map((x) => x.s.ord)), snapshots: CandidateFeatures[] = [];
  const prelim = scoredItems.map((item, idx) => {
    const { s, f, rankScore, rawMainCov, rarestCovAll, meaningCov, semTitleCov, unreqMass, headCov, headNonVfxNoTitle, headTitleMissed, candHeadUnk } = item;
    const isExactId = (fullEx.get(s.ord) ?? 0) >= 100;
    const rankNorm = Math.max(-2, Math.min(4, rankScore / 3));
    const top3EffNorm = Math.max(top3AvgNorm, rankNorm - 0.5);
    const effUnkRatio = candHeadUnk === 0 && headUnknown && oovCount === 1 ? 0 : unkRatio;
    const effShortHasOov = candHeadUnk === 0 && headUnknown && oovCount === 1 ? 0 : shortHasOov;
    const shortWeakHead = isShortQ && (item.headNoTitle || effShortHasOov) ? 1 : 0;
    const probFeat: Record<string, number> = {
      rarestCovAll, meaningCov, semTitleCov, unreqMass,
      lead12: idx === 0 ? Math.max(0, Math.min(2, s0 - s1)) : 0, leadMed: Math.max(-1, Math.min(3, rankScore - sMed)),
      headUnknown: candHeadUnk, unkRatio: effUnkRatio, rankNorm,
      headCov, headNonVfxNoTitle, headTitleMissed, shortWeakHead, logQlen,
    };
    const fitFeat: Record<string, number> = {
      rankNorm, top3EffNorm, oovRankPenalty: effUnkRatio * rankNorm, meaningCov, unreqMass,
      headCov, headNonVfxNoTitle, headTitleMissed, headUnknown: candHeadUnk, unkRatio: effUnkRatio,
      shortWeakHead, logQlen,
    };
    let z = pw.b; for (const [k, w] of Object.entries(pw.w)) z += w * (probFeat[k] ?? 0);
    const pCal = isExactId ? 0.99 : Math.round(sigmoid(z) * 10000) / 10000;
    let pFit = pCal;
    if (fw) {
      let zf = fw.b; for (const [k, w] of Object.entries(fw.w)) zf += w * (fitFeat[k] ?? 0);
      pFit = isExactId ? 0.99 : Math.round(sigmoid(zf) * 10000) / 10000;
    }
    const headBlocked = candHeadUnk === 1 && !(oovCount <= 1 && f.titleHitCov! >= 0.45 && pCal >= 0.68 && !(f.unaskedScene! > 0));
    const tooUnknown = oovCount >= 2 && effUnkRatio >= 0.45 && meaningCov < 0.28 && f.titleHitCov! < 0.22 && headCov < 0.75;
    const covOk = rarestCovAll >= 0.30 || rawMainCov >= 0.40 || f.mainNpCov! >= 0.38 || f.phenomCov! >= 0.45 || f.titleHitCov! >= 0.25 || f.singleExact! >= 0.22 || f.subExact! >= 0.45 || f.exactFeat! >= 0.5 || f.exLink! >= 0.5 || headCov >= 0.80;
    const mainCovered = isExactId || (!headBlocked && !tooUnknown && covOk);
    const passesClosest = fw ? pFit >= (calibration.fitP ?? 0.55) : pCal >= calibration.closestP;
    return { item, isExactId, probFeat, fitFeat, pCal, pFit, mainCovered, passesClosest };
  });

  // Job 5 step 2: on a short 1-3 word query, demote a special-scoped effect carrying unrequested extra
  // special words ONLY when a real plain candidate passes closest (or shares its category with p >= 0.15
  // when zero of the special's slug words were requested).
  const activePlains = isShortQuery ? prelim.filter((x) => x.item.scope === 'plain' && x.mainCovered && x.passesClosest) : [];
  const sameCatPlains = isShortQuery ? prelim.filter((x) => x.item.scope === 'plain' && x.pCal >= 0.15) : [];
  for (const x of prelim) {
    const { item } = x;
    if (item.unaskedSpecial <= 0 || x.isExactId) continue;
    const sameCatZeroSlug = item.slugCovCnt === 0 && sameCatPlains.some((pl) => pl.item.cat === item.cat);
    const strongPlainMatch = activePlains.some((pl) =>
      pl.item.meaningCov >= item.meaningCov - 0.10
      && pl.item.rarestCovAll >= item.rarestCovAll - 0.08
      && pl.item.headCov >= item.headCov - 0.15
      && pl.pCal >= x.pCal - 0.30,
    );
    if (sameCatZeroSlug || strongPlainMatch) {
      const extra = -0.55 - 0.30 * Math.min(3, Math.max(1, item.unreqSpecialWords));
      item.scopeBias += extra;
      item.rankScore += extra;
      (x as { demoted?: boolean }).demoted = true;
    }
  }

  for (const row of prelim) {
    const { item, isExactId, probFeat, fitFeat, pCal, pFit, mainCovered, passesClosest } = row;
    const { s, e, scopeBias, styleClash, directElemConflict, visMissed, weakVisOnlyMatch, f, rankScore, missed } = item;
    const sceneCapped = !isExactId && ((f.unaskedScene ?? 0) > 0 || Boolean((row as { demoted?: boolean }).demoted) || styleClash > 0 || directElemConflict || visMissed || weakVisOnlyMatch);
    const effMainCovered = mainCovered && !visMissed;
    const outcome: FindOutcome = effMainCovered && !sceneCapped && pCal >= calibration.matchP && passesClosest ? 'match' : effMainCovered && passesClosest ? 'closest' : 'nothing_fits';
    s.sentenceP = pCal; s.pq = pCal * e.q; s.order = 1000 + rankScore; s.mainCovered = effMainCovered; s.outcome = outcome; s.corpusMissed = missed;
    const customLt = judgedCustomLink.get(s.ord);
    if (customLt) { customLt.s.sentenceP = pCal; customLt.s.pq = pCal * e.q; customLt.s.order = 1000 + rankScore + 0.01; customLt.s.mainCovered = mainCovered; customLt.s.outcome = outcome; customLt.s.corpusMissed = missed; }
    if (capture) snapshots.push({ ord: s.ord, id: e.id, title: e.title, scope: e.scope ?? fallbackScope(e), scopeBias, rank: f, prob: probFeat, fit: fitFeat, rankScore, p: pCal, pFit, mainCovered, outcome });
  }

  for (const s of allOut) {
    if (s.preserved || inspectedOrds.has(s.ord)) continue;
    if (s.ord >= effects) {
      const lt = linkTargets.find((x) => x.s === s);
      if (lt && lt.link.level === 'judged' && lt.link.e.length === 2 && lt.s.exact) { s.order = 1000 + s0 + 0.5; s.mainCovered = true; s.outcome = lt.link.p >= WEAK_P ? 'match' : 'closest'; continue; }
      if (lt && judgedCustomLink.get(lt.link.e[0]!) === lt) continue;
    }
    s.order = -1000 + s.order; s.mainCovered = false; s.outcome = 'nothing_fits';
  }
  if (capture) capture(snapshots);
}

function smallFixtureRefine(
  p: Plan, hits: Ranking['hits'], subjects: number, shortlist: Scored[], rows: EffectEntry[],
  prior: Map<number, number>, priors: Priors, lookup: Lookup, effects: number, elements: readonly string[], linkTargets: LinkTarget[],
  forbiddenClash?: ReadonlySet<string>,
) {
  const said = new Set<string>();
  for (const w of p.all) { said.add(w); for (const f of forms(w)) said.add(f); for (const s of own(SYNONYMS, w) ?? own(SYNONYMS, stem(w)) ?? []) { said.add(s); said.add(stem(s)); } }
  const covered = (st: string) => said.has(st) || forms(st).some((f) => said.has(f));
  const reqTokens = p.tokens.map((t, i) => ({ t, i })).filter(({ t }) => !t.optional);
  const subjectsSet = new Set(reqTokens.flatMap(({ t }) => (t.alternatives ?? [t.token]).flatMap(forms)));
  const pStr = (n: number, hi: boolean) => (n >= 2 ? Math.min(1, (hi ? 0.9 : 0.68) + (n - 2) * 0.08) : (hi ? 0.82 : 0.55));
  const names = new Map<number, number>();
  for (const pr of [...(p.phrases ?? []), ...(p.subPhrases ?? [])]) {
    const list = lookup.get('=' + pr) ?? [], n = pr.split(' ').filter((w) => !STOP_WORDS.has(w)).length;
    if (n) for (let i = 0; i + 1 < list.length; i += 2) {
      const ord = list[i]!, w = Math.floor(list[i + 1]! / PRIOR_SCALE);
      if (ord < effects && w >= 20 && w <= 22) names.set(ord, Math.max(names.get(ord) ?? 0, pStr(n, w >= 21) * (w === 21 && n > 1 ? 0.8 : 1)));
    }
  }
  const verbs = new Set<string>();
  for (const m of p.all.join(' ').matchAll(/\b(\w+) (\w{3,}s) (?:\w+ ){0,8}and (\w{3,}s)\b/g)) if (SCENE_WORDS.has(m[1]!)) { verbs.add(m[2]!); verbs.add(m[3]!); }
  const actions = p.tokens.flatMap((t, i) => (!t.optional && verbs.has(t.token) ? [i] : []));
  const elTokens = reqTokens.flatMap(({ t, i }) => {
    const w = t.token, at = w === 'fire' ? p.all.indexOf('fire') : -1;
    if (at >= 0 && (GUNFIRE_BEFORE.has(p.all[at - 1] ?? '') || p.all[at + 1] === 'rate')) return [];
    const elId = own(ELEMENT_ALIASES, w) ?? w;
    return elements.includes(elId) ? [{ i, elId }] : [];
  });
  for (const { s, link, target } of linkTargets) if (link.level === 'compiled' && target) {
    const unm = [...new Set(words(target.title).filter(isIdWord).map(stem))].filter((st) => !covered(st)).length;
    if (unm >= 2) { const sc = 1 / (1 + 0.35 * unm); s.share *= sc; s.pq *= sc; s.order *= sc; }
  }
  const { elemSet: sfElemSet, elemWordMap: sfElemWordMap } = makeElemWordMap(elements);
  const sfReqElems = new Set(elTokens.map((x) => x.elId));
  shortlist.forEach((s, i) => {
    const e = rows[i]; if (!e || s.preserved) return;
    const q = prior.get(s.ord) ?? e.q, qMod = 0.75 + 0.25 * q;
    const sfEffElems = effectElementsOf(e, sfElemSet, sfElemWordMap);
    const sfUnasked = [...sfEffElems].filter((el) => !sfReqElems.has(el) && !covered(stem(el)));
    const sfHasReq = [...sfReqElems].some((el) => sfEffElems.has(el));
    const sfDirectConflict = !s.exact && sfReqElems.size > 0 && sfUnasked.length > 0 && !sfHasReq;
    if (!s.exact && subjects >= 2 && elTokens.length && sfUnasked.length === 0) {
      const missEl = elTokens.filter(({ i: idx, elId }) => !hits[idx]?.has(s.ord) && (e.elemental || e.variants.some((v) => v.toLowerCase() === elId)));
      if (missEl.length && reqTokens.some(({ i: idx }) => !elTokens.some((et) => et.i === idx) && (hits[idx]?.get(s.ord) ?? 0) >= 8)) {
        s.score += missEl.length * 8; s.matched += missEl.length;
        s.sentenceP = Math.max(s.sentenceP ?? 0, priors.own * ownFit(s.score, subjects) ** 2); s.pq = s.sentenceP * q; s.order = Math.max(s.order, s.pq);
      }
    }
    const fit = ownFit(s.score, subjects), tParts = words(e.title).filter((w) => !STOP_WORDS.has(w)), foundT = tParts.filter((w) => forms(w).some((f) => said.has(f)));
    const titleFit = foundT.some((w) => forms(w).some((f) => subjectsSet.has(f)))
      ? (tParts.length === foundT.length ? pStr(tParts.length, true) : foundT.length >= 2 && foundT.every((w) => said.has(stem(w))) ? 0.9 * foundT.length / tParts.length : 0) : 0;
    const phraseId = names.get(s.ord) ?? 0, tStems = [...new Set(words(e.title).filter(isIdWord).map(stem))];
    const tUnm = tStems.filter((st) => !covered(st)).length;
    if (p.phrases && !s.exact) {
      const id = actions.length >= 2 && actions.every((idx) => !hits[idx]?.has(s.ord)) ? 0 : Math.max(titleFit, phraseId, phraseId && titleFit ? Math.min(0.9, phraseId + 0.2 * titleFit) : 0);
      s.sentenceP = priors.own * Math.max(fit ** 2, 0.65 * id + 0.35 * fit); s.pq = s.sentenceP * q; s.order = priors.own * (0.55 * id + 0.45 * fit) * qMod;
    } else if (!p.phrases && !s.exact) {
      const strongSubj = subjects >= 3 || s.score >= 8 * subjects;
      const id = Math.max(tUnm === 0 && strongSubj && s.matched >= 2 && s.matched * 2 >= subjects && tParts.length <= 2 && foundT.length === tParts.length ? titleFit : 0, phraseId >= 0.63 ? phraseId : 0);
      if (id > 0) {
        const np = priors.own * Math.max(fit ** 2, 0.55 * id + 0.45 * fit);
        if (np > (s.sentenceP ?? priors.own * fit ** 2)) { s.sentenceP = np; s.pq = np * q; s.order = Math.max(s.order, np * qMod); }
      }
    }
    if (!s.exact) {
      const ctx = [...p.all, ...(p.context ?? [])];
      if ((tStems.includes('heal') || tStems.includes('healing')) && !ctx.some((w) => /^(?:heal|healing|cure|regen|ally|restore)/.test(w))) {
        s.sentenceP = (s.sentenceP ?? priors.own * fit ** 2) * 0.4; s.pq = s.sentenceP * q; s.order *= 0.4;
      }
    }
    if (!s.exact && subjects >= 2) {
      const sStems = [...new Set(words(e.id.slice(e.id.indexOf('.') + 1).replace(/-/g, ' ')).filter(isIdWord).map(stem))];
      const minUnm = Math.min(tUnm, sStems.filter((st) => !covered(st)).length);
      if (minUnm >= 2) {
        const sc = 1 / (1 + 0.35 * Math.min(4, minUnm));
        s.sentenceP = (s.sentenceP ?? priors.own * fit ** 2) * sc; s.pq = s.sentenceP * q; s.order *= sc / (1 + 0.25 * Math.min(4, minUnm - 1));
      } else if (tUnm >= 1 && (subjects >= 3 || s.score >= 8 * subjects)) {
        s.order *= 0.88;
      }
      if (!p.phrases && e.variants.length && s.matched >= subjects) {
        const saidSp = ` ${p.all.join(' ')} `;
        if (e.variants.some((v) => { const vp = words(String(v).replace(/([a-z0-9])([A-Z])/g, '$1 $2')); return vp.length > 0 && !vp.every((w) => manner(w) || Object.hasOwn(COLOR_WORDS, w)) && saidSp.includes(` ${vp.join(' ')} `); })) s.order *= 1.2;
      }
    }
    // Small-fixture trailing-extra refinement: break ties among candidates that already match the main phrase.
    if (p.modExtra?.length && s.matched >= subjects) {
      const extraIdxs = p.tokens.flatMap((t, idx) => (t.queryRole === 'extra' ? [idx] : []));
      if (extraIdxs.length) {
        let extraSum = 0;
        for (const idx of extraIdxs) {
          const v = hits[idx]?.get(s.ord) ?? 0;
          if (v >= 6) extraSum += 1;
          else if (v >= 4) extraSum += 0.85;
          else if (v > 0) extraSum += 0.6;
        }
        if (extraSum > 0) s.order *= 1 + 0.35 * (extraSum / extraIdxs.length);
      }
    }
    if (sfDirectConflict) {
      s.exact = false;
      s.sentenceP = (s.sentenceP ?? priors.own * fit ** 2) * 0.25;
      s.pq = s.sentenceP * q;
      s.order *= 0.25;
    }
    if (e.id !== p.phrase && forbiddenClash?.size) {
      const clash = effectStyleClash({ id: e.id, title: e.title }, undefined, '', forbiddenClash);
      if (clash > 0) {
        s.exact = false;
        s.sentenceP = (s.sentenceP ?? priors.own * fit ** 2) * 0.25;
        s.pq = s.sentenceP * q;
        s.order *= 0.25;
      }
    }
  });
}

const EVENT_WEIGHT = 6, EVENT_MATCH_WEIGHT = 8;

function answering(events: readonly string[], lookup: Lookup, effects: number): Map<number, number> {
  const out = new Map<number, number>(), scenery = new Set<number>();
  const ambient = lookup.get('ambient') ?? [];
  for (let i = 0; i + 1 < ambient.length; i += 2) if (Math.floor(ambient[i + 1]! / PRIOR_SCALE) >= 10) scenery.add(ambient[i]!);
  for (const name of events) {
    let both: Map<number, number> | undefined;
    for (const word of name.split('.')) {
      const list = lookup.get(stem(word)) ?? [], next = new Map<number, number>();
      for (let i = 0; i + 1 < list.length; i += 2) {
        const ord = list[i]!;
        if (ord < effects && Math.floor(list[i + 1]! / PRIOR_SCALE) >= EVENT_WEIGHT && (!both || both.has(ord))) next.set(ord, list[i + 1]!);
      }
      both = next;
    }
    for (const [ord, value] of both ?? []) if (!scenery.has(ord)) out.set(ord, value);
  }
  return out;
}

function scoring(
  p: Plan, lookup: Lookup, effects: number, priors: Priors,
  kinds: readonly KindEntry[] = [], themes: readonly string[] = [], elements: readonly string[] = [],
  calibration: FindCalibration = FIND_CALIBRATION, capture?: (items: CandidateFeatures[]) => void, look?: string,
): Ranking {
  if (p.events && effects < 50) {
    const { events: _named, ...wordsOnly } = p;
    const plain = scoring(wordsOnly, lookup, effects, priors, kinds, themes, elements, calibration, undefined, look);
    if (plain.top.some((s) => (s.ord < effects ? s.sentenceP ?? priors.own * ownFit(s.score, subjectCount(p)) ** 2 : s.pq) >= WEAK_P)) return plain;
  }
  const hasOccSplit = Boolean(p.roles?.hasVisibleAndOccasion);
  const corpusMode = effects >= 50 && !p.ns && !p.tokens.some((t) => HAS_CJK.test(t.token));
  // Never silently demote an OOV or ultra-rare (< 5 effects) concrete subject after `with`/`featuring`/`plus`/`having`:
  // trailing modifier precedence only applies when the extra consists of known VFX vocabulary so unanswerable queries
  // and specific rare-subject constraints remain visible to calibration.
  let hasModSplit = Boolean(p.modMain?.length && p.modExtra?.length);
  if (hasModSplit && corpusMode) {
    for (const w of p.modExtra!) {
      if (STOP_WORDS.has(w) || FUNCTION_WORDS.has(w) || MODIFIER_CONJ.has(w) || manner(w) || Object.hasOwn(COLOR_WORDS, w)) continue;
      let df = 0;
      const probeKeys = new Set<string>([stem(w), ...forms(w)]);
      for (const syn of own(SYNONYMS, w) ?? own(SYNONYMS, stem(w)) ?? []) { probeKeys.add(syn); probeKeys.add(stem(syn)); }
      for (const k of probeKeys) {
        const list = lookup.get(k);
        if (!list) continue;
        let cnt = 0;
        for (let i = 0; i + 1 < list.length; i += 2) if (list[i]! < effects) cnt++;
        if (cnt > df) df = cnt;
      }
      if (df < 5) { hasModSplit = false; break; }
    }
  }
  const forbiddenClash = look ? forbiddenClashMarkers(look, p.phrase) : undefined;
  const hits: Ranking['hits'] = [], matched = new Map<number, number>(), total = new Map<number, number>(), prior = new Map<number, number>(), size = new Map<number, number>();
  const note = (ord: number, value: number): number => {
    if (!prior.has(ord)) prior.set(ord, (value % PRIOR_SCALE) / (PRIOR_SCALE - 1));
    const raw = Math.floor(value / PRIOR_SCALE);
    if (ord < effects) return raw;
    size.set(ord, raw % 16); return Math.floor(raw / 16);
  };
  const subjects = hasModSplit ? subjectCount(p) : Math.max(1, p.tokens.filter((t) => !t.optional || t.queryRole === 'extra').length);
  const context = subjects < p.tokens.length ? new Map<number, number>() : undefined;
  const excluded = new Set<number>();
  for (const word of p.excluded ?? []) {
    const list = lookup.get(stem(word)) ?? [];
    for (let i = 0; i + 1 < list.length; i += 2) if (list[i]! < effects && Math.floor(list[i + 1]! / PRIOR_SCALE) === 10) excluded.add(list[i]!);
  }
  const declared = p.events && answering(p.events.events, lookup, effects);
  const strong = new Set<number>(), paramHits = new Map<number, number>(), aboutHits = new Map<number, number>();
  const stage1 = new Map<number, number>(), stage1Occ = new Map<number, number>(), stage1Extra = new Map<number, number>(), effByStem = new Map<string, Map<number, number>>();
  const logN = Math.log(effects + 1);

  for (const { token, alts, optional: rawOptional, alternatives: altWords, queryRole: rawQueryRole } of p.tokens) {
    const queryRole = !hasModSplit && rawQueryRole === 'extra' ? undefined : rawQueryRole;
    const optional = !hasModSplit && rawQueryRole === 'extra' ? false : rawOptional;
    const a = new Map<number, number>(), b = new Map<number, number>(), s = new Map<number, number>(), direct = new Map<number, number>();
    const effMap = corpusMode && !altWords ? new Map<number, number>() : undefined;
    const into = (m: Map<number, number>, ord: number, v: number) => { if (v > (m.get(ord) ?? 0)) m.set(ord, v); };
    const extraAlts: Alt[] = corpusMode ? forms(token).slice(1).map((key): Alt => ({ key, factor: 0.94, group: 's' })) : [];
    const elAlias = corpusMode ? (own(ELEMENT_ALIASES, token) ?? own(ELEMENT_ALIASES, stem(token))) : undefined;
    if (elAlias && stem(elAlias) !== stem(token)) extraAlts.push({ key: stem(elAlias), factor: 0.85, group: 's' });
    for (const alt of [...alts, ...extraAlts]) {
      const target = alt.group === 'a' ? a : alt.group === 'b' ? b : s;
      const isDirect = alt.group === 'a' && !alt.prefix && alt.factor === 1 && alt.value === undefined;
      for (const key of alt.prefix ? [...(lookup.prefixes?.(alt.key) ?? [])].filter((k) => k !== alt.key) : [alt.key]) {
        const list = lookup.get(key); if (!list) continue;
        for (let i = 0; i + 1 < list.length; i += 2) {
          const ord = list[i]!, raw = note(ord, list[i + 1]!), v = alt.value ?? raw * alt.factor;
          into(target, ord, v);
          if (ord < effects) { if (effMap) into(effMap, ord, v); if (isDirect) into(direct, ord, raw); }
        }
      }
    }
    for (const [ord, v] of b) if (!a.has(ord)) a.set(ord, v);
    for (const [ord, v] of s) into(a, ord, v);
    if (effMap) effByStem.set(stem(token), effMap);
    if (declared && p.events!.said.includes(token)) for (const [ord, value] of declared) { note(ord, value); into(a, ord, EVENT_MATCH_WEIGHT); }
    hits.push(a);
    const isOccOrLook = queryRole === 'occasion' || queryRole === 'look' || queryRole === 'extra';
    const optWeight = isOccOrLook ? 0 : (optional ? 0.3 : 1.0);
    const idfBase = corpusMode ? (0.35 + 1.25 * Math.log((effects + 1) / ((effMap?.size ?? a.size) + 1)) / logN) : 1;
    const idfW = idfBase * optWeight;
    for (const [ord, v] of a) {
      if (v <= 0) continue;
      if (corpusMode && ord < effects) {
        if (queryRole === 'occasion') stage1Occ.set(ord, (stage1Occ.get(ord) ?? 0) + idfBase * 0.35 * Math.min(1, v / 10));
        else if (queryRole === 'extra') stage1Extra.set(ord, (stage1Extra.get(ord) ?? 0) + idfBase * 0.60 * Math.min(1, v / 10));
        else if (idfW > 0) stage1.set(ord, (stage1.get(ord) ?? 0) + idfW * Math.min(1, v / 10));
      }
      if (optional && context) { if (v >= 8) context.set(ord, (context.get(ord) ?? 0) + 1); continue; }
      matched.set(ord, (matched.get(ord) ?? 0) + 1); total.set(ord, (total.get(ord) ?? 0) + v);
      if (ord < effects) {
        if (v >= 7) strong.add(ord);
        const raw = direct.get(ord);
        if (raw === 5 && v === 5) paramHits.set(ord, (paramHits.get(ord) ?? 0) + 1);
        else if (raw === 3 && v === 3) aboutHits.set(ord, (aboutHits.get(ord) ?? 0) + 1);
      }
    }
  }
  // Only candidates that already have primary Stage 1 evidence receive an occasion or trailing-extra shortlist boost.
  if (hasOccSplit && corpusMode) {
    for (const [ord, occBonus] of stage1Occ) {
      if ((stage1.get(ord) ?? 0) > 0) stage1.set(ord, stage1.get(ord)! + occBonus);
    }
  }
  if (hasModSplit && corpusMode) {
    for (const [ord, extraBonus] of stage1Extra) {
      if ((stage1.get(ord) ?? 0) > 0) stage1.set(ord, stage1.get(ord)! + extraBonus);
    }
  }
  const literal = lookup.get(exactKey(p)) ?? [], coreExact = p.core && !(p.ns && !p.gloss && literal.length) ? lookup.get(exactKey(p, p.core)) ?? [] : [];
  const singular = singularCore(p), singularExact = singular ? lookup.get(exactKey(p, singular)) ?? [] : [];
  const exact = [...literal, ...coreExact, ...singularExact], whole = new Map<number, number>();
  for (let i = 0; i + 1 < exact.length; i += 2) {
    const ord = exact[i]!, w = note(ord, exact[i + 1]!);
    if (ord < effects && w === PRESET_ID && p.phrase.includes('.')) {
      const pq = priors.own * (prior.get(ord) ?? 1);
      return { hits, top: [{ ord, matched: p.tokens.length, score: w, pq, order: pq * specificity(w), share: 1, exact: true, preserved: true, mainCovered: true, outcome: 'match' }] };
    }
    whole.set(ord, Math.max(w, whole.get(ord) ?? 0)); matched.set(ord, p.tokens.length);
    total.set(ord, Math.max(total.get(ord) ?? 0, 10 * p.tokens.length) + w);
    if (corpusMode && ord < effects) stage1.set(ord, (stage1.get(ord) ?? 0) + 3.0);
  }
  if ((hasOccSplit || hasModSplit) && corpusMode && !p.ns) {
    // Boost visible/main-phrase exact matches into the Stage 1 shortlist without marking them as full-query exact overrides.
    const visProbes = new Set<string>([
      ...(hasOccSplit ? [p.roles!.visibleQuery, p.visibleCore ?? ''] : []),
      ...(hasModSplit ? [p.modMain!.join(' '), p.mainCore ?? ''] : []),
    ].filter(Boolean));
    for (const single of [p.visibleCore, p.mainCore]) {
      if (single && !single.includes(' ')) {
        const sv = stem(single);
        if (sv !== single) visProbes.add(sv);
      }
    }
    for (const vp of visProbes) {
      const list = lookup.get(exactKey(p, vp));
      if (!list) continue;
      for (let i = 0; i + 1 < list.length; i += 2) {
        const ord = list[i]!, raw = note(ord, list[i + 1]!);
        if (ord < effects && raw >= 20 && raw <= 22) {
          stage1.set(ord, (stage1.get(ord) ?? 0) + 2.8);
          if (!matched.has(ord)) { matched.set(ord, 1); total.set(ord, raw); }
        }
      }
    }
  }
  const subEx = new Map<number, number>();
  if (corpusMode) {
    for (const pr of [...(p.phrases ?? []), ...(p.subPhrases ?? [])]) {
      const list = lookup.get('=' + pr); if (!list) continue;
      const multi = pr.includes(' '), prW = multi ? pr.split(' ').length : 1;
      for (let i = 0; i + 1 < list.length; i += 2) {
        const ord = list[i]!, raw = note(ord, list[i + 1]!);
        if (ord < effects && raw >= 20 && raw <= 22) {
          stage1.set(ord, (stage1.get(ord) ?? 0) + (multi ? 1.2 : 0.7));
          if (!matched.has(ord)) { matched.set(ord, 1); total.set(ord, raw); }
          if (multi && pr !== p.phrase && pr !== p.core && (!hasOccSplit || (pr !== p.roles!.visibleQuery && pr !== p.visibleCore))) {
            const v = (raw >= 22 ? 0.92 : raw === 21 ? 0.80 : 0.70) * (prW >= 3 ? 1.15 : 1.0);
            if (v > (subEx.get(ord) ?? 0)) subEx.set(ord, v);
          }
        }
      }
    }
    if (declared) for (const [ord, val] of declared) {
      note(ord, val); stage1.set(ord, (stage1.get(ord) ?? 0) + 0.7);
      if (!matched.has(ord)) { matched.set(ord, 1); total.set(ord, EVENT_MATCH_WEIGHT); }
    }
  }
  const out: Scored[] = [];
  for (const [ord, m] of matched) {
    if (excluded.has(ord) && !whole.has(ord)) continue;
    let sc = total.get(ord) ?? 0;
    const q = prior.get(ord) ?? 1;
    if (ord < effects && !whole.has(ord) && subjects >= 2 && strong.has(ord)) {
      const ph = paramHits.get(ord) ?? 0, ah = aboutHits.get(ord) ?? 0;
      if (ph > 0) sc += ph * 3;
      if (ah > 0) sc += ah * (ph > 0 ? 4 : 3);
    }
    const rawFit = ownFit(sc, subjects);
    const share = whole.has(ord) ? 1 : NEAR_LINK * Math.min(1, m / Math.max(1, size.get(ord) ?? 1)) * rawFit;
    const pq = ord < effects ? priors.own * rawFit ** 2 * q : q * share;
    out.push({ ord, matched: whole.has(ord) ? m : m + (context?.get(ord) ?? 0), score: sc, pq, order: pq * specificity(whole.get(ord) ?? 0), share, exact: whole.has(ord) });
  }
  if (p.ns || !out.length) return { hits, top: out.sort(byScore) };

  out.sort(byScore);
  if (corpusMode) {
    const shortlist = out.filter((s) => s.ord < effects).sort((a, b) => ((stage1.get(b.ord) ?? 0) - (stage1.get(a.ord) ?? 0)) || byScore(a, b)).slice(0, 80);
    const linksOnly = out.filter((s) => s.ord >= effects);
    const linkCandidates = [...new Set([...linksOnly.filter((s) => s.exact), ...linksOnly.slice(0, 50)])].slice(0, 50);
    // Run primary corpus analysis strictly on the main noun phrase (before `with`/`featuring`/`plus`/`having`) and
    // visible phenomenon (when an occasion prefix/suffix is split).
    const analysisWords = hasModSplit ? p.modMain! : (hasOccSplit ? p.roles!.visible : p.all);
    const analysis = assignWordRoles(analysisWords, lookup, effects, kinds, themes, elements);
    const { rawAll, tokens, declaredEvents, elemWordMap } = analysis, revSyn = revSynonyms(), said = new Set<string>(), qStems = new Set(tokens.map((t) => t.st));
    for (const w of rawAll) {
      said.add(w); for (const f of forms(w)) said.add(f);
      for (const s of own(SYNONYMS, w) ?? own(SYNONYMS, stem(w)) ?? []) { said.add(s); said.add(stem(s)); }
      const el = elemWordMap.get(w) ?? elemWordMap.get(stem(w)); if (el) { said.add(el); said.add(stem(el)); }
    }
    const coveredStem = (st: string) => said.has(st) || forms(st).some((f) => said.has(f)) || Boolean(revSyn.get(st) && [...revSyn.get(st)!].some((rs) => said.has(rs)));
    const occSaid = new Set<string>();
    const occMaps: Map<number, number>[] = [];
    const occEventOrdHits = new Set<number>();
    if (hasOccSplit) {
      for (const w of p.roles!.occasion) {
        occSaid.add(w);
        for (const f of forms(w)) occSaid.add(f);
        for (const s of own(SYNONYMS, w) ?? own(SYNONYMS, stem(w)) ?? []) { occSaid.add(s); occSaid.add(stem(s)); }
        const st = stem(w);
        const reused = effByStem.get(st);
        if (reused) { occMaps.push(reused); continue; }
        const m = new Map<number, number>();
        for (const f of new Set([st, ...forms(w)])) {
          const list = lookup.get(f);
          if (list) for (let i = 0; i + 1 < list.length; i += 2) if (list[i]! < effects) {
            const v = Math.floor(list[i + 1]! / PRIOR_SCALE);
            if (v > (m.get(list[i]!) ?? 0)) m.set(list[i]!, v);
          }
        }
        if (m.size) occMaps.push(m);
      }
      for (const ev of p.occasionEvents?.events ?? []) {
        let both: Set<number> | null = null;
        for (const part of ev.split('.')) {
          const list = lookup.get(stem(part)) ?? [], next = new Set<number>();
          for (let i = 0; i + 1 < list.length; i += 2) if (list[i]! < effects && Math.floor(list[i + 1]! / PRIOR_SCALE) >= EVENT_WEIGHT && (!both || both.has(list[i]!))) next.add(list[i]!);
          both = next;
        }
        for (const ord of both ?? []) occEventOrdHits.add(ord);
      }
    }
    const occCoveredStem = hasOccSplit ? (st: string) => occSaid.has(st) || forms(st).some((f) => occSaid.has(f)) : undefined;
    const extraSaid = new Set<string>();
    const extraMaps: Map<number, number>[] = [];
    const extraWords: { w: string; elId?: string }[] = [];
    if (hasModSplit) {
      const seenExtra = new Set<string>();
      for (const w of p.modExtra!) {
        if (STOP_WORDS.has(w) || FUNCTION_WORDS.has(w) || MODIFIER_CONJ.has(w) || manner(w) || Object.hasOwn(COLOR_WORDS, w)) continue;
        extraSaid.add(w);
        for (const f of forms(w)) extraSaid.add(f);
        for (const s of own(SYNONYMS, w) ?? own(SYNONYMS, stem(w)) ?? []) { extraSaid.add(s); extraSaid.add(stem(s)); }
        const st = stem(w);
        if (seenExtra.has(st)) continue;
        seenExtra.add(st);
        const elId = elemWordMap.get(w) ?? elemWordMap.get(st) ?? (elements.includes(w) ? w : elements.includes(st) ? st : own(ELEMENT_ALIASES, w) ?? own(ELEMENT_ALIASES, st));
        extraWords.push({ w, ...(elId ? { elId } : {}) });
        const reused = effByStem.get(st);
        if (reused) { extraMaps.push(reused); continue; }
        const m = new Map<number, number>();
        for (const f of new Set([st, ...forms(w)])) {
          const list = lookup.get(f);
          if (list) for (let i = 0; i + 1 < list.length; i += 2) if (list[i]! < effects) {
            const v = Math.floor(list[i + 1]! / PRIOR_SCALE);
            if (v > (m.get(list[i]!) ?? 0)) m.set(list[i]!, v);
          }
        }
        extraMaps.push(m);
      }
    }
    const extraCoveredStem = hasModSplit ? (st: string) => extraSaid.has(st) || forms(st).some((f) => extraSaid.has(f)) : undefined;
    const tokMaps = tokens.map((t) => {
      if (t.isManner || t.colTheme || t.role === 'scene') return new Map<number, number>();
      const reused = effByStem.get(t.st); if (reused) return reused;
      const m = new Map<number, number>(), seen = new Set<string>();
      const ks: [string, number][] = [[t.st, 1.0], ...t.fs.slice(1).map((f): [string, number] => [f, 0.94])];
      for (const s of own(SYNONYMS, t.w) ?? own(SYNONYMS, t.st) ?? []) { const ss = stem(s); if (ss === t.st || !qStems.has(ss)) ks.push([ss, 0.70]); }
      if (t.elId && stem(t.elId) !== t.st && !qStems.has(stem(t.elId))) ks.push([stem(t.elId), 0.85]);
      for (const [k, fac] of ks) if (!seen.has(k)) {
        seen.add(k); const list = lookup.get(k);
        if (list) for (let i = 0; i + 1 < list.length; i += 2) if (list[i]! < effects) { const v = Math.floor(list[i + 1]! / PRIOR_SCALE) * fac; if (v > (m.get(list[i]!) ?? 0)) m.set(list[i]!, v); }
      }
      return m;
    });
    const fullEx = new Map<number, number>(), singleEx = new Map<number, number>(), eventOrdHits = new Set<number>();
    for (const [ord, raw] of whole) if (ord < effects && raw >= 20) fullEx.set(ord, raw);
    const nonStyle = tokens.filter((t) => !t.isManner && !t.colTheme), coreStr = nonStyle.map((t) => t.w).join(' ');
    for (const pr of new Set([rawAll.join(' '), coreStr, nonStyle.length === 1 ? stem(coreStr) : ''].filter((x) => x && x !== p.phrase && x !== p.core))) {
      const list = lookup.get('=' + pr);
      if (list) for (let i = 0; i + 1 < list.length; i += 2) if (list[i]! < effects) { const raw = Math.floor(list[i + 1]! / PRIOR_SCALE); if (raw >= 20 && raw > (fullEx.get(list[i]!) ?? 0)) fullEx.set(list[i]!, raw); }
    }
    for (const t of nonStyle) if (t.role !== 'scene') {
      const mul = (t.role === 'main' ? 1.0 : t.role === 'action' ? 0.72 : 0.65) * (1 / (1 + t.df.all / 450)) * (0.4 + 0.6 * t.df.idfAll);
      for (const f of new Set([t.w, t.st, ...t.fs])) {
        const list = lookup.get('=' + f);
        if (list) for (let k = 0; k + 1 < list.length; k += 2) if (list[k]! < effects) {
          const raw = Math.floor(list[k + 1]! / PRIOR_SCALE);
          if (raw >= 20 && raw <= 22) { const v = (raw >= 22 ? 1.0 : raw === 21 ? 0.85 : 0.68) * mul; if (v > (singleEx.get(list[k]!) ?? 0)) singleEx.set(list[k]!, v); }
        }
      }
    }
    for (const ev of declaredEvents) {
      let both: Set<number> | null = null;
      for (const part of ev.split('.')) {
        const list = lookup.get(stem(part)) ?? [], next = new Set<number>();
        for (let i = 0; i + 1 < list.length; i += 2) if (list[i]! < effects && Math.floor(list[i + 1]! / PRIOR_SCALE) >= EVENT_WEIGHT && (!both || both.has(list[i]!))) next.add(list[i]!);
        both = next;
      }
      for (const ord of both ?? []) eventOrdHits.add(ord);
    }
    const scan: CorpusScan = { analysis, tokMaps, fullEx, subEx, singleEx, eventOrdHits, coveredStem, hasOccSplit, ...(hasOccSplit ? { occWords: p.roles!.occasion } : {}), occMaps, occEventOrdHits, occCoveredStem, hasModSplit, extraMaps, extraWords, extraCoveredStem, forbiddenClash };
    const keysFor = (rows: EffectEntry[], lts: LinkTarget[]): string[] => {
      const keys = new Set<string>();
      for (const e of [...rows, ...lts.map((x) => x.target).filter(Boolean)]) {
        for (const w of [...words(e.title), ...words(e.id.slice(e.id.indexOf('.') + 1).replace(/-/g, ' '))]) {
          if (isContent(w)) { const st = stem(w); if (!coveredStem(st)) keys.add(st); }
        }
      }
      return [...keys];
    };
    return {
      hits, top: out,
      titles: { candidates: shortlist, linkCandidates, keysFor, apply(rows, _els, lts = []) { corpusRankAndCalibrate(scan, shortlist, rows, out, effects, lts, calibration, capture); out.sort(byScore); } },
    };
  }

  const shortlist = out.filter((s) => s.ord < effects).slice(0, 24);
  const linkCandidates = [...new Set([...out.filter((s) => s.ord >= effects && s.exact), ...out.slice(0, 12).filter((s) => s.ord >= effects)])].slice(0, 16);
  return {
    hits, top: out,
    titles: {
      candidates: shortlist, linkCandidates, keysFor: () => [],
      apply(rows, els = elements, linkTargets = []) { smallFixtureRefine(p, hits, subjects, shortlist, rows, prior, priors, lookup, effects, els, linkTargets, forbiddenClash); out.sort(byScore); },
    },
  };
}

type Order = Pick<Scored, 'order' | 'matched' | 'exact' | 'score' | 'ord'>;
const byScore = (x: Order, y: Order) => y.order - x.order || y.matched - x.matched || Number(y.exact) - Number(x.exact) || y.score - x.score || x.ord - y.ord;

// Prefer a complete mode over incidental words ("spark fan" rather than a spark on a wire). A mode
// describes the shape, not necessarily a variant on the lead. Only styleFromWords can select a variant.
const KIND_WORDS: Readonly<Record<string, string>> = {
  tornado: 'vortex', twister: 'vortex', whirlpool: 'vortex', whirlwind: 'vortex', cyclone: 'vortex',
  spark: 'spray', burst: 'spray', halo: 'glow', ribbon: 'trail', ember: 'motes',
};
type Near = { kind: KindEntry; overlap: number; mode?: string };
const shapeWords = (p: Plan) => p.tokens.map((t) => t.token).filter((w) => !materialId(w) || w === 'sparks');
const namesKind = (w: string, kind: KindEntry) => w === stem(kind.id) || own(KIND_WORDS, w) === kind.id;
export function nearestKind(p: Plan, kinds: readonly KindEntry[]): Near | null {
  const said = ` ${p.all.map(stem).join(' ')} `;
  const subject = shapeWords(p);
  const stems = (subject.length ? subject : p.tokens.map((t) => t.token)).map(stem);
  let best: Near | null = null;
  let high = -1;
  for (const kind of kinds) {
    const mode = kind.modes?.find((m) => said.includes(` ${m} `));
    const named = stems.some((w) => namesKind(w, kind));
    const hits = stems.filter((w) => kind.words.includes(w) || namesKind(w, kind)).length;
    const overlap = Math.max(hits, mode ? mode.split(' ').length : 0);
    const value = overlap + (named ? 2 : 0) + (mode ? 2 : 0);
    if (value > high) { best = { kind, overlap, ...(mode ? { mode } : {}) }; high = value; }
  }
  return best;
}

// ---------------------------------------------------------------- styles from words

// Phrases where "fire" means shooting a weapon rather than the fire element ("rapid fire", "gun fire", "muzzle fire").
const GUNFIRE_BEFORE = new Set('rapid gun friendly muzzle rifle turret shotgun burst auto suppressing open return cross cease pistol'.split(' '));

/**
 * The play options a query's words ask for on one effect: colours ('red', 'gold'), an art style ('pixel', 'cartoon'),
 * size, motion, strength, density, an element when the effect takes one ('icy', 'poison') and one of its variants named in full ('emerald plasma').
 */
export function styleFromWords(all: readonly string[], effect: Pick<EffectEntry, 'elemental' | 'variants'>, themes: readonly string[] = [], elements: readonly string[] = []): PlainStyle {
  const style: PlainStyle = {};
  for (const w of all) if (manner(w)) Object.assign(style, MANNER[w]);
  if (Array.isArray(style.stretch)) style.stretch = [...style.stretch];
  const palette = [...new Set(all.map((w) => own(COLOR_WORDS, w)).filter((c): c is string => typeof c === 'string'))].slice(0, 4);
  if (palette.length > 0) style.colors = palette;
  const theme = all.map((w) => own(THEME_ALIASES, w) ?? w).find((w) => themes.includes(w));
  if (theme) style.theme = theme;
  const element = all
    .filter((w, i) => !(w === 'fire' && (GUNFIRE_BEFORE.has(all[i - 1] ?? '') || all[i + 1] === 'rate')))
    .map((w) => own(ELEMENT_ALIASES, w) ?? w)
    .find((w) => elements.includes(w));
  if (effect.elemental && element) style.element = element;
  const said = ` ${all.join(' ')} `;
  // Prefer the most specific variant when more than one matches: a subject/look variant over a manner word
  // already handled by speed/scale/intensity ("quick whiteout" -> whiteout), multi-word over single, longer over shorter.
  let bestVariant: string | undefined;
  let bestRank = -1;
  for (const name of effect.variants) {
    const parts = words(String(name).replace(/([a-z0-9])([A-Z])/g, '$1 $2'));
    if (!parts.length || !said.includes(` ${parts.join(' ')} `)) continue;
    const isManner = parts.length === 1 && manner(parts[0]!);
    const rank = (isManner ? 0 : 1000) + parts.length * 100 + name.length;
    if (rank > bestRank) { bestVariant = name; bestRank = rank; }
  }
  if (bestVariant) style.variant = bestVariant;
  return style;
}

/** One effect of a match with the options to play it with. */
export interface MatchStep {
  effect: string;
  options: PlainStyle;
  /** Original clause and its fit. Only chains wait for a previous step. */
  q?: string;
  /** Host placement supplied by the effect registry, and an optional destination anchor. */
  placement?: string;
  at?: 'target';
  after?: 'end' | number | string;
  p?: number;
}

/** A ranked result: an effect, a link to one (or to a pair), or the nearest kind's lead, with its options. */
export interface Match {
  lang?: string; profile?: SearchProfile; kind: 'effect' | 'link' | 'kind'; id: string; effect: string; title: string;
  /** The underlying effect's own title when `kind === 'link'` carries a keyword title. */
  effectTitle?: string;
  /** Structural scope of the winning effect ('plain' | 'special' | 'scene'). */
  scope?: EffectScope;
  matched: number; score: number;
  /** Calibrated probability the answer fits the words. */
  p: number;
  /** Whether the query's main visual concept is covered by this match. */
  mainCovered: boolean;
  /** Three-way outcome computed from calibrated probability and main-concept coverage. */
  outcome: FindOutcome;
  q: number; level: Level; why: string; options: PlainStyle; steps: MatchStep[]; chain?: true; missed?: string[];
  timing: string; duration: number; needs: string[]; target: boolean;
}

function missing(p: Plan, themes: readonly string[], elements: readonly string[], covered: (i: number, word: string) => boolean) {
  const missed = new Set<string>();
  const check = (word: string, i: number) => {
    const term = p.tokens[i];
    const token = term?.token;
    if ((term?.optional && term.queryRole !== 'extra') || (term && (term.alternatives ?? [term.token]).some((w) => covered(i, w)))) return;
    // Literal foreign words are not English styles. An unmapped word in a gloss has no token.
    if (token && (!p.ns || p.translated)) {
      if (STOP_WORDS.has(token) || manner(token) || Object.hasOwn(COLOR_WORDS, token)) return;
      if (themes.includes(own(THEME_ALIASES, token) ?? token) || elements.includes(own(ELEMENT_ALIASES, token) ?? token)) return;
    }
    for (const part of word.split(' ')) missed.add(part);
  };
  if (p.sources) for (const { word, index } of p.sources) check(word, index);
  else p.tokens.forEach(({ token }, i) => check(token, i));
  return missed.size ? { missed: [...missed] } : {};
}

// Keep per-step timing until the answer has been deduplicated. Replay words are still searchable
// subjects, not style words: a match for the word already supplies that look.
type BuiltMatch = { match: Match; effects: EffectEntry[] };
const REPLAY = new Map<string, 'reverse' | number>([
  ['reverse', 'reverse'], ['reversed', 'reverse'], ['reversing', 'reverse'], ['backward', 'reverse'],
  ['backwards', 'reverse'], ['rewind', 'reverse'], ['rewinding', 'reverse'], ['rewound', 'reverse'],
  ['twice', 2], ['thrice', 3], ['x2', 2], ['x3', 3], ['x4', 4], ['x5', 5], ['2x', 2], ['3x', 3], ['4x', 4], ['5x', 5],
]);

function applyReplay(m: Match, effects: EffectEntry[], all: readonly string[]): void {
  if (!m.missed?.some((word) => REPLAY.has(word))) return;
  m.missed = m.missed.filter((word) => {
    const replay = REPLAY.get(word);
    // A locale may normalise a spelling that words() did not read as a replay request.
    if (replay === undefined || !all.includes(word)) return true;
    let applied = false;
    for (const [i, { timing, duration }] of effects.entries()) {
      const { options } = m.steps[i]!;
      if (replay === 'reverse') {
        if (timing !== 'once' && timing !== 'transition' && timing !== 'loop') continue;
        options.reverse ??= true;
      } else {
        if (timing !== 'once') continue;
        // Space out the beats, but never wait more than 0.4 game seconds between starts.
        options.repeat ??= { count: replay, delay: Math.round(Math.min(0.4, duration * 0.4) * 100) / 100 };
      }
      applied = true;
    }
    return !applied;
  });
  if (!m.missed.length) delete m.missed;
}

type ReplayReading = { plan: Plan; drop: string[]; lookup?: Lookup };
type AnswerScore = Scored & { reading?: ReplayReading & { hits: Ranking['hits'] } };

// A replay word can name one answer but just control playback on another. Only uncovered
// instructions leave the subject; timing decides later which of them stay in missed.
function replayPlans(p: Plan, ranking: Ranking, standard: Plan, themes: readonly string[], elements: readonly string[]) {
  const replay = standard.all.filter((w) => REPLAY.has(w));
  if (!replay.length || ranking.top[0]?.preserved) return;
  const original: ReplayReading = { plan: p, drop: [] };
  const plans = new Map<string, ReplayReading>();
  const readingFor = (s?: Scored): ReplayReading => {
    if (s?.exact) return original;
    const drop = missing(p, themes, elements, (i) => !!s && !!ranking.hits[i]?.has(s.ord))
      .missed?.filter((w) => replay.includes(w));
    if (!drop?.length) return original;
    const key = drop.join(' ');
    if (!plans.has(key)) {
      const phrase = phraseOf(standard.phrase.replace(/[\p{Script=Latin}\p{M}0-9]+/gu, (w) => drop.includes(words(w)[0] ?? '') ? '' : w));
      const shorter = p.ns ? localPlan(phrase, p.ns.slice(0, -1)) : queryPlan(phrase, themes, standard.phrases !== undefined);
      if (!shorter?.tokens.length) return original;
      plans.set(key, { plan: shorter, drop });
    }
    return plans.get(key)!;
  };
  const unmatched = readingFor(); // An exact alias may have no individual word postings.
  const byOrd = new Map(ranking.top.map((s) => [s.ord, readingFor(s)]));
  if (!plans.size) return;
  const score = (lookup: Lookup, n: number, priors: Priors, kinds: readonly KindEntry[] = [], cal: FindCalibration = FIND_CALIBRATION) => {
    const scored = [original, ...plans.values()].map((row) => ({
      row, ranking: row === original ? ranking : scoring(row.plan, row.lookup ?? lookup, n, priors, kinds, themes, elements, cal),
    }));
    const titles = scored.flatMap(({ row, ranking: r }) => (row !== original && r.titles ? [r.titles] : []));
    const groups = (): AnswerScore[][] => scored.map(({ row, ranking: r }) => {
      const reading = { ...row, hits: r.hits };
      return r.top.filter((s) => (byOrd.get(s.ord) ?? unmatched) === row).map((s) => ({ ...s, reading }));
    }).filter((group) => group.length);
    return { titles, groups };
  };
  return { plans: [...plans.values()], score };
}

// A category is a fallback palette, not search evidence. Remember it only for
// direct effects, and apply it after language selection, deduplication and ranking.
const categoryElement = new WeakMap<Match, string>();
function withFirstElement(matches: Match[]): Match[] {
  const first = matches[0];
  if (first) {
    const element = categoryElement.get(first);
    if (element && !first.options.theme && !first.options.colors && !first.options.element) first.options.element = element;
  }
  return matches;
}

function matchOf(s: AnswerScore, p: Plan, priors: Priors, effects: EffectEntry[], link: LinkEntry | undefined, themes: readonly string[], elements: readonly string[], hits: Ranking['hits'], styleAll?: readonly string[]): BuiltMatch {
  const request = p;
  if (s.reading) ({ plan: p, hits } = s.reading);
  const styleWords = styleAll ?? p.all;
  const steps = effects.map((e, i) => {
    // An exact former id selects its preserved look, not style words embedded in the id.
    const variant = !link && e.aliasVariants && Object.hasOwn(e.aliasVariants, p.phrase) ? e.aliasVariants[p.phrase] : undefined;
    return { effect: e.id, options: variant ? { variant } : { ...(link?.o[i] ?? {}), ...styleFromWords(styleWords, e, themes, elements) } };
  });
  const first = effects[0] as EffectEntry;
  const q = effects.reduce((x, e) => x * e.q, 1);
  const pVal = link ? (s.sentenceP ?? link.p * s.share) : (s.sentenceP ?? priors.own * ownFit(s.score, subjectCount(p)) ** 2);
  const mainCovered = s.mainCovered ?? (s.matched > 0 && (pVal >= MIN_NEAR_P || (p.all.length >= 3 && p.all.includes(first.id.split('.', 1)[0]!))));
  const outcome: FindOutcome = s.outcome ?? (mainCovered && pVal >= WEAK_P ? 'match' : mainCovered ? 'closest' : 'nothing_fits');
  const missedObj = s.corpusMissed !== undefined
    ? (s.corpusMissed.length ? { missed: s.corpusMissed } : {})
    : missing(p, themes, elements, (i) => s.exact || !!hits[i]?.has(s.ord));
  const match: Match = {
    ...(p.ns ? { lang: p.ns.slice(0, -1) } : {}),
    kind: link ? 'link' : 'effect', id: link ? link.id : first.id, effect: first.id, title: link ? link.title : first.title,
    ...(link ? { effectTitle: first.title } : {}),
    scope: first.scope ?? fallbackScope(first),
    matched: s.matched, score: s.score, p: pVal, mainCovered, outcome, q,
    level: link ? link.level : 'own', why: link ? `${link.level === 'judged' ? 'judged link' : 'compiled'} ${link.id}` : 'own keyword',
    options: (steps[0] as MatchStep).options, steps,
    ...missedObj,
    timing: first.timing, duration: Math.max(...effects.map((e) => e.duration)), needs: [...new Set(effects.flatMap((e) => e.needs))], target: effects.some((e) => e.target),
  };
  if (!link && first.elemental && !s.preserved && !match.options.colors && !match.options.theme && !match.options.element) {
    const category = first.id.split('.', 1)[0]!;
    if (elements.includes(category) && !p.excluded?.includes(category)) categoryElement.set(match, category);
  }
  if (s.reading?.drop.length) {
    const original = request.sources?.flatMap(({ word }) => word.split(' ')) ?? request.tokens.map(({ token }) => token);
    const missed = new Set([...(match.missed ?? []), ...s.reading.drop]);
    match.missed = [...missed].sort((a, b) => original.indexOf(a) - original.indexOf(b));
  }
  return { match, effects };
}

// Merge by fit across readings, retaining the scorer's order within each one. Only the
// next answer per reading needs its pages loaded to compare the actual link probabilities.
function replayMatches(groups: AnswerScore[][]) {
  const queues = groups.map((group) => group.reverse());
  const heads = new Map<AnswerScore, BuiltMatch>();
  const needed = () => queues.map((q) => q.at(-1)!).filter((s) => !heads.has(s));
  const take = () => {
    const compare = (a: AnswerScore, b: AnswerScore) => heads.get(b)!.match.p - heads.get(a)!.match.p || byScore(a, b);
    queues.sort((a, b) => compare(a.at(-1)!, b.at(-1)!));
    const score = queues[0]!.pop()!;
    if (!queues[0]!.length) queues.shift();
    const built = heads.get(score)!;
    heads.delete(score);
    return { built, score };
  };
  const done = (full: (s: Scored) => boolean) => queues.every((q) => full(q.at(-1)!));
  return { heads, needed, take, done };
}

// With no close literal answer, compose a recognised shape. Require a real subject match: a colour,
// material or manner alone must not turn a longer, unrelated request into a kind hit.
function fallback(p: Plan, kinds: readonly KindEntry[], best?: Match): Near | null {
  if ((p.ns && !p.translated) || (best && (best.p >= 0.7 || (best.p >= WEAK_P && !best.missed?.length)))) return null;
  const near = nearestKind(p, kinds);
  if (!best) return near;
  if (!near?.overlap) return null;
  const subject = shapeWords(p).map(stem);
  if (!subject.length) return null;
  if (best.p < 0.2 && near.overlap * 2 >= subject.length) return near;
  // For an explicit material + shape, partial hits on the material alone are common. Only compose
  // above the ordinary weak-match cutoff when the complete shape is a kind name or mode.
  const mode = near.mode?.split(' ').filter((w) => !materialId(w) && !STOP_WORDS.has(w)).join(' ');
  const named = subject.length === 1 && namesKind(subject[0]!, near.kind);
  return materialOf(p.all) && (named || mode === subject.join(' ')) ? near : null;
}

function kindMatch(p: Plan, near: Near, lead: EffectEntry, priors: Priors, themes: readonly string[], elements: readonly string[]): BuiltMatch {
  const options = styleFromWords(p.all, lead, themes, elements);
  const material = materialOf(p.all);
  if (near.overlap && material) {
    const hint = MATERIALS[material]!;
    if (!options.element && lead.elemental && elements.includes(hint.element)) options.element = hint.element;
    if (!options.colors && (!options.element || ['smoke', 'steam', 'dust', 'sparks'].includes(material))) options.colors = [hint.tint];
  }
  const pk = near.overlap > 0 ? priors.kind : priors.none;
  const why = near.overlap ? [`composed kind ${near.kind.id}`, near.mode && `mode ${near.mode}`,
    material && `material ${material}`].filter(Boolean).join(' ') : `nearest kind ${near.kind.id} (no word matched)`;
  const match: Match = {
    ...(p.ns ? { lang: p.ns.slice(0, -1) } : {}),
    kind: 'kind', id: near.kind.id, effect: lead.id, title: lead.title, scope: lead.scope ?? fallbackScope(lead), matched: near.overlap, score: 0, p: pk,
    mainCovered: false, outcome: 'nothing_fits', q: lead.q, level: 'kind',
    why, options, steps: [{ effect: lead.id, options }],
    ...missing(p, themes, elements, (_, word) => {
      const w = stem(word);
      return near.kind.words.includes(w) || namesKind(w, near.kind) || !!near.mode?.split(' ').includes(w) ||
        (!!near.overlap && !!material && materialId(word) === material);
    }),
    timing: lead.timing, duration: lead.duration, needs: lead.needs, target: lead.target,
  };
  return { match, effects: [lead] };
}

export interface RankOptions extends FindOptions {
  /** Art-style ids, so their names style the play. */
  themes?: readonly string[];
  /** Element ids. */
  elements?: readonly string[];
  /** Also score a word against longer words it begins ("expl" finds explosion) at a third. Default true. */
  prefix?: boolean;
  /** Links, kinds, aliases and blocked terms to build the index with (built once per object). */
  input?: IndexInput;
}

interface MemoryIndex { index: FindIndex; lookup: Lookup; hintsFor(han: boolean): LanguageHints }
const built = new WeakMap<readonly FindRow[], WeakMap<IndexInput, MemoryIndex>>();
const NO_INPUT: IndexInput = {};

export function memoryIndex(rows: readonly FindRow[], input: IndexInput = NO_INPUT): MemoryIndex {
  let byInput = built.get(rows);
  if (!byInput) built.set(rows, (byInput = new WeakMap()));
  let made = byInput.get(input);
  if (!made) {
    const sorted = rows.filter((r) => r.quality !== 0).sort(effectOrder), index = buildParts(sorted, input, false);
    const { load } = pending.get(index)!, clues = new Map<boolean | string, Map<string, string[]>>(), source = input.phrases;
    let styles: Map<string, string[]> | undefined;
    const hints = new Map<boolean, LanguageHints>(), languages = (han: boolean) => han ? ['ja'] : LATIN_LANGS;
    const get = (key: string) => { if (key[2] === ':' && Object.hasOwn(LOCAL_STOP, key.slice(0, 2))) load(key.slice(0, 2)); return index.postings.get(key); };
    const cluesFor = (key: string) => {
      if (!key.startsWith('=')) {
        if (!input.dictionaries || !rareStem(index.postings.get(key), index.effects.length)) return;
        return (styles ??= tieClues(sorted, input, index.postings, index.effects.length, LATIN_LANGS, 'style')).get(key);
      }
      const han = /^=[\p{Script=Han}\s]+$/u.test(key);
      if (source) return languages(han).filter((code) => {
        const bits = source.routes.literals[code];
        if (!bits || !literalProbes(key).every((probe) => containsWord(bits, probe))) return false;
        source.require(code);
        if (!clues.has(code)) clues.set(code, tieClues(sorted, input, index.postings, index.effects.length, [code], 'phrase'));
        return clues.get(code)!.has(key);
      });
      if (!clues.has(han)) clues.set(han, tieClues(sorted, input, index.postings, index.effects.length, languages(han), 'phrase'));
      return clues.get(han)!.get(key);
    };
    const hintsFor = (han: boolean) => source ? source.routes.words : (hints.get(han) ?? hints.set(han, languageHints(sorted, input.dictionaries, languages(han))).get(han)!);
    const latin = [...index.postings.keys()].filter((k) => /^[a-z0-9]+$/.test(k)).sort();
    const prefixes = (s: string): string[] => {
      let lo = 0, hi = latin.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if ((latin[mid] as string) < s) lo = mid + 1; else hi = mid; }
      const out: string[] = [];
      for (let i = lo; i < latin.length && (latin[i] as string).startsWith(s); i += 1) out.push(latin[i] as string);
      return out;
    };
    byInput.set(input, made = { index, lookup: { get, clues: cluesFor, prefixes }, hintsFor });
  }
  return made;
}

// A translated reading must not hide effects named by standard keys. Keep the
// winning reading first. For a possible API name, surface the strongest standard
// effect next; for prose only fill spare places. Never add prefix expansions.
function standardReading(standard: Plan, hits: Match[], o: FindOptions): Plan | undefined {
  if (!hits[0]?.lang || !standard.tokens.length || (o.limit ?? 10) <= 1) return;
  const name = /^[a-z][a-z0-9_-]*$/i.test(standard.phrase);
  if (!name && (o.lang !== undefined || hits.length >= (o.limit ?? 10))) return;
  return { ...standard, tokens: standard.tokens.map(({ token, alts }) => ({ token,
    alts: alts.filter((a) => !a.prefix && a.group === 'a' && a.value === undefined),
  })) };
}

function includeStandard(hits: Match[], other: Match[], p: Plan, o: FindOptions): Match[] {
  const seen = new Set(hits.map(answerOf));
  const effects = new Set(hits.filter((m) => m.kind === 'effect').map((m) => m.id));
  const extra = other.filter((m) => m.kind === 'effect' && !effects.has(m.id) && !seen.has(answerOf(m)));
  if (!extra.length) return hits;
  if (/^[a-z][a-z0-9_-]*$/i.test(p.phrase) && extra[0]!.score >= 4) hits.splice(1, 0, extra.shift()!);
  return hits.concat(extra).slice(0, Math.ceil(o.limit ?? 10));
}

/** JSON with object keys in order, so equal options give equal text. */
const canonical = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(',')}}`;
  return JSON.stringify(v) ?? 'null';
};
/** What a match plays: its effects with their options. Two matches that play the same thing are one answer. */
export const answerOf = (m: Match): string => canonical(m.steps.map((s) => m.chain ? [s.effect, s.options, s.after ?? 'end'] : [s.effect, s.options]));

// Apply the requested theme to the same fresh options the caller will play, before deduplication.
function withProfile(m: Match, o: FindOptions): Match {
  if (!o.profile) return m;
  m.profile = o.profile;
  const theme = (typeof o.theme === 'string' ? o.theme : o.theme?.id) ?? o.profile.theme;
  if (theme) for (const step of m.steps) step.options.theme = theme;
  return m;
}

// A fit grade describes playback, not what the words mean. Keep the original p and q. Use the worst applicable
// grade once, including both steps of a pair: several minor reservations never add up to a hard mismatch.
function fitFactor(m: Match, fit: FitTable, profile: SearchProfile): number {
  const { view, look, backdrop } = profile;
  // Match sizeClass in core/profile.ts. Only the extremes have grades; the standalone CLI embeds this file alone.
  const px = profile.size;
  const size = typeof px !== 'number' ? px : !Number.isFinite(px) || px < 0 ? undefined
    : px < 12 ? 'tiny' : px >= 160 ? 'huge' : undefined;
  let factor = 1;
  for (const { effect, options } of m.steps) {
    const f = fit[effect];
    if (!f) continue;
    // Absent axes are neutral. Relative grades already account for the dark baseline; only check it if asked.
    const grades = [view && f.view?.[view], look && f.look?.[look],
      (backdrop === 'dark' || backdrop === 'light') && f.backdrop?.[backdrop],
      (size === 'tiny' || size === 'huge') && f.size?.[size],
      typeof options.theme === 'string' && f.themes?.[options.theme]];
    if (grades.includes('n')) return 0.1;
    if (grades.includes('c')) factor = 0.9;
  }
  return factor;
}

function answers(all: readonly string[], o: FindOptions, fit?: FitTable, orders?: Map<Match, Order>, maxCollect?: number) {
  const limit = maxCollect ?? Math.ceil(o.limit ?? 10), out: Match[] = [], seen = new Set<string>(), values: number[] = [];
  const add = ({ match, effects }: BuiltMatch, scored?: Scored): void => {
    const order = scored?.order ?? 0, m = withProfile(match, o);
    if (m.kind === 'kind' && m.matched) m.why += ` ${JSON.stringify(m.options)}`;
    const key = answerOf(m);
    if (seen.has(key)) return;
    seen.add(key);
    const value = o.profile && fit ? order * fitFactor(m, fit, o.profile) : order;
    applyReplay(m, effects, all);
    orders?.set(m, { order: value, matched: m.matched, score: m.score, exact: scored?.exact ?? false, ord: scored?.ord ?? -1 });
    if (!o.profile || !fit) { if (out.length < limit) out.push(m); return; }
    let i = out.length;
    while (i > 0 && value > values[i - 1]!) i--;
    if (i >= limit) return;
    out.splice(i, 0, m); values.splice(i, 0, value);
    if (out.length > limit) { out.pop(); values.pop(); }
  };
  return { out, add, full: (next: Scored): boolean => !(out.length < limit) && next.order <= (values.at(-1) ?? Infinity) };
}

const partSubjects = (p: Plan) => p.tokens.filter((t) => (!t.optional || t.queryRole === 'extra') && !framing(t.token) && !stageModifier(t.token) && !STOP_WORDS.has(t.token));

function simultaneous(query: string, p: Plan) {
  if (!p.phrases || /[^\x00-\x7f\s’“”–—]/u.test(query)) return;
  const subjects = new Set(partSubjects(p).flatMap((t) => t.alternatives ?? [t.token]));
  const hasSubject = (s: string) => words(s).some((w) => subjects.has(w));
  const masked = query.replace(alternatives, (list) => list.replaceAll(',', ' ')), starts = [0], pieces: string[] = [];
  for (const join of masked.matchAll(/(?:[,:]\s*)?\b(?:and|with|while|as|plus)\b|[,:]/gi)) {
    const end = join.index + join[0].length, left = query.slice(starts.at(-1), join.index).trim();
    if (!hasSubject(left)) continue;
    // A trailing descriptive "with <details>" without a clause separator or second location describes one effect.
    if (/^with$/i.test(join[0])) {
      const rest = query.slice(end);
      if (/^\s+(?:a\s+)?trail\s+\w+ing\b/i.test(rest) || !/[,:]|\band\b|\b(?:around|above|over|under|across|behind)\b/i.test(rest)) continue;
    }
    // A bare "and <noun>" with no comma/colon or second article ("water and motes") describes one combined effect.
    if (/^and$/i.test(join[0]) && !/[,:]/.test(masked) && !/^\s+(?:an?|the)\b/i.test(query.slice(end))) continue;
    pieces.push(left); starts.push(end);
    if (pieces.length >= 8) return;
  }
  if (!hasSubject(query.slice(starts.at(-1)))) { pieces.pop(); starts.pop(); }
  pieces.push(query.slice(starts.at(-1)).trim());
  const colon = query.indexOf(':');
  return { clauses: pieces, context: starts.filter((start) => start <= colon).length };
}

function stages(query: string, o: FindOptions, standard: Plan, themes: readonly string[] = []) {
  if (o.lang && !/^en(?:-|$)/i.test(o.lang)) return;
  const ordered = splitQuery(query), chain = ordered.length > 1;
  const split = chain ? { clauses: ordered, context: 0 } : simultaneous(query, standard);
  if (!split || split.clauses.length < 2) return;
  return { chain, ...split, plans: split.clauses.map((q) => partPlan(q, chain, themes, standard.all)), orders: new Map<Match, Order>() };
}

/**
 * The words that choose the effect, and their plan. All the query's words still style the play, so the look clauses
 * after an event ("coin pickup, soft gold") give colours and manner without being searched.
 */
function read(query: string, o: FindOptions, themes: readonly string[] = []): [string, Plan] {
  const clause = o.lang && !/^en(?:-|$)/i.test(o.lang) ? undefined : eventClause(query, themes);
  const standard = plan(clause ?? query, themes);
  if (clause !== undefined) standard.all = words(phraseOf(query));
  return [clause ?? query, standard];
}

// A relative distance describes where to play the effect, not a request for footsteps.
function partPlan(q: string, chain: boolean, themes: readonly string[] = [], context?: string[]): Plan {
  const p = clausePlan(chain ? q : q.replace(/\b(?:a few|several|\d+)\s+(?:steps|feet|metres|meters)\s+away\b/gi, '').trim(), themes);
  if (context) p.context = context;
  return p;
}

type Stages = NonNullable<ReturnType<typeof stages>>;
function compoundAnswer(request: Stages, whole: Match[], parts: Match[][], themes: readonly string[], o: FindOptions, fit?: FitTable): Match[] {
  const { clauses, orders, chain, plans, context } = request;
  let candidates = parts.map((ms, i) => ({ label: clauses[i]!, one: ms.find((m) => m.steps.length === 1), subjects: partSubjects(plans[i]!) }));
  if (context && candidates.slice(context).filter(({ one }) => one && one.p >= 0.3).length >= 2) candidates = candidates.slice(context);
  const subjects = new Set(candidates.flatMap(({ label }) => words(label)));
  for (const m of whole) if (m.missed) { m.missed = m.missed.filter((word) => subjects.has(word)); if (!m.missed.length) delete m.missed; }
  const single = !chain && whole.find((m) => m.steps.length === 1);
  if (single) {
    const covered = candidates.filter(({ subjects, one }) => subjects.length && subjects.every((t) =>
      !single.missed?.includes(t.token) && (!t.alternatives || one?.effect === single.effect || orders.get(single)?.exact)));
    if (covered.length >= 2) {
      if (covered.length === candidates.length) return whole;
      const first = covered[0]!;
      first.one = single; first.label = covered.map((c) => c.label).join(' and '); first.subjects = covered.flatMap((c) => c.subjects);
      candidates = candidates.filter((c) => c === first || !covered.includes(c));
    }
  }
  const strong = !chain && candidates.filter(({ one }) => one && one.p >= WEAK_P).length >= 2;
  const selected: Match[] = [], labels: string[] = [], gaps = new Set<string>();
  for (const { label, one, subjects } of candidates) {
    if (!one || (!chain && one.p < (strong ? WEAK_P : 0.3))) {
      if (chain) return whole;
      for (const t of subjects) gaps.add(t.token); continue;
    }
    if (one !== single) for (const word of one.missed ?? []) gaps.add(word);
    if (!chain && selected.some((m) => m.effect === one.effect)) continue;
    selected.push(one); labels.push(label);
  }
  if (!chain) {
    const isLasting = (m: Match) => m.timing !== 'once' || /^(?:debuff|status|aura|ambient|weather)\./.test(m.effect);
    if (selected.some((m) => m.timing === 'once') && selected.some(isLasting) && selected.filter((m) => !isLasting(m)).length < 2) return whole;
  }
  if (selected.length < 2) return whole;
  const first = selected[0]!;
  const theme = (o.profile && ((typeof o.theme === 'string' ? o.theme : o.theme?.id) ?? o.profile.theme)) ??
    words(clauses.join(' ')).map((w) => own(THEME_ALIASES, w) ?? w).find((w) => themes.includes(w));
  const steps = selected.map((m, i): MatchStep => {
    const prev = selected[i - 1], loop = prev && ['loop', 'sustained', 'reactive'].includes(prev.timing) && prev.options.hold === undefined;
    const dest = !chain && i > 0 && !m.target && /\b(?:enemy|opponent|target|away|destination)\b/i.test(labels[i]!);
    return { q: labels[i]!, effect: m.effect, options: theme ? { ...m.options, theme } : m.options, p: m.p, ...(chain ? { after: loop ? prev.duration : 'end' } : {}), ...(dest ? { at: 'target' } : {}) };
  });
  const missed = [...gaps], compP = Math.min(...selected.map((m) => m.p)), compMain = selected.every((m) => m.mainCovered);
  const compOutcome: FindOutcome = compMain && selected.every((m) => m.outcome === 'match') ? 'match' : compMain && compP >= MIN_NEAR_P ? 'closest' : 'nothing_fits';
  const answer: Match = {
    kind: first.kind, id: first.id, effect: first.effect, options: steps[0]!.options, steps, ...(chain ? { chain: true } : {}),
    title: selected.map((m) => m.title).join(chain ? ' → ' : ' + '), level: first.level, why: `${chain ? 'sequence' : 'compose'} of ${steps.length} effects`,
    matched: selected.reduce((n, m) => n + m.matched, 0), score: selected.reduce((n, m) => n + m.score, 0),
    p: compP, mainCovered: compMain, outcome: compOutcome, q: selected.reduce((q, m) => q * m.q, 1),
    timing: chain ? selected.at(-1)!.timing : first.timing,
    duration: chain ? selected.reduce((n, m) => n + m.duration, 0) : Math.max(...selected.map((m) => m.duration)),
    needs: [...new Set(selected.flatMap((m) => m.needs))], target: selected.some((m) => m.target),
    ...(missed.length ? { missed } : {}), ...(o.profile ? { profile: o.profile } : {}),
  };
  const order = Math.min(...selected.map((m) => m.p * (0.75 + 0.25 * m.q))) * (o.profile && fit ? fitFactor(answer, fit, o.profile) : 1);
  const key = { order, matched: answer.matched, exact: false, score: answer.score, ord: Infinity };
  const redundant = single && selected.includes(single) && single.missed?.every((word) => gaps.has(word));
  const at = whole.findIndex((m) => {
    if (redundant && m === single) return false;
    if (!chain && !m.missed?.length && ((m.steps.length > 1 && m.level === 'judged') || (m.steps.length === 1 && m.p >= answer.p && m.q >= answer.q))) return false;
    return (m.steps.length === 1 && m.missed?.some((w) => !missed.includes(w))) || byScore(key, orders.get(m)!) < 0;
  });
  whole.splice(at < 0 ? whole.length : at, 0, answer);
  return whole.slice(0, Math.ceil(o.limit ?? 10));
}

/** Keep only matches at or above `minP`, dropping unmatched kind fallbacks so callers can emit "no good match". */
export function filterNear(matches: readonly Match[], minP = MIN_NEAR_P): Match[] {
  return matches.filter((m) => m.p >= minP && !(m.level === 'kind' && m.matched === 0));
}

function applyMinP(matches: Match[], minP?: number): Match[] {
  return minP === undefined ? matches : filterNear(matches, minP);
}

/**
 * Rank effects and links for a query, best first, each answer once (an effect found by its own words and by a link
 * with the same options is listed at its better place). Never empty while there is an effect: the nearest kind's lead.
 */
export function rank(rows: readonly FindRow[], query: string, o: RankOptions = {}): Match[] {
  const [subject, standard] = read(query, o, o.themes);
  query = subject;
  const request = stages(query, o, standard, o.themes);
  const inner = o.minP === undefined ? o : { ...o, minP: undefined };
  const whole = rankSingle(rows, query, inner, standard, request?.orders);
  if (!request || !whole.length || whole[0]?.lang) return applyMinP(withFirstElement(whole), o.minP);
  // The answer limit applies to the final list, not the search for a playable clause.
  const parts = request.clauses.map((q, i) => rankSingle(rows, q, { ...inner, limit: undefined }, request.plans[i]!));
  return applyMinP(withFirstElement(compoundAnswer(request, whole, parts, o.themes ?? [], inner, memoryIndex(rows, o.input).index.fit)), o.minP);
}

function sortNearByP(out: Match[], o: FindOptions, effects = 0): Match[] {
  const limit = Math.ceil(o.limit ?? 10);
  if (!o.profile && effects < 50 && out.length >= 2) {
    const firstNear = out.findIndex((m) => m.p < WEAK_P);
    if (firstNear >= 0 && firstNear < out.length - 1) {
      out.splice(firstNear, out.length - firstNear, ...out.slice(firstNear).sort((a, b) => Math.round((b.p - a.p) * 1e6) || Math.round((b.q - a.q) * 1e4)));
    }
  }
  return out.length > limit ? out.slice(0, limit) : out;
}

interface RelaxStep { phrase: string; plan: Plan; dropped: string[] }

/**
 * Progressive query relaxation planner: when a multi-word corpus query classifies as `nothing_fits`,
 * drop the least important non-head word one at a time (WordRole: size_speed < scene < color/theme <
 * OOV/zero-title modifier < element < action < non-head main, ordered by corpus DF/IDF and position),
 * never dropping the sole VFX head noun, and never relaxing non-VFX / out-of-domain queries.
 */
function buildRelaxationPlan(
  query: string, standard: Plan, lookup: Lookup, effects: number,
  kinds: readonly KindEntry[], themes: readonly string[], elements: readonly string[],
): { steps: RelaxStep[]; reqElems: Set<string>; elemSet: Set<string>; elemWordMap: Map<string, string>; origWords: string[] } | null {
  if (effects < 50 || standard.ns || HAS_CJK.test(query) || /^[a-z0-9-]+\.[a-z0-9-]+$/i.test(query.trim())) return null;
  const origWords = standard.all;
  if (origWords.length < 2) return null;
  const analysis = assignWordRoles(origWords, lookup, effects, kinds, themes, elements);
  const { tokens, headTok, headUnknown, elemSet, elemWordMap } = analysis;
  if (!headTok || tokens.length < 2) return null;

  // Head thing decides: only relax when the head noun itself is a genuine VFX phenomenon (not a generic
  // UI/audio/tech/data noun whose stem happens to appear in kind prose like "sound", "bar", "grid", "map", "sheet").
  const isVfxHead = !headTok.isOov && !headUnknown && (
    Boolean(headTok.elId)
    || isStrongVisWord(headTok.w)
    || isContextVisWord(headTok.w)
    || Object.hasOwn(SYNONYMS, headTok.w)
    || Object.hasOwn(SYNONYMS, headTok.st)
  );
  if (!isVfxHead) return null;

  const nonStyleToks = tokens.filter((t) => !t.isManner && !t.colTheme && t.role !== 'scene');
  const isVfxDomainTok = (t: RoleToken): boolean => !t.isOov && (
    Boolean(t.elId)
    || isStrongVisWord(t.w)
    || isContextVisWord(t.w)
    || isVisModWord(t.w)
    || Object.hasOwn(SYNONYMS, t.w)
    || Object.hasOwn(SYNONYMS, t.st)
    || t.df.title >= 2
  );
  // Require real multi-word VFX domain signal on 3+ content-token phrases so non-VFX phrases ending in a polysemous
  // word (e.g. "css border shadow", "audio sound wave", "network packet drop", "database connection pool") stay nothing_fits.
  if (nonStyleToks.length >= 3 && nonStyleToks.filter(isVfxDomainTok).length < 2) return null;

  const droppable = tokens.filter((t) => t !== headTok);
  if (!droppable.length) return null;
  const dropKey = (t: RoleToken): [number, number, number, number] => {
    const isZeroTitleNonVfx = t.isOov || (t.df.title === 0 && !t.inKind && !t.elId && !isStrongVisWord(t.w) && !isContextVisWord(t.w));
    const tier = t.role === 'size_speed' ? 0
      : t.role === 'scene' ? 1
      : t.colTheme ? 2
      : isZeroTitleNonVfx ? 3
      : t.role === 'element_color' ? 4
      : t.role === 'action' ? 5
      : 6;
    const isVfxLex = t.inKind || isStrongVisWord(t.w) || isContextVisWord(t.w) ? 1 : 0;
    return [tier, isVfxLex, t.df.idfAll, t.i];
  };
  droppable.sort((a, b) => {
    const ka = dropKey(a), kb = dropKey(b);
    return ka[0] - kb[0] || ka[1] - kb[1] || ka[2] - kb[2] || ka[3] - kb[3];
  });

  // Keep >= 2 non-style tokens for 3+ content-token phrases; for 2 content-token phrases only drop known
  // modifier roles (size_speed, scene, element_color, action) rather than collapsing an OOV/non-VFX noun to 1 word.
  const minKeepNonStyle = nonStyleToks.length >= 3 ? 2 : 1;
  const steps: RelaxStep[] = [];
  const seen = new Set<string>([standard.phrase]);
  const makeStep = (dropList: readonly RoleToken[]): RelaxStep | null => {
    const dropSet = new Set(dropList.map((t) => t.st));
    const keptNonStyle = nonStyleToks.filter((t) => !dropSet.has(t.st));
    if (keptNonStyle.length < minKeepNonStyle) return null;
    if (nonStyleToks.length === 2 && keptNonStyle.length === 1) {
      const droppedNonStyle = dropList.filter((t) => !t.isManner && !t.colTheme && t.role !== 'scene');
      if (droppedNonStyle.some((t) => t.role === 'main')) return null;
    }
    const keptWords = origWords.filter((w) => !dropSet.has(stem(w)));
    if (!keptWords.length) return null;
    const phrase = keptWords.join(' ');
    if (seen.has(phrase)) return null;
    seen.add(phrase);
    const subPlan = plan(phrase, themes);
    if (!subPlan.tokens.length) return null;
    return { phrase, plan: subPlan, dropped: dropList.map((t) => t.w) };
  };

  // Cumulative progressive drops (up to 3 non-style drops, or more if early drops are style/scene words).
  const acc: RoleToken[] = [];
  let nonStyleDrops = 0;
  for (const tok of droppable) {
    const isStyleTok = tok.isManner || tok.colTheme || tok.role === 'scene';
    if (!isStyleTok && nonStyleDrops >= 3) break;
    acc.push(tok);
    if (!isStyleTok) nonStyleDrops += 1;
    const step = makeStep(acc);
    if (step) steps.push(step);
  }
  // If cumulative drop skipped a better single-word drop of the 2nd-least-important modifier, add it as a fallback.
  if (droppable.length >= 2 && steps.length < 4) {
    const alt = makeStep([droppable[1]!]);
    if (alt) steps.splice(Math.min(1, steps.length), 0, alt);
  }
  if (!steps.length) return null;

  const reqElems = wordsElementsOf(origWords, elemWordMap);
  return { steps, reqElems, elemSet, elemWordMap, origWords };
}

/** Validate and post-process relaxed matches: enforce material/style non-contradiction, mark `closest`, record `missed`. */
function finalizeRelaxedMatches(
  relaxed: Match[],
  step: RelaxStep,
  ctx: { reqElems: Set<string>; elemSet: Set<string>; elemWordMap: Map<string, string>; origWords: string[] },
  query: string, themes: readonly string[], elements: readonly string[], cal: FindCalibration, look?: string, limit = 10,
): Match[] | null {
  const minRelaxP = Math.max(cal.closestP, MIN_NEAR_P, 0.45);
  const forbidden = look ? forbiddenClashMarkers(look, query) : undefined;
  const themeSet = new Set(themes);
  const droppedContent = step.dropped.filter((w) =>
    !STOP_WORDS.has(w)
    && !FUNCTION_WORDS.has(w)
    && !manner(w)
    && !Object.hasOwn(COLOR_WORDS, w)
    && !themeSet.has(own(THEME_ALIASES, w) ?? w),
  );
  const valid: Match[] = [];
  for (const m of relaxed) {
    if (m.level === 'kind' || m.outcome === 'nothing_fits') continue;
    const cand = { id: m.effect, title: m.effectTitle ?? m.title };
    if (isDirectElementConflict(cand, ctx.reqElems, ctx.elemSet, ctx.elemWordMap)) continue;
    if (forbidden?.size && effectStyleClash(cand, undefined, '', forbidden) > 0) continue;
    const damp = Math.max(0.72, 1 - 0.06 * Math.max(1, droppedContent.length));
    const cappedP = Math.round(Math.min(cal.matchP - 0.02, Math.max(cal.closestP, m.p * damp)) * 10000) / 10000;
    const missedSet = new Set<string>([...(m.missed ?? []), ...droppedContent]);
    const origIdx = (w: string) => { const idx = ctx.origWords.indexOf(w); return idx < 0 ? 999 : idx; };
    const missed = [...missedSet].sort((a, b) => origIdx(a) - origIdx(b));
    valid.push({
      ...m,
      p: cappedP,
      mainCovered: true,
      outcome: 'closest',
      ...(missed.length ? { missed } : {}),
    });
  }
  // Top surviving relaxed match must clear the calibrated closest floor on its un-dampened score.
  if (!valid.length) return null;
  const rawTop = relaxed.find((m) => m.effect === valid[0]!.effect && m.id === valid[0]!.id);
  if (!rawTop || rawTop.p < minRelaxP) return null;
  return valid.slice(0, Math.ceil(limit));
}

function rankSingle(rows: readonly FindRow[], query: string, o: RankOptions, standard: Plan, orders?: Map<Match, Order>): Match[] {
  const { index, lookup, hintsFor } = memoryIndex(rows, o.input ?? NO_INPUT);
  const use: Lookup = o.prefix === false ? { get: lookup.get, clues: lookup.clues } : lookup;
  const n = index.effects.length, themes = o.themes ?? [], elements = o.elements ?? [];
  const lang = o.lang ?? scriptLanguage(query), routes = o.input?.phrases?.routes;
  const check = lang === undefined ? languageCheck(query, standard, use, themes, elements, !!routes) : undefined;
  const scorePlan = (p: Plan, lk: Lookup) => scoring(p, lk, n, index.priors, index.kinds, themes, elements, FIND_CALIBRATION, undefined, o.look);
  const applyTitles = (t?: Ranking['titles']) => t?.apply(
    t.candidates.map((s) => index.effects[s.ord]!), elements,
    t.linkCandidates.map((s) => { const link = index.links[s.ord - n]!; return { s, link, target: index.effects[link.e[0]!]! }; }),
  );
  const results = (p: Plan, ranking: Ranking, styleAll?: readonly string[]): Match[] => {
    applyTitles(ranking.titles);
    const { out, full, add } = answers(standard.all, o, index.fit, orders);
    const matchAt = (s: AnswerScore): BuiltMatch => {
      const link = s.ord >= n ? index.links[s.ord - n] : undefined;
      return matchOf(s, p, index.priors, (link ? link.e : [s.ord]).map((ord) => index.effects[ord] as EffectEntry), link, themes, elements, ranking.hits, styleAll);
    };
    const replay = replayPlans(p, ranking, standard, themes, elements);
    if (replay && p.ns && p.translated) {
      const code = p.ns.slice(0, -1), map = vocabulary(index.dictionaries![code]!, code);
      for (const row of replay.plans) row.plan = (p.gloss && glossPlan(row.plan, map, themes, use)) || translate(row.plan, map, themes);
    }
    const replayed = replay?.score(p.gloss ? { get: use.get } : use, n, index.priors, index.kinds);
    if (replayed) for (const t of replayed.titles) applyTitles(t);
    const groups = replayed?.groups(), top = groups?.[0] ?? ranking.top;
    const compose = (best?: Match, score?: Scored) => {
      const near = score?.preserved ? null : fallback(p, index.kinds, best);
      if (near) add(kindMatch(p, near, index.effects[near.kind.lead]!, index.priors, themes, elements), score);
    };
    if (groups && groups.length > 1) {
      const merge = replayMatches(groups);
      while (!merge.done(full)) {
        for (const s of merge.needed()) merge.heads.set(s, matchAt(s));
        const { built, score } = merge.take();
        if (!out.length) compose(built.match, score);
        add(built, score);
      }
      return sortNearByP(out, o, n);
    }
    const first = top[0] && matchAt(top[0]);
    compose(first?.match, top[0]);
    for (const s of top) { if (full(s)) break; add(s === top[0] ? first! : matchAt(s), s); }
    return sortNearByP(out, o, n);
  };
  const finish = (hits: Match[]) => {
    const p = standardReading(standard, hits, o);
    return p ? includeStandard(hits, results(p, scorePlan(p, use)), p, o) : hits;
  };
  const primary = (): Match[] => {
    const choices: Candidate[] = [], glosses = new Map<string, Plan>();
    if (check?.covered && !check.styles.size) {
      const out = results(standard, scorePlan(standard, use)), hit = candidate('en', out, false);
      if (hit.best >= WEAK_P) return out;
      choices.push(hit);
    }
    if (routes && check) {
      check.exact = use.clues?.(exactKey(standard)) ?? [];
      if (check.covered && !check.exact.length && !check.styles.size) return choices[0]!.out;
    }
    const decision = check ? identify(hintsFor(check.han), check) : undefined;
    if (routes && decision?.codes.includes('en') && !choices.length) choices.push(candidate('en', results(standard, scorePlan(standard, use)), false));
    for (const raw of searchPlans(query, standard, lang, decision)) {
      if (!raw.ns && choices[0]?.code === 'en') continue;
      const code = raw.ns?.slice(0, -1);
      if (routes && code && LATIN_LANGS.includes(code) && choices[0]?.code === 'en' && !decision?.style && !couldBeat(raw, routes, index.priors.own, choices[0].best)) continue;
      const dict = code && index.dictionaries?.[code], map = code && dict ? vocabulary(dict, code) : undefined;
      const gloss = map && glossPlan(raw, map, themes, use);
      if (gloss && code) glosses.set(code, gloss);
      const p = gloss && (!decision || decision.codes.length === 1) ? gloss : map ? translate(raw, map, themes) : raw;
      const ranking = p.tokens.length ? scorePlan(p, p.gloss ? { get: use.get } : use) : { top: [], hits: [] };
      if (!ranking.top.length && p.ns && !p.gloss) continue;
      const out = results(p, ranking);
      if (!decision) return finish(out);
      choices.push(candidate(code ?? 'en', out, !p.gloss && !!use.get(exactKey(p))));
    }
    if (decision && choices.length) {
      const chosen = choose(decision, choices), gloss = decision.codes.length > 1 && glosses.get(chosen[0]?.lang ?? '');
      return finish(gloss ? results(gloss, scorePlan(gloss, { get: use.get })) : chosen);
    }
    return results(standard, scorePlan(standard, use));
  };
  const hits = primary();
  if ((!hits.length || hits[0]!.outcome === 'nothing_fits') && (!lang || /^en(?:-|$)/i.test(lang)) && !hits[0]?.lang) {
    const planCtx = buildRelaxationPlan(query, standard, use, n, index.kinds, themes, elements);
    if (planCtx) {
      for (const step of planCtx.steps) {
        const subHits = results(step.plan, scorePlan(step.plan, use), standard.all);
        const relaxed = finalizeRelaxedMatches(subHits, step, planCtx, query, themes, elements, FIND_CALIBRATION, o.look, o.limit ?? 10);
        if (relaxed) return relaxed;
      }
    }
  }
  return hits;
}

// ---------------------------------------------------------------- the split index

/** File groups of a split index: t buckets of postings, e pages of effects, l pages of links. */
export type FileGroup = 't' | 'e' | 'l';
/** A group with more files than this lists their hashes in table files of TABLE hashes each, not in the manifest. */
export const INLINE_HASHES = 512;
export const TABLE = 256;

/** manifest.json of a split keyword index (registry/k/v1/). */
export interface FindManifest {
  hints?: string; slices?: Record<string, string>; dict?: Record<string, string>;
  format: number; revision: string; registry: string; effects: number; links: number; buckets: number; page: number;
  themes: string[]; elements: string[]; cap: number; priors: Priors;
  kinds: [string, number, string[], string[]?][]; aliases: Record<string, string>;
  calibration?: FindCalibration;
  files: Partial<Record<FileGroup, string[]>>; tables: Partial<Record<FileGroup, string[]>>;
}

/** Where a split index's files are read from. `get` returns the parsed JSON of a path inside the index folder. */
export interface FindStore {
  manifest: FindManifest;
  get(path: string): Promise<unknown>;
}

/** The path of a file of a group with its content hash, and of a table of hashes. */
export const filePath = (group: FileGroup | `x/${FileGroup}`, n: number, hash: string): string => `${group}/${n}.${hash}.json`;
/** The page a number is on. */
export const pageOf = (ord: number, page: number): number => Math.floor(ord / page);
/** An effect page row: [id, title, timing, duration, needs, elemental 0|1, variants, target 0|1, quality, aliasVariants|scope?, scope?]. */
export type EffectPageRow = [string, string, string, number, string[], 0 | 1, string[], 0 | 1, number, (Readonly<Record<string, string>> | 'p' | 's' | 'c')?, ('p' | 's' | 'c')?];
/** A link page row: [keyword ref, effect numbers, options per effect, title, p, 'j' judged | 'c' compiled]. */
export type LinkPageRow = [string, number[], PlainStyle[], string, number, 'j' | 'c'];

export const effectRow = (e: EffectEntry): EffectPageRow => {
  const row: EffectPageRow = [e.id, e.title, e.timing, e.duration, e.needs, e.elemental ? 1 : 0, e.variants, e.target ? 1 : 0, e.q];
  const sc = SCOPE_TO_CODE[e.scope ?? fallbackScope(e)];
  if (e.aliasVariants) { row[9] = e.aliasVariants; row[10] = sc; }
  else row[9] = sc;
  return row;
};
export const linkRow = (l: LinkEntry): LinkPageRow => [l.id, l.e, l.o, l.title, l.p, l.level === 'judged' ? 'j' : 'c'];
const fromEffectRow = (r: EffectPageRow): EffectEntry => {
  const aliasVariants = r[9] && typeof r[9] === 'object' ? r[9] : undefined;
  const rawScope = typeof r[9] === 'string' ? r[9] : typeof r[10] === 'string' ? r[10] : undefined;
  const scope: EffectScope = (rawScope && CODE_TO_SCOPE[rawScope]) || fallbackScope({ id: r[0], title: r[1] });
  return { id: r[0], title: r[1], timing: r[2], duration: r[3], needs: r[4], elemental: r[5] === 1, variants: r[6], target: r[7] === 1, q: r[8] ?? 1, scope, ...(aliasVariants ? { aliasVariants } : {}) };
};
const fromLinkRow = (r: LinkPageRow): LinkEntry => ({ id: r[0], e: r[1], o: r[2], title: r[3], p: r[4], level: r[5] === 'j' ? 'judged' : 'compiled' });

/** Bucket count for an index: a power of two giving buckets of about `target` posting numbers each, at least 16. */
export function bucketsFor(index: FindIndex, target = 2048): number {
  let numbers = 0;
  for (const list of index.postings.values()) numbers += list.length;
  let n = 16;
  while (numbers / n > target && n < 65536) n *= 2;
  return n;
}

/**
 * Every file of a split index, by path inside its folder, as JSON text: manifest.json and its copy m/<revision>.json,
 * t/<bucket>.<hash>.json ({ key: [number, value, ...] }), e/<page>.<hash>.json (effect rows), l/<page>.<hash>.json
 * (link rows) and, for a large group, x/<group>/<n>.<hash>.json (hash tables). Every name but the manifest's carries
 * a hash of its content, so a file never changes once written and an unchanged one is never written again. Empty
 * buckets are written as {} so a reader never meets a missing file.
 */
export function splitIndex(index: FindIndex, o: { registry: string; themes: readonly string[]; elements: readonly string[]; buckets?: number; page?: number }): Map<string, string> {
  // A caller may pass the partial index returned by memoryIndex. Serialize in
  // original row/key order regardless of the order in which it was queried.
  const partial = pending.get(index);
  if (partial) index = buildParts(partial.sorted, partial.input, true);
  const buckets = o.buckets ?? bucketsFor(index), page = o.page ?? 64, out = new Map<string, string>();
  const groups: Record<FileGroup, string[]> = { t: [], e: [], l: [] };
  const write = (group: FileGroup, value: unknown): void => {
    const text = JSON.stringify(value), hash = hex8(fnv1a(text));
    out.set(filePath(group, groups[group].length, hash), text); groups[group].push(hash);
  };
  const byBucket: Record<string, number[] | string[]>[] = Array.from({ length: buckets }, () => ({}));
  for (const key of [...index.postings.keys()].sort()) {
    if (key[2] === ':' && index.dictionaries?.[key.slice(0, 2)] && Object.hasOwn(LOCAL_STOP, key.slice(0, 2))) continue;
    byBucket[bucketOf(key, buckets)]![key] = index.postings.get(key)!;
  }
  for (const [key, clues] of index.clues ?? []) byBucket[bucketOf(key, buckets)]!['?' + key] = clues;
  for (const b of byBucket) write('t', b);
  for (let i = 0; i < index.effects.length; i += page) write('e', index.effects.slice(i, i + page).map(effectRow));
  for (let i = 0; i < index.links.length; i += page) write('l', index.links.slice(i, i + page).map(linkRow));
  const files: FindManifest['files'] = {}, tables: FindManifest['tables'] = {};
  for (const group of ['t', 'e', 'l'] as const) {
    const hashes = groups[group];
    if (hashes.length <= INLINE_HASHES) { files[group] = hashes; continue; }
    tables[group] = [];
    for (let i = 0; i < hashes.length; i += TABLE) {
      const text = JSON.stringify(hashes.slice(i, i + TABLE)), hash = hex8(fnv1a(text));
      out.set(filePath(`x/${group}`, i / TABLE, hash), text); tables[group].push(hash);
    }
  }
  const slices = splitDictionaries(index, out), hintText = index.hints && JSON.stringify(index.hints), hints = hintText && hex8(fnv1a(hintText));
  if (hints && hintText) out.set(`dict/id.${hints}.json`, hintText);
  const body = {
    ...(hints ? { hints } : {}), ...(Object.keys(slices).length ? { slices } : {}),
    effects: index.effects.length, links: index.links.length, buckets, page, themes: [...o.themes], elements: [...o.elements], cap: LINK_CAP,
    priors: index.priors, kinds: index.kinds.map((k): FindManifest['kinds'][number] => k.modes ? [k.id, k.lead, k.words, k.modes] : [k.id, k.lead, k.words]),
    aliases: index.aliases, files, tables,
  };
  const fit = index.fit ? JSON.stringify(index.fit) : '', text = JSON.stringify(body) + fit;
  const revision = hex8(fnv1a(text)) + hex8(fnv1a(text, 0x01000193));
  if (fit) out.set(`fit/${revision}.json`, fit);
  const json = JSON.stringify({ format: FIND_FORMAT, revision, registry: o.registry, ...body } as FindManifest);
  out.set('manifest.json', json); out.set(`m/${revision}.json`, json);
  return out;
}

/** The path of file n of a group in a split index: read from the manifest, or from the hash table holding it. */
export async function pathIn(store: FindStore, group: FileGroup, n: number): Promise<string> {
  const m = store.manifest, inline = m.files?.[group];
  if (inline) {
    if (n >= inline.length) throw new Error(`OpenVFX: the keyword index has no file ${group}/${n}.`);
    return filePath(group, n, inline[n] as string);
  }
  const t = Math.floor(n / TABLE), tableHash = m.tables?.[group]?.[t];
  if (!tableHash) throw new Error(`OpenVFX: the keyword index has no file ${group}/${n}.`);
  const hash = ((await store.get(filePath(`x/${group}`, t, tableHash))) as string[])[n % TABLE];
  if (!hash) throw new Error(`OpenVFX: the keyword index has no file ${group}/${n}.`);
  return filePath(group, n, hash);
}

function packList(list: number[]): string {
  let text = '';
  const put = (n: number) => { while (n >= 32) { text += ALPHABET[(n & 31) + 32]; n >>>= 5; } text += ALPHABET[n]; };
  for (let i = 0; i < list.length;) {
    const weight = list[i + 1]!;
    let end = i + 2;
    while (end < list.length && list[end + 1] === weight && list[end]! >= list[end - 2]!) end += 2;
    put((end - i) / 2); put(weight);
    for (let prev = 0; i < end; i += 2) { put(list[i]! - prev); prev = list[i]!; }
  }
  return text;
}
function unpackList(text: string): number[] {
  let at = 0;
  const get = () => {
    let n = 0;
    for (let shift = 0; shift <= 30 && at < text.length; shift += 5) {
      const digit = ALPHABET.indexOf(text[at++]!);
      if (digit < 0) break;
      n |= (digit & 31) << shift;
      if (digit < 32) return n >>> 0;
    }
    throw new Error('Invalid posting number');
  };
  const list: number[] = [];
  while (at < text.length) { const count = get(), weight = get(); for (let j = 0, ord = 0; j < count; j++) list.push(ord += get(), weight); }
  return list;
}
type Slice = { words: Record<string, string[]>; keys: Record<string, string>; senses?: Record<string, string> };
const slicePath = (lang: string, hash: string, n?: number) => `dict/${lang}${n === undefined ? '' : '/' + n}.${hash}.json`;
function sliceOf(lang: string, key: string, count: number, map: Map<string, string[]>): number {
  if (lang === 'ja' && count > 1) {
    count = Math.floor(count / 2);
    if (/^[zZ]:/.test(key) && !map.get(key.slice(2))?.length) return count + fnv1a(key.slice(2)) % count;
  }
  if (lang === 'en' || key.startsWith('=')) return fnv1a(key) % count;
  const word = key.replace(/^[zZ]:/, '').split(' ')[0]!, form = word.startsWith('~') ? word.slice(1) : formOf(word, lang);
  if (lang === 'ja' || lang === 'ko') return fnv1a(form.charAt(0)) % count;
  return fnv1a(lang === 'ar' ? form.slice(-2) : lang === 'de' ? form.slice(0, 3) : form) % count;
}
function splitDictionaries(index: FindIndex, out: Map<string, string>): Record<string, string> {
  const tables: Record<string, string> = {}, languages = Object.keys(index.dictionaries ?? {}).filter((l) => Object.hasOwn(LOCAL_STOP, l)).sort();
  if (!languages.length) return tables;
  const byLang = new Map<string, [string, number[]][]>();
  for (const [key, list] of index.postings) {
    const lang = /^[a-z0-9]+$/.test(key) ? 'en' : key[2] === ':' ? key.slice(0, 2) : '';
    if (!lang || (lang !== 'en' && !languages.includes(lang))) continue;
    (byLang.get(lang) ?? byLang.set(lang, []).get(lang)!).push([lang === 'en' ? key : key.slice(3), list]);
  }
  for (const lang of ['en', ...languages]) {
    const entries = byLang.get(lang) ?? [], map = lang === 'en' ? new Map<string, string[]>() : vocabulary(index.dictionaries![lang]!, lang);
    const bundle = lang === 'es' || lang === 'pt';
    const n = Math.min(lang === 'ja' || bundle ? 2048 : 1024, Math.max(1, Math.ceil((entries.length + map.size) / (bundle ? 24 : 48))));
    const slices: Slice[] = Array.from({ length: n }, () => ({ words: Object.create(null), keys: Object.create(null), ...(bundle ? { senses: Object.create(null) } : {}) }));
    for (const [key, ws] of map) {
      const slice = slices[sliceOf(lang, key, n, map)]!;
      slice.words[key] = ws;
      if (slice.senses) for (const word of ws) for (const alt of altsOf(word)) {
        if (alt.prefix || Object.hasOwn(slice.senses, alt.key)) continue;
        const list = index.postings.get(alt.key);
        if (list) slice.senses[alt.key] = packList(list);
      }
    }
    for (const [key, list] of entries) slices[sliceOf(lang, key, n, map)]!.keys[key] = packList(list);
    const hashes = slices.map((slice, i) => { const text = JSON.stringify(slice), hash = hex8(fnv1a(text)); out.set(slicePath(lang, hash, i), text); return hash; });
    const text = JSON.stringify(hashes), hash = hex8(fnv1a(text));
    out.set(slicePath(lang, hash), text); tables[lang] = hash;
  }
  return tables;
}

async function translatedPlan(store: FindStore, raw: Plan, tables: Record<string, string>): Promise<{ p: Plan; lookup: Lookup; gloss?: Plan }> {
  const lang = raw.ns!.slice(0, -1), cache = new Map<string, Promise<string[]>>(), loaded = new Set<string>();
  let bundled = false;
  const map = new Map<string, string[]>(), postings = new Map<string, number[]>(), lookup: Lookup = { get: (key) => postings.get(key) };
  const load = async (code: string, keys: string[]) => {
    if (!keys.length) return;
    let table = cache.get(code);
    if (!table) {
      const hash = tables[code];
      if (!hash || !/^[0-9a-f]{8}$/.test(hash)) throw new Error('Invalid dictionary table');
      cache.set(code, table = store.get(slicePath(code, hash)) as Promise<string[]>);
    }
    const hashes = await table;
    await Promise.all([...new Set(keys.map((k) => sliceOf(code, k, hashes.length, map)))].map(async (i) => {
      const hash = hashes[i];
      if (!hash || !/^[0-9a-f]{8}$/.test(hash)) throw new Error('Invalid dictionary slice');
      const path = slicePath(code, hash, i);
      if (loaded.has(path)) return;
      loaded.add(path);
      const slice = await store.get(path) as Slice;
      if (slice.senses) { bundled = true; for (const [k, v] of Object.entries(slice.senses)) postings.set(k, unpackList(v)); }
      for (const [k, v] of Object.entries(slice.words)) map.set(k, v);
      for (const [k, v] of Object.entries(slice.keys)) postings.set(code === 'en' ? k : raw.ns! + k, unpackList(v));
    }));
  };
  const parts = raw.phrase.split(' '), terms = lang === 'ja' ? parts.flatMap((w) => w.split('')) : [...parts];
  if (lang === 'ar') for (const word of parts) if (word.length <= 4 && /^(?:ال|وال|فال|بال|كال|لل|و|ف|ب|ل|ك)/.test(formOf(word, lang))) terms.push(word.slice(-1));
  await load(lang, ['=' + raw.phrase, ...terms]);
  if (lang === 'de') {
    const short: string[] = [];
    for (const word of parts) if (!map.has(word) && word.length >= 6) {
      if (/[ns]/.test(word[2]!)) short.push(word.slice(0, 2));
      if (word.slice(1, 3) === 'en') short.push(word[0]!);
      if (word.slice(2, 4) === 'en') short.push(word.slice(0, 2));
    }
    await load(lang, short);
    const right: string[] = [];
    for (const word of parts) if (!map.has(word)) for (let i = 3; i <= word.length - 3; i++) {
      const left = word.slice(0, i);
      if ([left, left.replace(/[ns]$/, ''), left.replace(/en$/, '')].some((base) => map.has(base))) right.push(word.slice(i));
    }
    await load(lang, right);
  }
  const p = translate(raw, map, store.manifest.themes), gloss = bundled && glossPlan(raw, map, store.manifest.themes, lookup), keys = keysOf(p);
  await Promise.all([load(lang, keys.filter((k) => k.startsWith(raw.ns!)).map((k) => k.slice(3))), bundled ? undefined : load('en', keys.filter((k) => !k.startsWith(raw.ns!)))]);
  return { p, lookup, ...(gloss ? { gloss } : {}) };
}

/** Old stores need not serve grades. Only failure of this optional read is neutral. */
async function readFit(store: FindStore): Promise<FitTable | undefined> {
  const { revision } = store.manifest;
  if (!/^[0-9a-f]{16}$/.test(revision)) return undefined;
  try {
    const data = await store.get(`fit/${revision}.json`);
    if (data && typeof data === 'object' && !Array.isArray(data)) return data as FitTable;
  } catch { /* This revision or store has no fit table. */ }
  return undefined;
}

/**
 * Rank a query against a split index: the bucket of every key the query reads, then the pages of the top matches.
 * Gives exactly what rank() gives over the same rows and input with prefix: false. A failed required fetch rejects.
 */
export async function findIndexed(query: string, store: FindStore, o: FindOptions = {}): Promise<Match[]> {
  const [subject, standard] = read(query, o, store.manifest.themes);
  query = subject;
  const request = stages(query, o, standard, store.manifest.themes);
  const inner = o.minP === undefined ? o : { ...o, minP: undefined };
  if (!request) return applyMinP(withFirstElement(await indexedSingle(query, store, inner, standard)), o.minP);
  // The full query and its clauses share buckets, dictionary slices, fit table and effect pages.
  const cache = new Map<string, Promise<unknown>>();
  const shared: FindStore = { manifest: store.manifest, get(path) {
    if (!cache.has(path)) cache.set(path, store.get(path));
    return cache.get(path)!;
  } };
  const whole = await indexedSingle(query, shared, inner, standard, request.orders);
  if (!whole.length || whole[0]?.lang) return applyMinP(withFirstElement(whole), o.minP);
  const parts = await Promise.all(request.clauses.map((q, i) =>
    indexedSingle(q, shared, { ...inner, limit: undefined }, request.plans[i]!)));
  return applyMinP(withFirstElement(compoundAnswer(request, whole, parts, store.manifest.themes, inner, o.profile ? await readFit(shared) : undefined)), o.minP);
}

function storeReader(store: FindStore) {
  const m = store.manifest;
  const pages = new Map<string, Promise<unknown[]>>(), tables = new Map<string, Promise<string[]>>();
  const buckets = new Map<number, Record<string, number[] | string[]>>();
  const cached: FindStore = {
    manifest: m,
    get: (p) => (p.startsWith('x/') ? (tables.get(p) ?? tables.set(p, store.get(p) as Promise<string[]>).get(p)!) : store.get(p)),
  };
  const page = (group: FileGroup, n: number) => pages.get(`${group}${n}`) ?? pages.set(`${group}${n}`, pathIn(cached, group, n).then((p) => store.get(p) as Promise<unknown[]>)).get(`${group}${n}`)!;
  const effectAt = async (ord: number) => fromEffectRow((await page('e', pageOf(ord, m.page)))[ord % m.page] as EffectPageRow);
  const linkAt = async (ord: number) => fromLinkRow((await page('l', pageOf(ord - m.effects, m.page)))[(ord - m.effects) % m.page] as LinkPageRow);
  const lookup: Lookup = {
    clues: (key) => buckets.get(bucketOf(key, m.buckets))?.[`?${key}`] as string[] | undefined,
    get: (key) => { const b = buckets.get(bucketOf(key, m.buckets)); return b && Object.hasOwn(b, key) ? b[key] as number[] : undefined; },
  };
  const fetchKeys = async (keys: string[]) => {
    await Promise.all([...new Set(keys.map((k) => bucketOf(k, m.buckets)))].filter((n) => !buckets.has(n)).map(async (n) => {
      buckets.set(n, await store.get(await pathIn(cached, 't', n)) as Record<string, number[] | string[]>);
    }));
  };
  const applyTitles = async (t?: Ranking['titles']) => {
    if (!t) return;
    const [effs, links] = await Promise.all([Promise.all(t.candidates.map((s) => effectAt(s.ord))), Promise.all(t.linkCandidates.map((s) => linkAt(s.ord)))]);
    const targets = await Promise.all(links.map((l) => effectAt(l.e[0]!)));
    const lts = t.linkCandidates.map((s, i) => ({ s, link: links[i]!, target: targets[i]! }));
    const extra = t.keysFor(effs, lts);
    if (extra.length) await fetchKeys(extra);
    t.apply(effs, m.elements, lts);
  };
  const kindEntries: KindEntry[] = (m.kinds ?? []).map(([id, lead, w, modes]) => ({ id, lead, words: w, ...(modes ? { modes } : {}) }));
  const cal = m.calibration && m.calibration.v >= FIND_CALIBRATION.v ? m.calibration : FIND_CALIBRATION;
  return { m, effectAt, linkAt, lookup, fetchKeys, applyTitles, kindEntries, cal };
}

async function indexedSingle(query: string, store: FindStore, o: FindOptions, standard: Plan, orders?: Map<Match, Order>): Promise<Match[]> {
  if (store.manifest.format !== FIND_FORMAT) throw new Error(`OpenVFX: this keyword index is format ${store.manifest.format}; this runtime reads format ${FIND_FORMAT}.`);
  const { m, effectAt, linkAt, lookup, fetchKeys, applyTitles, kindEntries, cal } = storeReader(store);
  const lang = o.lang ?? scriptLanguage(query), choices: Candidate[] = [], fit = o.profile ? await readFit(store) : undefined;
  const scorePlan = (p: Plan, lk: Lookup) => scoring(p, lk, m.effects, m.priors, kindEntries, m.themes, m.elements, cal, undefined, o.look);
  let decision: Decision | undefined;
  const results = async (p: Plan, ranking: Ranking, styleAll?: readonly string[]): Promise<Match[]> => {
    await applyTitles(ranking.titles);
    const { hits } = ranking, replay = replayPlans(p, ranking, standard, m.themes, m.elements);
    if (replay) {
      const code = p.ns?.slice(0, -1);
      for (const row of replay.plans) {
        if (code && m.slices?.[code]) {
          const local = await translatedPlan(store, row.plan, m.slices);
          row.plan = (p.gloss && local.gloss) || local.p;
          row.lookup = row.plan.gloss ? { get: (k) => k.startsWith('=') ? lookup.get(k) : local.lookup.get(k) } : local.lookup;
        } else if (code && p.translated && m.dict?.[code]) {
          row.plan = translate(row.plan, vocabulary(await store.get(`dict/${code}.${m.dict[code]}.json`) as Dictionary, code), m.themes);
        }
      }
      await fetchKeys(replay.plans.flatMap((row) => keysOf(row.plan).filter((key) => !row.lookup || key.startsWith('='))));
    }
    const replayed = replay?.score(lookup, m.effects, m.priors, kindEntries, cal);
    if (replayed?.titles.length) await Promise.all(replayed.titles.map(applyTitles));
    const groups = replayed?.groups(), top = groups?.[0] ?? ranking.top;
    const matchAt = async (s: AnswerScore): Promise<BuiltMatch> => {
      if (s.ord < m.effects) return matchOf(s, p, m.priors, [await effectAt(s.ord)], undefined, m.themes, m.elements, hits, styleAll);
      const link = await linkAt(s.ord);
      return matchOf(s, p, m.priors, await Promise.all(link.e.map(effectAt)), link, m.themes, m.elements, hits, styleAll);
    };
    const collect = Math.ceil(o.limit ?? 10), { out, add, full } = answers(standard.all, o, fit, orders, collect);
    const compose = async (first?: Match, score?: Scored) => {
      const near = score?.preserved ? null : fallback(p, kindEntries, first);
      if (near) add(kindMatch(p, near, await effectAt(near.kind.lead), m.priors, m.themes, m.elements), score);
    };
    if (groups && groups.length > 1) {
      const merge = replayMatches(groups);
      while (!merge.done(full)) {
        await Promise.all(merge.needed().map(async (s) => merge.heads.set(s, await matchAt(s))));
        const { built, score } = merge.take();
        if (!out.length) await compose(built.match, score);
        add(built, score);
      }
      return sortNearByP(out, o, m.effects);
    }
    if (!top.length) await compose();
    for (let i = 0; i < top.length && !full(top[i]!);) {
      const batch = top.slice(i, i + Math.max(1, collect - out.length) + (p.ns ? 0 : 2));
      const matches = await Promise.all(batch.map(matchAt));
      if (i === 0) await compose(matches[0]?.match, top[0]);
      i += batch.length;
      matches.forEach((match, j) => add(match, batch[j]!));
    }
    return sortNearByP(out, o, m.effects);
  };
  const primary = async (): Promise<Match[]> => {
    if (lang === undefined && m.hints && /^[0-9a-f]{8}$/.test(m.hints)) {
      if (standard.tokens.length) await fetchKeys(keysOf(standard));
      const check = languageCheck(query, standard, lookup, m.themes, m.elements);
      if (check?.covered && !check.styles.size) {
        const out = await results(standard, scorePlan(standard, lookup)), hit = candidate('en', out, false);
        if (hit.best >= WEAK_P) return out;
        choices.push(hit);
      }
      if (check) decision = identify(await store.get(`dict/id.${m.hints}.json`) as LanguageHints, check);
    }
    const finish = async (hits: Match[]) => {
      const p = standardReading(standard, hits, o);
      if (!p) return hits;
      await fetchKeys(keysOf(p));
      return includeStandard(hits, await results(p, scorePlan(p, lookup)), p, o);
    };
    const glosses = new Map<string, { p: Plan; lookup: Lookup }>();
    const glossResults = async (p: Plan, local: Lookup) => {
      await fetchKeys(keysOf(p).filter((k) => k.startsWith('=')));
      return finish(await results(p, scorePlan(p, { get: (k) => k.startsWith('=') ? lookup.get(k) : local.get(k) })));
    };
    for (let p of searchPlans(query, standard, lang, decision)) {
      if (!p.ns && choices[0]?.code === 'en') continue;
      let use = lookup;
      if (p.ns) {
        const code = p.ns.slice(0, -1);
        if (m.slices?.[code]) {
          const local = await translatedPlan(store, p, m.slices);
          p = local.p; use = local.lookup;
          if (local.gloss) {
            if (!decision || decision.codes.length === 1) return glossResults(local.gloss, use);
            glosses.set(code, { p: local.gloss, lookup: use });
          }
        } else if (m.dict?.[code] && /^[0-9a-f]{8}$/.test(m.dict[code]!)) {
          p = translate(p, vocabulary(await store.get(`dict/${code}.${m.dict[code]}.json`) as Dictionary, code), m.themes);
        }
      }
      if (p.tokens.length && use === lookup) await fetchKeys(keysOf(p));
      const ranking = p.tokens.length ? scorePlan(p, use) : { top: [], hits: [] };
      if (!ranking.top.length && p.ns && !p.gloss) continue;
      const out = await results(p, ranking);
      if (!decision) return finish(out);
      choices.push(candidate(p.ns?.slice(0, -1) ?? 'en', out, !p.gloss && !!use.get(exactKey(p))));
    }
    if (decision && choices.length) {
      const chosen = choose(decision, choices), gloss = glosses.get(chosen[0]?.lang ?? '');
      return gloss ? glossResults(gloss.p, gloss.lookup) : finish(chosen);
    }
    return results(standard, scorePlan(standard, lookup));
  };
  const hits = await primary();
  if ((!hits.length || hits[0]!.outcome === 'nothing_fits') && (!lang || /^en(?:-|$)/i.test(lang)) && !hits[0]?.lang) {
    if (standard.tokens.length) await fetchKeys(keysOf(standard));
    const planCtx = buildRelaxationPlan(query, standard, lookup, m.effects, kindEntries, m.themes, m.elements);
    if (planCtx) {
      for (const step of planCtx.steps) {
        await fetchKeys(keysOf(step.plan));
        const subHits = await results(step.plan, scorePlan(step.plan, lookup), standard.all);
        const relaxed = finalizeRelaxedMatches(subHits, step, planCtx, query, m.themes, m.elements, cal, o.look, o.limit ?? 10);
        if (relaxed) return relaxed;
      }
    }
  }
  return hits;
}

/** Extract exact candidate ranking & probability features for offline calibration (zero train/serve skew). */
export async function inspectIndexed(query: string, store: FindStore): Promise<CandidateFeatures[]> {
  const { m, lookup, fetchKeys, applyTitles, kindEntries, cal } = storeReader(store);
  const [, standard] = read(query, {}, m.themes);
  await fetchKeys(keysOf(standard));
  let captured: CandidateFeatures[] = [];
  const ranking = scoring(standard, lookup, m.effects, m.priors, kindEntries, m.themes, m.elements, cal, (items) => { captured = items; });
  await applyTitles(ranking.titles);
  return captured;
}

/** A live id for an id that may be an earlier one, by a manifest's alias table. */
export const liveId = (id: string, aliases: Readonly<Record<string, string>> | undefined): string => (aliases && Object.hasOwn(aliases, id) ? (aliases[id] as string) : id);

// ---------------------------------------------------------------- playing a match

const targetOffset = (rotation: unknown): [number, number] => {
  const angle = typeof rotation === 'number' ? rotation : 0;
  return [Math.round(120 * Math.cos(angle)), Math.round(120 * Math.sin(angle))];
};
export function playOptions<T extends { id: string }, E extends { id: string }>(
  match: Pick<Match, 'options' | 'needs' | 'target'>, extra: Record<string, unknown> = {}, themes: readonly T[] = [], elements: readonly E[] = [],
): Record<string, unknown> {
  const o: Record<string, unknown> = { ...match.options };
  for (const [k, list] of [['theme', themes], ['element', elements]] as const) {
    if (typeof o[k] === 'string') { const hit = list.find((t) => t.id === o[k]); if (hit) o[k] = hit; else delete o[k]; }
  }
  const x = typeof extra.x === 'number' ? extra.x : 0, y = typeof extra.y === 'number' ? extra.y : 0;
  if (match.target && extra.target === undefined) { const [dx, dy] = targetOffset(extra.rotation ?? o.rotation); o.target = [x + dx, y + dy]; }
  if (match.needs.includes('text') && extra.text === undefined) o.text = '+10';
  return { ...o, ...extra };
}
const worldDirection = (angle: number): [number, number, number] => [Number(Math.cos(angle).toFixed(6)), -Number(Math.sin(angle).toFixed(6)), 0];
const worldOptions = (options: PlainStyle): PlainStyle => {
  if (typeof options.rotation !== 'number') return options;
  const { rotation, ...rest } = options;
  return { direction: worldDirection(rotation), ...rest };
};

const safeJsString = (s: string): string =>
  s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r/g, '\\r').replace(/\n/g, '\\n')
    .replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');
const safeJson = (v: unknown): string =>
  JSON.stringify(v).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');

const optionCode = (options: PlainStyle, three: boolean, ns = 'OpenVFX.'): string[] => Object.entries(three ? worldOptions(options) : options).map(([k, v]) => (
  (k === 'theme' || k === 'element') && typeof v === 'string'
  ? `${k}: ${ns}${k === 'theme' ? 'ALL_THEMES' : 'ELEMENTS'}.find((t) => t.id === '${safeJsString(v)}')`
  : `${/^[A-Za-z_$][\w$]*$/.test(k) ? k : safeJson(k)}: ${safeJson(v)}`));

/**
 * The line of code that plays a match with everything inline (no index needed at run time): what `vfx.mjs find
 * --code` and the docs print. A pair plays as one combination through fx.compose. With a profile include the
 * setup too: the profile belongs on the host, not the play. Supply canvas, x and y, and use a fresh player name.
 * For three.js supply scene, camera, THREE, OpenVFX (or pass `ns = ''` with imported ALL_THEMES/ELEMENTS), x, y and z.
 * `setup` replaces that mount text with the caller's own statements, which must define `fx`; '' gives the play alone.
 */
export function playCode(match: Pick<Match, 'effect' | 'options' | 'needs' | 'target' | 'profile' | 'chain'> & { steps?: MatchStep[] }, fx = 'fx', profile = match.profile, host: 'canvas' | 'three' = 'canvas', setup?: string, ns = 'OpenVFX.'): string {
  const three = host === 'three';
  const themeId = typeof profile?.theme === 'string' && /^[a-z][a-z0-9]*$/i.test(profile.theme) ? profile.theme : 'neon';
  const mount = profile && three ? `const host = mountThree(THREE, { scene, camera, theme: ${themeId}, effects: EFFECTS, profile: ${safeJson(profile)} });\nconst ${fx} = host.vfx;\n`
    : profile ? `const host = OpenVFX.mountCanvas(canvas, { theme: OpenVFX.${themeId}, effects: OpenVFX.EFFECTS, elements: OpenVFX.ELEMENTS, profile: ${safeJson(profile)} });\nhost.start();\nconst ${fx} = host.vfx;\n` : '';
  const before = setup === undefined ? mount : setup && `${setup.replace(/\n$/, '')}\n`;
  const place = three ? ['x', 'y', 'z'] : ['x', 'y'];
  if (match.target) {
    const angle = match.options.rotation;
    const [dx, dy] = three ? worldDirection(typeof angle === 'number' ? angle : 0) : targetOffset(angle);
    const shift = (d: number) => d ? ` ${d > 0 ? '+' : '-'} ${Math.abs(d)}` : '';
    const units = three ? 3 : 1;
    place.push(`target: [x${shift(dx * units)}, y${shift(dy * units)}${three ? ', z' : ''}]`);
  }
  if (match.needs.includes('text')) place.push("text: '+10'");
  if (match.steps && match.steps.length > 1) {
    const steps = match.steps.map((s) => {
      const after = match.chain && s.after !== undefined && s.after !== 'end' ? [`after: ${safeJson(s.after)}`] : [];
      const anchor = three && !match.chain && s.q && s.placement !== 'screen'
        ? [s.at === 'target' ? 'x: x + 3' : 'x', s.placement === 'floor' ? 'y: 0' : 'y', 'z'] : [];
      return `{ ${[`effect: '${safeJsString(s.effect)}'`, ...anchor, ...optionCode(s.options, three, ns), ...after].join(', ')} }`;
    });
    return `${before}${fx}.${match.chain ? 'sequence' : 'compose'}([${steps.join(', ')}], { ${place.join(', ')} });`;
  }
  return `${before}${fx}.play('${safeJsString(match.effect)}', { ${[...place, ...optionCode(match.options, three, ns)].join(', ')} });`;
}
