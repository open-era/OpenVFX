import { defineEffect, ease } from '../../core/index.ts';
import { candleNight, vigilFlame, winterBerry, winterLeaf, winterWax } from '../../shapes/holly-candle-blackout.ts';

type Control = 'darkness' | 'fallTime' | 'radius' | 'flame' | 'flicker' | 'sprig' | 'pairs' | 'berry';

// The drawn sprig was centred on its origin; lifting the arrangement by the candle's lower edge grounds the wax,
// the berries and the holly on the floor at height 0 (in the three.js floor view), while the 2D art keeps reading.
const LIFT = 0.817;
const CANDLE_R = 0.4335;

// Solid turned candle in design units: pillar, lip, melt pool, wick tip, standing on height 0.
const WAX_SOLID = { kind: 'lathe', segments: 14, profile: [
  [0, 0], [CANDLE_R, 0], [CANDLE_R, 1.10], [0.447, 1.15], [0.452, 1.19], [0.436, 1.207],
  [0.16, 1.22], [0.05, 1.238], [0.025, 1.26], [0.024, 1.33], [0, 1.345],
] } as const;

// Solid berry: a lathe-turned sphere of radius 1 resting on height 0, two units tall.
const BERRY_SOLID = { kind: 'lathe', segments: 9, profile: [
  [0, 0], [0.5, 0.134], [0.866, 0.5], [1, 1], [0.866, 1.5], [0.5, 1.866], [0, 2],
] } as const;

export default defineEffect({
  id: 'light.holly-candle-blackout',
  title: 'Blackout leaves holly in candlelight',
  category: 'light',
  use: 'Place at the centre of a holiday scene when the lights go out and a candle keeps its holly sprig lit.',
  find: {
    en: ['blackout leaves holly in candlelight', 'holiday power outage', 'holly berries by candlelight', 'Christmas candle in the dark', 'lights out candle glow'],
    zh: ['停电后烛光照亮冬青', '圣诞烛光', '冬青红果', '熄灯后蜡烛微光'],
  },
  events: ['scene.change'],
  timing: 'once', duration: 3.2, extent: 1.78, extentMax: 2.15,
  center: [0, 0.96],
  kind: 'glow', objects: ['wax', 'holly', 'berries'],
  params: {
    darkness: { default: 0.98, min: 0.58, max: 1, about: 'How much room light is lost in the blackout.' },
    fallTime: { default: 0.46, min: 0.18, max: 0.91, about: 'Seconds for the room to darken after the switch clicks.' },
    radius: { default: 1.32, min: 0.76, max: 1.85, about: 'Reach of the light around the flame.' },
    flame: { default: 0.41, min: 0.27, max: 0.56, about: 'Half-height of the burning flame.' },
    flicker: { default: 0.57, min: 0.1, max: 1, about: 'Strength of the flutter in the tip and the reflected light.' },
    sprig: { default: 1.29, min: 0.97, max: 1.6, about: 'Length of the longest holly leaves.' },
    pairs: { default: 3, min: 2, max: 4, about: 'Pairs of leaves fanning out around the candle.' },
    berry: { default: 0.19, min: 0.13, max: 0.24, about: 'Radius of the three berries gathered at the base.' },
  },
  variants: {
    christmas: { about: 'A tall honey flame lights scarlet berries and a thick spray of green holly.',
      params: { pairs: 4, sprig: 1.5, berry: 0.23, flame: 0.53 }, colors: ['#ffb33b', '#944124', '#ffdf96', '#fff6d3'],
      parts: { holly: { colors: ['#32aa66', '#0b473c', '#ffe584'] }, berries: { colors: ['#ff303d', '#7c0e34', '#fff4bd'] } } },
    vigil: { about: 'A patient fade leaves a small, nearly still flame between sparse leaves.',
      speed: 0.74, params: { pairs: 2, flame: 0.29, radius: 0.87, flicker: 0.13, fallTime: 0.85, sprig: 1.03 } },
    frost: { about: 'A sudden cut to icy blue with a fluttering silver flame and wide light pool.',
      params: { radius: 1.82, fallTime: 0.2, flicker: 0.96, berry: 0.14 }, colors: ['#95eaff', '#38538c', '#c0adff', '#f2ffff'] },
  },
  build(fx) {
    const { darkness, fallTime, radius, flame, flicker, sprig, pairs, berry } = fx.p as Record<Control, number>;
    const phase = fx.rand.angle();
    const sway = fx.reduced ? 0.05 : flicker;
    const flutter = (u: number) => sway*(0.63*Math.sin(34*u+phase)+0.37*Math.sin(59*u-2*phase));
    const smooth = (v: number) => ease.smooth(Math.max(0, Math.min(v, 1)));
    const room = (u: number) => smooth((u*fx.duration-0.26)/fallTime)*smooth((0.96-u)/0.22);
    const heat = (u: number) => 0.91+0.18*flutter(u)+0.12*room(u);
    // Fold the whole arrangement together on exit so the wick and berries never float free.
    const scale = (u: number) => smooth(u/0.095)*smooth((0.98-u)/0.18);
    const dim = (u: number) => darkness*room(u);
    const strength = Math.sqrt(fx.intensity);
    fx.post(candleNight, { name: 'blackout', anchored: true, color: fx.recoloured('blackout') ? 'accent' : 'gold', color2: 'secondary', color3: 'primary',
      alpha: dim, p: { radius: radius*strength, heat, tinted: fx.recoloured('blackout') ? 1 : 0 } });

    // ---- holly leaves: the original drawn blades stood upright in space at fanned yaws and different depths around
    // the candle base, resting their lowest prickles just above the floor. They are drawn before the candle so its
    // solid body hides the rooted ends rather than having leaf corners cut across the wax.
    const count = Math.round(pairs);
    for (const side of [-1,1]) {
      for (let i=0; i<count; i++) {
        const t = i/(count-1);
        const angle = 0.73 - 1.1*t + fx.rand.range(-0.055,0.055);
        const len = sprig*(1-0.25*Math.abs(2*t-1))*fx.rand.range(0.95,1.04);
        const bend = fx.rand.range(-0.11,0.12);
        // Fan each side around the base without ever lying edge-on behind the candle at a 45 degree view.
        const yaw = side === 1 ? -0.22 + 0.42 * t : 0.05 + 0.50 * t;
        const theta = side === 1 ? yaw : Math.PI - yaw;
        const elev = Math.max(0.12, angle);
        const halfLen = 0.5076 * len;
        const halfWid = 0.5 * halfLen;
        const radial = 0.22 + halfLen * Math.cos(elev);
        const cx = radial * Math.cos(theta);
        const cz = radial * Math.sin(theta);
        const height = halfLen * Math.sin(elev) + halfWid * Math.cos(elev) + 0.01;
        const rot2 = Math.atan2(Math.sin(elev), Math.cos(theta) * Math.cos(elev));
        const leafColor = fx.recoloured('holly') ? 'primary' : 'good';
        const leafColor3 = fx.recoloured('holly') ? 'accent' : 'gold';
        fx.shape(winterLeaf, {
          name: 'holly', color: leafColor, color2: 'secondary', color3: leafColor3,
          pos: (): [number, number, number] => [cx, height, cz], facing: 'upright', rot: rot2,
          size: [u => len * 0.54 * scale(u), u => len * (0.39 - 0.037 * count) * scale(u)],
          p: { heat, flip: side, bend },
        });
      }
    }

    // ---- the solid wax candle standing on the floor (its original drawing is the 2D fallback)
    fx.mesh({
      name: 'wax', geometry: WAX_SOLID, pos: [0, 0, 0], size: u => scale(u), variation: 0,
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.14,
      fallback: { shape: winterWax, spec: {
        name: 'wax', color: 'accent', color2: 'secondary', color3: 'core',
        pos: (u: number): [number, number] => [0, (-0.1 + LIFT) * scale(u)],
        size: [u => 0.51 * scale(u), u => 0.81 * scale(u)], p: { heat },
      } },
    });

    // ---- three glossy berries: solid spheres resting on the floor in a tight cluster in front of the candle base.
    const berryZ = Math.sqrt(CANDLE_R * CANDLE_R + 2 * CANDLE_R * berry);
    const spots: readonly (readonly [number, number])[] = [
      [-berry, berryZ], [berry, berryZ], [0, berryZ + Math.sqrt(3) * berry],
    ];
    for (const [j, [dx,dy]] of ([[-0.87,0.41],[0.87,0.48],[0,-0.86]] as const).entries()) {
      const r = berry*fx.rand.range(0.98,1.07);
      const [px, pz] = spots[j]!;
      const berryColor = fx.recoloured('berries') ? 'primary' : 'bad';
      fx.mesh({
        name: 'berries', geometry: BERRY_SOLID, variation: 0,
        pos: [px, -pz, 0],
        size: u => r * scale(u),
        color: berryColor, color2: 'secondary', color3: 'core', rim: 0.72, emissive: 0.22,
        fallback: { shape: winterBerry, spec: {
          name: 'berries', color: berryColor, color2: 'secondary', color3: 'core',
          size: u => r * scale(u),
          pos: (u: number): [number, number] => [px, (r - 0.42 * (pz - berryZ)) * scale(u)],
          p: { heat, glint: -0.35 * dx },
        } },
      });
    }

    // ---- the flame: a ray-marched fire volume with the drawn pointed tongue as its 2D fallback.
    const tongue = (u: number) => flame*(1+0.16*flutter(u))*scale(u);
    fx.volume({
      name: 'flame', material: 'fire', fallback: vigilFlame,
      pos: (u: number): [number, number] => [-0.018 * scale(u) + 0.03 * flutter(u) * scale(u), (0.405 + LIFT) * scale(u) + 0.85 * tongue(u)],
      size: [u => 0.65 * flame * scale(u), u => 1.15 * tongue(u)],
      thickness: 0.8, density: 1.3, turbulence: 0.8, flow: 0.55,
      color: 'core', color2: fx.recoloured('flame') ? 'primary' : 'gold', color3: 'accent', glow: 0.48,
      p: { lean: u => 0.51 * flutter(u) },
    });
    fx.light({ name: 'flame', pos: [0, 1.37], radius, color: 'accent', intensity: u => strength*heat(u)*scale(u) });
    fx.sound('hit', { at: 0.26, volume: 0.18, pitch: 0.7 });
    fx.signal('covered', 0.26+fallTime);
  },
});
