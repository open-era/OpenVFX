import type { Theme } from '../core/types.ts';
import { anime } from './anime.ts';
import { cinematic } from './cinematic.ts';
import { grim } from './grim.ts';
import { ink } from './ink.ts';
import { neon } from './neon.ts';
import { pixel } from './pixel.ts';
import { storybook } from './storybook.ts';
import { toon } from './toon.ts';

export { anime, cinematic, grim, ink, neon, pixel, storybook, toon };
export const THEMES: readonly Theme[] = [neon, toon, pixel];
export const ALL_THEMES: readonly Theme[] = [neon, toon, pixel, cinematic, ink, storybook, anime, grim];
