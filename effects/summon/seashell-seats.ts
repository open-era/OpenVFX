import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { beachMound, buildSandMoundSolid, buildShellChairSolid, shellChair } from '../../shapes/seashell-seats.ts';

function smooth(t: number) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'summon.seashell-seats', category: 'summon', title: 'Seashell seats rising from sand',
  use: 'Play at the sand line between two seats when a beach gathering or undersea audience opens.',
  find: {
    en: ['seashell seats emerging from sand', 'shell chairs rise out of the beach', 'scallop thrones', 'summon seaside furniture'],
    zh: ['贝壳座椅从沙中升起', '沙滩贝壳椅', '扇贝宝座浮现'],
  },
  events: ['spawn'], timing: 'once', duration: 2.65, extent: 2.52, extentMax: 3.24, center: [0, 0.83],
  kind: 'grains', objects: ['chairs'], elemental: true,
  params: {
    radius: { default: 1.13, min: 0.84, max: 1.34, about: 'Half height of each chair and scale of its sand bank.' },
    spacing: { default: 1.02, min: 0.91, max: 1.26, about: 'Half the distance between seats in chair radii.' },
    rise: { default: 0.85, min: 0.54, max: 1.18, about: 'Seconds for a buried chair to clear the sand.' },
    ribs: { default: 7, min: 5, max: 11, about: 'Number of flutes across each scallop back.' },
    breadth: { default: 1, min: 0.76, max: 1.08, about: 'Spread of the shell fans above the armrests.' },
    scoop: { default: 1, min: 0.75, max: 1.28, about: 'Depth of the rounded seat cushions.' },
    count: { default: 22, min: 8, max: 40, about: 'Grains flicked from either side of each seat.' },
    bank: { default: 0.21, min: 0.12, max: 0.32, about: 'Height of the rippled sand bank in chair radii.' },
  },
  variants: {
    coralCourt: { about: 'Wide coral thrones lift slowly through warm sand for a royal entrance.', colors: ['#ff8679','#9e315e','#ffd47b','#fff1db'], params: { breadth: 1.08, rise: 1.15, ribs: 5, spacing: 1.13 } },
    tidePool: { about: 'Small blue shells rise in a quick pair with little spray.', colors: ['#49c5d9','#3041a3','#90ebbb'], params: { radius: 0.85, rise: 0.55, count: 9, scoop: 0.78 }, speed: 1.18 },
    buriedPearls: { about: 'Narrow pearl chairs push through tall drifts with a shower of grit.', colors: ['#d5bbff','#654578','#f0bd78'], params: { breadth: 0.78, bank: 0.32, ribs: 11, count: 40 } },
  },
  build(fx) {
    const { radius, spacing, rise, ribs, breadth, scoop, count, bank } = fx.p as Record<'radius' | 'spacing' | 'rise' | 'ribs' | 'breadth' | 'scoop' | 'count' | 'bank', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const first = fx.rand.sign();
    const chairSolid = buildShellChairSolid(breadth, scoop, Math.round(ribs));
    const sandSolid = buildSandMoundSolid(0.96, 0.38, Math.max(0.05, bank * 0.45), 14);
    for (let i = 0; i < 2; i++) {
      const x = first * (1 - 2 * i) * spacing * r;
      const at = i * (calm ? 0.08 : 0.29);
      const dur = 2.55 - at - (calm ? 0 : i * 0.14);
      const drift = fx.rand.range(0, 6);
      const finish = (u: number) => 1 - smooth((u * dur - (dur - 0.65)) / 0.51);
      const progress = (u: number) => smooth((u * dur - 0.05) / rise);
      const lift = (u: number) => progress(u) * finish(u);
      const mound = (u: number) => r * smooth((u * dur + 0.07) / 0.27) * (1 - smooth((u * dur - dur + 0.44) / 0.42));
      const chairFaceZ = 0.03 * r;
      // Low 3D sand drift mound resting flat on y = 0 behind the upright rippled sand artwork.
      fx.mesh({
        name: 'sand', at, dur, pos: [x, 0, 0], geometry: sandSolid, size: mound,
        variation: 0, spin: 0, speed: 0, lift: 0, drag: 0, gravity: 0,
        color: 'secondary', color2: 'primary', color3: 'core', rim: 0.12, emissive: 0, fallback: 'none',
      });
      // Solid 3D fluted scallop seashell throne emerging straight from y = 0, paired with its detailed shader face.
      fx.mesh({
        name: 'chairs', at, dur, pos: [x, 0, 0], geometry: chairSolid, size: (u) => r * lift(u),
        variation: 0, spin: 0, speed: 0, lift: 0, drag: 0, gravity: 0,
        color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.36, emissive: 0.04, fallback: 'none',
      });
      fx.shape(shellChair, {
        name: 'chairs', at, dur, facing: 'upright', pos: [x, 0.814 * r, chairFaceZ], size: r,
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { lift, ribs: Math.round(ribs), breadth: breadth * fx.rand.range(0.973, 1.015), scoop },
      });
      fx.shape(beachMound, {
        name: 'sand', at, dur, facing: 'upright', pos: [x, 0, 0.06 * r],
        size: [u => 1.16 * mound(u), u => bank * mound(u)],
        color: 'primary', color2: 'secondary', color3: 'core',
        p: { drift, push: u => Math.sin(Math.PI * lift(u)) },
      });
      for (const side of [-1, 1]) {
        const gAt: Vec3 = [x + side * 0.44 * r, 0.08 * r, 0];
        fx.sprites({
          name: 'grains', at: at + rise * 0.17, emit: rise * 0.61, count: count * fx.intensity,
          from: { shape: 'line', from: [x + side * 0.19 * r, 0.08 * r], to: [x + side * 0.69 * r, 0.09 * r] },
          depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * r * (0.35 + p.u),
          flight: { from3d: { shape: 'sphere', r: 0.28 * r, at: gAt }, tilt: 0.18, flowZ: 0.12 },
          sprite: 'mote', dir: Math.PI / 2 - side * 0.44, spread: 0.66, speed: [1.3 * r, (calm ? 1.75 : 3.4) * r],
          gravity: 10 * r, drag: 1.45, life: [0.26, 0.48], size: [0.024 * r, 0.064 * r], sizeOver: u => 1 - u * u,
          color: ['core', 'accent', 'secondary'], glow: 0.12,
        });
      }
      fx.sound('hit', { at: at + rise * 0.76, pitch: 0.74 + i * 0.18, volume: 0.23 });
    }
  },
});
