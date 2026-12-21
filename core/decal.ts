import type { LayerUse } from './layers.ts';
import type { EffectDef } from './types.ts';

export const DECAL_SECONDS = 2;
export type Decal = 'scorch' | 'soot' | 'wet' | 'frost';
// More specific material evidence (a frozen or underwater impact) wins over category.
const stains: readonly [Decal, readonly string[]][] = [
  ['frost', ['ice']], ['wet', ['water', 'liquid', 'drops']],
  ['scorch', ['impact', 'explosion']], ['soot', ['fire', 'flame']],
];
export function decalFor(def: Pick<EffectDef, 'category' | 'kind'>, layers: readonly LayerUse[], element?: string): Decal | undefined {
  if (['screen', 'transition', 'ui', 'text'].includes(def.category)) return;
  for (const [mark, keys] of stains) {
    if (keys.includes(def.category) || keys.includes(def.kind ?? '') || keys.includes(element ?? '')
      || layers.some(l => !!l.material && keys.includes(l.material))) return mark;
  }
}
/** Local age for the strike, game seconds for the tail (independent of play speed). */
export function decalAlpha(age: number, after: number) {
  const t = Math.max(0, Math.min(1, after / DECAL_SECONDS));
  return Math.max(0, Math.min(1, age / .08)) * (1 - t*t*(3 - 2*t));
}
