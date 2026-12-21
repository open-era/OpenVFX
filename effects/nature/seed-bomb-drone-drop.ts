import { bump, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { seedBombQuadrotor } from '../../shapes/nature-seed-bomb-drone-drop.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'laneWidth'
  | 'dropInterval'
  | 'pelletCount'
  | 'altitude'
  | 'droneSize'
  | 'pelletSize'
  | 'trailSpeed'
  | 'dustPuffs';

const PERIOD = 2;
const DRONES = 4;
const FALL_TIME = 0.86;

const DRONE_HULL: readonly [number, number][] = [
  [-0.46, 0.05], [-0.46, 0.17], [-0.39, 0.17], [-0.39, 0.12],
  [-0.21, 0.12], [-0.16, 0.14], [0.16, 0.14], [0.21, 0.12],
  [0.39, 0.12], [0.39, 0.17], [0.46, 0.17], [0.46, 0.05],
  [0.21, 0.05], [0.21, -0.10], [0.13, -0.13], [-0.13, -0.13],
  [-0.21, -0.10], [-0.21, 0.05],
];

/** Builds both the full effect and the reduced-motion version from one shared definition. */
function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const { laneWidth: W, dropInterval, pelletCount, altitude: H, droneSize: droneR, pelletSize: pelletR, trailSpeed, dustPuffs } =
    fx.p as Record<Params, number>;
  const droneQuad = droneR * 1.54;
  const trailShift = trailSpeed * FALL_TIME;
  const shiftX = trailShift * 0.42;
  const floorLift = H * 0.48 + 0.36;
  const randTilt = calm ? 0 : (fx.rand.next() - 0.5) * 0.05;
  const hullDepth = 0.44;
  // Align the 3D mesh pivot with the upright shape in the flat projection, which tilts down 30 degrees.
  const awayOf = (y: number): number => (2 - Math.sqrt(3)) * y;

  // Snap drops per 2 s period to an integer so hatch beats, pellet drops and landings loop seamlessly.
  const drops = Math.max(2, Math.min(8, Math.round(PERIOD / dropInterval)));
  const step = PERIOD / drops;

  // Real downward acceleration calibrated so pellets reach the slope at FALL_TIME under gravity = 1.
  const vy0 = 0.25;
  const dropH = Math.max(0.65, H * 0.96 - droneR * 0.34);
  const grav = Math.max(1.5, (2 * (dropH - vy0 * FALL_TIME)) / (FALL_TIME * FALL_TIME));
  const launchDir = Math.atan2(-vy0, -trailSpeed);
  const launchSpeed = Math.hypot(trailSpeed, vy0);

  const slipLen = 0.5 + trailSpeed * 0.3;
  const laneMinLandX = -1 * (W * 0.41) + shiftX - trailShift;
  const laneMaxLandX = 1 * (W * 0.41) + shiftX - trailShift;
  const lane0LandY = floorLift - H * 0.48 + 0.34;
  const lane3LandY = floorLift - H * 0.48 - 0.34;
  const lane0Z = -awayOf(floorLift + H * 0.48 + 0.34);
  const lane3Z = -awayOf(floorLift + H * 0.48 - 0.34);

  // Shared release curves: both size and alpha drop smoothly to 0 well before the 0.5 s release ends.
  const droneClose = flat
    ? { size: keys([0, 1], [0.18, 1.04], [0.56, 0]), alpha: keys([0, 1], [0.559, 1], [0.56, 0]) }
    : { size: keys([0, 1], [0.5, 0.3], [0.7, 0]), alpha: keys([0, 1], [0.3, 0.8], [0.68, 0]) };
  const laneClose = { size: keys([0, 1], [0.46, 0]), alpha: keys([0, 1], [0.46, 0]) };
  const spriteClose = { size: keys([0, 1], [0.36, 0]), alpha: keys([0, 1], [0.36, 0]) };
  const pulseClose = { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.32, 0]) };

  const pelletBurst = Math.max(1, Math.round(pelletCount * k));
  const wakeBurst = Math.max(1, Math.round(Math.max(1, pelletCount * 0.45) * k));
  const dustCount = dustPuffs > 0 ? Math.max(1, Math.round(2.6 * dustPuffs * k)) : 0;
  const gritCount = dustPuffs > 0 ? Math.max(1, Math.round(2.2 * dustPuffs * k)) : 0;
  const sproutCount = Math.max(1, Math.round(1.8 * k));

  // ---- 1. Parallel flight slipstream ribbons & seeded ground lane guides (`lanes`).
  for (let d = 0; d < DRONES; d += 1) {
    const f = (d - 1.5) / 1.5;
    const slopeY = -f * 0.34;
    const baseX = f * (W * 0.41) + shiftX;
    const baseY = floorLift + H * 0.48 + slopeY;
    const away = awayOf(baseY);
    const laneZ = -away;
    const landX = baseX - trailShift;
    const landY = floorLift - H * 0.48 + slopeY;
    const phase = (d + 0.5) / DRONES;

    // Upper flight slipstream ribbon trailing cleanly behind each drone's tail in 3D space.
    fx.ribbon({
      name: 'lanes',
      dur: PERIOD,
      segments: 10,
      path: (s, u): [number, number, number] => {
        const bob = calm ? 0 : Math.sin((u + phase) * TAU) * 0.048;
        const wave = calm ? 0 : Math.sin((u * 2 - s * 1.4 + phase) * TAU) * 0.038 * (1 - s);
        const tailX = baseX - droneR * 0.54;
        const x = tailX - (1 - s) * slipLen;
        const y = baseY + 0.04 + bob + wave;
        return [x, y, laneZ];
      },
      width: (0.095 + 0.025 * (droneR / 0.36)) * (pixel ? 1.25 : 1),
      taper: (s) => Math.sin(Math.PI * s) ** 0.65,
      color: ['secondary', 'accent'],
      alpha: flat ? 0.95 : 0.76,
      glow: 0.65,
      close: laneClose,
    });

    // Ground planting-lane guide track beneath each drone's drop corridor on the slope.
    fx.ribbon({
      name: 'lanes',
      dur: PERIOD,
      segments: 10,
      path: (s, u): [number, number, number] => {
        const shimmer = calm ? 0 : Math.sin((u + phase + s) * TAU) * 0.012;
        const x = landX - 0.6 + s * 1.14;
        const y = landY - 0.06 + (0.5 - s) * 0.11 + shimmer;
        return [x, y, laneZ + (0.5 - s) * 0.28];
      },
      width: (0.115 + 0.03 * (pelletR / 0.125)) * (pixel ? 1.25 : 1),
      taper: (s) => Math.sin(Math.PI * s) ** 0.52,
      color: ['accent', 'secondary'],
      alpha: flat ? 0.95 : 0.82,
      glow: 0.62,
      close: laneClose,
    });
  }

  // ---- 2. Four quadrotor drones with beveled extruded hulls behind their upright detailed faces (`drones`).
  for (let d = 0; d < DRONES; d += 1) {
    const f = (d - 1.5) / 1.5;
    const slopeY = -f * 0.34;
    const baseX = f * (W * 0.41) + shiftX;
    const baseY = floorLift + H * 0.48 + slopeY;
    const away = awayOf(baseY);
    const laneZ = -away;
    const phase = (d + 0.5) / DRONES;
    const tiltCurve = calm ? -0.09 : (u: number) => -0.09 + randTilt + 0.05 * Math.sin((u + phase) * TAU);

    // Periodic hatch-open curve synced to this drone's exact drop slots.
    const hatchOpen = (u: number): number => {
      const cyc = ((u * drops - phase) % 1 + 1) % 1;
      if (cyc > 0.44) return 0;
      return bump(0.28)(cyc / 0.44);
    };

    // Scale in cleanly during the 0.24 s attack so flat themes show zero alpha ghosting on fx.mesh.
    fx.mesh({
      name: 'drones',
      loop: false,
      dur: 0.24,
      geometry: { kind: 'extrude', outline: DRONE_HULL, depth: hullDepth, bevel: 0.012 },
      pos: [baseX, away, baseY],
      size: (u) => droneQuad * ease.outCubic(u),
      variation: 0,
      tilt: tiltCurve,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      rim: 0.75,
      emissive: flat ? 0.16 : 0.42,
      fallback: 'none',
      close: droneClose,
    });
    fx.mesh({
      name: 'drones',
      at: 0.24,
      dur: PERIOD,
      geometry: { kind: 'extrude', outline: DRONE_HULL, depth: hullDepth, bevel: 0.012 },
      pos: [baseX, away, baseY],
      size: droneQuad,
      variation: 0,
      tilt: tiltCurve,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      rim: 0.75,
      emissive: flat ? 0.16 : 0.42,
      fallback: 'none',
      close: droneClose,
    });
    fx.shape(seedBombQuadrotor, {
      name: 'drones',
      dur: PERIOD,
      facing: 'upright',
      pos: (u) => {
        const bobY = calm ? 0 : Math.sin((u + phase) * TAU) * 0.048;
        const weaveX = calm ? 0 : Math.cos((u + phase) * TAU) * 0.05;
        return [baseX + weaveX, baseY + bobY, laneZ + hullDepth * 0.52 * droneQuad];
      },
      size: droneQuad,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0.55,
      p: {
        spin: calm ? 0 : 6,
        hatch: hatchOpen,
        tilt: -0.09,
        solid: flat ? 1 : 0,
        phase,
      },
      close: droneClose,
    });

    // ---- 3. Crisp synchronized belly-hatch release pulse ring (`hatchPulse`).
    const droneOff = phase * step;
    const ringQuad = droneR * (flat ? 0.42 : 0.58);
    if (flat) {
      fx.shape(solidRing, {
        name: 'hatchPulse',
        at: droneOff,
        dur: step,
        facing: 'floor',
        pos: [baseX, baseY - droneR * 0.32, laneZ],
        size: (u) => (u < 0.28 ? ringQuad : 0),
        color: 'core',
        color2: 'accent',
        glow: 0,
        p: {
          radius: (u) => (u < 0.28 ? ramp(0.16, 0.72, ease.outCubic)(u / 0.28) : 0.72),
          width: (u) => (u < 0.28 ? ramp(0.18, 0, ease.out)(u / 0.28) : 0),
        },
        close: pulseClose,
      });
    } else {
      fx.shape(ring, {
        name: 'hatchPulse',
        at: droneOff,
        dur: step,
        facing: 'floor',
        pos: [baseX, baseY - droneR * 0.32, laneZ],
        size: (u) => (u < 0.32 ? ringQuad : 0),
        color: 'core',
        color2: 'accent',
        glow: 0.95,
        alpha: (u) => (u < 0.32 ? fall(0.2, ease.out)(u / 0.32) : 0),
        p: {
          radius: (u) => (u < 0.32 ? ramp(0.14, 0.62, ease.outCubic)(u / 0.32) : 0.62),
          width: (u) => (u < 0.32 ? ramp(0.18, 0.03, ease.outCubic)(u / 0.32) : 0.03),
        },
        close: pulseClose,
      });
    }

    // ---- 4. Evenly-spaced dotted clay pellet trails & ground landings for each drop slot.
    for (let slot = 0; slot < drops; slot += 1) {
      const dropAt = slot * step + droneOff;
      const landAt = dropAt + FALL_TIME;
      const landX = baseX - trailShift;
      const landY = floorLift - H * 0.48 + slopeY;

      // Clay seed pods spaced along a dotted parabolic arc behind each drone under real gravity.
      fx.sprites({
        name: 'pellets',
        at: dropAt,
        dur: PERIOD,
        sprite: 'mote',
        count: pelletBurst,
        emit: pelletBurst > 1 ? Math.min(0.16, step * 0.42) : 0,
        life: [FALL_TIME * 0.96, FALL_TIME * 1.02],
        from: { shape: 'point', at: [baseX, baseY - droneR * 0.34] },
        depthOffset: (p) => laneZ + (p.r[3]! - 0.5) * 0.26,
        dir: launchDir,
        spread: 0.042,
        speed: [launchSpeed * 0.96, launchSpeed * 1.04],
        gravity: grav,
        size: [pelletR * (pixel ? 0.8 : 0.92), pelletR * (pixel ? 1.0 : 1.15)],
        sizeOver: keys([0, 0.72], [0.1, 1.08], [0.88, 1], [1, 0.15]),
        alphaOver: flat ? 1 : keys([0, 1], [0.9, 1], [1, 0]),
        color: ['core', 'accent', 'primary'],
        glow: 0.72,
        close: spriteClose,
      });

      // Subtle wake glints trailing the top of each pellet drop.
      fx.sprites({
        name: 'pellets',
        at: dropAt + 0.02,
        dur: PERIOD,
        sprite: 'spark',
        count: wakeBurst,
        emit: wakeBurst > 1 ? 0.06 : 0,
        life: [0.16, 0.25],
        from: { shape: 'point', at: [baseX, baseY - droneR * 0.34] },
        depthOffset: (p) => laneZ + (p.r[3]! - 0.5) * 0.26,
        dir: launchDir,
        spread: 0.1,
        speed: [launchSpeed * 0.76, launchSpeed * 0.92],
        gravity: grav * 0.7,
        size: [pelletR * 0.44, pelletR * 0.62],
        aspect: pixel ? [1.3, 1.8] : [1.8, 2.8],
        sizeOver: fall(0.25),
        alphaOver: flat ? 1 : fall(0.35),
        color: ['core', 'secondary'],
        glow: 0.8,
        close: spriteClose,
      });

      // Scorched-ground landing dust puffs and soil grit kicks (`dust`), skipped when dustPuffs === 0.
      if (dustCount > 0) {
        fx.sprites({
          name: 'dust',
          at: landAt,
          dur: PERIOD,
          sprite: 'puff',
          count: dustCount,
          life: [0.36, 0.56],
          from: { shape: 'box', w: 0.28, h: 0.08, at: [landX, landY] },
          depthOffset: (p) => laneZ + (p.r[3]! - 0.5) * 0.56,
          dir: Math.PI / 2,
          spread: 2.3,
          speed: [0.34, 0.85],
          drag: 3.3,
          gravity: -0.65,
          size: [0.125 + 0.025 * dustPuffs, 0.18 + 0.035 * dustPuffs],
          sizeOver: keys([0, 0.45], [0.3, 1.1], [1, flat ? 0 : 1.25]),
          alpha: flat ? 0.95 : 0.8,
          alphaOver: flat ? 1 : fall(0.45),
          color: ['secondary', 'primary'],
          glow: 0.3,
          close: spriteClose,
        });
        fx.sprites({
          name: 'dust',
          at: landAt,
          dur: PERIOD,
          sprite: 'shard',
          count: gritCount,
          life: [0.24, 0.4],
          from: { shape: 'box', w: 0.18, h: 0.05, at: [landX, landY] },
          depthOffset: (p) => laneZ + (p.r[3]! - 0.5) * 0.52,
          dir: Math.PI / 2,
          spread: 1.65,
          speed: [0.9, 1.75],
          gravity: 6.5,
          size: [0.065, 0.1],
          aspect: pixel ? [1, 1.3] : [1.2, 1.8],
          rot: pixel ? 0 : [0, TAU],
          spin: calm || pixel ? 0 : [-6, 6],
          sizeOver: fall(0.35),
          alphaOver: flat ? 1 : fall(0.45),
          color: ['accent', 'primary'],
          glow: 0.5,
          close: spriteClose,
        });
      }

      // First-life seed glints blooming softly where each pellet settles along the lane (`sprouts`).
      fx.sprites({
        name: 'sprouts',
        at: landAt + 0.04,
        dur: PERIOD,
        sprite: 'flare',
        count: sproutCount,
        life: [0.38, 0.58],
        from: { shape: 'box', w: 0.26, h: 0.06, at: [landX, landY + 0.05] },
        depthOffset: (p) => laneZ + (p.r[3]! - 0.5) * 0.48,
        dir: Math.PI / 2,
        spread: 0.55,
        speed: [0.3, 0.65],
        drag: 2.2,
        gravity: -0.95,
        size: [0.11, 0.165],
        sizeOver: bump(0.32),
        alphaOver: flat ? 1 : bump(0.35),
        spin: calm ? 0 : [-2.2, 2.2],
        color: ['core', 'accent'],
        glow: 0.92,
        close: spriteClose,
      });
    }
  }

  // ---- 5. Subtle overhead light from the drone row (`drones`).
  fx.light({
    name: 'drones',
    dur: PERIOD,
    pos: [shiftX, floorLift + H * 0.45],
    color: 'primary',
    radius: W * 0.65,
    intensity: (u) => 0.55 + (calm ? 0 : 0.12 * Math.sin(u * drops * TAU)),
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- 6. Ending flourish when the planting run stops (`when: 'stop'`).
  fx.sprites({
    name: 'sprouts',
    when: 'stop',
    at: 0.02,
    sprite: 'flare',
    count: Math.max(5, Math.round(12 * k)),
    emit: 0.05,
    life: [0.18, 0.28],
    from: { shape: 'line', from: [laneMinLandX, lane0LandY], to: [laneMaxLandX, lane3LandY] },
    depthOffset: (p) => lane0Z + (lane3Z - lane0Z) * (p.i / Math.max(1, p.n - 1)),
    dir: Math.PI / 2,
    spread: 0.6,
    speed: [0.45, 1.0],
    drag: 2.4,
    gravity: -1.6,
    size: [0.1, 0.16],
    sizeOver: bump(0.3),
    alphaOver: flat ? 1 : bump(0.35),
    spin: calm ? 0 : [-3, 3],
    color: ['core', 'accent', 'primary'],
    glow: 0.95,
  });

  // ---- 7. Sound and subtle feel.
  fx.sound('whoosh', { loop: true, volume: 0.35, pitch: 1.35 });
  fx.sound('pop', { at: 0.08, volume: 0.45, pitch: 1.15 });
  fx.sound('sparkle', { when: 'stop', volume: 0.55, pitch: 1.1 });
  if (!calm) {
    fx.feel({ shake: 0.025 });
  }
}

export default defineEffect({
  id: 'nature.seed-bomb-drone-drop',
  title: 'Seed bomb drone drop',
  category: 'nature',
  kind: 'drops',
  source: 'seed-bomb-drone-drop/quadrotor-pellet-release-lane',
  use: 'Four small quadrotors cruise in a neat row over a scorched slope, opening their belly hatches on beat to drop clay seed pellets in evenly spaced trails; place centred on the planting lane and stop when the pass finishes.',
  find: {
    en: ['seed bomb', 'drone drop', 'quadrotor', 'reforestation', 'planting lane', 'clay pellets', 'seed pods', 'aerial seeding'],
    zh: ['种子弹', '无人机播撒', '四旋翼', '造林', '播种航道', '黏土种子球', '空中播种'],
  },
  events: ['ambient.dust', 'buff.regen'],
  timing: 'sustained',
  duration: PERIOD,
  attack: 0.24,
  release: 0.5,
  center: [0, 1.42],
  extent: 3.2,
  extentMax: 4.55,
  params: {
    laneWidth: {
      default: 4.6,
      min: 3.4,
      max: 6.4,
      about: 'Total width across the four parallel quadrotor lanes in units.',
    },
    dropInterval: {
      default: 0.4,
      min: 0.25,
      max: 1.0,
      about: 'Seconds between hatch openings per drone; snapped to a whole number of drops per 2 s cycle.',
    },
    pelletCount: {
      default: 3,
      min: 1,
      max: 7,
      about: 'Clay seed pellets released from each drone per hatch opening.',
    },
    altitude: {
      default: 2.2,
      min: 1.4,
      max: 3.1,
      about: 'Vertical drop height in units from the drone row down to the slope.',
    },
    droneSize: {
      default: 0.36,
      min: 0.24,
      max: 0.44,
      about: 'Half-size of each quadrotor silhouette in units.',
    },
    pelletSize: {
      default: 0.125,
      min: 0.075,
      max: 0.175,
      about: 'Radius of the falling clay seed pellets in units.',
    },
    trailSpeed: {
      default: 1.2,
      min: 0.4,
      max: 1.9,
      about: 'Backward drift speed of the dotted pellet trail and slipstreams relative to the cruising drones.',
    },
    dustPuffs: {
      default: 1,
      min: 0,
      max: 2.4,
      about: 'Amount of scorched-ground dust puffs and grit kicked up where pellets land; 0 for none.',
    },
  },
  variants: {
    dawnRun: {
      about: 'A warm sunrise reforestation pass with golden clay pods, wide steady spacing and light dust.',
      colors: ['#ffb347', '#e06b3c', '#fff0a8'],
      params: { dropInterval: 0.67, pelletCount: 2, trailSpeed: 0.9, dustPuffs: 0.7 },
    },
    canopyBlitz: {
      about: 'A dense high-cadence seeding run with lush green markers, rapid hatch drops and thick landing dust.',
      colors: ['#4ee88a', '#1b9e5a', '#e8ff78'],
      params: { dropInterval: 0.25, pelletCount: 6, laneWidth: 5.6, dustPuffs: 2 },
      volume: 1.2,
    },
    lowSkim: {
      about: 'A tight, low-altitude glide close to the ground with nimble drones and swept-back pellet trails.',
      params: { altitude: 1.5, laneWidth: 3.5, trailSpeed: 1.8, droneSize: 0.3 },
    },
    nightSurvey: {
      about: 'A cool twilight drone pass with bright cyan beacons and clean dust-free drops.',
      colors: ['#36e2ff', '#5b6cff', '#d9fbff'],
      glow: 1.35,
      params: { dustPuffs: 0, dropInterval: 0.5, pelletSize: 0.135 },
      parts: { dust: { off: true } },
    },
    heavyCargo: {
      about: 'Large heavy-lift quadrotors releasing chunky clay seed bombs from high altitude.',
      params: { droneSize: 0.43, pelletSize: 0.16, altitude: 2.9, pelletCount: 4, dropInterval: 0.67 },
      pitch: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
