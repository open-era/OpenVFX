import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { ceilingLamps, ceilingRow, floorPools, lightShafts } from '../../shapes/ceiling-fixtures-on.ts';

type Param = 'count' | 'span' | 'width' | 'thickness' | 'height' | 'spread' | 'bloom' | 'sweep' | 'flicker' | 'motes' | 'reverse';

const START = 0.28;
const smooth = (t: number) => ease.smooth(Math.max(0, Math.min(1, t)));

// The lights sputter on one fixture at a time down the ceiling rail and then hold. The same shape set draws both
// the live version and the calm reduced-motion version, where each fixture brightens smoothly instead of stuttering.
function ceilingRowOn(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const count = Math.round(p.count);
  const reverse = Math.round(p.reverse);
  const stepX = (p.span * 2) / Math.max(1, count - 1);
  const fixtureL = stepX * 0.46 * p.width;
  const rowHalf = p.span + fixtureL;
  const beamHalf = p.span + Math.max(p.spread, fixtureL);
  const close = {
    size: (e: number) => 1 - smooth(e / 0.78),
    p: { level: (e: number) => 1 - smooth(e / 0.72) },
  };
  const clock = {
    count, span: p.span, width: p.width, start: START, sweep: p.sweep, flick: p.flicker,
    reverse, calm: calm ? 1 : 0, level: 1,
  };
  // The ceiling rail with its housings and sockets is the object the light happens to.
  fx.shape(ceilingRow, {
    name: 'ceiling', pos: [0, p.height], size: [rowHalf + 0.24, p.thickness + 0.22],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, close,
    p: { ...clock, thickness: p.thickness },
  });
  // Each fixture's pair of tubes sputters on in its turn and holds its hot core.
  fx.shape(ceilingLamps, {
    name: 'lamps', pos: [0, p.height],
    size: [p.span + fixtureL * 0.92 + p.bloom + 0.04, p.thickness * 0.9 + p.bloom * 0.82 + 0.04],
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.72, close,
    p: { ...clock, thickness: p.thickness, bloom: p.bloom },
  });
  // Downlight fans fall from each lit fixture to the floor.
  fx.shape(lightShafts, {
    name: 'shafts', pos: [0, p.height * 0.5], size: [beamHalf + 0.22, p.height * 0.5],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.36, close,
    p: { ...clock, height: p.height, spread: p.spread },
  });
  // Pools of lamplight lie flat on the floor beneath each fixture.
  fx.shape(floorPools, {
    name: 'pools', space: 'ground', pos: [0, 0], size: [beamHalf + 0.22, p.spread * 0.42 + 0.16],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.42, close,
    p: { ...clock, spread: p.spread },
  });
  // Dust motes drift in a shallow volume beneath the row, catching the light.
  const rate = Math.round(p.motes * fx.intensity);
  if (rate > 0) {
    fx.field({
      name: 'motes', at: START, sprite: 'mote', rate, life: [0.9, 1.5],
      from3d: { shape: 'box', at: [0, p.height * 0.46, 0], w: beamHalf * 1.92, h: p.height * 0.92, d: 1.1 },
      dir: -Math.PI / 2, spread: 1.2, speed: [0.02, 0.09], gravity: 0.14, drag: 0.7,
      size: [0.03, 0.064], sizeOver: (u: number) => 0.85 + 0.25 * u,
      color: ['accent', 'core', 'primary'], alphaOver: (u: number) => Math.sin(Math.PI * u), glow: 0.66,
      flow: { strength: 0.06, scale: 0.8, scroll: 0.5, z: 0.07 },
      close: { size: (e: number) => Math.max(0, 1 - e / 0.3) },
    });
  }
  // One click per fixture as it catches, pitched down the row.
  for (let i = 0; i < count; i++) {
    const order = reverse > 0.5 ? count - 1 - i : i;
    const along = count > 1 ? order / (count - 1) : 0;
    fx.sound('click', { at: START + along * p.sweep, volume: 0.28 + 0.1 * fx.rand.next(), pitch: 1.34 - 0.44 * along });
  }
  fx.sound('hum', { loop: true, volume: 0.11, pitch: 0.82 });
}

export default defineEffect({
  id: 'light.ceiling-fixtures-on',
  title: 'Ceiling lights flicker on',
  category: 'light',
  use: 'Place on the floor of a room or corridor to switch on a row of ceiling fixtures that sputter alight one at a time and stay lit.',
  find: {
    en: ['ceiling lights flicker on sequentially', 'ceiling lights turning on one by one', 'row of lights flickering on', 'overhead lights sputtering on in sequence', 'room lights coming on down the row'],
    zh: ['天花板灯依次闪烁亮起', '顶灯逐个闪烁点亮', '一排顶灯依次通电', '走廊灯依次亮起', '日光灯依次闪烁开启'],
  },
  events: ['charge.gather'],
  timing: 'sustained',
  duration: 3,
  attack: 0.06,
  release: 0.5,
  extent: 3.05,
  extentMax: 4,
  center: [0, 0.95],
  kind: 'lamprow',
  objects: ['ceiling'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of ceiling fixtures in the row.' },
    span: { default: 2, min: 1.45, max: 2.65, about: 'Half the distance from the first fixture to the last.' },
    width: { default: 0.84, min: 0.55, max: 1, about: 'How much of each fixture bay its lens fills.' },
    thickness: { default: 0.17, min: 0.11, max: 0.26, about: 'Half-height of each housing and depth of its glow.' },
    height: { default: 1.75, min: 1.3, max: 2.15, about: 'Height of the ceiling row above the floor.' },
    spread: { default: 0.68, min: 0.4, max: 0.95, about: 'Radius of each pool of light on the floor.' },
    bloom: { default: 0.6, min: 0.3, max: 0.9, about: 'Reach of the glare around each lit fixture.' },
    sweep: { default: 1.7, min: 1, max: 2.2, about: 'Seconds from the first fixture igniting to the last.' },
    flicker: { default: 0.8, min: 0.2, max: 1, about: 'Strength of the sputter before each fixture stays lit.' },
    motes: { default: 60, min: 0, max: 90, about: 'Dust motes drifting in the light beams per second; 0 for none.' },
    reverse: { default: 0, min: 0, max: 1, about: 'Ignite from right to left above halfway or left to right below it.' },
  },
  variants: {
    officeRow: {
      about: 'Seven slim cool-white office fixtures flicker on briskly in a long straight row.',
      colors: ['#e8f6ff', '#3f5f80', '#b8e2ff', '#ffffff'],
      params: { count: 7, width: 0.72, thickness: 0.14, spread: 0.56, bloom: 0.5, sweep: 1.25, flicker: 0.35 },
    },
    warehouseWarm: {
      about: 'Five broad amber sodium fixtures sputter on slowly over a big room.',
      colors: ['#ffb04a', '#6b3a1f', '#ffe08a', '#fff7da'],
      params: { count: 5, width: 0.98, thickness: 0.24, height: 1.9, spread: 0.9, bloom: 0.86, sweep: 2.15, flicker: 1 },
      speed: 0.85,
    },
    dimTunnel: {
      about: 'Three small cold fixtures blink on far apart across a dark narrow passage with sparse dust.',
      colors: ['#9de0ff', '#233a5c', '#6cb6ff', '#f4fbff'],
      params: { count: 3, span: 1.5, width: 0.56, thickness: 0.11, height: 1.9, spread: 0.45, bloom: 0.34, sweep: 1.5, flicker: 0.4, motes: 18 },
    },
    floodlights: {
      about: 'Seven wide floodlights flash on from the right end with barely any flicker.',
      colors: ['#ffd98a', '#7a3f2a', '#fff1c2', '#ffffff'],
      params: { count: 7, span: 2.6, width: 0.96, thickness: 0.22, height: 2.05, spread: 0.92, bloom: 0.88, sweep: 1.9, flicker: 0.2, motes: 80, reverse: 1 },
    },
    quietExit: {
      about: 'Four steady amber lights brighten one by one with almost no flicker for a calm beat.',
      colors: ['#ff9a3c', '#5c2a33', '#ffd166', '#fff6d8'],
      params: { count: 4, flicker: 0.2, sweep: 1.35, spread: 0.6, bloom: 0.52 },
      speed: 1.15,
    },
  },
  build(fx) { ceilingRowOn(fx, false); },
  reduced(fx) { ceilingRowOn(fx, true); },
});
