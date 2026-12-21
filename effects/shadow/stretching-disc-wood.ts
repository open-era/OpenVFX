import { defineEffect, fade, TAU, type Fx } from '../../core/index.ts';
import { discShadow, hoverDisc, sunShafts, woodBoard } from '../../shapes/disc-shadow-wood.ts';

type Controls = 'reach' | 'breadth' | 'discSize' | 'planks' | 'grain' | 'tilt' | 'gather' | 'motes';

function paint(fx: Fx<Controls>, calm: boolean) {
  const { reach, breadth, discSize, planks, grain, tilt, gather, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const swirl = fx.rand.range(0, TAU);
  const R = reach * k;
  const B = breadth * k;
  const ax = -1.5 * k;
  const ay = 0.1 * k;
  const back = fx.look.backdrop === 'light' ? 1 : 0;
  const tinted = fx.recoloured('shadow');
  // 0 when the light is high, 1 when it lies lowest. Calm motion holds it still at the middle.
  const stretch = (u: number) => calm ? 0.5 : 0.5 - 0.5 * Math.cos(TAU * u);
  const halfLen = (u: number) => R * (gather + (1 - gather) * stretch(u));
  const halfWid = (u: number) => B * (1 - 0.18 * stretch(u));
  const angle = (u: number) => tilt * (0.25 + 0.75 * stretch(u)) + (calm ? 0 : 0.018 * Math.sin(TAU * u + swirl) * stretch(u));
  const shadowPos = (u: number): [number, number] => {
    const a = halfLen(u), g = angle(u);
    return [ax + a * Math.cos(g), ay + a * Math.sin(g)];
  };
  const discPos = (u: number): [number, number] => [
    -1.35 * k + (calm ? 0 : 0.06) * k * Math.sin(TAU * u + phase),
    0.72 * k + (calm ? 0 : 0.05) * k * Math.cos(TAU * u + swirl),
  ];
  const discSway = (u: number) => (calm ? 0 : 0.09) * Math.sin(TAU * u + phase);
  const sunX = (u: number) => (shadowPos(u)[0] - 0.2 * k) / (2.65 * k);
  const shut = { size: (u: number) => Math.max(0, 1 - u * u) };

  fx.shape(woodBoard, {
    name: 'wood', space: 'ground', pos: [0.2 * k, 0], size: [3.35 * k, 2.65 * k], close: shut,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { planks: Math.round(planks), grain, sunX, back },
  });
  fx.shape(sunShafts, {
    name: 'sunlight', space: 'ground', pos: [0.2 * k, 0], size: [3.35 * k, 2.65 * k], close: shut,
    color: 'core', color2: 'accent', glow: 0.3,
    p: {
      dx: u => Math.cos(angle(u)), dy: u => Math.sin(angle(u)),
      slide: u => 0.9 * stretch(u) - 0.2, spread: stretch, back,
    },
  });
  fx.shape(discShadow, {
    name: 'shadow', space: 'ground', pos: shadowPos, size: [halfLen, halfWid], rot: angle, close: shut,
    color: tinted ? 'secondary' : 'dark', color2: 'secondary', glow: 0,
    p: { core: 0.6, tint: tinted ? 0.3 : 0.68, wobble: 0.03 },
  });
  fx.shape(hoverDisc, {
    name: 'disc', pos: discPos, size: u => discSize * k * (1 + (calm ? 0 : 0.025) * Math.sin(TAU * u + swirl)),
    rot: discSway, close: shut, color: 'accent', color2: 'secondary', color3: 'core', glow: 0.22,
    p: {
      shineX: u => -0.38 + 0.12 * stretch(u),
      shineY: u => 0.4 - 0.08 * stretch(u),
      brush: 0.8 + 0.4 * grain,
      hub: 0.16,
    },
  });
  fx.field({
    name: 'motes', sprite: 'mote', space: 'ground',
    rate: (motes / 1.5) * fx.intensity, life: 1.5,
    from3d: { shape: 'box', w: 4.4 * k, h: 2.6 * k, d: 1.5, at: [0.25 * k, 0.25 * k, 0.9] },
    speed: calm ? [0.005, 0.02] : [0.02, 0.1], drag: 0.5,
    size: [0.035 * k, 0.075 * k], color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.25, 0.35), glow: 0.75,
    flow: { strength: calm ? 0.012 : 0.05, scale: 0.7, scroll: 0.35, z: 0.04 },
  });
  fx.sound('wind', { loop: true, volume: 0.09, pitch: 0.92 });
}

export default defineEffect({
  id: 'shadow.stretching-disc-wood',
  title: 'Stretching disc shadow on wood',
  category: 'shadow',
  use: 'Place on a wooden tabletop or plank floor to let a low sun stretch the shadow of a round disc long and short across the grain.',
  find: {
    en: ['stretching disc shadow on wood', 'round disc shadow across planks', 'lengthening disc shadow on a tabletop', 'sunlit wooden board with a moving shadow', 'low sun and disc shadow on wood'],
    zh: ['木板上拉长的圆盘影子', '圆盘投影在木纹上', '木桌上的长影', '移动的圆形阴影', '阳光下的木质桌面'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 3, release: 1.2,
  center: [0.2, 0], extent: 3.3,
  kind: 'shadow', objects: ['wood', 'disc'],
  params: {
    reach: { default: 1.9, min: 1.3, max: 2.4, about: 'Half-length of the shadow when the light lies lowest.' },
    breadth: { default: 0.56, min: 0.34, max: 0.82, about: 'Half-width of the disc’s shadow across the grain.' },
    discSize: { default: 0.46, min: 0.28, max: 0.66, about: 'Radius of the round disc that casts the shadow.' },
    planks: { default: 5, min: 2, max: 8, about: 'Number of boards running across the wood.' },
    grain: { default: 1, min: 0.45, max: 1.7, about: 'Fineness of the wood grain.' },
    tilt: { default: 0.11, min: 0, max: 0.18, about: 'Slant of the stretched shadow across the boards, in radians (0 keeps it level).' },
    gather: { default: 0.32, min: 0.16, max: 0.6, about: 'Share of its full reach the shadow keeps when the light is highest.' },
    motes: { default: 16, min: 4, max: 36, about: 'Dust motes drifting in the light.' },
  },
  variants: {
    noon: {
      about: 'A high sun keeps the disc shadow gathered short and tight under the disc.',
      params: { gather: 0.6, reach: 1.55, tilt: 0.04, motes: 8 },
    },
    sunset: {
      about: 'A low evening sun draws a long, slanted shadow far across warm planks.',
      colors: ['#ff9d4a', '#8c3a2a', '#ffd98a', '#fff4d6'],
      params: { reach: 2.35, tilt: 0.17, breadth: 0.44, gather: 0.24, motes: 20 },
    },
    blueHour: {
      about: 'Cool twilight leaves a deep blue shadow and pale dust hanging over dark planks.',
      colors: ['#4f7bd6', '#1e2b5c', '#bfe4ff', '#f2fbff'], speed: 0.75,
      params: { reach: 2.1, breadth: 0.64, tilt: 0.09, motes: 32 },
    },
    plainShadow: {
      about: 'Only the boards and the sliding shadow remain, with no disc and no dust.',
      parts: { disc: { off: true }, motes: { off: true } },
      params: { tilt: 0.16, breadth: 0.62, planks: 7, grain: 1.35 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
