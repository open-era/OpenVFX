import { defineEffect } from '../../core/index.ts';
import { chorusStep } from '../../shapes/marching-dancers.ts';

const duration = 4.8;

function easeInOut(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t*t*(3-2*t);
}

function parade(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { count, size, travel, spacing, kicks, lift, sweep, flare, sash } = fx.p as Record<
      'count' | 'size' | 'travel' | 'spacing' | 'kicks' | 'lift' | 'sweep' | 'flare' | 'sash', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const height = size*k;
    const half = 1.42*height;
    const lane = k*travel;
    const gap = spacing*height;
    const width = lane + 0.76*height;
    const start = fx.rand.range(-0.58,0.58);
    const span = (n-1)*gap;
    const beats = Math.round(kicks);
    const pathLength = 2*lane + span;
    const stride = Math.min(0.46, pathLength/(height*beats*4));
    const phase = (u: number) => start + Math.PI*beats*(calm ? 0.24 : 1)*u;
    const bounce = (u: number) => (calm ? 0.022 : 0.098)*Math.sin(phase(u))**2;
    const floor = -0.75*half;
    // A chorus line stands in echelon: each dancer is a vertical cutout fixed in the scene at her own depth,
    // with her floor bar in front of it and her streamers trailing back in the same planes.
    const step = gap*0.62;
    // Stagger arrivals by distance, not beat: the whole line hits the same pose together.
    for (let i=0; i<n; i++) {
      const z = (i-(n-1)*0.5)*step;
      const x = (u: number) => calm
        ? ((n-1)*0.5-i)*Math.min(gap,1.52*lane/(n-1)) + (u-0.5)*0.36*lane
        : pathLength*u - lane - gap*i;
      const show = (u: number) => calm
        ? easeInOut(u/0.16)*easeInOut((0.975-u)/0.16)
        : easeInOut((lane-Math.abs(x(u)))/(height*0.65))*easeInOut((0.98-u)/0.064);
      const scale = (u: number) => height*show(u);
      const alpha = (u: number) => fx.look.solid > 0 ? (show(u)>0 ? 1 : 0) : show(u);
      const center = (u: number) => Math.max(-lane, Math.min(lane, x(u)));
      fx.ribbon({
        name: 'footlights', dur: duration, alpha, color: ['secondary','accent','primary'], glow: 0.22,
        path: (s,u) => [center(u)+(s-0.5)*scale(u)*1.16, floor-scale(u)*0.05,
          z+scale(u)*(0.13+0.05*Math.sin(Math.PI*s))],
        width: u => scale(u)*(0.12-bounce(u)*0.52), taper: s => Math.sin(Math.PI*s)**0.6,
      });
      fx.ribbon({
        name: 'sashes', dur: duration, alpha, color: ['accent','secondary','primary'], glow: 0.1,
        path: (s,u) => {
          const wave = Math.sin(phase(u)-4.8*(1-s));
          return [center(u)-scale(u)*sash*(1-s),
            floor+scale(u)*(1.05+bounce(u)+(1-s)*(0.29+wave*(calm ? 0.035 : 0.105))),
            z+scale(u)*(0.04-(1-s)*(0.20+wave*(calm ? 0.04 : 0.10)))];
        },
        width: u => 0.15*scale(u), taper: s => 0.24+0.76*Math.sin(Math.PI*s),
      });
      fx.shape(chorusStep, {
        name: 'dancers', dur: duration, size: [width,half], alpha: u => show(u)>0 ? 1 : 0,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.02,
        pos: [0, 0, z], facing: 'upright',
        p: { x: u => center(u)/half, height: u => scale(u)/half, phase,
          lift: lift*(calm ? 0.43 : 1), arms: sweep*(calm ? 0.66 : 1), hem: flare,
          stride: stride*(calm ? 0.54 : 1), bounce },
      });
    }
    for (let beat=1; beat<beats; beat++) {
      fx.sound('hit', { at: duration*(beat-start/Math.PI)/beats, volume: beat%2 ? 0.16 : 0.24, pitch: beat%2 ? 1.46 : 1.12 });
    }
  };
}

export default defineEffect({
  id: 'ambient.marching-dancers', title: 'Marching dancers', category: 'ambient',
  use: 'Place across the centre of a scene for a line of matching plumed dancers marching through in synchronized high kicks.',
  find: {
    en: ['matching dancers marching through scenes', 'high kicking chorus line', 'majorettes on parade', 'synchronized dancers crossing the stage', 'marching dance troupe'],
    zh: ['穿着相同服装的舞者列队走过场景', '高踢腿群舞', '游行舞队', '舞者齐步穿过舞台'],
  },
  events: ['victory', 'level.complete'], timing: 'once', duration, extent: 3.9, extentMax: 5,
  kind: 'figure', objects: ['dancers','sashes'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of performers in the procession.' },
    size: { default: 1.02, min: 0.8, max: 1.24, about: 'Scale of the dancers and their costumes.' },
    travel: { default: 3.12, min: 2.5, max: 4, about: 'Half the distance across the stage.' },
    spacing: { default: 1.43, min: 1.24, max: 1.8, about: 'Distance between dancers in costume units.' },
    kicks: { default: 10, min: 7, max: 14, about: 'Number of alternating kicks during the crossing.' },
    lift: { default: 0.69, min: 0.32, max: 0.92, about: 'Height of the raised boot in each step.' },
    sweep: { default: 1.12, min: 0.64, max: 1.45, about: 'Reach of the alternating gloved arm salutes.' },
    flare: { default: 0.36, min: 0.23, max: 0.48, about: 'Flare of the pleated tunic at its hem.' },
    sash: { default: 0.86, min: 0.54, max: 1.12, about: 'Length of the streamers trailing from each belt.' },
  },
  variants: {
    trio: { about: 'Three tall dancers take long, measured steps.', params: { count: 3, size: 1.24, spacing: 1.58, kicks: 7 } },
    quickstep: { about: 'A tight file of six small dancers crosses at double time.', speed: 1.3, params: { count: 6, size: 0.82, kicks: 14, spacing: 1.26, lift: 0.44 } },
    highKicks: { about: 'Raised hands and high boots frame a broad fan of fabric.', params: { lift: 0.91, sweep: 1.44, flare: 0.47, sash: 1.1 }, colors: ['#ed356a','#762fa0','#ffcd53'] },
  },
  build: parade(false), reduced: parade(true),
});
