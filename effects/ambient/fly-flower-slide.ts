import { defineEffect } from '../../core/index.ts';
import { slideBloom, slidingFly } from '../../shapes/fly-flower-slide.ts';

const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.fly-flower-slide',
  title: 'Fly sliding down flower hairs',
  category: 'ambient',
  use: 'Place at the middle of a blossom stalk for a close-up of a fly slipping down its bristles and catching hold again.',
  find: {
    en: ['fly sliding down flower hairs', 'insect slipping on a hairy flower stem', 'fly losing its grip', 'bristles bending under a fly'],
    zh: ['苍蝇沿花毛滑下', '小飞虫从花茎上滑落', '飞虫抓住绒毛', '花茎上的苍蝇'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.8, extent: 2.08, extentMax: 2.55,
  kind: 'figure', objects: ['stem', 'bloom', 'fly'],
  params: {
    height: { default: 2.75, min: 2.25, max: 3.3, about: 'Length of the stem the fly slides down.' },
    bend: { default: 0.46, min: 0.13, max: 0.8, about: 'How far the flower bows to the left.' },
    flowerSize: { default: 0.89, min: 0.62, max: 1.12, about: 'Radius of the flower head above the bristles.' },
    hairs: { default: 15, min: 8, max: 21, about: 'Number of gripping hairs on the near edge.' },
    length: { default: 0.36, min: 0.22, max: 0.51, about: 'Reach of the soft hairs from the stem.' },
    flySize: { default: 0.72, min: 0.53, max: 0.88, about: 'Size of the fly including its feet and wings.' },
    span: { default: 1, min: 0.72, max: 1.12, about: 'Length of the beating wings.' },
    slide: { default: 0.53, min: 0.35, max: 0.62, about: 'Fraction of the play spent slipping before the feet catch.' },
    pollen: { default: 9, min: 4, max: 17, about: 'Grains shaken loose as the feet rake the hairs.' },
  },
  variants: {
    wildRose: { about: 'A big pink blossom on a short curved stem with a small visitor.', colors: ['#ff658c','#602050','#ffcb59'], params: { height: 2.3, flowerSize: 1.09, flySize: 0.54, bend: 0.76 } },
    thistle: { about: 'A tall violet thistle with a thick comb of long hairs and a gradual slip.', colors: ['#a180ff','#284769','#57cbab'], params: { height: 3.2, length: 0.5, hairs: 21, flowerSize: 0.66, slide: 0.61 } },
    scramble: { about: 'A heavy fly scrambles down sparse hairs in a shower of pollen.', speed: 1.28, params: { flySize: 0.87, hairs: 9, pollen: 17, slide: 0.36, bend: 0.2 } },
    climb: { about: 'A fly grips the hairs and creeps up the stalk toward the blossom, played in reverse.', reverse: true, speed: 0.92, colors: ['#9be564','#2e5e3a','#ffe066'], params: { slide: 0.61, hairs: 20, length: 0.46, pollen: 13 } },
  },
  build(fx) {
    const { height, bend, flowerSize, hairs, length, flySize, span, slide, pollen } = fx.p;
    const dur = 1.8;
    const calm = (fx as typeof fx & { reduced?: boolean }).reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = 0.72;
    const open = (u: number) => smooth(u / 0.14) * smooth((0.915 - u) / 0.145);
    const closeTip = (u: number) => smooth((0.915 - u) / 0.095);
    const stemX = (s: number) => -0.23 - bend * (1 - s * s);
    const stemY = (s: number) => height * (0.4 - s);
    const travel = (u: number) => {
      const t = Math.min(1,Math.max(0,(u-0.16)/slide));
      if (calm) return 0.46 + 0.22 * smooth(t);
      return 0.24 + 0.59 * smooth(t*t*(1.45-0.45*t)) + 0.016 * Math.sin(t*19) * Math.sin(t*Math.PI);
    };
    const contact = (s: number, u: number) => Math.exp(-85 * (s - travel(u)) ** 2);
    fx.ribbon({
      name: 'stem', dur, head: closeTip, color: ['secondary','primary','secondary'],
      path: (s,u) => [stemX(s)*open(u),stemY(s)*open(u)],
      width: u => 0.23*k*open(u), taper: s => 1.08 - 0.57*s*s,
    });
    fx.ribbon({
      name: 'stem', dur, head: closeTip, color: ['primary','accent','primary'],
      path: (s,u) => [(stemX(s)+0.048)*open(u),stemY(s)*open(u)],
      width: u => 0.049*k*open(u), taper: s => 1-s*s,
    });
    const count = Math.round(hairs);
    for (let i=0; i<count; i++) {
      const s = 0.115 + i*0.84/(count-1);
      const reach = length * (0.96+0.13*Math.sin(i*4.2));
      for (const side of [1,-1]) {
        const len = side === 1 ? reach : reach*0.57;
        fx.ribbon({
          name: 'hairs', dur, head: closeTip, segments: 7, color: side === 1 ? ['primary','accent','core'] : ['secondary','primary'],
          width: u => open(u)*k*(side === 1 ? 0.092 : 0.063), taper: t => 1-0.68*t,
          path: (t,u) => {
            const press = side === 1 ? contact(s,u) : 0;
            const x = stemX(s) + side*(0.046 + len*t*(1-0.16*press));
            const y = stemY(s) + len*t*(0.12 + t*(0.45-0.98*press));
            return [x*open(u),y*open(u)];
          },
        });
      }
    }
    fx.shape(slideBloom, {
      name: 'bloom', dur, color: 'primary', color2: 'secondary', color3: 'accent',
      pos: u => [stemX(0)*open(u),stemY(0)*open(u)], size: u => flowerSize*k*open(u),
      rot: u => -0.24 + 0.1*Math.sin(phase+5*u), p: { petals: 8 },
    });
    const footX = (s: number) => stemX(s) + length*0.59;
    fx.shape(slidingFly, {
      name: 'fly', dur, color: 'accent', color2: 'secondary', color3: 'core',
      pos: u => [(footX(travel(u))+0.62*flySize*k)*open(u),stemY(travel(u))*open(u)],
      size: u => flySize*k*open(u), rot: u => calm ? 0 : -0.1 + 0.14*Math.sin(phase+17*u),
      p: {
        beat: u => 0.5 + (calm ? 0.07 : 0.49)*Math.sin(phase+u*57),
        grip: u => calm ? 0.3 : 0.5+0.5*Math.sin(phase+u*39), span,
      },
    });
    const grains = Math.max(1, Math.round(pollen * fx.intensity));
    for (let i = 0; i < grains; i++) {
      const t = (i + 0.5) / grains;
      const u = 0.16 + (0.25 + t*0.72)*slide;
      const s = travel(u);
      const angle = i*2.4;
      const x = footX(s) + 0.12*Math.cos(angle);
      const y = stemY(s) + 0.17*Math.sin(angle);
      fx.ribbon({
        name: 'pollen', at: u*dur, dur: 0.225, segments: 4,
        color: ['accent','core','accent'], width: a => 0.105*k*Math.sin(Math.PI*a),
        taper: b => Math.sin(Math.PI*b),
        path: (b,a) => [x + (b-0.5)*0.14*k, y + 0.06*a],
      });
    }
    fx.sound('hit', { at: dur*(0.16+slide), volume: 0.14 });
  },
});
