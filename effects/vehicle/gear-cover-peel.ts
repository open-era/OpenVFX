import { defineEffect, ease } from '../../core/index.ts';
import { airframe, gearDoor, noseGear } from '../../shapes/gear-cover-peel.ts';

const phase = (u: number, a: number, b: number) => ease.smooth(Math.max(0, Math.min(1, (u-a)/(b-a))));

export default defineEffect({
  id: 'vehicle.gear-cover-peel',
  title: 'Landing gear covers peeling off',
  category: 'vehicle',
  use: 'Play at the nose wheel bay on approach as its covers peel apart and the landing gear locks down.',
  find: {
    en: ['landing gear covers peeling off', 'undercarriage fairings peeling away', 'aircraft gear doors opening', 'nose wheel deployment', 'wheel well panels separating'],
    zh: ['起落架舱盖剥离', '起落架舱门打开', '飞机放下起落架', '前轮整流罩脱落'],
  },
  events: ['land'], timing: 'once', duration: 1.65,
  extent: 2.18, extentMax: 2.58,
  kind: 'peel', objects: ['aircraft', 'landingGear'],
  params: {
    opening: { default: 0.37, min: 0.25, max: 0.49, about: 'Share of the play spent peeling the two covers back.' },
    angle: { default: 0.88, min: 0.51, max: 1.13, about: 'Outward swing of each cover in radians before release.' },
    curl: { default: 0.28, min: 0.06, max: 0.45, about: 'How deeply the panels bow between their ends.' },
    spread: { default: 0.72, min: 0.35, max: 1.02, about: 'Distance the released panels slide away from their mounts.' },
    bolts: { default: 5, min: 2, max: 8, about: 'Number of fasteners along each outer edge.' },
    travel: { default: 0.67, min: 0.38, max: 0.78, about: 'Length of the exposed hydraulic piston.' },
    tire: { default: 1, min: 0.78, max: 1.16, about: 'Size of the twin tires relative to the axle.' },
    span: { default: 1, min: 0.75, max: 1.16, about: 'Wing span relative to the nose and its wheel bay.' },
  },
  variants: {
    transport: { about: 'A broad, slow cargo plane lowers a heavy pair of tires.', speed: 0.78, colors: ['#bccfdf', '#344967', '#ffa03d', '#f7fcff'], params: { span: 1.16, opening: 0.48, tire: 1.16, bolts: 8 } },
    emergency: { about: 'Red striped panels kick wide and clear the strut in a hurry.', speed: 1.27, colors: ['#ffe8bf', '#522c42', '#ff473b'], params: { angle: 1.1, opening: 0.25, curl: 0.43, spread: 1 } },
    bayOnly: { about: 'A compact wheel assembly unfolds without the surrounding aircraft.', parts: { aircraft: { off: true } }, params: { angle: 0.61, travel: 0.46, spread: 0.4 } },
  },
  build(fx) {
    const { opening, angle, curl, spread, bolts, travel, tire, span } = fx.p as Record<'opening' | 'angle' | 'curl' | 'spread' | 'bolts' | 'travel' | 'tire' | 'span', number>;
    const calm = fx.reduced;
    const lag = fx.rand.range(-0.038, 0.038);
    const lock = opening + 0.215;
    const scale = (u: number) => Math.sqrt(fx.intensity) * (1 - phase(u, 0.77, 0.975));
    const deploy = (u: number) => phase(u, 0.12 + opening * 0.35, lock);
    // Stack tight upright slices back-to-front so the airframe, landing gear and peeling doors read as solid 3D parts.
    for (const dz of [-0.40, -0.32, -0.24, -0.16, -0.08, 0]) {
      fx.shape(airframe, {
        name: 'aircraft', facing: 'upright',
        size: [u => 2.1*span*scale(u), u => 0.84*scale(u)],
        pos: u => [0, 0.82*scale(u), dz*scale(u)],
        color: dz < 0 ? 'secondary' : 'primary', color2: 'secondary', color3: dz < 0 ? 'secondary' : 'accent', glow: 0,
        p: { span },
      });
    }
    const gearTravel = (u: number) => travel * deploy(u) * (calm ? 0.82 : 1 + 0.05*(1-phase(u, lock, lock+0.08)));
    for (const dz of [-0.22, -0.14, -0.06, 0.02, 0.08]) {
      fx.shape(noseGear, {
        name: 'landingGear', facing: 'upright',
        size: [u => 0.78*scale(u), u => 1.35*scale(u)],
        pos: u => [0, -0.25*scale(u), dz*scale(u)],
        color: dz < 0.02 ? 'secondary' : 'core', color2: 'secondary', color3: dz < 0.02 ? 'secondary' : 'accent', glow: 0,
        p: { tire, travel: gearTravel },
      });
    }
    // The upper end stays on its hinge until the leading edge has cleared the tire.
    for (const side of [-1, 1]) {
      const start = 0.095 + side * lag;
      const open = (u: number) => phase(u, start, start + opening);
      const loose = (u: number) => phase(u, start + opening*0.64, start + opening + 0.22);
      const tilt = (u: number) => angle * open(u) * (calm ? 0.64 : 1) + (calm ? 0 : 0.45*loose(u));
      const size = (u: number) => scale(u)*(1-phase(u, start + opening + 0.015, start + opening + 0.237));
      for (const dz of [0.14, 0.20]) {
        fx.shape(gearDoor, {
          name: side < 0 ? 'leftCover' : 'rightCover', facing: 'upright',
          pos: u => [side * (0.303 + 0.661*Math.sin(tilt(u)) + spread*loose(u)*(calm ? 0.4 : 1))*scale(u),
            (0.54 - 0.661*Math.cos(tilt(u)) - 0.54*loose(u))*scale(u),
            (dz + 0.26*open(u) + 0.24*loose(u))*scale(u)],
          size: [u => 0.56*size(u), u => 0.755*size(u)], rot: u => side*tilt(u),
          color: dz < 0.20 ? 'secondary' : 'primary', color2: 'secondary', color3: dz < 0.20 ? 'secondary' : 'accent', glow: 0,
          p: { side, turn: open, bolts: Math.round(bolts), bend: u => curl*Math.sin(Math.PI*open(u)) },
        });
      }
    }
    fx.sound('hit', { at: 0.095*fx.duration, volume: 0.3, pitch: 1.48 });
    fx.sound('hit', { at: lock*fx.duration, volume: 0.46, pitch: 0.72 });
    fx.signal('gearDown', lock*fx.duration);
  },
});
