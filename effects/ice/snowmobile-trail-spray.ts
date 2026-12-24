import {
  defineEffect,
  ease,
  fade,
  fall,
  keys,
  ramp,
  type Role,
} from '../../core/index.ts';
import {
  roosterPlume,
  snowTrack,
  snowTrailBed,
} from '../../shapes/ice-snowmobile-trail-spray.ts';

const PERIOD = 2;
const OPEN = 0.28;
const RELEASE = 0.55;

const closeFlat = keys([0, 1], [0.72, 0]);
const closePart = keys([0, 1], [0.26, 0]);

function rotPt(x: number, y: number, a: number): [number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
}

export default defineEffect({
  id: 'ice.snowmobile-trail-spray',
  title: 'Snowmobile Trail Spray',
  category: 'ice',
  kind: 'spray',
  objects: ['track', 'bank'],
  source: 'snowmobile-trail-spray/rooster-tail-track-spray',
  use: 'Sustained rooster-tail snow plume thrown up behind a climbing snowmobile track; place at the rear tread contact point facing +x.',
  find: {
    en: ['snowmobile', 'rooster tail', 'snow spray', 'track plume', 'powder', 'winter trail', 'sled', 'tread'],
    zh: ['雪地摩托', '雪浪', '履带飞雪', '雪尾流', '扬雪', '雪坡喷射'],
  },
  events: ['slide', 'weather.snow'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.98,
  extentMax: 3.15,
  params: {
    sprayHeight: {
      default: 1.0,
      min: 0.45,
      max: 1.55,
      about: 'How high the rooster-tail powder fan arcs above the track.',
    },
    treadSpeed: {
      default: 4,
      min: 1,
      max: 8,
      about: 'How fast the track cleats spin and pump snow back along the plume.',
    },
    plumeDensity: {
      default: 1.0,
      min: 0.35,
      max: 1.55,
      about: 'Thickness and body of the kicked-up snow fan and lower powder curtain.',
    },
    plumeReach: {
      default: 1.0,
      min: 0.55,
      max: 1.45,
      about: 'How far back behind the track the snow plume and trail wake stretch.',
    },
    trackSize: {
      default: 1.0,
      min: 0.55,
      max: 1.45,
      about: 'Size of the spinning snowmobile track unit biting into the slope.',
    },
    slopeTilt: {
      default: 0.14,
      min: -0.22,
      max: 0.36,
      about: 'Slope climb angle in radians tilting the track, wake and spray arc.',
    },
    clumps: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Packed snow clumps flung off the tread per second; 0 for none.',
    },
    glitter: {
      default: 24,
      min: 0,
      max: 52,
      about: 'Fine airborne ice-crystal spray motes per second; 0 for none.',
    },
  },
  variants: {
    powderClimb: {
      about: 'Deep alpine powder climb with tall bright white-blue plume and sparkling ice mist.',
      colors: ['#eaf7ff', '#4b8fd6', '#9ce8ff'],
      params: { sprayHeight: 1.35, plumeDensity: 1.25, glitter: 42 },
    },
    duskTrail: {
      about: 'Warm sunset-backlit ridge spray with golden rim light and long shadowed snow wake.',
      colors: ['#ffbe7d', '#5c528a', '#ffeaa3'],
      params: { slopeTilt: 0.28, plumeReach: 1.3, treadSpeed: 3, clumps: 10 },
    },
    iceCrust: {
      about: 'Hard-packed glacier climb throwing jagged frost chunks off a tight fast-spinning track.',
      colors: ['#74dcff', '#284c8a', '#dcf6ff'],
      params: { sprayHeight: 0.82, treadSpeed: 7, plumeDensity: 0.72, clumps: 34, glitter: 14 },
    },
    quietCruise: {
      about: 'Low gentle trail cruise with compact track plume and no airborne chunks or glitter.',
      scale: 0.82,
      params: { sprayHeight: 0.55, treadSpeed: 2, plumeDensity: 0.65, clumps: 0, glitter: 0 },
    },
    fullThrottle: {
      about: 'Steep high-RPM hillclimb throwing a towering dense snow wall behind the sled.',
      intensity: 1.2,
      params: {
        sprayHeight: 1.48,
        treadSpeed: 8,
        plumeDensity: 1.42,
        plumeReach: 1.32,
        slopeTilt: 0.3,
        clumps: 30,
        glitter: 44,
      },
    },
    tankSlush: {
      about: 'Heavy steel tank treads churning thick wet slush, throwing a low dense grey-brown slurry spray and chunky slush fallout with no sparkle.',
      colors: ['#858575', '#1f272b', '#587378', '#d2ccb5'],
      scale: 1.12,
      params: {
        sprayHeight: 0.72,
        treadSpeed: 5,
        plumeDensity: 1.52,
        plumeReach: 1.0,
        trackSize: 1.42,
        slopeTilt: 0.04,
        clumps: 36,
        glitter: 0,
      },
    },
  },
  build(fx) {
    const height = fx.p.sprayHeight;
    const speed = fx.p.treadSpeed;
    const cycles = Math.max(1, Math.round(speed));
    const speedFactor = 0.68 + 0.085 * speed;
    const density = fx.p.plumeDensity;
    const reach = fx.p.plumeReach;
    const trackScale = fx.p.trackSize;
    const tilt = fx.p.slopeTilt;
    const clumpRate = fx.p.clumps * fx.intensity;
    const glitterRate = fx.p.glitter * fx.intensity;

    const own = (part: string) => fx.recoloured(part, true);
    const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

    // Anchor everything around the rear track contact point tilted by slopeTilt.
    const trackLocalX = 0.66;
    const trackLocalY = -0.34;
    const lipLocalX = trackLocalX - 0.24 * trackScale;
    const lipLocalY = trackLocalY - 0.04 * trackScale;

    const trackPos = rotPt(trackLocalX, trackLocalY, tilt);
    const lipPos = rotPt(lipLocalX, lipLocalY, tilt);

    const trailW = 1.18 * reach;
    const trailH = 0.36 * (0.72 + 0.28 * density);
    const trailPos = rotPt(
      trackLocalX + 0.08 * trackScale - 0.74 * trailW,
      trackLocalY - 0.26 * trackScale,
      tilt,
    );

    const plumeW = 1.12 * reach;
    const plumeH = 0.88 * height;
    const plumePos = rotPt(
      lipLocalX - 0.78 * plumeW,
      lipLocalY + 0.62 * plumeH,
      tilt,
    );

    const bankW = 1.14 * reach;
    const bankH = 0.80 * height;
    const bankPos = rotPt(
      lipLocalX - 0.78 * bankW,
      lipLocalY + 0.56 * bankH,
      tilt,
    );

    const lightPos = rotPt(lipLocalX - 0.45 * reach, lipLocalY + 0.38 * height, tilt);
    const launchDir = Math.PI - 0.72 + tilt * 0.85;
    const closeSpec = { size: closeFlat, alpha: fall(0.06, ease.in) };
    const closeTrail = { size: keys([0, 1], [0.56, 0]), alpha: fall(0.04, ease.in) };
    const closeStream = { size: closePart, alpha: closePart };

    // 1. Carved snow trail trench & chevron wake on the ground plane.
    fx.shape(snowTrailBed, {
      name: 'trail',
      space: 'ground',
      loop: false,
      dur: OPEN,
      pos: trailPos,
      size: [trailW, trailH],
      rot: tilt,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: 0.9,
      glow: 0.22,
      p: {
        cycles,
        open: ramp(0.06, 1, ease.outCubic),
        density,
      },
    });
    fx.shape(snowTrailBed, {
      name: 'trail',
      space: 'ground',
      at: OPEN,
      dur: PERIOD,
      pos: trailPos,
      size: [trailW, trailH],
      rot: tilt,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: 0.9,
      glow: 0.22,
      close: closeTrail,
      p: { cycles, open: 1, density },
    });

    // 2. Lower settling powder curtain falling back beneath the main rooster arc.
    fx.shape(roosterPlume, {
      name: 'bank',
      loop: false,
      dur: OPEN,
      pos: bankPos,
      size: [bankW, bankH],
      rot: tilt,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: 0.88,
      glow: 0.3,
      p: {
        grow: ramp(0.16, 1, ease.outCubic),
        cycles,
        density: density * (0.85 + 0.04 * speed),
        height: height * (0.9 + 0.03 * speed),
        mode: 1,
      },
    });
    fx.shape(roosterPlume, {
      name: 'bank',
      at: OPEN,
      dur: PERIOD,
      pos: bankPos,
      size: [bankW, bankH],
      rot: tilt,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: 0.88,
      glow: 0.3,
      close: closeSpec,
      p: {
        grow: 1,
        cycles,
        density: density * (0.85 + 0.04 * speed),
        height: height * (0.9 + 0.03 * speed),
        mode: 1,
      },
    });

    // 3. Main high-velocity arching rooster-tail snow plume.
    fx.shape(roosterPlume, {
      name: 'plume',
      loop: false,
      dur: OPEN,
      pos: plumePos,
      size: [plumeW, plumeH],
      rot: tilt,
      color: 'primary',
      color2: hot('plume'),
      color3: 'accent',
      alpha: 0.96,
      glow: 0.62,
      p: {
        grow: ramp(0.18, 1, ease.outCubic),
        cycles,
        density: density * (0.88 + 0.035 * speed),
        height: height * (0.88 + 0.035 * speed),
        mode: 0,
      },
    });
    fx.shape(roosterPlume, {
      name: 'plume',
      at: OPEN,
      dur: PERIOD,
      pos: plumePos,
      size: [plumeW, plumeH],
      rot: tilt,
      color: 'primary',
      color2: hot('plume'),
      color3: 'accent',
      alpha: 0.96,
      glow: 0.62,
      close: closeSpec,
      p: {
        grow: 1,
        cycles,
        density: density * (0.88 + 0.035 * speed),
        height: height * (0.88 + 0.035 * speed),
        mode: 0,
      },
    });

    // Settling snow curtain collapse on stop: plume thins and drops back onto the packed trail.
    fx.shape(roosterPlume, {
      name: 'plume',
      when: 'stop',
      dur: RELEASE * 0.85,
      pos: (u) => {
        const drop = 0.28 * ease.in(u);
        return rotPt(lipLocalX - 0.78 * plumeW - 0.16 * u, lipLocalY + 0.62 * plumeH - drop, tilt);
      },
      size: [
        (u) => plumeW * (1 - 0.35 * ease.in(u)),
        (u) => plumeH * (1 - 0.72 * ease.in(u)),
      ],
      rot: tilt,
      color: 'primary',
      color2: hot('plume'),
      color3: 'accent',
      alpha: fall(0.08, ease.out),
      glow: 0.42,
      p: {
        grow: ramp(1, 0.02, ease.in),
        cycles: Math.max(1, Math.round(cycles * 0.5)),
        density: ramp(density, density * 0.25, ease.out),
        height: ramp(height * 0.8, 0.35, ease.in),
        mode: 0,
      },
    });

    // 4. Spinning snowmobile rear rubber lug track & snow-bite collar.
    const trackW = 0.56 * trackScale;
    const trackH = 0.44 * trackScale;
    fx.shape(snowTrack, {
      name: 'track',
      loop: false,
      dur: OPEN,
      pos: trackPos,
      size: [
        (u) => trackW * (0.62 + 0.38 * ease.outBack(u)),
        (u) => trackH * (0.62 + 0.38 * ease.outBack(u)),
      ],
      rot: tilt,
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      alpha: 1,
      glow: 0.32,
      p: {
        cycles,
        bite: ramp(0.35, 1, ease.outCubic),
        open: ramp(0.15, 1, ease.out),
      },
    });
    fx.shape(snowTrack, {
      name: 'track',
      at: OPEN,
      dur: PERIOD,
      pos: trackPos,
      size: [trackW, trackH],
      rot: tilt,
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      alpha: 1,
      glow: 0.32,
      close: closeSpec,
      p: { cycles, bite: 1, open: 1 },
    });

    // 5. Packed snow clumps flung off the tread and falling back under real gravity.
    if (clumpRate > 0) {
      const clumpMinSpd = (1.15 + 0.55 * height) * speedFactor;
      const clumpMaxSpd = (1.85 + 0.75 * height) * speedFactor;
      const clumpBurst = Math.max(3, Math.round(clumpRate * 0.35));

      fx.sprites({
        name: 'clumps',
        loop: false,
        dur: OPEN,
        sprite: 'shard',
        count: clumpBurst,
        emit: OPEN * 0.7,
        life: [0.35, 0.65],
        from: { shape: 'disc', r: 0.1 * trackScale, at: lipPos },
        dir: launchDir,
        spread: 0.52,
        speed: [clumpMinSpd, clumpMaxSpd],
        gravity: 7.4,
        drag: 1.25,
        size: [0.065 * (0.75 + 0.25 * density), 0.125 * (0.75 + 0.25 * density)],
        sizeOver: fade(0.08, 0.35),
        rot: [0, Math.PI * 2],
        spin: [-7, 7],
        color: ['secondary', 'primary', 'accent'],
        alpha: 0.95,
        alphaOver: fade(0.08, 0.35),
        glow: 0.28,
        close: closeStream,
      });

      fx.sprites({
        name: 'clumps',
        at: OPEN,
        dur: PERIOD,
        sprite: 'shard',
        rate: clumpRate,
        life: [0.55, 1.0],
        from: { shape: 'disc', r: 0.11 * trackScale, at: lipPos },
        dir: launchDir,
        spread: 0.56,
        speed: [clumpMinSpd, clumpMaxSpd],
        gravity: 7.4,
        drag: 1.25,
        size: [0.065 * (0.75 + 0.25 * density), 0.13 * (0.75 + 0.25 * density)],
        sizeOver: fade(0.08, 0.35),
        rot: [0, Math.PI * 2],
        spin: [-7, 7],
        color: ['secondary', 'primary', 'accent'],
        alpha: 0.95,
        alphaOver: fade(0.08, 0.35),
        glow: 0.28,
        close: closeStream,
      });

      fx.sprites({
        name: 'clumps',
        when: 'stop',
        dur: RELEASE * 0.8,
        sprite: 'shard',
        count: Math.max(3, Math.round(clumpRate * 0.28)),
        emit: 0.08,
        life: [0.22, 0.36],
        from: { shape: 'disc', r: 0.14 * trackScale, at: lipPos },
        dir: launchDir + 0.15,
        spread: 0.7,
        speed: [0.65, 1.35],
        gravity: 8.2,
        drag: 1.4,
        size: [0.055, 0.105],
        sizeOver: fall(0.15),
        rot: [0, Math.PI * 2],
        spin: [-5, 5],
        color: ['secondary', 'primary'],
        alpha: 0.88,
        alphaOver: fall(0.15),
        glow: 0.22,
      });
    }

    // 6. Fine airborne ice-crystal spray and falling powder mist.
    if (glitterRate > 0) {
      const mistMinSpd = (1.1 + 0.45 * height) * speedFactor;
      const mistMaxSpd = (1.9 + 0.7 * height) * speedFactor;
      const mistBurst = Math.max(4, Math.round(glitterRate * 0.32));

      fx.sprites({
        name: 'powder',
        loop: false,
        dur: OPEN,
        sprite: 'mote',
        count: mistBurst,
        emit: OPEN * 0.75,
        life: [0.4, 0.75],
        from: { shape: 'disc', r: 0.14 * trackScale, at: lipPos },
        dir: launchDir - 0.12,
        spread: 0.68,
        speed: [mistMinSpd, mistMaxSpd],
        gravity: 1.5,
        drag: 1.65,
        size: [0.045, 0.095],
        sizeOver: fade(0.12, 0.42),
        wobble: { amp: 0.09, freq: 5.5 },
        color: [hot('powder'), 'accent', 'primary'],
        alpha: 0.92,
        alphaOver: fade(0.12, 0.42),
        glow: 0.85,
        close: closeStream,
      });

      fx.sprites({
        name: 'powder',
        at: OPEN,
        dur: PERIOD,
        sprite: 'mote',
        rate: glitterRate,
        life: [0.65, 1.0],
        from: { shape: 'disc', r: 0.15 * trackScale, at: lipPos },
        dir: launchDir - 0.1,
        spread: 0.72,
        speed: [mistMinSpd, mistMaxSpd],
        gravity: 1.5,
        drag: 1.65,
        size: [0.045, 0.1],
        sizeOver: fade(0.12, 0.42),
        wobble: { amp: 0.09, freq: 5.5 },
        color: [hot('powder'), 'accent', 'primary'],
        alpha: 0.92,
        alphaOver: fade(0.12, 0.42),
        glow: 0.85,
        close: closeStream,
      });

      fx.sprites({
        name: 'powder',
        when: 'stop',
        dur: RELEASE * 0.82,
        sprite: 'mote',
        count: Math.max(4, Math.round(glitterRate * 0.25)),
        emit: 0.1,
        life: [0.22, 0.36],
        from: { shape: 'disc', r: 0.24 * reach, at: plumePos },
        dir: Math.PI + 0.45,
        spread: 0.9,
        speed: [0.35, 0.85],
        gravity: 2.2,
        drag: 1.8,
        size: [0.04, 0.085],
        sizeOver: fall(0.18),
        color: [hot('powder'), 'accent'],
        alpha: 0.8,
        alphaOver: fall(0.18),
        glow: 0.65,
      });
    }

    // 7. Reflected snow-mist light sheen.
    fx.light({
      name: 'light',
      at: OPEN,
      dur: PERIOD,
      pos: lightPos,
      radius: 1.35 * Math.max(reach, height),
      color: 'accent',
      intensity: (u) => (0.34 + 0.16 * Math.sin(u * Math.PI * 2 * cycles)) * fx.intensity,
      close: { alpha: fall(0.05) },
    });
    fx.light({
      name: 'light',
      loop: false,
      dur: OPEN,
      pos: lightPos,
      radius: 1.35 * Math.max(reach, height),
      color: 'accent',
      intensity: (u) => 0.34 * ease.outCubic(u) * fx.intensity,
    });

    // Audio & subtle climb vibration feel.
    fx.sound('whoosh', {
      loop: false,
      volume: 0.42,
      pitch: 0.84 + 0.05 * speed,
    });
    fx.sound('whoosh', {
      at: OPEN,
      loop: true,
      volume: 0.32,
      pitch: 0.92 + 0.045 * speed,
    });
    fx.sound('whoosh', {
      when: 'stop',
      volume: 0.38,
      pitch: 0.68,
    });
    fx.feel({
      shake: 0.14 * fx.intensity,
    });
  },
  reduced(fx) {
    const height = fx.p.sprayHeight;
    const density = fx.p.plumeDensity;
    const reach = fx.p.plumeReach;
    const trackScale = fx.p.trackSize;
    const tilt = fx.p.slopeTilt;

    const own = (part: string) => fx.recoloured(part, true);
    const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

    const trackLocalX = 0.66;
    const trackLocalY = -0.34;
    const lipLocalX = trackLocalX - 0.24 * trackScale;
    const lipLocalY = trackLocalY - 0.04 * trackScale;

    const trackPos = rotPt(trackLocalX, trackLocalY, tilt);
    const lipPos = rotPt(lipLocalX, lipLocalY, tilt);
    const trailW = 1.18 * reach;
    const trailH = 0.36 * (0.72 + 0.28 * density);
    const trailPos = rotPt(
      trackLocalX + 0.08 * trackScale - 0.74 * trailW,
      trackLocalY - 0.26 * trackScale,
      tilt,
    );
    const plumeW = 1.12 * reach;
    const plumeH = 0.88 * height;
    const plumePos = rotPt(lipLocalX - 0.78 * plumeW, lipLocalY + 0.62 * plumeH, tilt);
    const bankW = 1.14 * reach;
    const bankH = 0.80 * height;
    const bankPos = rotPt(lipLocalX - 0.78 * bankW, lipLocalY + 0.56 * bankH, tilt);
    const closeSpec = { size: closeFlat, alpha: fall(0.06, ease.in) };
    const closeStream = { size: closePart, alpha: closePart };

    fx.shape(snowTrailBed, {
      name: 'trail',
      space: 'ground',
      dur: PERIOD,
      pos: trailPos,
      size: [trailW, trailH],
      rot: tilt,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: 0.88,
      glow: 0.18,
      close: closeSpec,
      p: { cycles: 1, open: 1, density },
    });

    fx.shape(roosterPlume, {
      name: 'bank',
      dur: PERIOD,
      pos: bankPos,
      size: [bankW, bankH],
      rot: tilt,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: 0.85,
      glow: 0.24,
      close: closeSpec,
      p: { grow: 1, cycles: 1, density, height, mode: 1 },
    });

    fx.shape(roosterPlume, {
      name: 'plume',
      dur: PERIOD,
      pos: plumePos,
      size: [plumeW, plumeH],
      rot: tilt,
      color: 'primary',
      color2: hot('plume'),
      color3: 'accent',
      alpha: 0.94,
      glow: 0.45,
      close: closeSpec,
      p: { grow: 1, cycles: 1, density, height, mode: 0 },
    });

    fx.shape(snowTrack, {
      name: 'track',
      dur: PERIOD,
      pos: trackPos,
      size: [0.56 * trackScale, 0.44 * trackScale],
      rot: tilt,
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      alpha: 1,
      glow: 0.24,
      close: closeSpec,
      p: { cycles: 1, bite: 1, open: 1 },
    });

    if (fx.p.clumps > 0) {
      fx.sprites({
        name: 'clumps',
        dur: PERIOD,
        sprite: 'shard',
        rate: Math.max(2, fx.p.clumps * 0.35 * fx.intensity),
        life: [0.6, 1.0],
        from: { shape: 'disc', r: 0.1 * trackScale, at: lipPos },
        dir: Math.PI - 0.74 + tilt * 0.85,
        spread: 0.45,
        speed: [0.95, 1.45],
        gravity: 6.2,
        drag: 1.4,
        size: [0.06, 0.11],
        sizeOver: fade(0.1, 0.35),
        color: ['secondary', 'primary', 'accent'],
        alpha: 0.9,
        alphaOver: fade(0.1, 0.35),
        glow: 0.2,
        close: closeStream,
      });
    }

    if (fx.p.glitter > 0) {
      fx.sprites({
        name: 'powder',
        dur: PERIOD,
        sprite: 'mote',
        rate: Math.max(3, fx.p.glitter * 0.35 * fx.intensity),
        life: [0.65, 1.0],
        from: { shape: 'disc', r: 0.14 * trackScale, at: lipPos },
        dir: Math.PI - 0.82 + tilt * 0.85,
        spread: 0.55,
        speed: [0.85, 1.35],
        gravity: 1.4,
        drag: 1.7,
        size: [0.045, 0.085],
        sizeOver: fade(0.14, 0.42),
        color: [hot('powder'), 'accent', 'primary'],
        alpha: 0.85,
        alphaOver: fade(0.14, 0.42),
        glow: 0.6,
        close: closeStream,
      });
    }

    fx.light({
      name: 'light',
      dur: PERIOD,
      pos: rotPt(lipLocalX - 0.36 * reach, lipLocalY + 0.3 * height, tilt),
      radius: 1.2 * Math.max(reach, height),
      color: 'accent',
      intensity: (u) => (0.28 + 0.1 * Math.sin(u * Math.PI * 2)) * fx.intensity,
      close: { alpha: fall(0.05) },
    });

    fx.sound('whoosh', { loop: true, volume: 0.25, pitch: 0.9 });
    fx.sound('whoosh', { when: 'stop', volume: 0.3, pitch: 0.7 });
  },
});
