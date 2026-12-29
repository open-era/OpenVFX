// OpenVFX core: the effect contract, the player and the helpers effect files are written with.
export * from './runtime.ts';
// Finding effects by words: the resolver over a split keyword index (findIndexed) or rows in memory (rank).
export { FIND_CALIBRATION, FIND_FORMAT, classifyOutcome, deriveScope, effectSummary, fallbackScope, findIndexed, liveId, pickOneShot, playCode, playOptions, rank, splitQuery } from './find.ts';
export type { ClosestAlternative, EffectScope, FindCalibration, FindManifest, FindOutcome, FindRow, FindStore, Level, LinkRow, Match, MatchStep, OutcomeClassification, WordRole } from './find.ts';
// A game's look in words: the mount code that fits it, and the last touches to a found effect's options. The words
// function is resolveGameLook here, as resolveLook above is the player's (theme, element, backdrop).
export { finishOptions, mountCode, resolveLook as resolveGameLook, type EffectFacts, type GameLook, type MountEngine } from './look.ts';
// Canonical snippet generator shared by effect records, search answers, get_effect and pages.
export {
  CONTINUOUS_TIMINGS, DEFAULT_CHAR_HEADER, DEFAULT_CHAR_HEADER_3D, DIRECTED_CATEGORIES, MATERIAL_ELEMENTS,
  RADIUS_PX_COMMENT, RADIUS_WORLD_COMMENT, TARGET_RADIUS_PX_COMMENT, TARGET_RADIUS_WORLD_COMMENT,
  briefHoldSeconds, buildMatchCode, buildPlayCode, handleVarName, isBriefQuery, isScoreCurrencyQuery,
  naturalElement, normalizeSnippetEngine, queryGivesColor, renameHandle, resolveNaturalElement, resolveSnippetText,
  signalCallbackCode, stopComment, timingNote, wantsSignalCallback,
} from './snippet.ts';
export type {
  MatchLike, MatchSnippetConfig, MatchStepLike, NaturalMaterialElement, PlaySnippetConfig, SnippetEngine,
  SnippetRecord, SnippetSignal, SnippetStyle, SnippetVariant,
} from './snippet.ts';
// Job 9: shared `nothing_fits` fallback (`none` — draw directly; Steps 1-3 removed after blind A/B).
export { classifyNone, formatFallbackForBatch, resolveNothingFitsFallback } from './fallback.ts';
export type { FallbackResult, FallbackStep } from './fallback.ts';
