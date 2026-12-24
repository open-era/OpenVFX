import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import {
  quarantineDomeShell,
  quarantineGridFloor,
  quarantineProbeFlare,
} from '../../shapes/shield-quarantine-bubble-containment.ts';

type Param =
  | 'seamPulseRate'
  | 'seamWidth'
  | 'amberDepth'
  | 'bubbleRadius'
  | 'gridSpan'
  | 'gridDensity'
  | 'probeStrength'
  | 'sparkRate';

const OPEN = 0.20;

// Lathed solid shell for the containment bubble: a sphere of radius 1 centred at height 0.62, sealed flat at its
// base so it stands on the floor. [radius, height] runs bottom to top. Reused unchanged so its buffers stay cached.
const SHELL_PROFILE: readonly Vec2[] = [
  [0.7846, 0], [0.8938, 0.1714], [0.966, 0.3614], [0.9983, 0.5621], [0.9894, 0.7651], [0.9396, 0.9622],
  [0.851, 1.1451], [0.7273, 1.3063], [0.5735, 1.4392], [0.396, 1.5382], [0.2022, 1.5993], [0, 1.62],
];
const SHELL_GEOMETRY = { kind: 'lathe', profile: SHELL_PROFILE, segments: 24 } as const;

/**
 * Quarantine bubble containment: a translucent cyberspace bubble sealed onto an octagonal coordinate grid pad,
 * ringed by a warning seam that pulses upward from base to crown and flares brightly whenever the boundary is tested.
 */
function buildQuarantine(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const cycles = Math.max(1, Math.round(fx.p.seamPulseRate));
  const seamW = fx.p.seamWidth;
  const depth = fx.p.amberDepth;
  const radius = fx.p.bubbleRadius * k;
  const gridR = fx.p.gridSpan * k;
  const density = Math.round(fx.p.gridDensity);
  const probe = fx.p.probeStrength;
  const sparkRate = fx.p.sparkRate * (calm ? 0.45 : 1) * n;

  // Dome stays at its original play-point centre `cy`, with its flattened base sealed onto the grid pad at `floorY`.
  const cy = 0.08 * k;
  const floorY = cy - 0.62 * radius;
  // Dome fallback uses rad = 0.74 of quad half-size, so quad = radius / 0.74 lands rim cleanly at `radius`.
  const domeQuad = radius / 0.74;
  // Grid shader uses sc = 0.72 of quad half-size; the ground layer keeps its octagon round with a shallow footprint.
  const gridQuad = gridR / 0.72;
  const effCycles = calm ? 1 : cycles;
  const startAng = Math.asin(-0.62); // Base seal contact angle (~ -0.67 rad)
  const endAng = Math.PI / 2; // Top crown (+1.57 rad)
  // One seamless upward warning wave per loop cycle, 0..1.
  const wave = (u: number): number => Math.sin(Math.PI * ((u * effCycles) % 1));

  // Clean release close curves: shrink p.open to 0 while solid in flat themes, then drop size & alpha to 0 for no-pop-at-end.
  const shapeClose = {
    size: keys([0, 1], [0.54, 1], [0.68, 0], [1, 0]),
    alpha: soft ? keys([0, 1], [0.36, 0.85], [0.62, 0], [1, 0]) : keys([0, 1], [0.54, 1], [0.60, 0], [1, 0]),
    p: { open: keys([0, 1], [0.18, 1.04], [0.54, 0], [1, 0]) },
  };
  // Boundary-test probes extinguish briskly at the start of release so they never float detached from the collapsing dome.
  const probeClose = {
    size: keys([0, 1], [0.28, 1], [0.40, 0], [1, 0]),
    alpha: soft ? keys([0, 1], [0.28, 0], [1, 0]) : keys([0, 1], [0.28, 1], [0.34, 0], [1, 0]),
    p: { open: keys([0, 1], [0.26, 0], [1, 0]) },
  };

  // 1. Octagonal cyberspace coordinate grid floor beneath the containment dome.
  const gridParams = { open: 1, density, cycles: calm ? 1 : cycles, depth };
  if (flat) {
    fx.shape(quarantineGridFloor, {
      name: 'cyberGrid',
      facing: 'floor',
      loop: false,
      dur: OPEN,
      pos: [0, floorY, 0],
      size: [gridQuad, gridQuad * 0.60],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      close: shapeClose,
      p: { ...gridParams, open: ramp(0.24, 1, ease.outCubic) },
    });
  }
  fx.shape(quarantineGridFloor, {
    name: 'cyberGrid',
    facing: 'floor',
    at: flat ? OPEN : 0,
    pos: [0, floorY, 0],
    size: [gridQuad, gridQuad * 0.60],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.55 : 0,
    close: shapeClose,
    p: gridParams,
  });

  // 2. Translucent quarantine containment shell: a solid 3D sphere sealed flat onto the grid pad. Its surface is a
  //    glowing cyberspace web that breathes with the upward warning pulse and carries a bright rim.
  const domeParams = {
    open: 1,
    seam: seamW,
    depth,
    cycles: calm ? 1 : cycles,
    density,
    probe: calm ? probe * 0.5 : probe,
  };
  const openRamp = ramp(0.24, 1, ease.outCubic);
  const shellAlpha = (u: number): number => (flat ? 1 : 0.26 + 0.08 * wave(u));
  const shellErode = (u: number): number => (flat ? 0.6 + 0.05 * wave(u) : 0.2 + 0.05 * wave(u));
  const shellRim = soft ? 1 : 0.66;
  const shellEmissive = soft ? 0.46 : 0.14;
  if (flat) {
    fx.mesh({
      name: 'containmentDome',
      geometry: SHELL_GEOMETRY,
      loop: false,
      dur: OPEN,
      pos: [0, 0, floorY],
      size: (u: number): number => radius * openRamp(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: shellRim,
      emissive: shellEmissive,
      erode: shellErode,
      alpha: (u: number): number => 0.96 + 0.04 * wave(u),
      close: shapeClose,
      fallback: {
        shape: quarantineDomeShell,
        spec: {
          name: 'containmentDome', loop: false, dur: OPEN, pos: [0, cy], size: domeQuad,
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          close: shapeClose, p: { ...domeParams, open: openRamp },
        },
      },
    });
  }
  fx.mesh({
    name: 'containmentDome',
    geometry: SHELL_GEOMETRY,
    at: flat ? OPEN : 0,
    pos: [0, 0, floorY],
    size: radius,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: shellRim,
    emissive: shellEmissive,
    erode: shellErode,
    alpha: shellAlpha,
    close: shapeClose,
    fallback: {
      shape: quarantineDomeShell,
      spec: {
        name: 'containmentDome', at: flat ? OPEN : 0, pos: [0, cy], size: domeQuad,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.62 : 0,
        close: shapeClose, p: domeParams,
      },
    },
  });

  // 3. Cyberspace wireframe meridian ribs and latitude arcs curving around the 3D shell, plus the two symmetric
  //    upward-climbing meridian seam ribbons hugging the left & right front edges of the bubble.
  const wireR = radius * 1.004;
  const wireW = (flat ? 0.042 : 0.036) * seamW * k;
  const wireClose = {
    size: keys([0, 1], [0.38, 1], [0.46, 0], [1, 0]),
    alpha: keys([0, 1], [0.38, 0], [1, 0]),
  };
  for (const az of [-0.62, 0.62]) {
    fx.ribbon({
      name: 'containmentDome',
      at: flat ? OPEN : 0,
      path: (s: number, _u: number): Vec3 => {
        const ang = startAng + s * (endAng - startAng);
        const rad = wireR * Math.cos(ang);
        return [rad * Math.sin(az), cy + wireR * Math.sin(ang), rad * Math.cos(az)];
      },
      width: wireW,
      taper: (s) => 0.45 + 0.55 * Math.sin(Math.PI * s) ** 0.5,
      color: ['primary', 'primary', 'core', 'primary'],
      alpha: soft ? 0.78 : 0.98,
      glow: soft ? 0.8 : 0,
      segments: 18,
      close: wireClose,
    });
  }
  for (const dy of [-0.56, 0, 0.56, 0.92]) {
    const latY = dy * wireR;
    const latR = Math.sqrt(Math.max(0.0001, wireR * wireR - latY * latY));
    fx.ribbon({
      name: 'containmentDome',
      at: flat ? OPEN : 0,
      path: (s: number, _u: number): Vec3 => {
        const th = -Math.PI / 2 + Math.PI * s;
        return [latR * Math.sin(th), cy + latY, latR * Math.cos(th)];
      },
      width: wireW * 0.92,
      taper: (s) => Math.sin(Math.PI * s) ** 0.5,
      color: ['primary', 'primary', 'core', 'primary'],
      alpha: soft ? 0.72 : 0.98,
      glow: soft ? 0.75 : 0,
      segments: 24,
      close: wireClose,
    });
  }
  // Bright perimeter warning seam: a great-circle arc over the bubble's crown from base seal to base seal,
  // hugging the rim at 0 degrees and always curving in 3D around the shell as the camera turns.
  const rimR = radius * 1.012;
  const rimA0 = startAng;
  const rimA1 = Math.PI - startAng;
  fx.ribbon({
    name: 'containmentDome',
    at: flat ? OPEN : 0,
    path: (s: number, _u: number): Vec3 => {
      const th = rimA0 + s * (rimA1 - rimA0);
      return [Math.cos(th) * rimR, cy + Math.sin(th) * rimR, 0];
    },
    width: (flat ? 0.082 : 0.062) * seamW * k,
    taper: (s) => 0.45 + 0.55 * Math.sin(Math.PI * s) ** 0.5,
    color: ['secondary', 'primary', 'core', 'primary', 'secondary'],
    alpha: soft ? 0.82 : 1,
    glow: soft ? 0.9 : 0,
    segments: 36,
    close: wireClose,
  });
  const seamBaseW = (flat ? 0.085 : 0.072) * seamW * k;
  const seamAz = 0.24;
  const seamR = radius * 1.015;

  for (const side of [-1, 1] as const) {
    const seamPath = (s: number, _u: number): Vec3 => {
      const ang = startAng + s * (endAng - startAng);
      const rad = seamR * Math.cos(ang);
      return [side * rad * Math.cos(seamAz), cy + seamR * Math.sin(ang), rad * Math.sin(seamAz)];
    };

    const headCurve = (u: number): number => {
      const ph = (u * effCycles) % 1;
      return Math.min(1, ease.out(Math.min(1, ph / 0.72)));
    };
    const tailCurve = (u: number): number => {
      const ph = (u * effCycles) % 1;
      return Math.min(1, ease.inOut(Math.max(0, (ph - 0.16) / 0.80)));
    };
    const widthCurve = (u: number): number => {
      const ph = (u * effCycles) % 1;
      const env = Math.sin(ph * Math.PI);
      if (flat && env < 0.14) return 0;
      return seamBaseW * (0.4 + 0.85 * env);
    };

    fx.ribbon({
      name: 'seamPulse',
      at: flat ? OPEN : 0,
      path: seamPath,
      head: headCurve,
      tail: tailCurve,
      width: widthCurve,
      taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI) ** 0.5,
      color: ['secondary', 'primary', 'accent', 'core'],
      alpha: flat ? 1 : 1,
      glow: soft ? 1 : 0,
      segments: 18,
      close: {
        size: keys([0, 1], [0.42, 0], [1, 0]),
        alpha: soft ? keys([0, 1], [0.42, 0], [1, 0]) : keys([0, 1], [0.42, 1], [0.48, 0], [1, 0]),
      },
    });
  }

  // 4. Boundary-test impact probe flares pulsing along the containment seam when the rogue tenant presses the wall.
  if (probe >= 0.05) {
    const a1 = 0.52 + fx.rand.next() * 0.35;
    const a2 = Math.PI - (0.48 + fx.rand.next() * 0.35);
    const probeSpecs: readonly { ang: number; offset: number }[] = calm
      ? [{ ang: a1, offset: 0 }]
      : [
        { ang: a1, offset: 0.12 },
        { ang: a2, offset: 0.62 },
      ];
    const probeSize = (0.28 + 0.18 * probe) * k;
    for (const ps of probeSpecs) {
      const px = Math.cos(ps.ang) * radius * 0.98;
      const py = cy + Math.sin(ps.ang) * radius * 0.98;
      const pz = radius * 0.199; // On the front shoulder of the shell, just inside the seam.
      const pulseCurve = (u: number): number => {
        const ph = (u * effCycles + ps.offset) % 1;
        const b = Math.max(0, Math.sin(ph * Math.PI)) ** 2.6;
        return 0.25 + 0.95 * b;
      };
      fx.shape(quarantineProbeFlare, {
        name: 'boundaryProbes',
        at: flat ? OPEN : 0,
        pos: [px, py, pz],
        facing: 'upright',
        size: probeSize,
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        alpha: flat ? 1 : 0.95,
        glow: soft ? 0.9 : 0,
        close: probeClose,
        p: { open: 1, pulse: pulseCurve },
      });
    }
  }

  // 5. Containment sparks deflected off the tested seam + buoyant cyberspace grid motes rising from the base collar.
  // Max lives (0.5 s and 1.0 s) divide the 2 s period cleanly so both particle streams loop seamlessly.
  if (sparkRate >= 1) {
    const dropChunk = 1 / Math.sqrt(fx.look.chunk);

    // Deflected boundary-test sparks with downward gravity (respects gravity: 0 cleanly).
    fx.sprites({
      name: 'quarantineMotes',
      sprite: 'spark',
      rate: sparkRate * 0.55,
      life: [0.22, 0.5],
      from: { shape: 'arc', r: radius * 1.02, a0: -0.35, a1: Math.PI + 0.35, at: [0, cy] },
      spread: 0.65,
      speed: [0.65, 1.75],
      drag: 3.6,
      gravity: 3.2,
      depthOffset: (p) => (p.r[3] - 0.5) * radius * 1.25,
      size: [0.05 * k * dropChunk, 0.088 * k * dropChunk],
      aspect: pixel ? [1.25, 1.7] : [1.8, 3.2],
      rot: 'velocity',
      sizeOver: flat ? keys([0, 0.5], [0.2, 1], [0.74, 0.55], [0.86, 0], [1, 0]) : bump(0.25),
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.42),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.92 : 0,
      close: { size: keys([0, 1], [0.36, 0], [1, 0]) },
    });

    // Buoyant cyberspace grid data motes lifting up from the octagonal floor perimeter around the bubble.
    fx.sprites({
      name: 'quarantineMotes',
      sprite: 'mote',
      rate: sparkRate * 0.45,
      life: [0.45, 1.0],
      from: { shape: 'line', from: [-gridR * 0.72, floorY], to: [gridR * 0.72, floorY] },
      dir: Math.PI / 2,
      spread: 0.42,
      speed: [0.45, 1.15],
      drag: 1.5,
      gravity: -1.4,
      depthOffset: (p) => (p.r[3] - 0.5) * gridR * 1.4,
      size: [0.052 * k * dropChunk, 0.09 * k * dropChunk],
      sizeOver: flat ? keys([0, 0.55], [0.2, 1], [0.74, 0.5], [0.86, 0], [1, 0]) : bump(0.3),
      alphaOver: flat ? fade(0, 0) : fade(0.12, 0.4),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.75 : 0,
      close: { size: keys([0, 1], [0.36, 0], [1, 0]) },
    });
  }

  // Steady pulsing containment light climbing with the warning seam.
  fx.light({
    name: 'containmentDome',
    pos: [0, cy],
    color: 'primary',
    intensity: (u) => (0.55 + 0.85 * Math.sin(((u * effCycles) % 1) * Math.PI)) * (0.65 + 0.35 * depth),
    radius: radius * 2.8,
    close: { alpha: keys([0, 1], [0.5, 0], [1, 0]) },
  });

  if (!calm) {
    fx.feel({ shake: 0.04 });
  }

  fx.sound('shield', { loop: true, pitch: 0.78 + 0.08 * effCycles, volume: 0.42 });
  fx.sound('pop', { when: 'stop', at: 0.04, pitch: 0.9, volume: 0.5 });
}

export default defineEffect({
  id: 'shield.quarantine-bubble-containment',
  title: 'Quarantine bubble containment',
  category: 'shield',
  use: 'A translucent cyberspace containment bubble locked onto an octagonal grid floor, with a warning seam pulsing upward from base to crown and flaring when tested. Place it on the contained target and call stop() to release.',
  find: {
    en: ['quarantine bubble', 'containment dome', 'amber seam', 'cyberspace shield', 'isolation field', 'warning dome', 'grid barrier', 'lockdown'],
    zh: ['隔离气泡', '收容罩', '赛博网格护盾', '警戒接缝', '封锁力场', '隔离舱'],
  },
  events: ['shield.on', 'buff.defense', 'debuff.stun'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  attack: 0.2,
  extent: 2.05,
  // At bubbleRadius 1.7 and gridSpan 1.9 the grid floor quad and boundary probes stay within 3.1 units.
  extentMax: 3.15,
  kind: 'rim',
  elemental: true,
  source: 'quarantine-bubble-containment/quarantine-amber-seam-pulse',
  params: {
    seamPulseRate: { default: 2, min: 1, max: 4, about: 'How many upward warning pulses climb the containment seam every 2 s loop; rounded to a whole number.' },
    seamWidth: { default: 1.0, min: 0.4, max: 1.85, about: 'Thickness of the glowing warning seam line and rising meridian ribbons around the bubble edge.' },
    amberDepth: { default: 1.0, min: 0.3, max: 1.8, about: 'Richness and depth of the interior quarantine warning tint and shell glow inside the bubble.' },
    bubbleRadius: { default: 1.15, min: 0.65, max: 1.7, about: 'Radius of the quarantine containment bubble in units.' },
    gridSpan: { default: 1.35, min: 0.75, max: 1.9, about: 'Radius of the octagonal cyberspace coordinate grid floor beneath the bubble, in units.' },
    gridDensity: { default: 6, min: 3, max: 11, about: 'Number of cyberspace grid subdivisions across the floor pad and dome wireframe.' },
    probeStrength: { default: 1.0, min: 0, max: 1.8, about: 'Size and brightness of the boundary-test impact flares along the seam; 0 for none.' },
    sparkRate: { default: 16, min: 0, max: 34, about: 'Deflected boundary sparks and rising cyberspace grid motes emitted per second; 0 for none.' },
  },
  variants: {
    amberLock: {
      about: 'A classic warm amber quarantine seam over a deep indigo-slate cyberspace grid with steady pulses and vivid boundary tests.',
      colors: ['#ffaa2b', '#2c4a78', '#ffe47a', '#fff9e0'],
      params: { seamPulseRate: 2, seamWidth: 1.3, amberDepth: 1.35, probeStrength: 1.35 },
    },
    breachAlert: {
      about: 'A high-urgency crimson-amber containment alarm with rapid 4x seam pulses, heavy test flares and dense sparks.',
      colors: ['#ff3d4e', '#6e1930', '#ffb84d', '#ffffff'],
      params: { seamPulseRate: 4, seamWidth: 1.65, amberDepth: 1.5, probeStrength: 1.65, sparkRate: 30 },
      speed: 1.25,
    },
    standbyVault: {
      about: 'A quiet cool cyan idle containment dome over a wide subtle grid with a thin seam and no breach probes or sparks.',
      colors: ['#4ce0d2', '#1b4766', '#b8fff6'],
      params: { seamPulseRate: 1, seamWidth: 0.55, amberDepth: 0.45, gridSpan: 1.65, probeStrength: 0, sparkRate: 0 },
      parts: { boundaryProbes: { off: true }, quarantineMotes: { off: true } },
      speed: 0.75,
    },
    bioHazard: {
      about: 'An acid-lime quarantine chamber with a dense fine wireframe grid, wide rising seam ribbons and lively rising motes.',
      colors: ['#9eff3b', '#22663a', '#e8ff85', '#f7ffe0'],
      params: { seamPulseRate: 3, gridDensity: 10, amberDepth: 1.45, sparkRate: 26, bubbleRadius: 1.35 },
    },
  },
  build(fx) {
    buildQuarantine(fx, false);
  },
  reduced(fx) {
    buildQuarantine(fx, true);
  },
});
