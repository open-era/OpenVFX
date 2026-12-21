import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { conveyorBed, conveyorBins } from '../../shapes/conveyor-tray-blur.ts';

type Controls = 'span' | 'count' | 'pace' | 'depth' | 'width' | 'blur' | 'rim' | 'tilt';

function build(fx: Fx<Controls>) {
  const { span, count, pace, depth, width, blur, rim, tilt } = fx.p as Record<Controls, number>;
  const seed = fx.rand.next();
  const travel = fx.reduced ? 1 : Math.round(pace);
  const phase = (u: number) => seed + travel * u;
  const pitch = 1.68 / Math.round(count);
  const reach = span * Math.sqrt(fx.intensity);
  const frame = {
    size: [reach, reach * 0.45] as const, rot: tilt,
    close: { size: keys([0, 1], [0.18, 0.95], [0.78, 0]) },
  };
  const drive = { pitch, phase, depth };
  // 3D floor layout: the oblique drawing is the plan of a sorting line lying on the floor, yawed in the ground plane
  // by `tilt` (the `rot` already on the frame). The three parts stand at their own heights above the floor: the belt
  // deck sits on the floor, the trays ride just above it, and the trailing afterimage rims trail a little higher still, so the
  // layers stack in depth and separate as the camera turns. Flat 2D hosts draw the same projection as before.
  const deckH = 0.004 * reach;
  const trayH = 0.055 * reach;
  const echoH = 0.07 * reach;
  fx.shape(conveyorBed, {
    ...frame, name: 'belt', space: 'ground', pos: [0, 0, deckH],
    color: 'secondary', color2: 'primary', color3: 'accent', p: drive,
  });
  const bins = { ...drive, breadth: width, lip: rim, smear: fx.reduced ? blur * 0.42 : blur };
  fx.shape(conveyorBins, {
    ...frame, name: 'trays', space: 'ground', pos: [0, 0, trayH],
    color: 'primary', color2: 'secondary', color3: 'accent', p: bins,
  });
  fx.shape(conveyorBins, {
    ...frame, name: 'afterimages', space: 'ground', pos: [0, 0, echoH],
    color: 'accent', color2: 'primary', color3: 'core',
    p: { ...bins, echo: 1 }, glow: 0.22,
  });
  fx.sound('hit', { when: 'stop', volume: 0.18, pitch: 0.7 });
}

export default defineEffect({
  id: 'tech.conveyor-tray-blur', title: 'Conveyor tray blur', category: 'tech',
  use: 'Center on a fast sorting line to blend passing tray rims into the trays behind them.',
  find: {
    en: ['overlapping conveyor trays blur together', 'conveyor belt tray motion blur', 'sorting line bin afterimages', 'fast baggage trays'],
    zh: ['传送带托盘重叠模糊', '分拣线托盘残影', '行李托盘拖影'],
  },
  events: ['slide'], kind: 'echo', objects: ['belt', 'trays'],
  timing: 'loop', duration: 2, release: 0.42, extent: 3.2, extentMax: 4.2,
  params: {
    span: { default: 3.2, min: 2.3, max: 4.2, about: 'Half length of the conveyor section in units.' },
    count: { default: 4, min: 3, max: 7, about: 'Tray pitches along the belt, rounded to whole trays.' },
    pace: { default: 5, min: 2, max: 8, about: 'Tray pitches advanced per two seconds, rounded for a seamless loop.' },
    depth: { default: 0.138, min: 0.102, max: 0.19, about: 'Front to back half depth relative to the span.' },
    width: { default: 0.88, min: 0.7, max: 0.98, about: 'Share of each pitch occupied by a tray.' },
    blur: { default: 0.42, min: 0.18, max: 0.68, about: 'Distance covered by the trailing exposures in tray pitches.' },
    rim: { default: 0.023, min: 0.014, max: 0.035, about: 'Thickness of the rolled lips relative to the span.' },
    tilt: { default: 0.16, min: -0.36, max: 0.36, about: 'Incline of the line in radians.' },
  },
  variants: {
    express: { about: 'Close ranks of small trays leave long exposures on a fast level belt.', params: { count: 7, pace: 8, blur: 0.64, tilt: 0, depth: 0.11 } },
    freight: { about: 'Three deep, heavy totes glide downhill with broad lips and a short wake.', params: { count: 3, depth: 0.185, rim: 0.034, pace: 2, blur: 0.23, tilt: -0.25 } },
    returnLane: { about: 'A narrow return lane carries empty bins back up a steep slope.', reverse: true, scale: 0.8, params: { width: 0.72, tilt: 0.34, depth: 0.105, count: 4 } },
  },
  build, reduced: build,
});
