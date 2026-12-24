import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rcAmberLamp, rcHandsetBody, rcThumbStick } from '../../shapes/tech-remote-control-car-dust.ts';

type Params =
  | 'stickThrow'
  | 'glowWarmth'
  | 'throwAngle'
  | 'handsetScale'
  | 'lampSize'
  | 'antennaHeight'
  | 'signalArcs'
  | 'dustRate';

/** Shared builder for both full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const maxThrow = fx.p.stickThrow;
  const warmth = fx.p.glowWarmth;
  const angle = fx.p.throwAngle;
  const halfW = fx.p.handsetScale;
  const halfH = halfW * 0.96;
  const lampSc = fx.p.lampSize;
  const antLen = fx.p.antennaHeight;
  const arcW = fx.p.signalArcs;
  const dustRate = fx.p.dustRate;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);

  // Default 2 s rhythmic push-hold-spring-back curve when the game does not drive live handle.set('throw', v):
  //   0.00..0.28: thumb pushes chunky stick smoothly to full throw
  //   0.28..0.58: holds at full throw while amber lamp glows bright
  //   0.58..0.78: thumb lets go; stick springs back to centre with a gentle damped overshoot
  //   0.78..1.00: rests at centre with dim warm orange glow before the next push
  const defaultThrow = (u: number): number => {
    if (calm) return 0.55;
    if (u < 0.28) return ease.outCubic(u / 0.28);
    if (u < 0.58) return 1;
    if (u < 0.78) {
      const s = (u - 0.58) / 0.20;
      const spring = (1 - ease.outCubic(s)) - 0.14 * Math.sin(s * Math.PI * 2) * (1 - s);
      return clamp01(spring);
    }
    return 0.04;
  };
  const liveThrow = (u: number): number => clamp01(fx.input('throw', defaultThrow(u))) * maxThrow;
  const liveLamp = (u: number): number => {
    const th = liveThrow(u);
    return (0.28 + 0.76 * th) * warmth;
  };

  // Antenna tip coordinates in world units (aligned with rcHandsetBody uv * 1.24)
  const antTipX = (-0.32 / 1.24) * halfW;
  const antTipY = ((0.32 + 0.42 * antLen) / 1.24) * halfH;
  const lampWorldX = (-0.37 / 1.24) * halfW;
  const lampWorldY = (0.08 / 1.24) * halfH;

  // Release curves: radio arcs & motes stop first, stick springs back to centre, lamp dims down, handset closes cleanly
  const closeHandset = {
    size: keys([0, 1], [0.42, 1], [0.76, 0]),
    ...(flat ? {} : { alpha: keys([0, 1], [0.45, 1], [0.78, 0]) }),
  };
  const closeStick = {
    size: keys([0, 1], [0.42, 1], [0.74, 0]),
    p: {
      tx: keys([0, 1], [0.25, 0]),
      ty: keys([0, 1], [0.25, 0]),
    },
    ...(flat ? {} : { alpha: keys([0, 1], [0.45, 1], [0.74, 0]) }),
  };
  const closeLamp = {
    size: keys([0, 1], [0.38, 1], [0.72, 0]),
    p: {
      bright: keys([0, 1], [0.32, 0.28], [0.68, 0]),
    },
    ...(flat ? {} : { alpha: keys([0, 1], [0.42, 0.85], [0.72, 0]) }),
  };
  const closeArcs = {
    size: keys([0, 1], [0.30, 0]),
    alpha: keys([0, 1], [0.28, 1], [0.34, 0]),
  };
  const closeDust = {
    size: keys([0, 1], [0.32, 0]),
  };

  // ---- 1. Chunky retro plastic handset body, gimbal well, speaker grille & whip antenna
  fx.shape(rcHandsetBody, {
    name: 'handsetBody',
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    glow: flat ? 0 : 0.28,
    close: closeHandset,
    p: {
      antenna: antLen,
      spill: liveLamp,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Chunky ribbed thumb stick & shaft displacing smoothly inside the gimbal well
  const maxDisp = 0.225;
  fx.shape(rcThumbStick, {
    name: 'thumbStick',
    size: [halfW, halfH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.38,
    close: closeStick,
    p: {
      tx: (u) => dirX * liveThrow(u) * maxDisp,
      ty: (u) => dirY * liveThrow(u) * maxDisp,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Recessed amber glass indicator lamp brightening in step with the stick throw
  fx.shape(rcAmberLamp, {
    name: 'amberLamp',
    size: [halfW, halfH],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.88,
    close: closeLamp,
    p: {
      bright: liveLamp,
      scale: lampSc,
      solid: flat ? 1 : 0,
    },
  });
  fx.light({
    name: 'amberLamp',
    pos: [lampWorldX, lampWorldY],
    color: 'primary',
    intensity: (u) => liveLamp(u) * 0.9 * k,
    radius: halfW * 1.5,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  // ---- 4. Curved radio transmission arcs pulsing outward from the whip antenna tip
  if (arcW > 0) {
    const waveRadii = [0.16, 0.34] as const;
    for (const [idx, baseR] of waveRadii.entries()) {
      fx.ribbon({
        name: 'radioWaves',
        at: idx * 0.22,
        dur: 1,
        segments: 14,
        path: (s, u) => {
          const expand = calm ? 0.5 : ease.outCubic(u);
          const rad = (baseR * 0.55 + expand * 0.34) * halfW * (0.75 + 0.25 * arcW);
          const a = (s - 0.5) * 1.42 + Math.PI * 0.5;
          return [antTipX + Math.cos(a) * rad, antTipY + Math.sin(a) * rad];
        },
        head: 1,
        tail: 0,
        width: (u) => {
          const pulseEnv = calm ? 0.82 : fade(0.16, 0.32)(u);
          const throwBoost = 0.52 + 0.72 * Math.min(1.2, liveThrow(u * 0.5));
          return 0.125 * arcW * pulseEnv * throwBoost * k;
        },
        taper: (s) => Math.sin(s * Math.PI),
        color: idx === 0 ? ['accent', 'primary', 'core'] : ['primary', 'accent', 'secondary'],
        alpha: flat ? keys([0, 1], [0.78, 1], [0.96, 0]) : fade(0.15, 0.35),
        glow: flat ? 0 : 0.78,
        close: closeArcs,
      });
    }
  }

  // ---- 5. Warm lamplight dust motes and tiny RF spark specks with real downward gravity
  if (dustRate > 0) {
    const rateScale = calm ? 0.45 : 1;
    // Warm dust motes catching the amber lamp light and drifting gently downward under gravity (life 0.5 s divides 2 s)
    fx.sprites({
      name: 'staticMotes',
      sprite: 'mote',
      rate: dustRate * 0.6 * rateScale * fx.intensity,
      life: 0.5,
      from: { shape: 'disc', r: halfW * 0.65, at: [lampWorldX, lampWorldY + 0.1 * halfH] },
      dir: Math.PI / 2,
      spread: 2.8,
      speed: [0.35, 0.95],
      drag: 2.2,
      gravity: 3.4,
      size: pixel ? [0.052, 0.075] : flat ? [0.042, 0.064] : [0.05, 0.08],
      sizeOver: fade(0.18, 0.38),
      alpha: flat ? 1 : 0.85,
      alphaOver: fade(0.15, 0.42),
      color: ['accent', 'core'],
      glow: flat ? 0 : 0.8,
      close: closeDust,
    });
    // Crisp tiny RF spark flecks shedding off the whip antenna tip
    fx.sprites({
      name: 'staticMotes',
      sprite: 'spark',
      rate: dustRate * 0.4 * rateScale * fx.intensity,
      life: [0.25, 0.5],
      from: { shape: 'ring', r: 0.09 * halfW, at: [antTipX, antTipY] },
      dir: Math.PI / 2,
      spread: 2.2,
      speed: [0.75, 1.6],
      drag: 3.2,
      gravity: 4.6,
      size: pixel ? [0.048, 0.068] : flat ? [0.04, 0.058] : [0.042, 0.065],
      aspect: flat ? [1.4, 2.0] : [2.2, 3.2],
      rot: 'velocity',
      sizeOver: ramp(0.85, 0.15, ease.out),
      alpha: flat ? 1 : 0.88,
      alphaOver: fade(0.1, 0.45),
      color: ['core', 'primary'],
      glow: flat ? 0 : 0.9,
      close: closeDust,
    });
  }

  // ---- Audio
  fx.sound('charge', { loop: true, volume: Math.min(0.85, 0.28 + 0.22 * maxThrow + 0.12 * arcW) });
  fx.sound('pop', { when: 'stop', volume: 0.52, pitch: 1.08 });
}

export default defineEffect({
  id: 'tech.remote-control-car-dust',
  title: 'Remote control handset glow',
  category: 'tech',
  kind: 'glow',
  objects: ['handsetBody', 'thumbStick'],
  source: 'remote-control-car-dust/brown-plastic-handset-thumb-glow',
  use: 'A chunky retro radio-control handset responds as a thumb pushes the stick: its warm amber indicator lamp brightens in step with the throw and eases back down when released.',
  find: {
    en: ['remote control', 'rc handset', 'thumb stick', 'joystick glow', 'amber lamp', 'radio transmitter', 'toy car controller', 'retro handset'],
    zh: ['遥控器', '摇杆', '指示灯', '复古手柄', '无线发射器', '遥控车手柄'],
  },
  events: ['charge.gather', 'ui.target'],
  elemental: true,
  timing: 'reactive',
  duration: 2,
  attack: 0.18,
  release: 0.52,
  extent: 1.85,
  extentMax: 2.95,
  params: {
    stickThrow: {
      default: 0.85,
      min: 0.25,
      max: 1.35,
      about: 'How far the thumb pushes the chunky control stick from centre; can also be driven live via handle.set("throw", n).',
    },
    glowWarmth: {
      default: 1,
      min: 0.3,
      max: 1.85,
      about: 'Brightness and warm spill strength of the amber handset lamp brightening in step with the stick throw.',
    },
    throwAngle: {
      default: 0.55,
      min: -3.14,
      max: 3.14,
      about: 'Direction in radians that the thumb pushes the control stick along (0 pushes right, positive tilts up).',
    },
    handsetScale: {
      default: 1.5,
      min: 0.92,
      max: 1.98,
      about: 'Half-width of the moulded plastic radio-control handset, in units.',
    },
    lampSize: {
      default: 1,
      min: 0.55,
      max: 1.65,
      about: 'Size of the recessed glass indicator lamp dome and its warm glow bezel.',
    },
    antennaHeight: {
      default: 1,
      min: 0.4,
      max: 1.6,
      about: 'Length of the telescopic whip antenna rising from the top of the handset.',
    },
    signalArcs: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Thickness and reach of the curved radio transmission arcs pulsing from the antenna tip; 0 for none.',
    },
    dustRate: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Warm lamplight dust motes and tiny RF spark specks drifting around the handset per second; 0 for none.',
    },
  },
  variants: {
    retroAmber: {
      about: 'Classic warm brown-plastic retro handset with a glowing amber-orange lamp, smooth throw and cozy dust motes.',
      colors: ['#ff9d2e', '#6e452c', '#ffd966'],
      params: { stickThrow: 0.95, glowWarmth: 1.35, lampSize: 1.2, dustRate: 20 },
    },
    fullThrottle: {
      about: 'Hard full-throw crimson-amber push throwing bright radio signal arcs and dense warm sparks from a tall whip.',
      colors: ['#ff5e2b', '#4d3028', '#ffe45e'],
      params: { stickThrow: 1.35, glowWarmth: 1.75, antennaHeight: 1.5, signalArcs: 1.7, dustRate: 34 },
      glow: 1.35,
    },
    coolTelemetry: {
      about: 'Modern slate-and-cyan RC transmitter pushing left with crisp turquoise signal arcs and cool indicator glare.',
      colors: ['#36e2ff', '#314459', '#9ef7ff'],
      params: { throwAngle: 2.35, stickThrow: 0.9, signalArcs: 1.4, lampSize: 1.15, dustRate: 14 },
    },
    pocketMini: {
      about: 'A compact handheld controller with a short stubby antenna, gentle stick push and no signal arcs.',
      colors: ['#ffbe47', '#5c4b3c', '#ff9452'],
      params: { handsetScale: 0.95, antennaHeight: 0.45, stickThrow: 0.55, signalArcs: 0, dustRate: 8 },
      volume: 0.6,
    },
    idleStandby: {
      about: 'A quiet resting handset with a tiny stick nudge, dim low-battery lamp glow and no radio arcs or dust.',
      colors: ['#ff7a29', '#4a3a33', '#ffc278'],
      params: { stickThrow: 0.3, glowWarmth: 0.4, signalArcs: 0, dustRate: 0, lampSize: 0.85 },
      volume: 0.35,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
