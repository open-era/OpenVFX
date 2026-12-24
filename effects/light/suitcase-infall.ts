import { defineEffect } from '../../core/index.ts';
import {
  CASE_DEPTH, caseBaseSolid, caseFront, caseLid, caseLidClosedSolid, caseLidOpenSolid, caseTray, fallingShaft, litLining,
} from '../../shapes/suitcase-infall.ts';

function smooth(u: number, start: number, end: number) {
  const t = Math.max(0, Math.min(1, (u - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.suitcase-infall',
  title: 'Light falls into an opening suitcase',
  category: 'light',
  use: 'Place at the centre of the reveal when a suitcase opens under a high window and daylight reaches the lining.',
  find: {
    en: ['light falls into opening suitcase', 'daylight spills into luggage', 'shaft of sunlight enters hinged case', 'opening briefcase in a sunbeam'],
    zh: ['光线照进打开的行李箱', '手提箱开盖', '一束阳光洒入箱内', '光照进公文包'],
  },
  events: ['chest.open'],
  kind: 'lightcast',
  objects: ['suitcase'],
  timing: 'once',
  duration: 2,
  extent: 2,
  extentMax: 2.4,
  params: {
    size: { default: 2, min: 1.45, max: 2.4, about: 'Overall half-size of the case and shaft together.' },
    breadth: { default: 0.79, min: 0.7, max: 0.91, about: 'Outside half-width of the suitcase relative to the frame.' },
    depth: { default: 0.28, min: 0.18, max: 0.38, about: 'Depth of the case beneath its rim.' },
    opening: { default: 0.43, min: 0.3, max: 0.58, about: 'Fraction of the reveal spent lifting the lid.' },
    lift: { default: 0.55, min: 0.32, max: 0.72, about: 'Projected height of the lid above the hinge when open.' },
    spread: { default: 0.37, min: 0.16, max: 0.46, about: 'Half-width of the light reaching the lining.' },
    slant: { default: 0.69, min: 0.22, max: 0.81, about: 'Horizontal distance from the incoming light to its landing.' },
    panes: { default: 4, min: 2, max: 7, about: 'Number of brighter streaks through the shaft.' },
    dust: { default: 16, min: 4, max: 32, about: 'Number of grains catching light along the beam.' },
  },
  variants: {
    attic: { about: 'A dusty stripe of amber sun enters a deep old trunk.', colors: ['#ffb754', '#623443', '#ffde91'], params: { dust: 32, depth: 0.36, spread: 0.22, opening: 0.56, panes: 2 } },
    moonlight: { about: 'A narrow silver shaft crosses a small case from almost overhead.', colors: ['#65c3ff', '#323585', '#b0e7ff'], params: { slant: 0.24, breadth: 0.71, spread: 0.17, dust: 6, lift: 0.38 }, speed: 0.78 },
    inspection: { about: 'The lid snaps wide under a broad bank of inspection lights.', params: { opening: 0.3, lift: 0.72, panes: 7, breadth: 0.9, spread: 0.46, slant: 0.45 }, speed: 1.32, parts: { dust: { off: true } } },
    streetlamp: { about: 'A sodium-orange streetlamp drops a steady overhead shaft into the opened case against a cold blue night.', colors: ['#ff8a1e', '#22395c', '#ffd88a'], params: { breadth: 0.73, depth: 0.32, opening: 0.38, lift: 0.46, spread: 0.3, slant: 0.3, panes: 3, dust: 12 }, speed: 0.9, glow: 1.2, parts: { suitcase: { colors: ['#2f5b8c', '#16294a', '#93bce6'] } } },
  },
  build(fx) {
    const { size, breadth, depth, opening, lift, spread, slant, panes, dust } = fx.p as Record<
      'size' | 'breadth' | 'depth' | 'opening' | 'lift' | 'spread' | 'slant' | 'panes' | 'dust', number>;
    const scale = size * Math.sqrt(fx.intensity);
    const shift = fx.rand.range(0.025, 0.095);
    const phase = fx.rand.next();
    const calm = fx.reduced;
    const frame = (u: number) => scale * (0.83 + 0.17 * smooth(u, 0, 0.1)) * (1 - smooth(u, 0.77, 0.97));
    const liftAt = (u: number) => smooth(u, 0.06, opening);
    const lid = (u: number) => {
      const turn = liftAt(u);
      return calm ? lift * (0.75 + 0.25 * turn) : -0.37 + (lift + 0.37) * turn;
    };
    // The leading edge travels from the window to the tray, then the footprint widens.
    const arrival = opening * 0.65;
    const footprint = Math.min(spread, (breadth - shift - 0.09 * slant - 0.054) / 1.19);
    const fan = (u: number) => footprint * (0.22 + 0.78 * smooth(u, arrival, opening + 0.13)) * (1 - smooth(u, 0.66, 0.84));
    const reach = (u: number) => smooth(u, calm ? 0 : 0.1, arrival);
    const reflected = (u: number) => fan(u) * smooth(u, arrival - 0.025, arrival + 0.045);
    // The case keeps its original play point: its solid body and hinged lid open away from the viewer, and the
    // original artwork lives on three real surfaces (front wall, tray lining, lid lining); depth goes into z only.
    // Each decal draws its band of the drawing through a mapping quad larger than the artwork, so the art always
    // fades to nothing well before the quad border. The size and position are derived from the same mapping, so
    // the pixels land exactly where the original single-quad drawing put them for every size.
    const FRONT = { cy: -0.72, hy: 0.55, hx: 1.25 };
    const TRAY = { cy: -0.25, hy: 0.46, hx: 1.2 };
    const TRAY_AWAY = 0.315;
    const LID = { cy: 0.03, hy: 0.74, hx: 1.15 };
    const lidOpen = (u: number) => Math.max(0, Math.min(1, (lid(u) + 0.37) / (lift + 0.37)));
    // Top edge of the drawn lid at a given opening, in drawing units: the solid lid grows to follow it.
    const lidTop = (g: number) => -0.116 + Math.max(0, -0.37 + (lift + 0.37) * g);
    const openLidSize = (u: number) => {
      const g = lidOpen(u);
      const rise = (0.92 * g - 0.336) / 0.585;
      return rise <= 0 ? 0 : frame(u) * meshKeep(u) * Math.min(1, rise);
    };
    // The ground solids collapse toward their fixed flat-view origin as the art fades: shrink them a little
    // faster than the decals so their silhouettes never show past the shrinking artwork in 2D hosts.
    const meshKeep = (u: number) => 1 - smooth(u, 0.77, 0.9);
    const closedLidSize = (u: number) => frame(u) * meshKeep(u) * (1 - lidOpen(u));
    fx.mesh({
      name: 'suitcase', geometry: caseBaseSolid, dur: fx.duration, size: (u: number) => frame(u) * meshKeep(u), pos: [0, 0, 0],
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.14, fallback: 'none',
    });
    fx.mesh({
      name: 'suitcase', geometry: caseLidClosedSolid, dur: fx.duration, size: closedLidSize,
      pos: [0, 0, -0.3],
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.14, fallback: 'none',
    });
    fx.mesh({
      name: 'suitcase', geometry: caseLidOpenSolid, dur: fx.duration, size: openLidSize, pos: [0, 0, -0.3],
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.14, fallback: 'none',
    });
    fx.shape(caseFront, {
      name: 'suitcase', dur: fx.duration, facing: 'upright',
      size: [u => FRONT.hx * frame(u), u => FRONT.hy * frame(u)],
      pos: u => [0, FRONT.cy * frame(u), 0.008 * frame(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { breadth, depth, lid, mx: 0, my: FRONT.cy, sx: FRONT.hx, sy: FRONT.hy },
    });
    fx.shape(caseTray, {
      name: 'suitcase', dur: fx.duration, facing: 'floor',
      size: [u => TRAY.hx * frame(u), u => TRAY.hy * frame(u)],
      pos: u => [0, TRAY.cy * frame(u), -TRAY_AWAY * frame(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { breadth, depth, lid, mx: 0, my: TRAY.cy, sx: TRAY.hx, sy: TRAY.hy },
    });
    fx.shape(caseLid, {
      name: 'suitcase', dur: fx.duration, facing: 'upright',
      size: [u => LID.hx * frame(u), u => LID.hy * frame(u)],
      pos: u => [0, LID.cy * frame(u), -(CASE_DEPTH - 0.008) * frame(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { breadth, depth, lid, mx: 0, my: LID.cy, sx: LID.hx, sy: LID.hy },
    });
    fx.shape(fallingShaft, {
      name: 'daylight', dur: fx.duration, size: frame,
      pos: u => [0, 0, 0.05 * frame(u)],
      color: 'primary', color2: 'core', color3: 'accent',
      p: { fan, slant, reach, shift, panes: Math.round(panes), phase }, glow: 0.48,
    });
    fx.shape(litLining, {
      name: 'reflection', dur: fx.duration, size: frame,
      pos: u => [0, 0, 0.09 * frame(u)],
      color: 'accent', color2: 'core', color3: 'primary',
      p: { fan: reflected, shift, slant }, glow: 0.2,
    });
    fx.sprites({
      name: 'dust', at: arrival * fx.duration, emit: 0.59, life: [0.24, 0.45],
      count: Math.round(dust * fx.intensity), sprite: 'mote',
      from: { shape: 'line', from: [(shift - 0.85 * slant) * scale, 0.73 * scale], to: [(shift - 0.09 * slant) * scale, -0.23 * scale] },
      depthOffset: p => (p.r[3] - 0.5) * 0.3 * scale,
      speed: [0.03*scale, 0.14*scale], gravity: 0.42*scale, size: [0.014*scale, 0.032*scale],
      sizeOver: u => Math.sin(Math.PI*u), color: ['accent','core','primary'], glow: 0.6,
    });
    fx.sound('hit', { at: 0.12, volume: 0.22, pitch: 1.45 });
  },
});
