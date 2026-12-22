import { defineEffect, ease, keys } from '../../core/index.ts';
import { spinBasket, spunSurface } from '../../shapes/drum-spray.ts';

export default defineEffect({
  id: 'liquid.drum-spray', title: 'Spinning drum spraying golden liquid', category: 'liquid',
  use: 'Place at the centre of a centrifuge as it spins up and flings golden liquid over its rim.',
  find: {
    en: ['spinning drum spraying golden liquid', 'centrifuge flinging honey', 'rotating barrel spray', 'golden syrup splatter', 'oil spinner'],
    zh: ['旋转滚筒喷出金色液体', '离心机甩出蜂蜜', '金色糖浆飞溅', '旋转油桶喷洒'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.1, extent: 2.8, extentMax: 3.65,
  kind: 'spray', objects: ['drum'],
  params: {
    radius: { default: 0.74, min: 0.53, max: 0.93, about: 'Outer radius of the spinning drum.' },
    height: { default: 0.53, min: 0.39, max: 0.64, about: 'Half height of the barrel relative to its width.' },
    turns: { default: 1.65, min: 0.65, max: 2.5, about: 'Revolutions from spin up to braking.' },
    ribs: { default: 9, min: 5, max: 13, about: 'Number of flutes around the barrel.' },
    count: { default: 108, min: 48, max: 168, about: 'Number of drops thrown from the lip.' },
    speed: { default: 4.1, min: 2.7, max: 5.3, about: 'Exit speed of the spray in units per second.' },
    spread: { default: 0.72, min: 0.3, max: 1.15, about: 'Angular width of each spray fan in radians.' },
    thickness: { default: 0.105, min: 0.068, max: 0.15, about: 'Radius of the largest beads and thickness of the flowing sheets.' },
  },
  variants: {
    honey: { about: 'A slow extractor slings fat beads of honey in narrow ropes.', speed: 0.8, params: { turns: 0.9, count: 62, speed: 2.9, thickness: 0.119, spread: 0.32 } },
    coolant: { about: 'A tall turbine sprays a fine blue fan of cooling water.', colors: ['#47baff', '#22408e', '#87ffe9'], params: { height: 0.64, ribs: 12, count: 162, thickness: 0.069, spread: 1.14, speed: 5.1 } },
    winePress: { about: 'A wide, low wine press throws a dense spray of grape juice.', colors: ['#dc3169', '#451657', '#ffb2ac'], params: { radius: 0.91, height: 0.4, ribs: 6, count: 146, turns: 1.2 } },
    waterwheel: { about: 'A wide, low mill wheel spins fast and flings a fine blue spray of water off its paddles.', colors: ['#4cc3f0', '#1d5fa8', '#d9f6ff'], params: { radius: 0.93, height: 0.39, ribs: 5, turns: 2.4, count: 168, speed: 5.0, spread: 1.1, thickness: 0.076 } },
  },
  build(fx) {
    const { radius, height, turns, ribs, count, speed, spread, thickness } = fx.p as Record<
      'radius' | 'height' | 'turns' | 'ribs' | 'count' | 'speed' | 'spread' | 'thickness', number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius*k;
    const unit = r/0.79;
    const top = height*unit;
    const exit = speed*k*(fx.reduced ? 0.53 : 1);
    const start = fx.rand.angle();
    const phase = (u: number) => start + (fx.reduced ? 0.16 : turns)*Math.PI*2*ease.smooth(u);
    const open = keys([0, 0], [0.09, 1.04], [0.14, 1], [0.76, 1], [0.82, 0.96], [0.94, 0]);
    const swell = keys([0, 0], [0.11, 0.6], [0.18, 1], [0.66, 1], [0.8, 0]);
    fx.shape(spinBasket, {
      name: 'drum', size: u => unit*open(u), color: 'secondary', color2: 'primary', color3: 'accent',
      glow: 0, p: { phase, half: height, ribs: Math.round(ribs) },
    });
    fx.shape(spunSurface, {
      name: 'whirlpool', pos: u => [0, top*open(u) - 0.21*r*(1-swell(u))],
      size: [u => 0.92*r*Math.sqrt(swell(u))*open(u), u => 0.32*r*swell(u)*open(u)],
      color: 'gold', color2: 'secondary', color3: 'core', p: { phase }, glow: 0.06,
    });

    // Liquid sheets fan out at the two tangent points. Their corrugated edges
    // travel away from the lip, then the last sheet pinches off at its root.
    for (const side of [-1, 1]) {
      const t = fx.rand.range(0.28, 0.36);
      const width = thickness*k;
      const x = side*r*0.76;
      const y = top-side*0.14*r;
      const head = keys([0, 0], [0.18, 1], [1, 1]);
      const tail = keys([0, 0], [0.78, 0], [1, 1]);
      for (let j = 0; j < 2; j++) {
        const reach = exit*(j === 0 ? 0.31 : 0.22);
        const path = (s: number, u: number): [number, number] => {
          const wave = Math.sin(start + 9*s - u*(fx.reduced ? 4 : 25) + side + j);
          return [x + side*s*reach, y + reach*s*(0.49 + (0.5-j)*spread*0.47 - 0.45*s + wave*0.08)];
        };
        fx.ribbon({
          name: 'jets', at: t+j*0.07, dur: 1.19, segments: 20, path, head, tail,
          width: u => width*(j ? 1.45 : 2.48)*(1-u**6),
          taper: s => (1-0.64*s)*(1+0.3*Math.cos(10*s)), color: 'gold', glow: 0.02,
        });
      }
      // Each fan has a near and a far current. The tangent launch carries
      // their droplets out of the image plane as gravity breaks up the spray.
      for (const bank of [-1, 1]) {
        const z = (bank*0.26+side*0.38)*r;
        const angle = 0.41+bank*0.14+fx.rand.range(-0.08,0.08);
        fx.sprites({
          name: 'droplets', sprite: 'drop', at: t+0.06, emit: 1.04, count: count*0.25*fx.intensity,
          from: { shape: 'disc', at: [x,y], r: width },
          flight: { from3d: { shape: 'sphere', at: [x,y,z], r: width }, tilt: bank*0.32+side*0.16, dragZ: 0.86 },
          life: [0.36,0.59], dir: side > 0 ? angle : Math.PI-angle, spread, speed: [exit*0.65,exit],
          gravity: k*8.8, drag: 0.86, size: [width*0.63,width*1.22], aspect: [1.05,1.47],
          sizeOver: keys([0,0.55],[0.16,1],[0.7,0.95],[1,0]),
          color: ['gold','gold','gold','core'], glow: 0.08,
        });
      }
    }
    fx.sound('whoosh', { at: 0.11, pitch: 0.74, volume: 0.47 });
    fx.sound('whoosh', { at: 0.67, pitch: 1.3, volume: 0.27 });
  },
});
