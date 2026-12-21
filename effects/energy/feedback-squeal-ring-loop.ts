import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { micCapsuleGrille, squealPickupRings } from '../../shapes/energy-feedback-squeal-ring-loop.ts';

export default defineEffect({
  id: 'energy.feedback-squeal-ring-loop',
  title: 'Feedback Squeal Ring Loop',
  category: 'energy',
  kind: 'rings',
  objects: ['micCapsule'],
  source: 'feedback-squeal-ring-loop/squeal-mic-capsule-lens',
  use:
    'Play on a microphone, sonic emitter, or amplifier while acoustic feedback is active; the capsule grille brightens and loops squeal rings until stopped.',
  find: {
    en: ['feedback', 'squeal', 'microphone', 'mic capsule', 'audio loop', 'sonic rings', 'acoustic howl', 'amplifier'],
    zh: ['啸叫', '回授', '麦克风', '音环', '声波反馈', '话筒啸叫'],
  },
  events: ['charge.gather', 'graze'],
  timing: 'reactive',
  duration: 1.0,
  release: 0.44,
  elemental: true,
  extent: 1.75,
  extentMax: 2.65,
  params: {
    capsuleGain: {
      default: 1.0,
      min: 0.4,
      max: 1.8,
      about: 'Feedback gain driving grille core brightness and standing-wave edge weight',
    },
    lensBloom: {
      default: 1.0,
      min: 0.3,
      max: 1.8,
      about: 'Optical lens bloom spilling past the microphone mesh and widening feedback arcs',
    },
    pickupRadius: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Outer reach of the concentric acoustic pickup rings around the capsule',
    },
    capsuleSize: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Scale of the central handheld microphone capsule and wire grille',
    },
    ringCount: {
      default: 3,
      min: 2,
      max: 5,
      about: 'Number of concentric feedback squeal rings cycling outward per loop',
    },
    shimmer: {
      default: 1.0,
      min: 0.25,
      max: 1.8,
      about: 'Harsh angular standing-wave ripple along the feedback ring edges',
    },
    motes: {
      default: 16,
      min: 0,
      max: 34,
      about: 'Buoyant acoustic shimmer motes lifting from the pickup field per second; 0 for none',
    },
    sparks: {
      default: 14,
      min: 0,
      max: 30,
      about: 'Overdriven grille crackle sparks shedding downward per second; 0 for none',
    },
  },
  variants: {
    stageHowl: {
      about: 'Blistering crimson-amber stage monitor howl with high gain, five tight rings and heavy crackle.',
      colors: ['#ff3b30', '#9e1326', '#ffaa2b', '#fff4cc'],
      params: { capsuleGain: 1.65, lensBloom: 1.55, ringCount: 5, shimmer: 1.65, motes: 28, sparks: 28 },
    },
    subwooferHum: {
      about: 'Deep cobalt-indigo low-end hum with wide pickup radius, heavy arcs and calm minimal sparks.',
      colors: ['#2b6bff', '#14266e', '#5ce1ff', '#e6f9ff'],
      params: { pickupRadius: 1.28, capsuleSize: 1.22, ringCount: 2, shimmer: 0.4, capsuleGain: 0.75, motes: 22, sparks: 4 },
      scale: 1.05,
    },
    compactClip: {
      about: 'Tight pocket-sized clip-on mic squeal with a small capsule, crisp bloom and quiet air.',
      params: { capsuleSize: 0.7, pickupRadius: 0.7, lensBloom: 0.55, ringCount: 2, motes: 4, sparks: 6 },
      scale: 0.82,
    },
    synthSiren: {
      about: 'Electric magenta-cyan studio feedback siren with soaring lens bloom and wide signal arcs.',
      colors: ['#e024a8', '#561075', '#24f0ff', '#f5feff'],
      params: { capsuleGain: 1.5, lensBloom: 1.72, pickupRadius: 1.28, ringCount: 4, shimmer: 1.5, motes: 32, sparks: 20 },
      parts: { feedbackArcs: { size: 1.4 } },
    },
    mutedNotch: {
      about: 'Emerald-amber notched monitor check with subdued gain, large capsule focus and steady sparks.',
      colors: ['#18a86b', '#0d4d38', '#f0b429', '#fff8d6'],
      params: { capsuleGain: 0.5, lensBloom: 0.45, shimmer: 0.35, pickupRadius: 0.82, capsuleSize: 1.32, motes: 6, sparks: 24 },
    },
    steadyCyanWave: {
      about: 'Smooth cyan energy waves spread outward in a steady loop of luminous concentric rings.',
      colors: ['#00cde4', '#00afc4', '#45f6ff', '#cbffff'],
      speed: 0.65,
      params: { pickupRadius: 1.18, ringCount: 4, shimmer: 0.25, capsuleGain: 1.2, lensBloom: 1.2, motes: 0, sparks: 0 },
      parts: { micCapsule: { off: true }, feedbackArcs: { off: true }, capsuleLight: { off: true } },
    },
  },
  build(fx) {
    const p = fx.p;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const D = fx.duration;

    // Live reactive gain input (defaults to 1, lets games push feedback intensity while active).
    const liveGain = () => Math.max(0.4, Math.min(2.0, fx.input('gain', 1)));

    const flatCloseSize = keys([0, 1], [0.68, 0], [1, 0]);
    const flatCloseAlpha = keys([0, 1], [0.68, 1], [0.74, 0], [1, 0]);
    const arcCloseSize = keys([0, 1], [0.56, 0], [1, 0]);
    const arcCloseAlpha = keys([0, 1], [0.56, 1], [0.62, 0], [1, 0]);
    const glowCloseSize = keys([0, 1], [0.18, 1.06], [0.80, 0.25], [1, 0.18]);
    const glowCloseAlpha = keys([0, 1], [0.54, 0.22], [0.80, 0], [1, 0]);

    // 1. Concentric looping acoustic pickup & feedback squeal rings (secondary outer waves, primary mid, accent inner/ticks).
    const ringRadius = 1.32 * p.pickupRadius * (0.88 + 0.12 * k);
    fx.shape(squealPickupRings, {
      name: 'pickupRings',
      dur: D,
      loop: true,
      pos: [0, 0, -0.08],
      facing: 'upright',
      size: ringRadius,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: 1,
      glow: flat ? 0 : 0.72,
      p: {
        rings: p.ringCount,
        shimmer: () => p.shimmer * liveGain(),
        gain: () => p.capsuleGain * liveGain(),
        bloom: p.lensBloom,
      },
      close: {
        size: flat ? flatCloseSize : glowCloseSize,
        alpha: flat ? flatCloseAlpha : glowCloseAlpha,
      },
    });

    // 2. Paired looping mic-to-wedge feedback return arcs cycling light into and out of the capsule.
    const arcW = (0.052 + 0.024 * p.lensBloom) * (0.85 + 0.15 * k);
    const arcReach = 0.98 * p.pickupRadius * (0.88 + 0.12 * k);
    for (let side = -1; side <= 1; side += 2) {
      const sideSign = side;
      fx.ribbon({
        name: 'feedbackArcs',
        dur: D,
        loop: true,
        segments: 20,
        color: sideSign > 0 ? ['core', 'accent', 'secondary'] : ['core', 'primary', 'secondary'],
        glow: flat ? 0 : 0.8,
        width: arcW,
        taper: (s) => Math.sin(s * Math.PI),
        alpha: flat ? 1 : 0.88,
        path: (s, u) => {
          // Seamless elliptical loop-back orbit from the floor wedge below into the mic capsule grille.
          const ang = (s * 0.76 + u) * Math.PI * 2;
          const rx = arcReach * (0.42 + 0.24 * Math.sin(ang * 2)) * sideSign;
          const ry = arcReach * 0.66;
          const x = Math.sin(ang) * rx;
          const y = Math.cos(ang) * ry - 0.12 * arcReach;
          // The return loop bows through depth around the capsule, the two sides on opposite sweeps.
          const z = arcReach * (0.34 * Math.cos(ang) + 0.16 * Math.sin(ang * 2)) * sideSign;
          return [x, y, z];
        },
        close: {
          size: flat ? arcCloseSize : keys([0, 1], [0.68, 0], [1, 0]),
          alpha: flat ? arcCloseAlpha : glowCloseAlpha,
        },
      });
    }

    // 3. Central handheld microphone capsule with glowing woven wire mesh grille & optical lens spillover.
    const capSize = 0.68 * p.capsuleSize * (0.88 + 0.12 * k);
    fx.shape(micCapsuleGrille, {
      name: 'micCapsule',
      dur: D,
      loop: true,
      pos: [0, 0.02, 0.05],
      facing: 'upright',
      size: capSize,
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      alpha: 1,
      glow: flat ? 0 : 0.38,
      p: {
        gain: () => p.capsuleGain * liveGain(),
        bloom: p.lensBloom,
        cycles: 1,
      },
      close: {
        size: flat ? flatCloseSize : keys([0, 1], [0.25, 1.06], [1, 0.2]),
        alpha: flat ? flatCloseAlpha : glowCloseAlpha,
      },
    });

    // 4. Operator notch-filter cut-out ring collapsing cleanly into the mic capsule on stop().
    fx.shape(ring, {
      name: 'pickupRings',
      when: 'stop',
      dur: 0.34,
      loop: false,
      pos: [0, 0, 0.02],
      facing: 'upright',
      size: flat ? keys([0, ringRadius * 0.85], [0.78, 0.05], [0.88, 0], [1, 0]) : ramp(ringRadius * 0.88, 0.14, ease.inCubic),
      color: 'core',
      color2: 'accent',
      alpha: flat ? keys([0, 1], [0.86, 1], [0.90, 0], [1, 0]) : keys([0, 0.9], [0.7, 0.5], [1, 0]),
      glow: flat ? 0 : 0.85,
      p: {
        radius: ramp(0.84, 0.16, ease.inCubic),
        width: ramp(0.08, 0.015, ease.out),
      },
    });

    // 5. Buoyant acoustic shimmer motes lifting off the pickup field (negative gravity for forces-kept).
    const moteRate = p.motes * fx.intensity;
    if (moteRate > 0) {
      fx.sprites({
        name: 'acousticMotes',
        sprite: 'mote',
        dur: D,
        loop: true,
        rate: moteRate,
        from: { shape: 'ring', r: 0.62 * p.pickupRadius },
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.62 * p.pickupRadius } },
        depthOffset: (q) => (q.r[3] - 0.5) * 0.55 * q.u,
        dir: Math.PI * 0.5,
        spread: 1.9,
        speed: [0.22, 0.72],
        drag: 1.4,
        gravity: -1.35,
        wobble: { amp: 0.24, freq: 3.6 },
        life: [0.28, 0.42],
        size: [0.04, 0.078],
        sizeOver: keys([0, 0.2], [0.25, 1], [0.8, 0.45], [1, 0]),
        color: ['core', 'accent', 'primary'],
        alpha: 1,
        alphaOver: flat ? 1 : keys([0, 0], [0.16, 0.92], [0.72, 0.6], [1, 0]),
        glow: flat ? 0 : 0.85,
        close: {
          size: flat ? flatCloseSize : keys([0, 1], [0.85, 0], [1, 0]),
          alpha: flat ? flatCloseAlpha : glowCloseAlpha,
        },
      });
    }

    // 6. Overdriven grille crackle sparks shedding downward with real gravity (for forces-kept & floor-kept).
    const sparkRate = p.sparks * fx.intensity;
    if (sparkRate > 0) {
      fx.sprites({
        name: 'grilleSparks',
        sprite: 'spark',
        dur: D,
        loop: true,
        rate: sparkRate,
        from: { shape: 'ring', r: 0.36 * p.capsuleSize },
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.36 * p.capsuleSize } },
        depthOffset: (q) => (q.r[3] - 0.5) * 0.42 * q.u,
        dir: 0,
        spread: Math.PI * 2,
        speed: [0.65, 1.55],
        drag: 1.6,
        gravity: 2.65,
        rot: 'velocity',
        life: [0.24, 0.40],
        size: [0.038, 0.072],
        aspect: [2.0, 3.4],
        sizeOver: keys([0, 0.35], [0.2, 1], [0.82, 0.3], [1, 0]),
        color: ['core', 'primary', 'secondary'],
        alpha: 1,
        alphaOver: flat ? 1 : keys([0, 1], [0.72, 0.75], [1, 0]),
        glow: flat ? 0 : 0.9,
        close: {
          size: flat ? flatCloseSize : keys([0, 1], [0.85, 0], [1, 0]),
          alpha: flat ? flatCloseAlpha : glowCloseAlpha,
        },
      });
    }

    // 7. Pulsing optical grille lens light.
    fx.light({
      name: 'capsuleLight',
      dur: D,
      loop: true,
      color: 'accent',
      radius: 2.3 * p.pickupRadius,
      intensity: (u) => (0.75 + 0.45 * Math.sin(u * Math.PI * 2)) * p.lensBloom * fx.intensity * liveGain(),
      close: { alpha: keys([0, 1], [0.85, 0], [1, 0]) },
    });

    // Subtle start kick + looped feedback resonance audio + clean stop mute pop.
    fx.feel({ at: 0.02, shake: 0.05, zoom: 0.015 });
    fx.sound('charge', { at: 0, pitch: 1.25 + 0.2 * p.capsuleGain, volume: 0.5, loop: true });
    fx.sound('sparkle', { at: 0.04, pitch: 1.4, volume: 0.4 });
    fx.sound('pop', { when: 'stop', pitch: 0.85, volume: 0.55 });
  },
  reduced(fx) {
    const p = fx.p;
    const flat = fx.look.solid > 0;
    const D = fx.duration;
    const flatCloseSize = keys([0, 1], [0.68, 0], [1, 0]);
    const flatCloseAlpha = keys([0, 1], [0.68, 1], [0.74, 0], [1, 0]);
    const glowCloseAlpha = keys([0, 1], [0.56, 0.2], [0.82, 0], [1, 0]);

    fx.shape(squealPickupRings, {
      name: 'pickupRings',
      dur: D,
      loop: true,
      pos: [0, 0, -0.08],
      facing: 'upright',
      size: 1.30 * p.pickupRadius,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: 0.85,
      glow: flat ? 0 : 0.45,
      p: { rings: p.ringCount, shimmer: 0.25, gain: p.capsuleGain * 0.85, bloom: p.lensBloom * 0.8 },
      close: {
        size: flat ? flatCloseSize : 1,
        alpha: flat ? flatCloseAlpha : glowCloseAlpha,
      },
    });

    fx.shape(micCapsuleGrille, {
      name: 'micCapsule',
      dur: D,
      loop: true,
      pos: [0, 0.02, 0.05],
      facing: 'upright',
      size: 0.68 * p.capsuleSize,
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      alpha: 1,
      glow: flat ? 0 : 0.25,
      p: { gain: p.capsuleGain * 0.85, bloom: p.lensBloom * 0.75, cycles: 1 },
      close: {
        size: flat ? flatCloseSize : 1,
        alpha: flat ? flatCloseAlpha : glowCloseAlpha,
      },
    });

    fx.light({
      name: 'capsuleLight',
      dur: D,
      loop: true,
      color: 'accent',
      radius: 2.0 * p.pickupRadius,
      intensity: 0.75 * p.lensBloom,
      close: { alpha: keys([0, 1], [0.85, 0], [1, 0]) },
    });

    fx.sound('charge', { at: 0, pitch: 1.25 + 0.2 * p.capsuleGain, volume: 0.5, loop: true });
    fx.sound('sparkle', { at: 0.04, pitch: 1.4, volume: 0.4 });
    fx.sound('pop', { when: 'stop', pitch: 0.85, volume: 0.55 });
  },
});
