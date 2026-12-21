import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { swoopCeiling, swoopLoft } from '../../shapes/ceiling-swoop.ts';

type Param = 'rise' | 'breakAt' | 'opening' | 'cracks' | 'debris' | 'dust' | 'glints' | 'loft' | 'skylight';

// Seconds for the whole camera move; the ceiling gives way a little after a third of the way in.
const D = 2.8;
// Share of the play the camera takes to pass through the torn ceiling.
const PASS = 0.22;

/**
 * One shared builder for the swoop and its calm version. The camera climbs toward a plastered room ceiling while
 * cracks spread from the middle; the centre tears open and the camera passes through into the loft space above,
 * shedding plaster chunks, dust and glints. The calm version holds the camera still, lets the hole open and the
 * ceiling dissolve away to reveal the loft, with the same sounds.
 */
function swoop(fx: Fx<Param>, calm: boolean): void {
  const { rise, breakAt, opening, cracks, debris, dust, glints, loft, skylight } = fx.p;
  const b = breakAt;
  const k = Math.sqrt(fx.intensity);

  // Camera distance to the room ceiling in half-screen heights. Zero means the camera has passed through it.
  const H0 = 2;
  const preH = (u: number): number => H0 * (1 - 0.45 * rise * ease.inOut(clamp01(u / b)));
  const ceilH = (u: number): number => {
    if (calm) return 1.7;
    if (u <= b) return preH(u);
    return Math.max(0, preH(b) * (1 - ease.in(clamp01((u - b) / PASS))));
  };
  // Torn hole radius in ceiling-plane units (the shader turns it into screen size by dividing by height).
  const holeR = (u: number): number => {
    if (calm) return 0.03 + 0.75 * opening * ease.outCubic(clamp01((u - 0.10) / Math.max(0.12, b + 0.24 - 0.10)));
    if (u <= b) return 0.30 * opening * ease.inCubic(clamp01((u / b - 0.62) / 0.38));
    return 0.30 * opening * (1 + 1.1 * opening * clamp01((u - b) / (PASS * 1.1)));
  };
  // Crack arms creep outward across the plaster before giving way.
  const crackReach = (u: number): number => (calm
    ? ease.out(clamp01((u - 0.06) / Math.max(0.08, b - 0.04)))
    : ease.outCubic(clamp01((u - 0.18 * b) / (b * 1.05))));
  // Camera distance to the roof of the loft, shrinking as it rises into the space above.
  const loftH = (u: number): number => {
    if (calm) return 2.3;
    const p = ease.outCubic(clamp01((u - b) / (1 - b)));
    return Math.max(0.78, 2.7 * (1 - 0.5 * loft * p));
  };
  // The loft is dim until the ceiling gives way, then the light above floods in as the camera passes through.
  const loftGain = (u: number): number => {
    if (calm) return 0.30;
    return 0.36 + 0.64 * ease.smooth(clamp01((u - b * 0.92) / (PASS * 1.6)));
  };
  // Slight bank of the camera while it swoops up and through, easing back to level.
  const roll = (u: number): number => (calm ? 0 : 0.085 * Math.sin(Math.PI * clamp01(u / (b + PASS + 0.16))));

  const loftAlpha = (u: number): number => {
    if (u >= 1) return 0;
    if (u <= 0) return 1;
    const outA = calm ? 0.70 : 0.80;
    const settle = 1 - ease.smooth(clamp01((u - outA) / (0.97 - outA)));
    return settle;
  };
  const ceilingAlpha = (u: number): number => (calm
    ? 1 - ease.smooth(clamp01((u - (b + 0.12)) / 0.20))
    : 1 - ease.smooth(clamp01((u - (b + PASS - 0.02)) / 0.05)));

  // The space above the room sits behind the ceiling layer and shows through the torn opening.
  fx.post(swoopLoft, {
    name: 'loft', color: 'secondary', color2: 'accent', color3: 'core',
    alpha: loftAlpha,
    p: { height: loftH, sky: calm ? skylight * 0.55 : skylight, roll, gain: loftGain },
  });
  // The room ceiling from below, its cracks and its torn opening.
  fx.post(swoopCeiling, {
    name: 'ceiling', color: 'primary', color2: 'secondary', color3: 'core',
    alpha: ceilingAlpha,
    p: { height: ceilH, hole: holeR, open: opening, cracks: Math.round(cracks), reach: crackReach, roll, dim: calm ? 1 : 0 },
  });

  const burstAt = D * b;
  // Plaster chunks broken free of the ceiling, tumbling down through the opening past the camera.
  fx.field({
    name: 'plaster', sprite: 'shard', count: Math.max(4, Math.round(debris * k)),
    at: burstAt - 0.05, emit: 0.24, life: [0.55, 0.95],
    from3d: { shape: 'box', at: [0, 1.55, 0], w: 3.4, h: 0.3, d: 1.4 },
    dir: -Math.PI / 2, spread: 2.1, speed: [0.5, 2.0], gravity: 4.6, drag: 0.6,
    spin: [-8, 8], size: [0.12, 0.27], aspect: [1, 1.6],
    color: ['core', 'primary', 'secondary'], alphaOver: (u) => 1 - u * u * u,
    glow: 0.25,
  });
  // Fine plaster dust billowing down out of the break.
  fx.field({
    name: 'dust', sprite: 'puff', count: Math.max(6, Math.round(dust * k)),
    at: burstAt - 0.04, emit: 0.30, life: [0.75, 1.15],
    from3d: { shape: 'box', at: [0, 1.52, 0], w: 3.4, h: 0.35, d: 1.2 },
    dir: -Math.PI / 2, spread: 2.4, speed: [0.2, 1.1], gravity: 1.2, drag: 1.5,
    size: [0.16, 0.34], sizeOver: (u) => 0.7 + 0.85 * u,
    color: ['core', 'primary', 'secondary'], alphaOver: fade(0.12, 0.72),
    glow: 0.05,
  });
  // Bright glints shaken loose around the opening that float up through the light.
  fx.field({
    name: 'glints', sprite: 'mote', count: Math.max(4, Math.round(glints * k)),
    at: burstAt, emit: 0.32, life: [0.55, 0.95],
    from3d: { shape: 'box', at: [0, 1.6, 0], w: 2.2, h: 0.3, d: 1.0 },
    speed: [0.3, 1.3], gravity: -0.85, drag: 0.8,
    size: [0.08, 0.16], color: ['core', 'primary', 'secondary'],
    alphaOver: fade(0.15, 0.55), glow: 0.7,
  });

  if (!calm) fx.feel({ shake: 0.3, zoom: 0.05, at: burstAt });
  fx.sound('whoosh', { at: 0, pitch: 0.75, volume: 0.5 });
  fx.sound('sweep', { at: burstAt - 0.12, pitch: 0.95, volume: 0.34 });
  fx.sound('boom', { at: burstAt, pitch: 1.15, volume: 0.42 });
}

export default defineEffect({
  id: 'screen.ceiling-swoop',
  title: 'Ceiling swoop',
  category: 'screen',
  kind: 'jolt',
  objects: [],
  use: 'Play across the view when the camera should swoop straight up, break through a solid room ceiling and rise into the loft space above it.',
  find: {
    en: ['camera swoops up through ceiling', 'swoop up through ceiling', 'camera rises through ceiling into loft', 'ceiling breakthrough camera move', 'up through the roof space', 'camera climbs through ceiling'],
    zh: ['镜头向上穿过天花板', '穿顶上升', '镜头穿过屋顶进入阁楼', '破顶而上', '仰拍穿顶'],
  },
  events: ['level.start', 'scene.change'],
  timing: 'once',
  duration: D,
  extent: 4,
  params: {
    rise: { default: 1, min: 0.4, max: 1.8, about: 'How far the camera climbs toward the ceiling before it gives way: how fast the plaster panels and cracks expand outward.' },
    breakAt: { default: 0.32, min: 0.2, max: 0.46, about: 'Fraction of the play at which the ceiling gives way and the camera starts passing through.' },
    opening: { default: 1, min: 0.4, max: 1.8, about: 'Size of the torn hole in the ceiling and the reach of the cracks around it.' },
    cracks: { default: 7, min: 3, max: 12, about: 'Crack arms radiating from the opening, rounded to a whole number.' },
    debris: { default: 44, min: 8, max: 96, about: 'Plaster chunks broken loose from the ceiling.' },
    dust: { default: 70, min: 16, max: 140, about: 'Dust puffs billowing out of the break.' },
    glints: { default: 24, min: 8, max: 48, about: 'Bright plaster glints shaken loose around the opening.' },
    loft: { default: 1, min: 0.4, max: 1.8, about: 'How far the camera keeps rising into the loft above: how fast the rafters and roof boards expand past.' },
    skylight: { default: 1, min: 0.4, max: 1.8, about: 'Size of the bright skylight opening in the roof above the room.' },
  },
  variants: {
    atticShafts: {
      about: 'A slow, dusty climb into warm sunlit loft rafters with a broad skylight and plenty of drifting dust.',
      colors: ['#ffd9a0', '#6b4a2c', '#fff3c4', '#7a4f28'],
      speed: 0.85,
      params: { opening: 0.8, dust: 120, loft: 1.4, skylight: 1.5, glints: 16 },
    },
    burst: {
      about: 'A violent, fast break: a wide shattering tear with many cracks, chunks and bright glints.',
      colors: ['#ff6a3d', '#5a1408', '#ffe28a', '#a8321a'],
      speed: 1.3,
      params: { opening: 1.5, debris: 80, glints: 44, cracks: 11, breakAt: 0.24 },
    },
    quietCrack: {
      about: 'A quiet, cold single crack that opens slowly into a pale skylight with only a few falling crumbs.',
      colors: ['#9fe8ff', '#1c3a5c', '#e8fbff', '#3f6fa0'],
      speed: 0.75,
      params: { opening: 0.6, debris: 14, dust: 30, glints: 10, cracks: 4, rise: 0.6, loft: 0.6 },
    },
  },
  build(fx) { swoop(fx, false); },
  reduced(fx) { swoop(fx, true); },
});
