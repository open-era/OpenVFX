import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { dockReflection } from '../../shapes/dock-reflection.ts';

// Depth layout of the lakeside scene. The pier stands upright at the waterline, which is the play origin on the floor:
// the painted dock face is a vertical plane just ahead of the solid timbers, the low sun is a camera-facing disc
// set behind the pier, and the lake surface (water, sun gleam, reflected pier and crests) lies flat on the floor. All
// depths are authored as fractions of the shape size so they follow intensity and the closing shrink; flat 2D hosts
// read only x and y (ground layers project at squash 1 there), so the 2D picture is the projection of the same design.
const FACE_Z = 0.02;         // painted dock face ahead of the solid timbers
const SUN_Z = -0.6;          // sun disc standing behind the pier
const TIMBER_DEPTH = 0.12;   // front-to-back thickness of every solid timber, in shape units
const TIMBER_AWAY = 0.07;    // solid timbers set back behind the waterline; in flat hosts this also lifts their
                             // silhouette rows 0.5 * TIMBER_AWAY clear of the wavy waterline seam
const DECK_LOW = 0.315;      // uv rows of the deck beam, inside the painted deck and its opaque core
const DECK_HIGH = 0.35;
const DECK_LEFT = -0.81;     // uv columns inside the painted deck
const DECK_RIGHT = 0.67;
const POST_INSET = 0.023;    // solid pile half-width inset from the painted timber edge
const WATER_Z = 0.012;       // lake layers stacked a little way off the floor, in shape units
const GLEAM_Z = 0.024;
const REFLECT_Z = 0.036;
const CREST_Z = 0.048;

function waterfront(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { bend, waves, depth, height, piles, weight, sun } = fx.p as Record<'bend' | 'waves' | 'depth' | 'height' | 'piles' | 'weight' | 'sun', number>;
  const size = 2.4 * Math.sqrt(fx.intensity);
  const common = {
    dur: 4, size, glow: 0, close: { size: ramp(1, 0, ease.inOut) },
  };
  // Solid timbers fade out early in the closing shrink, while their silhouette still lies inside the painted pier.
  const solidClose = { size: common.close.size, alpha: keys([0, 1], [0.24, 1], [0.44, 0]) };
  const water = {
    bend, waves, depth, height, piles: Math.round(piles), weight, sun,
    motion: calm ? 0.25 : 1,
  };
  const sunlight = {
    ...common, name: 'sun', color: fx.recoloured('sun', true) ? 'primary' : 'accent', color2: 'core',
  } as const;

  // Solid timber pier: a deck beam and one square pile per post, standing upright from the floor at the waterline.
  // Their fronts sit just inside the painted dock's opaque silhouette so flat 2D hosts draw the same picture; their
  // real depth shows when the camera turns. Drawn first so the painted faces lie over them in flat hosts.
  const timber = {
    dur: 4, size, close: solidClose, name: 'dock', variation: 0, fallback: 'none' as const,
    pos: [0, TIMBER_AWAY * size, 0] as [number, number, number],
    color: 'secondary' as const, color2: 'primary' as const, color3: 'core' as const, rim: 0.36, emissive: 0.03,
  };
  fx.mesh({
    ...timber,
    geometry: {
      kind: 'extrude', depth: TIMBER_DEPTH,
      outline: [[DECK_LEFT, DECK_LOW], [DECK_RIGHT, DECK_LOW], [DECK_RIGHT, DECK_HIGH], [DECK_LEFT, DECK_HIGH]],
    },
  });
  const count = Math.max(2, Math.round(piles));
  const pitch = 1.28 / (count - 1);
  const halfWidth = Math.max(0.004, weight - POST_INSET);
  for (let i = 0; i < count; i += 1) {
    const cx = -0.68 + pitch * i;
    const farEnd = i === count - 1 ? 1 : 0;
    const top = height + 0.16 + 0.095 * farEnd + 0.025 * Math.sin(i * 5);
    fx.mesh({
      ...timber,
      geometry: {
        kind: 'extrude', depth: TIMBER_DEPTH,
        outline: [[cx - halfWidth, 0], [cx + halfWidth, 0], [cx + halfWidth, top], [cx - halfWidth, top]],
      },
    });
  }

  // The low sun is a distant glow behind the pier: it stays a round disc facing the camera at its depth.
  fx.shape(dockReflection, { ...sunlight, p: { ...water, layer: 0 }, pos: [0, 0, SUN_Z * size] });
  fx.shape(dockReflection, { ...common, name: 'water', color: 'primary', color2: 'secondary', p: { ...water, layer: 1 }, space: 'ground', pos: [0, 0, WATER_Z * size] });
  fx.shape(dockReflection, { ...sunlight, p: { ...water, layer: 5 }, space: 'ground', pos: [0, 0, GLEAM_Z * size] });
  fx.shape(dockReflection, { ...common, name: 'dock', color: 'secondary', color2: 'primary', color3: 'core', p: { ...water, layer: 2 }, pos: [0, 0, FACE_Z * size], facing: 'upright' });
  fx.shape(dockReflection, { ...common, name: 'reflection', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...water, layer: 3 }, space: 'ground', pos: [0, 0, REFLECT_Z * size] });
  fx.shape(dockReflection, { ...common, name: 'crests', color: 'primary', color2: 'core', p: { ...water, layer: 4 }, space: 'ground', pos: [0, 0, CREST_Z * size] });
  fx.sound('rain', { loop: true, volume: 0.18, pitch: 0.7 });
}

export default defineEffect({
  id: 'water.dock-reflection',
  title: 'Waves bend a dock reflection',
  category: 'water',
  use: 'Place at the waterline of a lakeside scene for a timber pier whose mirrored pilings twist in the passing waves.',
  find: {
    en: ['water wave distorts dock silhouette', 'rippling pier reflection', 'wavy jetty shadow', 'dock pilings reflected in lake', 'sunset wharf'],
    zh: ['水波扭曲码头剪影', '栈桥倒影', '水面波纹', '湖畔木桩倒影', '夕阳码头'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 4, release: 0.55,
  extent: 2.4, kind: 'wave', objects: ['dock', 'sun'], elemental: true,
  params: {
    bend: { default: 0.11, min: 0.025, max: 0.18, about: 'How far the swell pulls the reflected posts sideways.' },
    waves: { default: 4.5, min: 2.5, max: 7, about: 'Number of wave crests per unit of reflected depth.' },
    depth: { default: 0.97, min: 0.65, max: 1.06, about: 'Foreshortening of the water and its reflection.' },
    height: { default: 0.32, min: 0.21, max: 0.44, about: 'Deck clearance above the waterline.' },
    piles: { default: 4, min: 3, max: 6, about: 'Number of capped posts supporting the jetty.' },
    weight: { default: 0.041, min: 0.029, max: 0.063, about: 'Half width of each timber piling.' },
    sun: { default: 0.35, min: 0.2, max: 0.51, about: 'Radius of the low sun and breadth of its reflection.' },
  },
  variants: {
    slackTide: { about: 'A low landing mirrors almost perfectly in a still inlet.', params: { bend: 0.026, waves: 2.6, height: 0.22, piles: 3 }, speed: 0.55 },
    stormPier: { about: 'Heavy piles break up in sharp, fast blue swells beneath a storm sky.', params: { bend: 0.17, waves: 6.5, weight: 0.058, piles: 5, height: 0.42 }, parts: { sun: { off: true } }, colors: ['#49a6bb', '#193368', '#97cee0'], speed: 1.4 },
    sundown: { about: 'A broad copper sunset shines across a foreshortened bay.', colors: ['#bb4961', '#371f55', '#ff9a47', '#ffe3a3'], params: { sun: 0.5, depth: 0.71, waves: 3.3, piles: 6 } },
  },
  build(fx) { waterfront(fx, false); },
  reduced(fx) { waterfront(fx, true); },
});
