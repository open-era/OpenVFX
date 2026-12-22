import { defineEffect, fade, keys, TAU, type Fx, type Role } from '../../core/index.ts';
import { sunlitFloor, ribbonCastShadow } from '../../shapes/ribbon-cast-shadow.ts';

type Controls =
  | 'length' | 'width' | 'swing' | 'curl' | 'waves' | 'ripple' | 'cycles'
  | 'shadowLength' | 'sweep' | 'lean' | 'softness' | 'darkness' | 'motes';

function swingRibbon(fx: Fx<Controls>, calm: boolean): void {
  const { length, width, swing, curl, waves, ripple, cycles, shadowLength, sweep, lean, softness, darkness, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.22 : 1;
  const phase = fx.rand.range(0, TAU);
  const phase2 = fx.rand.range(0, TAU);
  const phase3 = fx.rand.range(0, TAU);
  const pivotX = fx.rand.range(-0.14, 0.14) * k;
  const floorSeed = fx.rand.next();
  const swings = calm ? 1 : Math.max(1, Math.round(cycles));

  // The ribbon hangs from a pivot above the origin and swings like a pendulum, its free end lagging the pivot.
  const len = length * k;
  const pivotY = len + 0.22 * k;
  const halfW = 0.5 * width * k;
  const wave = (u: number): number => Math.sin(phase + TAU * swings * u) * motion;

  // Path goes from the free tip (s = 0) up to the knot at the pivot (s = 1).
  const path = (s: number, u: number): [number, number, number] => {
    const c = 1 - s;
    const d = c * len;
    const theta = swing * motion * wave(u) * (0.58 + 0.42 * c)
      + ripple * motion * Math.sin(TAU * (waves * c - swings * u) + phase2) * Math.pow(c, 1.25);
    const x = pivotX + d * Math.sin(theta);
    const y = pivotY - d * Math.cos(theta);
    // The ribbon curls toward and away from the viewer, giving the cloth real depth.
    const z = curl * motion * Math.pow(c, 1.15) * Math.sin(TAU * (waves * 0.72 * c - swings * u) + phase3);
    return [x, y, z];
  };

  // A cloth strip: narrow at the knot, full through the middle, pointed at the free end. The curl twists the
  // ribbon, narrowing its projected width toward the free tip where the cloth turns edge-on.
  const taper = (s: number): number => {
    const c = 1 - s;
    const tip = Math.min(1, 0.22 + 0.78 * (s / 0.16));
    const knot = 0.46 + 0.54 * Math.min(1, c / 0.12);
    const twist = 0.34 + 0.66 * Math.cos(1.5 * curl * c);
    return Math.min(tip, knot) * twist;
  };
  const sheenTaper = (s: number): number =>
    taper(s) * (0.5 + 0.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, s))));

  const ribbonClose = {
    size: keys([0, 1], [0.45, 0.55], [0.85, 0], [1, 0]),
    alpha: keys([0, 1], [0.42, 1], [0.85, 0], [1, 0]),
  };

  // 1. The hanging ribbon itself, its depth curling toward the viewer, with a brighter sheen strip down its length.
  fx.ribbon({
    name: 'ribbon', path, width: (2 * halfW), taper, segments: 56, close: ribbonClose,
    color: ['accent', 'accent', 'core', 'primary'], glow: flat ? 0 : 0.16,
  });
  fx.ribbon({
    name: 'ribbon', path, width: (2 * halfW * 0.3), taper: sheenTaper, segments: 48, close: ribbonClose,
    color: 'core', alpha: flat ? 1 : 0.9, glow: flat ? 0 : 0.55,
  });

  // 2. The cast shadow and the sunlit floor it lies on, both flat on the ground plane.
  const shadowLen = shadowLength * k;
  const floorHalf = Math.max(2.35 * k, shadowLen + 0.32 * k);
  const shut = { size: keys([0, 1], [0.55, 0.6], [0.88, 0], [1, 0]) };
  // Real cast shadows keep the theme's dark role unless the play recolours them.
  const shadowRole: Role = fx.recoloured('shadow') ? 'secondary' : 'dark';

  fx.shape(sunlitFloor, {
    name: 'floorLight', space: 'ground', pos: [0, 0], size: [floorHalf, floorHalf], close: shut,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0 : 0.18,
    p: { seed: floorSeed },
  });
  fx.shape(ribbonCastShadow, {
    name: 'shadow', space: 'ground', pos: [0, 0], size: [floorHalf, floorHalf], close: shut,
    color: shadowRole, color2: shadowRole, glow: 0,
    p: {
      rootX: pivotX / floorHalf, rootY: 0.03,
      len: shadowLen / floorHalf, halfW: (halfW * 0.8) / floorHalf,
      swing: (u: number) => wave(u), sweep, lean,
      waves, ripple: ripple * 0.35,
      phase: (u: number) => phase2 - TAU * swings * u,
      softness, depth: darkness,
    },
  });

  // 3. Dust motes hanging and drifting through the light, spread through the scene in depth.
  fx.field({
    name: 'motes', sprite: 'mote', rate: motes * fx.intensity, life: [0.75, 1.5],
    from3d: { shape: 'box', w: 4.2 * k, h: 2.2 * k, d: 2.0 * k, at: [0, 1.25 * k, 0] },
    speed: [0.02, 0.12], drag: 0.5, size: [0.035 * k, 0.075 * k],
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.2, 0.45), glow: 0.75,
    flow: { strength: 0.05, scale: 0.7, scroll: 0.35, z: 0.04 },
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.07, pitch: 0.78 });
}

export default defineEffect({
  id: 'shadow.swinging-ribbon-shadow',
  title: 'Swinging ribbon shadow',
  category: 'shadow',
  use: 'Place on a sunlit floor beneath a hanging ribbon that swings in a gentle breeze, so its long dark silhouette sweeps back and forth across the ground.',
  find: {
    en: [
      'swinging ribbon casting moving shadow', 'hanging ribbon shadow sweeping floor', 'pendulum cloth ribbon cast shadow',
      'moving ribbon silhouette on floor', 'swaying sash shadow on ground',
    ],
    zh: ['摆动的丝带投下移动的影子', '悬挂丝带摆动的投影', '丝带在地面上的移动阴影', '摇晃绸带的影子'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 3, release: 0.6,
  extent: 2.9, extentMax: 3.45, center: [0, 0],
  kind: 'shadow', objects: ['ribbon'],
  params: {
    length: { default: 2.45, min: 1.9, max: 3, about: 'Length of the hanging ribbon in world units.' },
    width: { default: 0.6, min: 0.3, max: 0.95, about: 'Full width of the cloth ribbon in world units.' },
    swing: { default: 0.7, min: 0.3, max: 0.9, about: 'Peak swing angle of the ribbon to either side in radians.' },
    curl: { default: 0.55, min: 0.15, max: 1, about: 'How far the free end curls toward the viewer and twists edge-on.' },
    waves: { default: 1.25, min: 0.5, max: 2.2, about: 'Number of waves running along the ribbon and its shadow.' },
    ripple: { default: 0.24, min: 0.08, max: 0.38, about: 'Depth of the waves bending the ribbon in radians.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole swings of the ribbon in each three second loop.' },
    shadowLength: { default: 2.5, min: 1.8, max: 3.1, about: 'Length of the cast shadow across the floor in world units.' },
    sweep: { default: 0.8, min: 0.35, max: 1, about: 'How far the shadow sweeps to either side on the floor in radians.' },
    lean: { default: 0.42, min: -0.25, max: 0.6, about: 'Sideways lean of the cast shadow from the ribbon foot in radians.' },
    softness: { default: 0.026, min: 0.01, max: 0.065, about: 'Width of the penumbra around the cast shadow as a share of the lit floor half-size.' },
    darkness: { default: 0.82, min: 0.45, max: 0.95, about: 'Darkness inside the cast shadow.' },
    motes: { default: 10, min: 0, max: 24, about: 'Dust motes drifting in the light each second; 0 for none.' },
  },
  variants: {
    sunlitAtrium: {
      about: 'A warm golden ribbon swings lazily over pale sunlit stone with a soft broad shadow and drifting dust.',
      colors: ['#ffb347', '#7a4a22', '#fff0c2'], speed: 0.85,
      params: { length: 2.9, width: 0.44, swing: 0.5, shadowLength: 2.6, softness: 0.045, darkness: 0.72, motes: 16 },
    },
    moonlit: {
      about: 'A cool blue ribbon swings evenly under moonlight, throwing a long soft shadow across a quiet floor.',
      colors: ['#8fa8d8', '#27355c', '#eaf2ff'], speed: 0.7,
      params: { swing: 0.68, curl: 0.35, ripple: 0.16, shadowLength: 2.9, softness: 0.06, darkness: 0.9, motes: 4 },
    },
    silkBanner: {
      about: 'A wide silky banner ripples quickly in a strong breeze and casts a shorter sharp swinging shadow.',
      colors: ['#ff7ab8', '#5a1e6e', '#ffe6f4'], speed: 1.2,
      params: { width: 0.54, waves: 2, ripple: 0.34, cycles: 2, shadowLength: 1.9, sweep: 0.9, lean: 0.5, softness: 0.016, darkness: 0.9, motes: 14 },
    },
    tinyDrift: {
      about: 'A short narrow ribbon sways gently close to the floor, its small shadow sliding over a soft glow with few motes.',
      colors: ['#7ce0c3', '#1d4a4a', '#eafff6'], speed: 0.8,
      params: { length: 1.95, width: 0.32, swing: 0.36, curl: 0.2, waves: 0.8, ripple: 0.12, shadowLength: 1.85, sweep: 0.45, lean: -0.1, softness: 0.05, darkness: 0.65, motes: 3 },
    },
  },
  build: (fx) => swingRibbon(fx, false),
  reduced: (fx) => swingRibbon(fx, true),
});
