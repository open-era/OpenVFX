import { defineEffect, ease, fall } from '../../core/index.ts';
import { soapFilm, soapReflection } from '../../shapes/rainbow-soap-bubble-dome.ts';

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const tau = Math.PI * 2;

export default defineEffect({
  id: 'water.rainbow-soap-bubble-dome',
  title: 'Rainbow soap bubble dome',
  category: 'water',
  use: 'Place at the waterline to inflate an iridescent soap dome that tears open into droplets.',
  find: {
    en: ['rainbow soap bubble dome', 'iridescent soap film', 'soap bubble popping', 'shimmering bubble hemisphere'],
    zh: ['彩虹肥皂泡穹顶', '七彩泡泡罩', '肥皂泡破裂', '虹彩泡膜'],
  },
  events: ['shield.break'],
  timing: 'once', duration: 2.4, extent: 2.35, extentMax: 3.25, center: [0, 0.76],
  kind: 'bubbles', objects: [],
  params: {
    radius: { default: 1.84, min: 1.25, max: 2.22, about: 'Radius of the inflated cap and its orbiting foam.' },
    foot: { default: 0.23, min: 0.13, max: 0.46, about: 'Depth of the oval contact line below the waterline.' },
    fringe: { default: 1.05, min: 0.45, max: 1.8, about: 'Number of interference bands compressed into the rim.' },
    thickness: { default: 0.052, min: 0.032, max: 0.095, about: 'Thickness of the coloured film at the silhouette.' },
    shine: { default: 1.1, min: 0.6, max: 1.48, about: 'Width of the curved reflections on the bubbles.' },
    count: { default: 5, min: 3, max: 10, about: 'Number of small soap bubbles circling the cap.' },
    bubbleSize: { default: 0.16, min: 0.1, max: 0.32, about: 'Size of the individual bubbles relative to the dome.' },
    swirl: { default: 1.45, min: 0.4, max: 6.2, about: 'Angle in radians swept by each bubble before it bursts.' },
    inflate: { default: 0.46, min: 0.24, max: 0.85, about: 'Seconds for the dome to expand to full size.' },
  },
  variants: {
    swirlingBurst: { about: 'A loose whirl of large soap bubbles popping one after another without a central dome.',
      parts: { dome: { off: true }, reflection: { off: true }, waterline: { off: true }, splash: { off: true } },
      params: { count: 10, swirl: 5.8, bubbleSize: 0.32, thickness: 0.085 } },
    pearl: { about: 'A slow milky pearl dome with a broad pink rim and only a few tiny beads.',
      colors: ['#ff9fca', '#b3a1ff', '#ffe4a6'], speed: 0.76,
      params: { count: 3, bubbleSize: 0.11, thickness: 0.09, fringe: 0.5, shine: 1.45 } },
    seaFoam: { about: 'A low, brisk blue-green cap surrounded by a froth of tumbling bubbles.',
      colors: ['#34f6bc', '#187fde', '#bcfff1'], speed: 1.25, stretch: [1, 0.74],
      params: { count: 9, bubbleSize: 0.23, fringe: 1.6, swirl: 3.2, foot: 0.16 } },
    shadowFlash: { about: 'A quick, vivid spectral flash across the intact bubble as a passing shadow crosses it.',
      colors: ['#3ff6ff', '#ff5cf0', '#f8ff4d'], speed: 1.55, glow: 2.35,
      parts: { waterline: { off: true }, splash: { off: true } },
      params: { inflate: 0.24, thickness: 0.095, fringe: 1.8, shine: 1.48, count: 3, bubbleSize: 0.12 } },
    dryingFilm: { about: 'A wide, slow-shifting iridescent film of soap that spreads across the glass and tears dry.',
      colors: ['#ff6ec7', '#5ef2ff', '#ffe96b'], speed: 0.68, stretch: [1.42, 0.68], glow: 1.35, saturation: 1.2,
      parts: { waterline: { off: true }, splash: { off: true }, beads: { off: true } },
      params: { foot: 0.13, thickness: 0.095, fringe: 1.8, shine: 1.48, inflate: 0.85, count: 3, bubbleSize: 0.1 } },
  },
  build: bubbles(1),
  reduced: bubbles(0.18),
});

function bubbles(motion: number): Parameters<typeof defineEffect>[0]['build'] {
  return function build(fx) {
    const { radius, foot, thickness, fringe, shine, count, bubbleSize, swirl, inflate } = fx.p as Record<'radius' | 'foot' | 'thickness' | 'fringe' | 'shine' | 'count' | 'bubbleSize' | 'swirl' | 'inflate', number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const flat = fx.look.solid > 0 ? 1 : 0;
    const phase = fx.rand.range(0, 1) * tau;
    const life = 2.04;
    const growth = (t: number) => ease.outCubic(clamp(t / inflate)) *
      (1 + motion * (0.06 * Math.sin(t*14) * Math.exp(-2.3*t) + 0.014*Math.sin(t*6)));
    const cap = (u: number) => R * growth(u*life) / 0.9;
    const tear = (u: number) => clamp((life*u-1.73)/0.31);
    const spectrum = (part: string) => fx.recoloured(part) ? 0 : 1;
    fx.shape(soapFilm, {
      name: 'dome', dur: life, size: u => cap(u)/0.88, pos: u => [0, (1-foot)*0.32*cap(u)/0.88],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.28,
      p: { foot, thickness, fringe, flat, spectrum: spectrum('dome'), tear,
        phase: u => phase + motion * (u*3.6 + 0.4*Math.sin(u*tau)) },
    });
    fx.shape(soapReflection, {
      name: 'reflection', dur: life, size: cap, color: 'core', color2: 'primary', glow: 0.46,
      p: { shine, tear, tilt: u => 0.095*motion*Math.sin(u*tau+phase) },
    });
    fx.ribbon({
      name: 'waterline', dur: 2.17,
      path: (s,u) => {
        const a = tau*s;
        const r = R * growth(u*2.17) * (1+0.08*clamp((u-0.82)/0.18));
        return [r*Math.cos(a), foot*r*Math.sin(a)];
      },
      width: u => R*thickness*0.75*growth(u*2.17)*clamp((0.99-u)*6),
      taper: s => 0.72-0.31*Math.sin(tau*s),
      color: ['secondary','primary','accent','core','secondary'], glow: 0.25,
    });

    // The angular path and the launch point share the same clock. Only the
    // loose spray after rupture is carried away by gravity and wind.
    const n = Math.max(1, Math.round(count*k));
    for (let i = 0; i < n; i++) {
      const start = 0.05 + 0.4 * fx.rand.range(0, 1);
      const burst = 1.02 + 1.02 * (i+0.5)/n;
      const dur = burst - start;
      const angle = tau*(0.618034*i + 0.035*fx.rand.range(0, 1))+phase;
      const orbit = R*(0.54+0.36*fx.rand.range(0, 1));
      const spin = swirl*(0.8+0.34*fx.rand.range(0, 1))*motion;
      const b = R*bubbleSize*(0.55+0.56*fx.rand.range(0, 1));
      const pos = (u: number): [number,number] => {
        const a = angle + spin*u;
        const d = orbit*(0.77+0.23*ease.outCubic(u));
        return [d*Math.cos(a), R*0.45 + d*0.69*Math.sin(a)];
      };
      const size = (u: number) => b*ease.outCubic(clamp(u/0.26))*(1+0.09*Math.pow(u,6));
      const rip = (u: number) => clamp(1-(1-u)*dur/0.12);
      fx.shape(soapFilm, {
        name: 'bubbles', at: start, dur, pos, size: u => size(u)/0.88,
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.3,
        p: { flat, spectrum: spectrum('bubbles'), thickness: thickness*2.6, fringe: fringe*0.55,
          phase: u => angle + u*spin, tear: rip, glint: shine },
      });
      const [x,y] = pos(1);
      fx.sprites({
        name: 'beads', at: burst-0.07, from: { shape: 'ring', r: b*0.65 },
        sprite: 'mote', count: 6*fx.intensity, speed: [0.6*k,1.9*k], drag: 4, gravity: 3.5,
        life: [0.17,0.36], size: [0.05*k,0.093*k], sizeOver: fall(0.22),
        color: ['core','accent','primary'], glow: 0.47,
      });
    }
    fx.sprites({
      name: 'splash', at: 1.81, emit: 0.12, sprite: 'spark', count: 22*fx.intensity,
      from: { shape: 'disc', r: R*0.81 }, speed: [0.6*k,2.3*k], drag: 3.8, gravity: 4,
      life: [0.2,0.42], size: [0.04*k,0.083*k], aspect: [1.1,2.6], sizeOver: fall(0.2),
      color: ['core','primary','secondary'], glow: 0.45,
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: 0.08 });
    fx.sound('pop', { at: 1.78 });
  };
}
