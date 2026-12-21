import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { bambooCane, makeBambooGroveSolid } from '../../shapes/bamboo-ascent.ts';

type Param = 'joints' | 'girth' | 'reach' | 'climb' | 'radius' | 'stalks' | 'mist';

function draw(fx: Fx<Param>, calm: boolean) {
  const { girth, reach, climb, radius, mist } = fx.p;
  const joints = Math.round(fx.p.joints);
  const flat = fx.look.solid > 0;
  const weight = Math.sqrt(fx.intensity);
  const veil = (u: number) => ease.smooth(clamp01(u * 8)) * ease.smooth(clamp01((0.94-u)*3.6));
  const progress = (u: number) => clamp01((u*2 - 0.12)/climb);
  const front = (u: number) => calm ? 0.5 : 0.06 + 0.88*progress(u);
  const pulse = (u: number) => veil(u) * (calm ? 0.7 : 1 - ease.smooth(clamp01((2*u-climb-0.14)/0.36)));

  const stalkCount = Math.round(fx.p.stalks);
  const canes: { x: number; z: number; girth: number; height: number }[] = [];
  for (let i = stalkCount - 1; i >= 0; --i) {
    const x = Math.ceil(i/2) * (i%2 ? -0.65 : 0.65);
    const z = i ? (i % 4 < 2 ? -0.34 : 0.34) * Math.ceil(i / 2) : 0;
    const height = i ? fx.rand.range(2.55,3.36) : 3.4;
    canes.push({ x, z, girth: girth * (i ? 0.7 : 1), height });
  }
  fx.mesh({
    name: 'stalk', pos: [0, 0, 0], size: u => veil(u) > 0.04 ? 1 : 0,
    geometry: makeBambooGroveSolid(canes, joints),
    color: 'secondary', color2: 'primary', color3: 'accent',
    emissive: 0.22, rim: 0.55,
    alpha: u => flat ? clamp01(veil(u)*4) : veil(u)*veil(u),
    fallback: 'none',
  });
  for (let idx = 0; idx < canes.length; ++idx) {
    const cane = canes[idx]!;
    const main = idx === canes.length - 1;
    fx.shape(bambooCane, {
      name: 'stalk', pos: [cane.x, cane.height/2, cane.z], facing: 'upright', size: [cane.girth, cane.height/2],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { joints, front, shine: main ? 0.95 : 0, width: u => 0.68*veil(u) },
      alpha: u => flat ? clamp01(veil(u)*4) : veil(u),
    });
  }

  for (let j = 1; j < joints; ++j) {
    const y = 3.4*(j-0.035)/joints;
    const side = j%2 ? 1 : -1;
    const zSign = j%4 < 2 ? 1 : -1;
    const yaw = zSign * (0.48 + fx.rand.range(-0.14, 0.18));
    const cx = side * Math.cos(yaw);
    const cz = Math.sin(yaw);
    const len = reach*fx.rand.range(0.73,1);
    const tilt = fx.rand.range(0.2,0.38);
    fx.ribbon({
      name: 'leaves', dur: 1.88, path: s => {
        const r = s * len * 0.7;
        return [r * cx, y + tilt * s * (1.5 - 0.5 * s), r * cz];
      },
      taper: s => 1.2-s, width: u => 0.057*veil(u)**1.5, color: 'secondary', segments: 8,
    });
    for (let b = 0; b < 4; ++b) {
      const t = 0.25 + b*0.22;
      const lift = b%2 ? 0.26 : -0.24;
      const span = len*fx.rand.range(0.42,0.78);
      const fanZ = (b - 1.5) * 0.16;
      fx.ribbon({
        name: 'leaves', dur: 1.88, segments: 12,
        path: s => {
          const r = len * t * 0.7 + span * s;
          return [r * cx - cz * fanZ * s, y + tilt * t * (1.5 - 0.5 * t) + lift * s + 0.4 * s * (1 - s), r * cz + cx * fanZ * s];
        },
        width: u => 0.213*veil(u)**1.5*Math.sqrt(reach),
        taper: s => Math.sin(Math.PI*Math.pow(s,0.76)),
        color: ['secondary', b%2 ? 'accent' : 'primary', 'secondary'],
      });
    }
  }
  for (let i = 0; i < 5; ++i) {
    const offset = (i%2 ? -1 : 1)*fx.rand.range(0.21,0.57);
    const fogZ = (i%2 ? -1 : 1) * (0.28 + 0.14 * (i%3));
    fx.shape(flat ? disc : glow, {
      name: 'fog', pos: u => [offset + (calm ? 0 : 0.22*(u-0.5)), 0.48+i*0.57, fogZ], facing: 'upright',
      size: flat ? [u => 1.36*veil(u)*Math.sqrt(mist), u => 0.13*mist*veil(u)] : [1.65,0.65],
      color: 'core', color2: 'core',
      alpha: flat ? 1 : u => 0.58*mist*veil(u), glow: 0, p: flat ? { hole: -0.1 } : { power: 0.84 },
    });
  }
  const helixR = girth * 0.92;
  const helixPos = (u: number): [number, number, number] => {
    const f = front(u);
    const ang = 7 + f * 12;
    return [helixR * Math.sin(ang), 3.4 * f, helixR * Math.cos(ang)];
  };
  fx.shape(flat ? disc : glow, {
    name: 'aura', pos: u => [0, 3.4 * front(u), 0], size: u => radius*(flat ? 1.15 : 2.6)*pulse(u), color: 'primary', color2: 'accent',
    alpha: flat ? 1 : pulse, glow: 1, p: flat ? { hole: -0.1 } : {},
  });
  fx.ribbon({
    name: 'trail', dur: 1.88, segments: 40,
    path: (s,u) => {
      const f = front(u * 0.94);
      const top = 3.4 * f;
      const ang = s * 7 + f * 12;
      return [helixR * Math.sin(ang), top - Math.min(top, 0.85) * (1 - s), helixR * Math.cos(ang)];
    },
    width: u => 0.125*weight*pulse(u*0.94), taper: s => s,
    color: ['secondary','accent','core'], glow: 0.8,
  });
  fx.shape(ring, {
    name: 'halo', pos: u => [0, 3.4 * front(u), 0], facing: 'floor', size: [u => radius*2.15*pulse(u), u => radius*0.74*pulse(u)],
    color: 'accent', color2: 'core', glow: 0.8, p: { radius: 0.59, width: 0.125, bloom: 0 },
  });
  fx.shape(disc, {
    name: 'light', pos: helixPos, size: u => radius*0.65*weight*pulse(u),
    color: 'accent', color2: 'core', glow: 1, p: { hole: -0.1, radius: 0.65, bloom: 0 },
  });
  fx.sound('rise');
  fx.sound('sparkle', { at: climb+0.12 });
}

export default defineEffect({
  id: 'light.bamboo-ascent',
  title: 'Light climbing bamboo',
  category: 'light',
  use: 'Place at the root of a bamboo stalk to send a climbing light through its joints as a checkpoint awakens.',
  find: {
    en: ['light climbing up bamboo stalk', 'glowing bamboo joints', 'forest spirit rising'],
    zh: ['竹节发光', '光沿竹竿上升', '竹林灵光'],
  },
  events: ['checkpoint', 'level.start'],
  timing: 'once', duration: 2, center: [0,1.7], extent: 2.15, extentMax: 2.5,
  kind: 'pathpulse', objects: ['stalk','leaves'],
  params: {
    joints: { default: 5, min: 3, max: 7, about: 'Number of bamboo sections.' },
    girth: { default: 0.33, min: 0.15, max: 0.39, about: 'Thickness of each cane.' },
    reach: { default: 1.05, min: 0.55, max: 1.35, about: 'Length of the leaf sprays.' },
    climb: { default: 1.21, min: 0.72, max: 1.48, about: 'Seconds for the light to ascend.' },
    radius: { default: 0.32, min: 0.19, max: 0.41, about: 'Radius of the climbing halo.' },
    stalks: { default: 1, min: 1, max: 5, about: 'Number of canes in the grove.' },
    mist: { default: 0.075, min: 0, max: 1, about: 'Density of drifting fog, 0 for none.' },
  },
  variants: {
    fogGrove: {
      about: 'Dark bamboo stands in drifting silver fog for a quiet woodland reveal.',
      colors: ['#223c41','#0b1924','#476469','#d8f5fe'],
      params: { stalks: 5, mist: 1, girth: 0.34, reach: 0.74 },
      parts: { halo: { off: true }, trail: { off: true }, light: { off: true }, aura: { off: true } },
      speed: 0.45,
    },
    firefly: {
      about: 'A quick golden speck runs up a thin green shoot for a small reward.',
      colors: ['#53a663','#145543','#ffc841','#fff9bd'],
      params: { girth: 0.16, climb: 0.78, radius: 0.21, joints: 3, reach: 0.69 },
    },
    moonGarden: {
      about: 'A broad blue moonbeam ascends between three canes for a shrine awakening.',
      colors: ['#658dff','#403084','#59faff','#e7ffff'],
      params: { stalks: 3, joints: 6, radius: 0.41, climb: 1.45, mist: 0.5 },
    },
  },
  build(fx) { draw(fx,false); },
  reduced(fx) { draw(fx,true); },
});
