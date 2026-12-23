import { defineEffect, fall, keys } from '../../core/index.ts';
import { fogBank, fogRings } from '../../shapes/ambient-fogpeel.ts';

const DURATION = 3.6;
/** The cloud's radius inside its quad: the quad is sized so the cloud lands on `radius` units. */
const BODY = 0.88;
/** Share of the play by which the last ring has left the cloud. */
const DONE = 0.96;
/** The least share of the play a ring takes to cross the cloud. */
const CROSS = 0.26;

export default defineEffect({
  id: 'ambient.open-world',
  title: 'Fog peel',
  category: 'ambient',
  kind: 'fog',
  objects: [],
  use: 'Reveal a landscape or wrap an area in fog, veil, rising mist or a drifting band that rolls in and peels back in rings. Place it on the player or landmark.',
  find: {
    en: ['fog peel', 'fog reveal', 'cloud clearing', 'fog of war', 'map reveal', 'mist lifts', 'summit reveal', 'uncover area', 'ground fog', 'fog veil', 'rising mist', 'drifting fog band'],
    zh: ['迷雾散去', '云雾消散', '地图揭示', '战争迷雾', '雾气退去', '登顶', '地面雾', '薄雾', '升腾薄雾'],
  },
  events: ['achievement', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 4.8,
  extentMax: 7.4,
  params: {
    radius: { default: 4, min: 2.5, max: 5.5, about: 'Radius of the fogged area in units: how much of the landscape the cloud hides and the rings uncover.' },
    height: { default: 1, min: 0.3, max: 1.35, about: 'Vertical height and thickness of the fog layer: low hugs the ground as a flat band, high rises into a tall billowing veil.' },
    rings: { default: 4, min: 2, max: 6, about: 'How many rings the cloud pulls back in: 2 is a few wide bands, 6 many narrow steps (a whole number).' },
    density: { default: 0.8, min: 0.3, max: 1, about: 'How thick the fog is: low is a thin mist the scene shows through, 1 a heavy cloud that hides it.' },
    falloff: { default: 0.4, min: 0, max: 1, about: 'How gently the fog fades toward its outer edge: 0 is a sharp, full-strength wall, 1 a soft, wide atmospheric fade.' },
    noiseScale: { default: 1, min: 0.4, max: 2.6, about: 'Scale of the turbulent cloud pattern: low creates broad sweeping banks, high creates fine grainy mist.' },
    driftSpeed: { default: 0.25, min: -1.5, max: 1.5, about: 'Speed and direction of horizontal fog drift: negative drifts left, 0 holds still, positive drifts right.' },
    stagger: { default: 0.5, min: 0.1, max: 1, about: 'How far apart in time the rings start: low and they leave together as one wall, high and each waits for the one inside it.' },
    rollInTime: { default: 0.08, min: 0.02, max: 0.4, about: 'How long the fog takes to roll in from empty before clearing, as a share of the play: low snaps in, high rolls in slowly.' },
    hold: { default: 0.12, min: 0, max: 0.35, about: 'How long the cloud sits unbroken before the first ring moves, as a share of the play: 0 peels at once.' },
    crisp: { default: 0.7, min: 0, max: 1, about: 'How sharp each ring edge is: 0 is a feathered, cloudy edge, 1 a razor-clean circle.' },
    billow: { default: 0.5, min: 0, max: 1, about: 'How ragged the cloud is: 0 a smooth, round bank, 1 a billowing cloud with torn edges.' },
    holes: { default: 0.15, min: 0, max: 1, about: 'Clearings and gaps eroded through the fog layer: 0 is an unbroken cloud, 1 is ragged mist riddled with open holes.' },
    lift: { default: 0.35, min: 0, max: 1, about: 'How strongly the fog layer and mist wisps rise upward as they clear: 0 hugs the ground, 1 lifts high into the air.' },
    lightHalos: { default: 0.4, min: 0, max: 1, about: 'Intensity of luminous light halos glowing along the fog crests, clearing rings and mist specks: 0 for matte fog with no extra halos.' },
    rimWidth: { default: 0.02, min: 0.008, max: 0.05, about: 'Thickness of the bright line on each ring edge, as a share of the cloud radius.' },
    wisps: { default: 14, min: 4, max: 40, about: 'How many tatters of mist drift off the cloud as the rings pull back.' },
    glints: { default: 10, min: 4, max: 30, about: 'How many bright specks of dew sparkle on the ground the rings have uncovered.' },
  },
  variants: {
    stormfront: { about: 'A heavy dark storm cloud that peels back slowly in a few wide, ragged rings.', colors: ['#59606b', '#2a2f38', '#aab4c2', '#e6eef7'], speed: 0.8, params: { density: 1, rings: 3, billow: 0.9, crisp: 0.4 } },
    sunrise: { about: 'A warm gold morning mist that lifts in many fine, razor-sharp rings.', colors: ['#ffd9a0', '#ff9d5c', '#ffe9c2', '#ffffff'], params: { rings: 6, crisp: 1, density: 0.6, stagger: 0.8 } },
    toxic: { about: 'A sickly green haze that rolls back in soft, feathered, restless rings.', colors: ['#8bd44a', '#3d7a1c', '#d9ff7a', '#f4ffd0'], params: { billow: 1, crisp: 0.15, wisps: 30, density: 0.9 } },
    mini: { about: 'A small, quick puff of cloud over one spot, for a room or a doorway.', scale: 0.5, speed: 1.5, params: { rings: 3, hold: 0 } },
    arcane: { about: 'A violet magic veil: bold glowing rims on every ring and a flurry of lights.', colors: ['#7b4bd8', '#2a1560', '#ff7ad9', '#ffffff'], params: { rimWidth: 0.045, glints: 28, density: 0.7 } },
    mountainWisps: { about: 'Thin, wind-blown alpine cloud wisps that drift apart and clear into open sky.', colors: ['#e8f2fc', '#93b0cc', '#f2f8ff', '#ffffff'], speed: 0.9, stretch: [1.3, 0.68], wind: 4, params: { density: 0.56, rings: 3, billow: 1, crisp: 0, hold: 0.08, stagger: 0.65, wisps: 24 }, parts: { rings: { off: true }, glints: { off: true }, wisps: { size: 1.45, stretch: [1.6, 0.65], colors: ['#c8dcf0', '#83a0bf', '#dae9f7'] } } },
    mistRings: { about: 'A staggered sequence of soft, billowing vapour rings expanding outward in misty waves.', colors: ['#b8d0e3', '#6e8ba6', '#bdd5e8', '#e6f2fa'], speed: 1.25, glow: 1.05, params: { radius: 4.4, rings: 6, stagger: 0.58, hold: 0, crisp: 1, billow: 0.6, rimWidth: 0.05, wisps: 28 }, parts: { fog: { off: true }, glints: { off: true }, wisps: { size: 1.7, colors: ['#9ab7cf', '#607d96', '#cde0ef'] } } },
    groundFog: { about: 'A dense blanket of low ground fog hugging the terrain with soft outer falloff and gentle drift.', colors: ['#4b7a75', '#1d3c3b', '#98cfc6', '#e0f7f4'], params: { height: 0.35, density: 0.95, falloff: 0.8, lift: 0, driftSpeed: 0.4, holes: 0.25, crisp: 0.2, lightHalos: 0.2 }, parts: { rings: { opacity: 0.35 } } },
    veil: { about: 'A sheer, luminous veil of fine mist with open gaps and glowing halos drifting softly across the scene.', colors: ['#d498c8', '#7d4c7a', '#ffd6f0', '#fff7fc'], params: { density: 0.45, falloff: 0.9, noiseScale: 2.1, holes: 0.65, lightHalos: 0.95, crisp: 0.15, rings: 2, height: 1.25 }, parts: { rings: { opacity: 0.5 } } },
    risingMist: { about: 'Buoyant mist and billowing wisps lifting steadily upward from the ground as bright droplets sparkle below.', colors: ['#56b8d8', '#1f6485', '#a6ecff', '#f0fcff'], params: { lift: 1, height: 1.35, wisps: 38, glints: 24, billow: 0.85, falloff: 0.65, crisp: 0.25, lightHalos: 0.7 } },
    rollIn: { about: 'A heavy coastal fog bank that rolls steadily in across the area and lingers before parting in wide waves.', colors: ['#b8834d', '#5c3b1e', '#f0c284', '#fff2dc'], speed: 0.85, params: { rollInTime: 0.38, hold: 0.2, density: 0.95, rings: 2, stagger: 0.25, noiseScale: 0.55, billow: 0.75, holes: 0, driftSpeed: 0.85 } },
    driftingBand: { about: 'A narrow, wind-driven band of ragged fog streaming swiftly sideways with torn holes and drifting wisps.', colors: ['#6384cc', '#293d75', '#a8c7ff', '#ebf2ff'], wind: 6, params: { height: 0.3, driftSpeed: 1.45, holes: 0.5, billow: 0.95, noiseScale: 1.6, rings: 3, crisp: 0.2, wisps: 32, lift: 0.15 }, parts: { glints: { opacity: 0.4 } } },
  },
  source: 'open-world/fog-peel-on-the-spire',
  build(fx) {
    const {
      radius, height, density, falloff, noiseScale, driftSpeed, stagger, rollInTime,
      hold, crisp, billow, holes, lift, lightHalos, rimWidth, wisps, glints,
    } = fx.p;
    const rings = Math.max(1, Math.min(6, Math.round(fx.p.rings)));
    const start = Math.min(rollInTime + hold, 0.56);
    const gap = rings > 1 ? Math.min(stagger * 0.14, (DONE - start - CROSS) / (rings - 1)) : 0;
    const trav = DONE - start - (rings - 1) * gap;
    const half = radius / BODY;
    const yScale = 0.4 + 0.6 * height;
    const halfY = half * yScale;
    const shared = {
      fog: BODY, rings, start, gap, trav, billow, crisp,
      noiseScale, drift: driftSpeed, lift, rollIn: rollInTime, halos: lightHalos,
    };
    const k = Math.sqrt(fx.intensity);
    const fadeIn = Math.min(rollInTime, 0.04);
    const bankAlpha = keys([0, 0], [fadeIn, 1], [0.96, 1], [1, 0]);
    const driftX = (u: number) => driftSpeed * 0.26 * (u - 0.35);
    const liftY = (u: number) => lift * 0.48 * u;

    // Ground fog stratum: lies flat across the landscape floor in 3D, projects cleanly in 2D.
    fx.shape(fogBank, {
      name: 'fog', space: 'ground', size: [half, halfY],
      pos: u => [driftX(u), liftY(u), 0.03],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: bankAlpha,
      p: { ...shared, density, falloff, holes },
    });
    // Upper volumetric fog deck: rises above the base bank by `height` and lifts over time in 3D.
    fx.shape(fogBank, {
      name: 'fog', space: 'ground', size: [half * 0.94, halfY * 0.94],
      pos: u => [driftX(u) * 1.25, liftY(u) * 1.15, 0.03 + height * (0.52 + lift * 0.65 * u)],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: bankAlpha,
      p: { ...shared, density: density * 0.48, falloff: Math.min(1, falloff + 0.14), holes },
    });
    // Peeling clearing rings with luminous halos hovering along the fog crest.
    fx.shape(fogRings, {
      name: 'rings', space: 'ground', size: [half, halfY],
      pos: u => [driftX(u), liftY(u), 0.06 + height * (0.26 + lift * 0.38 * u)],
      color: 'accent', color2: 'core', glow: 0.45 + 0.5 * lightHalos,
      alpha: bankAlpha,
      p: { ...shared, width: rimWidth },
    });
    // Dynamic ground light driven by lightHalos for 3D scenes.
    fx.light({
      name: 'rings', color: 'accent', radius: radius * 1.15,
      pos: [0, 0, 0.25 + height * 0.45],
      intensity: keys([0, 0], [rollInTime, 0.25 + lightHalos * 1.1], [0.68, 0.2 + lightHalos * 0.6], [0.86, 0]),
    });

    const wispAt = start * DURATION;
    const wispEmit = Math.min(0.3 * DURATION, Math.max(0.18, (DONE - start - 0.22) * DURATION));
    const wispMaxLife = Math.min(1.4, Math.max(0.45, DURATION - wispAt - wispEmit - 0.08));
    const wispMinLife = Math.min(0.9, wispMaxLife * 0.65);
    const wispScale = k * (0.8 + 0.2 * height);
    // Tatters of mist torn off as the first rings open, drifting sideways and lifting into 3D space.
    fx.sprites({
      name: 'wisps', space: 'ground', sprite: 'puff', count: wisps * fx.intensity, at: wispAt, emit: wispEmit,
      life: [wispMinLife, wispMaxLife], from: { shape: 'ring', r: 0.42 * radius },
      speed: [0.5 * radius / 4, 1.45 * radius / 4], drag: 1.25,
      gravity: [driftSpeed * 0.85, -(0.35 + lift * 1.9)],
      size: [0.38 * wispScale, 0.85 * wispScale], sizeOver: keys([0, 0.2], [0.35, 1], [1, 0]),
      color: ['primary', 'secondary', 'core'], alpha: 0.72, alphaOver: fall(0.5),
      depthOffset: p => 0.1 + p.r[3] * 0.38 * height + p.u * (0.28 + lift * 1.3 * height),
    });

    const glintAt = Math.min(start + 0.14, 0.66) * DURATION;
    const glintEmit = Math.min(0.3 * DURATION, Math.max(0.14, DURATION - glintAt - 0.48));
    const glintMaxLife = Math.min(0.9, Math.max(0.32, DURATION - glintAt - glintEmit - 0.08));
    const glintMinLife = Math.min(0.5, glintMaxLife * 0.58);
    const haloScale = 0.72 + 0.78 * lightHalos;
    // Dew and light motes sparkling on the cleared ground once the first ring opens.
    fx.sprites({
      name: 'glints', space: 'ground', sprite: 'mote', count: glints * fx.intensity, at: glintAt, emit: glintEmit,
      life: [glintMinLife, glintMaxLife], from: { shape: 'disc', r: 0.4 * radius }, speed: [0, 0.3], drag: 1,
      gravity: [driftSpeed * 0.3, -(0.25 + lift * 0.8)],
      size: [0.07 * haloScale, 0.13 * haloScale], sizeOver: keys([0, 0], [0.3, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.4 + 0.6 * lightHalos,
      depthOffset: p => 0.06 + p.r[3] * 0.22 * height + p.u * (0.14 + lift * 0.55 * height),
    });

    fx.signal('cleared', DURATION * (start + trav * 0.7 + (rings - 1) * gap));
    fx.sound('whoosh', { at: start * DURATION, pitch: 0.7, volume: 0.6 });
    fx.sound('sparkle', { at: Math.min((start + 0.32), 0.88) * DURATION, volume: 0.5 });
  },
});
