import { defineEffect, type Fx } from '../../core/index.ts';
import { matWeave } from '../../shapes/woven-mat-shadows.ts';

type Param = 'radius' | 'count' | 'tilt' | 'shade' | 'drift' | 'reeds' | 'hem' | 'split';

function cast(fx: Fx<Param>, calm: boolean) {
  const { radius, count, tilt, shade, drift, reeds, hem, split } = fx.p;
  const layer = (pass: number) => ({
    dur: 6, space: 'ground' as const, size: radius * Math.sqrt(fx.intensity), glow: 0,
    p: { pass, count, tilt, shade, drift: drift * (calm ? 0.12 : 1), reeds, hem, split, calm: calm ? 1 : 0 },
    close: { size: (u: number) => Math.max(0, 1 - u * 1.25) ** 2 },
  });
  fx.shape(matWeave, { ...layer(0), name: 'reedMat', color: 'primary', color2: 'accent', color3: 'secondary' });
  fx.shape(matWeave, { ...layer(1), name: 'binding', color: 'secondary', color2: 'accent', color3: 'core' });
  fx.shape(matWeave, { ...layer(2), name: 'shadows', color: 'secondary', color2: 'primary', color3: 'accent' });
  fx.sound('whoosh', { loop: true, pitch: 0.54, volume: 0.08 });
}

export default defineEffect({
  id: 'light.woven-mat-shadows',
  title: 'Striped shadows on a woven mat',
  category: 'light',
  use: 'Centre on a floor mat to cast shifting bars of shade from an overhead slatted screen.',
  find: {
    en: ['striped shadows on woven mat', 'slatted shade on straw rug', 'blinds across reed mat', 'moving bands of shadow on wicker'],
    zh: ['编织席上的条纹阴影', '竹帘投影', '草席上的斑驳光影', '藤席上的百叶窗影'],
  },
  events: ['objective'],
  timing: 'loop', duration: 6, release: 0.6,
  extent: 2.1, extentMax: 3,
  kind: 'shadow', objects: ['reedMat', 'binding'],
  params: {
    radius: { default: 2.2, min: 1.5, max: 3, about: 'Half width of the loom including room for the two torn sides.' },
    count: { default: 4.2, min: 2, max: 7, about: 'Number of slat shadows across the centre of the mat.' },
    tilt: { default: 0.47, min: -0.8, max: 0.9, about: 'Sideways lean of the shadows per unit of depth.' },
    shade: { default: 0.46, min: 0.21, max: 0.74, about: 'Share of each slat interval covered by shade.' },
    drift: { default: 0.23, min: 0.04, max: 0.45, about: 'Sideways travel of the projected shadows during each sway.' },
    reeds: { default: 21, min: 12, max: 32, about: 'Number of interlaced reed strips across the mat.' },
    hem: { default: 0.085, min: 0.05, max: 0.15, about: 'Width of the patterned binding around the weave.' },
    split: { default: 0, min: 0, max: 1, about: 'How far the fraying centre seam pulls apart; 0 keeps the mat intact.' },
  },
  variants: {
    splitOpen: {
      about: 'A straw mat splits open down the middle, exposing the floor between ragged reed ends.',
      colors: ['#e5ae59', '#643520', '#ffdd98', '#fff3ca'], params: { split: 1, count: 2.5, shade: 0.23, reeds: 17, drift: 0.06 },
    },
    veranda: {
      about: 'Broad afternoon shadows drift slowly over a golden rush mat with a red border.',
      colors: ['#e7bc6e', '#853e2d', '#ffd891', '#fff5cb'], params: { tilt: -0.68, count: 2.6, hem: 0.13, reeds: 25 }, speed: 0.72,
    },
    moonBlinds: {
      about: 'Narrow silvery openings between dense bars of blue shade suit a moonlit room.',
      colors: ['#83a5da', '#352d63', '#b5e4f1', '#ebfaff'], params: { shade: 0.64, count: 6.3, tilt: 0.18, reeds: 14 },
    },
    darkReeds: {
      about: 'Thin swaying reed shadows cross a dark mat at the centre of a dim focal spot.',
      colors: ['#5c4b78', '#140f20', '#a294cc', '#f5f0ff'], params: { count: 7, shade: 0.21, drift: 0.45, tilt: 0.62, reeds: 32 }, speed: 1.2,
    },
    shiftingStripes: {
      about: 'Bold straight bars of shade slide across a whole sunlit green reed mat.',
      colors: ['#b6c66f', '#2f3b19', '#c0ce77', '#fffcd2'], params: { count: 5.2, shade: 0.62, drift: 0.45, tilt: 0.03, reeds: 12, hem: 0.07 }, speed: 0.85,
    },
  },
  build(fx) { cast(fx, false); },
  reduced(fx) { cast(fx, true); },
});
