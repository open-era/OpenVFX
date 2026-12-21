import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { wickTongue } from '../../shapes/wick-tongue.ts';

export default defineEffect({
  id: 'fire.wick-flame-shrinks-blue', title: 'Wick flame shrinks and turns blue', category: 'fire',
  use: 'Play at the base of a candle wick when its last fuel burns away and the flame dwindles to a blue point.',
  find: {
    en: ['wick flame shrinks turns blue', 'candle flame dies down to blue', 'lamp running out of fuel', 'last flicker of a candle'],
    zh: ['灯芯火苗缩小变蓝', '烛火渐弱转蓝', '灯油耗尽', '蜡烛最后一闪'],
  },
  events: ['hit.heavy'], kind: 'flame', objects: ['wick'], timing: 'once', duration: 2.2,
  center: [0, 0.93], extent: 1.18, extentMax: 1.78,
  params: {
    height: { default: 0.96, min: 0.73, max: 1.2, about: 'Height scale of the initial golden tongue.' },
    breadth: { default: 0.72, min: 0.5, max: 0.9, about: 'Breadth of the flame near the wick.' },
    shrink: { default: 0.34, min: 0.22, max: 0.51, about: 'Fraction of the original height left burning blue.' },
    turn: { default: 0.51, min: 0.34, max: 0.66, about: 'Fraction of the burn when blue overtakes the warm tip.' },
    curl: { default: 0.82, min: 0.16, max: 1.24, about: 'Sideways bend of the tongue as the fuel runs low.' },
    flutter: { default: 1.55, min: 0.55, max: 2.6, about: 'Flickers per second before the flame settles.' },
    wickLength: { default: 0.24, min: 0.14, max: 0.35, about: 'Length of the exposed wick below the flame.' },
  },
  variants: {
    draught: { about: 'A tall flame twists away quickly, leaving a tiny blue bead.', speed: 1.3,
      params: { height: 1.18, curl: 1.22, turn: 0.36, flutter: 2.45, shrink: 0.23 } },
    nightLight: { about: 'A squat night light holds a wide blue flame over a short wick.',
      params: { height: 0.74, breadth: 0.88, shrink: 0.49, curl: 0.19, wickLength: 0.15 }, speed: 0.8 },
    spirit: { about: 'A violet taper contracts slowly to a cool green point.',
      params: { breadth: 0.53, turn: 0.63, flutter: 0.75 }, colors: ['#a34bff', '#6021bb', '#32f8b5', '#ebfffd'] },
  },
  build(fx) {
    const { height, breadth, shrink, turn, curl, flutter, wickLength } = fx.p as Record<
      'height' | 'breadth' | 'shrink' | 'turn' | 'curl' | 'flutter' | 'wickLength', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const calm = fx.reduced ? 0.2 : 1;
    const flat = fx.look.solid > 0;
    const ramp = (u: number, start: number, span: number) => ease.smooth(clamp01((u - start) / span));
    const sink = (u: number) => ramp(u, turn - 0.33, 0.44);
    const turnBlue = (u: number) => ramp(u, turn - 0.2, 0.21);
    const phaseAt = (u: number) => phase + 2.2 * Math.PI * 2 * flutter * u * (fx.reduced ? 0.36 : 1);
    const flame = (u: number) => k * (1 - ramp(u, 0.79, 0.14));
    const foot = (u: number) => wickLength * k * (1 - ramp(u, 0.86, 0.115));
    const wave = (u: number) => Math.sin(phaseAt(u)) + 0.46 * Math.sin(phaseAt(u) * 2.3);
    const warm = (u: number) => (1 - (1 - shrink) * sink(u)) * (1 - ramp(u, turn - 0.055, 0.145));
    const hotH = (u: number) => flame(u) * height * warm(u) * (1 + 0.045 * calm * wave(u));
    const hotW = (u: number) => flame(u) * breadth * Math.sqrt(warm(u));
    const coldH = (u: number) => flame(u) * height * shrink * (0.32 + 0.68 * turnBlue(u)) * (1 + 0.03 * calm * wave(u));
    const coldW = (u: number) => flame(u) * breadth * Math.sqrt(shrink) * (0.39 + 0.61 * turnBlue(u));
    const tinted = fx.recoloured('mantle');
    fx.volume({
      name: 'mantle', material: 'fire', fallback: wickTongue, size: [hotW, hotH],
      pos: u => [0.065 * curl * calm * wave(u) * hotH(u), foot(u) * 0.8 + 0.73 * hotH(u)],
      color: 'core', color2: tinted ? 'primary' : 'gold', color3: tinted ? 'secondary' : 'bad', glow: 0.34,
      density: 1.4, thickness: 0.78, turbulence: 0.38 * calm * curl, flow: 0.44 * flutter,
      p: { phase: phaseAt, curl: curl * calm, hollow: 0.19 },
    });
    const heartTint = fx.recoloured('heart');
    fx.volume({
      name: 'heart', material: 'fire', fallback: wickTongue,
      size: [u => 0.56 * hotW(u), u => 0.64 * hotH(u)],
      pos: u => [0.105 * hotW(u) * Math.sin(phaseAt(u) * 0.6), foot(u) * 0.78 + 0.47 * hotH(u)],
      color: 'core', color2: heartTint ? 'accent' : 'gold', color3: heartTint ? 'primary' : 'gold',
      glow: 0.18, thickness: 1.35, density: 1.1, turbulence: 0.3 * calm, flow: 0.35 * flutter,
      p: { phase: u => phaseAt(u) - 0.7, curl: curl * calm * 0.7, hollow: 0.14 },
    });
    const cool = flat && !fx.recoloured('pilot');
    fx.volume({
      name: 'pilot', material: 'fire', fallback: wickTongue, size: [coldW, coldH],
      pos: u => [0, foot(u) * 0.77 + 0.72 * coldH(u)],
      color: cool ? 'accent' : 'core', color2: cool || fx.recoloured('pilot') ? 'accent' : 'primary',
      color3: cool ? 'accent' : 'secondary', glow: 0.42, thickness: 0.92, density: 1.75,
      turbulence: 0.23 * calm, flow: 0.2 * flutter,
      p: { phase: u => phaseAt(u) + 1.4, curl: curl * calm * 0.48, hollow: 0.13, chroma: cool ? 3.6 : 1 },
    });
    fx.mesh({ name: 'wick', geometry: 'column', size: foot, color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.24, emissive: 0.06, fallback: { shape: disc, spec: {
        size: [u => foot(u) * 0.22, u => foot(u) * 0.6], pos: u => [0, foot(u) * 0.5],
        color: 'secondary', color2: 'primary', p: { radius: 0.85, hole: -0.1, bloom: 0 },
      } },
    });
    fx.sound('hit', { at: turn * 2.2, volume: 0.09, pitch: 1.75 });
  },
});
