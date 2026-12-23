import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { potteryBeam, potteryClay, potteryShade, potteryWheel } from '../../shapes/pottery-lamp.ts';

type Params = 'turns' | 'dimStart' | 'afterglow' | 'shadeWidth' | 'beamWidth' | 'clayHeight' | 'neck' | 'wheelRadius' | 'grooves';

function scene(motion: number) {
  return function build(fx: Fx<Params>): void {
    const { turns, dimStart, afterglow, shadeWidth, beamWidth, clayHeight, neck, wheelRadius, grooves } = fx.p;
    const phase = fx.rand.range(0, TAU);
    const k = Math.sqrt(fx.intensity);
    const angle = (u: number) => phase + TAU * turns * motion * u * (1.14 - 0.14 * u);
    const power = (u: number) => 1 - (1 - afterglow) * ease.smooth(clamp01((u - dimStart) / 0.43));
    // Pull the whole tableau in together so the pot never lifts off its wheel.
    const zoom = (u: number) => k * (1 - ease.smooth(clamp01((u - 0.81) / 0.165)));
    const span = (radius: number) => (u: number) => zoom(u) * radius;
    const baseY = -1.35;
    const wheelH = 0.24;
    const clayBot = baseY + 0.22;
    const claySpanH = 1.51 * clayHeight;
    const lampZ = baseY + 2.65;
    const flat = fx.look.solid > 0;
    const meshSize = flat ? (u: number) => (zoom(u) < k * 0.22 ? 0 : zoom(u)) : zoom;

    // 1. Solid lathe pottery wheel head positioned at its original play origin.
    const wheelLathe = {
      kind: 'lathe' as const,
      segments: 20,
      profile: [
        [0, baseY],
        [wheelRadius * 0.88, baseY],
        [wheelRadius * 0.92, baseY + 0.045],
        [wheelRadius * 0.92, baseY + wheelH - 0.03],
        [wheelRadius * 0.88, baseY + wheelH],
        [0, baseY + wheelH],
      ] as const,
    };
    fx.mesh({
      name: 'wheel',
      geometry: wheelLathe,
      pos: [0, 0, 0],
      size: meshSize,
      rot: angle,
      variation: 0,
      rim: 0.36 + 0.08 * wheelRadius,
      emissive: 0.14,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      fallback: {
        shape: potteryWheel,
        spec: {
          name: 'wheel', pos: [0, (baseY + 0.12) * k], size: [span(wheelRadius), span(0.47)],
          color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { angle, power },
        },
      },
    });
    // Revolving rim index marks wrap around the front half of the wheel edge so rotation reads in both 3D and 2D.
    for (let i = 0; i < 3; i++) {
      const offset = (i / 3) * TAU;
      fx.shape(disc, {
        name: 'wheel',
        facing: 'upright',
        pos: (u): Vec3 => {
          const th = angle(u) + offset;
          const r = wheelRadius * 0.91 * zoom(u);
          return [Math.sin(th) * r, (baseY + wheelH * 0.44) * zoom(u), Math.cos(th) * r + 0.025 * zoom(u)];
        },
        size: [
          (u) => 0.28 * zoom(u) * Math.max(0, Math.cos(angle(u) + offset)),
          (u) => 0.15 * zoom(u) * (Math.cos(angle(u) + offset) > 0.05 ? 1 : 0),
        ],
        alpha: (u) => (flat ? 1 : 0.45 + 0.55 * power(u)),
        color: 'accent',
        color2: 'primary',
        glow: 0.08,
        p: { radius: 0.45, hole: -0.1, bloom: 0.1 },
      });
    }

    // 2. Solid thrown clay vessel with finger-groove ridges resting on the wheel head.
    const clayProfile: Vec2[] = [[0, clayBot]];
    const claySteps = 16;
    for (let i = 0; i <= claySteps; i++) {
      const h = i / claySteps;
      const smooth1 = ease.smooth(clamp01(h / 0.36));
      const smooth2 = ease.smooth(clamp01((h - 0.44) / 0.45));
      const rBase = 0.49 + 0.37 * smooth1 - (0.86 - neck) * smooth2;
      const groove = 0.018 * Math.sin(TAU * h * grooves);
      const lip = h > 0.92 ? 0.032 * Math.sin(((h - 0.92) / 0.08) * Math.PI) : 0;
      clayProfile.push([Math.max(0.08, rBase + groove + lip), clayBot + claySpanH * h]);
    }
    clayProfile.push([0, clayBot + claySpanH]);
    fx.mesh({
      name: 'clay',
      geometry: { kind: 'lathe', segments: 20, profile: clayProfile },
      pos: [0, 0, 0],
      size: meshSize,
      rot: angle,
      variation: 0,
      rim: 0.44 + 0.09 * clayHeight + 0.06 * neck,
      emissive: 0.12 + 0.008 * grooves,
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      fallback: {
        shape: potteryClay,
        spec: {
          name: 'clay', pos: [0, (clayBot + 0.5 * claySpanH) * k], size: [span(1.04), span(clayHeight)],
          color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
          p: { angle, power, grooves, neck },
        },
      },
    });

    // 3. Crossed volumetric light beam cones shining straight down from the shade onto the clay and wheel.
    const beamPos = (u: number): Vec3 => [0, (baseY + 1.15) * zoom(u), 0];
    const beamP = { power, spread: 1, aperture: (0.56 * shadeWidth) / beamWidth };
    const beamAlpha = (u: number) => (flat ? 1 : 0.72 * power(u));
    fx.shape(potteryBeam, {
      name: 'beam', facing: 'upright', pos: beamPos, size: [span(beamWidth), span(1.15)],
      alpha: beamAlpha, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.28, p: beamP,
    });
    fx.shape(potteryBeam, {
      name: 'beam', facing: [1, 0, 0], pos: beamPos, size: [span(beamWidth), span(1.15)],
      alpha: beamAlpha, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.24, p: beamP,
    });
    fx.light({
      name: 'beam', pos: [0, (baseY + 1.65) * k], color: 'accent', radius: 1.6 * beamWidth * k,
      intensity: (u) => power(u) * zoom(u),
    });

    // 4. Glowing bulb nested under the pendant shade lip, plus the turned hood anchored at z = 0 so everything shrinks together.
    const bulbZ = lampZ - 0.34;
    const bulbLathe = {
      kind: 'lathe' as const,
      segments: 14,
      profile: [
        [0, bulbZ - 0.16],
        [0.14, bulbZ - 0.12],
        [0.2, bulbZ - 0.02],
        [0.16, bulbZ + 0.08],
        [0, bulbZ + 0.12],
      ] as const,
    };
    fx.mesh({
      name: 'lamp',
      geometry: bulbLathe,
      pos: [0, 0, 0],
      size: meshSize,
      variation: 0,
      rim: 0.35,
      emissive: 0.85,
      color: 'core',
      color2: 'accent',
      color3: 'core',
      fallback: 'none',
    });
    const lampLathe = {
      kind: 'lathe' as const,
      segments: 20,
      profile: [
        [0, lampZ - 0.34],
        [shadeWidth * 0.88, lampZ - 0.34],
        [shadeWidth * 0.92, lampZ - 0.29],
        [shadeWidth * 0.56, lampZ + 0.04],
        [shadeWidth * 0.24, lampZ + 0.2],
        [shadeWidth * 0.22, lampZ + 0.36],
        [shadeWidth * 0.06, lampZ + 0.38],
        [shadeWidth * 0.06, lampZ + 0.72],
        [0, lampZ + 0.72],
      ] as const,
    };
    fx.mesh({
      name: 'lamp',
      geometry: lampLathe,
      pos: [0, 0, 0],
      size: meshSize,
      variation: 0,
      rim: 0.5,
      emissive: 0.2,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      fallback: {
        shape: potteryShade,
        spec: {
          name: 'lamp', pos: [0, lampZ * k], size: [span(shadeWidth), span(0.74)],
          color: 'accent', color2: 'secondary', color3: 'core', glow: 0, p: { power },
        },
      },
    });
    fx.sound('sweep', { volume: 0.18, pitch: 0.68 });
    fx.sound('pop', { at: dimStart * fx.duration, volume: 0.12, pitch: 0.72 });
  };
}

export default defineEffect({
  id: 'light.pottery-lamp',
  title: 'Dimming lamp over spinning clay',
  category: 'light', kind: 'lightcast', objects: ['lamp', 'wheel', 'clay'],
  use: 'Center on a pottery station as the pendant lamp dims and wet clay keeps turning on the wheel.',
  find: {
    en: ['dimming lamp over spinning clay', 'pottery wheel light', 'potter throwing a vase', 'fading studio lamp', 'rotating wet clay', 'ceramics workshop'],
    zh: ['旋转陶泥上方的吊灯渐暗', '陶轮灯光', '陶艺拉坯', '湿陶土反光', '陶艺工作室'],
  },
  events: ['level.complete'], timing: 'once', duration: 3.2,
  extent: 2.16, extentMax: 2.38, elemental: true,
  params: {
    turns: { default: 2.3, min: 0.65, max: 3.6, about: 'Number of revolutions of the wheel and wet clay before the scene closes.' },
    dimStart: { default: 0.21, min: 0.05, max: 0.36, about: 'Fraction of the scene spent at full light before dimming.' },
    afterglow: { default: 0.14, min: 0.04, max: 0.56, about: 'Fraction of the lamp power left on the clay after dimming.' },
    shadeWidth: { default: 0.85, min: 0.58, max: 1.15, about: 'Half-width of the pendant hood and its light opening.' },
    beamWidth: { default: 1.72, min: 1.3, max: 2.3, about: 'Half-width of the spread of light over the wheel.' },
    clayHeight: { default: 0.86, min: 0.56, max: 0.99, about: 'Half-height of the vessel above the wheel head.' },
    neck: { default: 0.49, min: 0.27, max: 0.75, about: 'Width of the opening relative to the belly of the pot.' },
    wheelRadius: { default: 1.56, min: 1.2, max: 2.05, about: 'Radius of the rotating wheel beneath the clay.' },
    grooves: { default: 6, min: 3, max: 10, about: 'Number of finger ridges running around the clay.' },
  },
  variants: {
    terracotta: {
      about: 'An amber work light dims late over a wide earthenware bowl.',
      colors: ['#e97748', '#71312b', '#ffbd53', '#fff2ce'],
      params: { clayHeight: 0.58, neck: 0.73, dimStart: 0.35, beamWidth: 2.1 },
    },
    porcelain: {
      about: 'A cool narrow spotlight lingers on a tall porcelain vase with a pinched neck.',
      colors: ['#bce8f3', '#25477a', '#7ecbff', '#f2faff'],
      params: { clayHeight: 0.99, neck: 0.29, beamWidth: 1.34, grooves: 3, afterglow: 0.49 },
    },
    closingTime: {
      about: 'A violet lamp fades early while the last turn of a small studio wheel winds down.',
      colors: ['#c884b1', '#522566', '#fc9c66', '#ffedc9'],
      speed: 0.76, params: { wheelRadius: 1.21, shadeWidth: 0.61, turns: 0.88, dimStart: 0.06, afterglow: 0.05 },
    },
    grindstone: {
      about: 'A tilted dark iron shade hangs over a bare grey grindstone wheel spinning fast without a pot.',
      colors: ['#9ea7b0', '#30353d', '#ffb057', '#fff3d4'],
      speed: 1.4,
      params: { wheelRadius: 2.02, shadeWidth: 1.12, beamWidth: 2.25, turns: 3.2, dimStart: 0.32, afterglow: 0.24 },
      parts: {
        clay: { off: true },
        wheel: { colors: ['#7d8790', '#3c434a', '#b9c3cb'], stretch: [1, 1.32], offset: [0, 0.06] },
        lamp: { rotation: 0.14, offset: [-0.12, 0.04] },
      },
    },
  },
  build: scene(1), reduced: scene(0.11),
});
