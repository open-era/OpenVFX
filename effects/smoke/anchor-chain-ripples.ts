import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { mooringAnchor, mooringFog, mooringLink } from '../../shapes/anchor-chain-ripples.ts';

export default defineEffect({
  id: 'smoke.anchor-chain-ripples',
  title: 'Anchor chain tug ripples through fog',
  category: 'smoke',
  use: 'Place at the anchor as a ship takes up slack to send a pair of wakes through low fog toward the surrounding quay.',
  find: {
    en: ['anchor chain tug ripples fog', 'anchor chain snaps taut', 'mooring chain jerks through mist', 'sea fog rolling out in rings', 'anchor pulls tight in fog'],
    zh: ['锚链拉紧荡开浓雾', '船锚铁链绷紧', '海雾涟漪', '锚链拽动雾气', '雾环扩散'],
  },
  events: ['hit.heavy'], elemental: true, timing: 'once', duration: 1.55,
  kind: 'rings', objects: ['anchor', 'chain'],
  center: [0, 0.28], extent: 2.54, extentMax: 3.34,
  params: {
    radius: { default: 2.47, min: 1.73, max: 3.23, about: 'Outer reach of the displaced fog bank.' },
    depth: { default: 0.51, min: 0.34, max: 0.75, about: 'Depth of the fog ellipses relative to their width.' },
    bank: { default: 0.155, min: 0.095, max: 0.2, about: 'Thickness of the rolling mist as a share of its reach.' },
    pull: { default: 0.24, min: 0.16, max: 0.35, about: 'Seconds until the last link catches and displaces the fog.' },
    slack: { default: 1.14, min: 0.52, max: 1.47, about: 'Bend of the loose chain in radians before the pull.' },
    links: { default: 7, min: 5, max: 9, about: 'Number of interlocked iron links above the anchor.' },
    gauge: { default: 0.184, min: 0.145, max: 0.226, about: 'Thickness of each link relative to its half length.' },
    anchorSize: { default: 0.65, min: 0.48, max: 0.86, about: 'Half height of the anchor at the centre of the wake.' },
    wisps: { default: 14, min: 5, max: 27, about: 'Number of loose tufts torn from the fog by the tug.' },
  },
  variants: {
    harbour: { about: 'A short chain catches quickly in a shallow bank of morning mist.', speed: 1.22,
      colors: ['#73bbce', '#335a85', '#ffcd85', '#efffff'], params: { radius: 1.83, links: 5, depth: 0.36, bank: 0.105, pull: 0.18 } },
    dredger: { about: 'Heavy tackle ploughs a broad rolling wake through thick fog.', speed: 0.86,
      params: { radius: 3.12, depth: 0.63, bank: 0.199, gauge: 0.225, anchorSize: 0.83, slack: 1.42, links: 9, wisps: 25 } },
    ghostShip: { about: 'A long spectral chain tightens on a submerged anchor in violet haze.',
      colors: ['#ad81f5', '#503e92', '#6ee7d9', '#d5fff9'], parts: { anchor: { off: true } },
      params: { pull: 0.34, links: 9, depth: 0.71, wisps: 7, gauge: 0.15 } },
    poolSteam: { about: 'Bare pool rings part thick pale steam with no anchor or chain in the water.', speed: 0.92,
      colors: ['#9fe3d2', '#357e88', '#ffe6bd', '#f5fffb'],
      parts: { anchor: { off: true }, chain: { off: true } },
      params: { radius: 2.35, depth: 0.46, bank: 0.198, pull: 0.21, wisps: 26 } },
  },
  build(fx) {
    const { radius, depth, bank, pull, slack, links, gauge, anchorSize, wisps } = fx.p as Record<
      'radius' | 'depth' | 'bank' | 'pull' | 'slack' | 'links' | 'gauge' | 'anchorSize' | 'wisps', number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const calm = fx.reduced;
    const phase = fx.rand.range(0, TAU);
    const reach = radius * k * (calm ? 0.79 : 1);
    const metalLife = 1.19;
    const tension = (t: number) => ease.smooth(clamp01((t / pull - 0.28) / 0.72));
    const show = keys([0, 0.87], [0.08, 1], [0.61, 1], [0.8, 0.77], [0.99, 0]);
    const visibility = soft ? show : 1;

    // Start with a close collar of fog. Only the impact drives it outwards.
    for (let j = 0; j < 2; j++) {
      const at = j ? pull + 0.115 : 0;
      const delay = j ? 0 : pull;
      const dur = delay + (j ? 0.865 : 1.13);
      const travel = (u: number) => clamp01((u * dur - delay) / (dur - delay));
      const size = reach * (j ? 0.71 : 1);
      const spread = (u: number) => ease.out(travel(u));
      const wear = keys([0, 0.03], [0.24, 0], [0.52, 0.15], [0.76, 0.44], [0.96, 1.19]);
      fx.shape(mooringFog, {
        name: j ? 'echo' : 'fog', space: 'ground', at, dur, size: [size, size * depth],
        color: 'secondary', color2: j ? 'accent' : 'primary', color3: j ? 'primary' : 'core',
        glow: 0.06, alpha: soft ? u => (j ? 0.78 : 1) * (1 - travel(u) ** 2) : 1,
        p: { phase: phase + j * 3.7, bank: bank * (j ? 0.77 : 1),
          front: u => 0.79 - (calm ? 0.38 : 0.56) * (1 - spread(u)), dissolve: u => wear(travel(u)) },
      });
      // Thin, broken slicks appear where the curling vapour exposes the surface.
      for (const side of [-1, 1]) {
        const start = phase + side * Math.PI / 2 + j * 0.74;
        fx.ribbon({ name: 'crests', space: 'ground', at: at + delay, dur: dur - delay, segments: 28,
          path(s, u) {
            const a = start + 2.58 * s + (calm ? 0 : 0.14 * u);
            const r = size * (0.585 - (calm ? 0.24 : 0.43) * (1 - ease.out(u)) + 0.017 * Math.sin(5 * a + phase));
            return [r * Math.cos(a), r * depth * Math.sin(a)];
          },
          width: u => size * bank * 0.17 * (1 - u * u) * clamp01((0.91 - u) * 3.2),
          taper: s => Math.sin(Math.PI * s) ** 0.68, color: ['secondary', 'accent', 'core', 'primary'],
          alpha: soft ? u => 1 - u * u : 1, glow: 0.27,
        });
      }
    }
    fx.sprites({ name: 'wisps', space: 'ground', at: pull, count: wisps * fx.intensity, emit: 0.12, sprite: 'puff',
      from: { shape: 'ring', r: 0.12 * reach }, life: [0.46, 0.86], drag: 2.9,
      speed: [0.45 * reach, (0.59 + 1.04 * depth) * reach], gravity: -0.28 * reach, rot: [0, TAU], spin: [-1.5, 1.5],
      size: [0.22 * bank * reach, 0.53 * bank * reach], aspect: [1.25, 2.2],
      sizeOver: keys([0, 0.32], [0.26, soft ? 1.3 : 0.55], [0.63, soft ? 1.13 : 0.36], [1, 0]),
      color: ['secondary', 'primary', 'accent'], alphaOver: soft ? u => 0.5 * (1 - u) : 1,
    });

    const iron = anchorSize * k;
    const angle = fx.rand.range(0.68, 0.84);
    const n = Math.round(links);
    const pitch = 0.312 * k;
    // Sum equal length segments, not interpolated endpoints: taking up slack never stretches the steel.
    const heading = (i: number, u: number) => {
      const t = u * metalLife;
      const after = Math.max(0, t - pull);
      const recoil = Math.sin(31 * after) * Math.exp(-10 * after) * 0.23;
      return angle + (calm ? 0.26 : 1) * ((2 * i / (n - 1) - 1) * slack * (1 - tension(t)) + recoil * (1 - i / n));
    };
    const hardware = (u: number) => soft ? 1 : ease.smooth(clamp01((0.98 - u) / 0.19));
    fx.shape(mooringAnchor, { name: 'anchor', dur: metalLife, size: u => iron * hardware(u),
      pos: [0, -0.2 * iron], color: 'secondary', color2: 'primary', color3: 'core', alpha: visibility,
      p: { gauge: gauge * 0.58 },
    });
    for (let i = 0; i < n; i++) {
      const retract = (u: number) => soft ? 1 : ease.smooth(clamp01((0.86 - 0.24 * i / n - u) / 0.1));
      fx.shape(mooringLink, { name: 'chain', dur: metalLife, size: u => pitch * 0.78 * 1.24 * retract(u),
        pos: u => {
          let x = 0;
          let y = 0.48 * iron;
          for (let h = 0; h <= i; h++) {
            const direction = heading(h, u);
            const step = pitch * (i === h ? 0.5 : 1);
            x += step * Math.cos(direction);
            y += step * Math.sin(direction);
          }
          return [x, y];
        },
        rot: u => heading(i, u), color: 'secondary', color2: i % 2 ? 'primary' : 'accent', color3: 'core',
        alpha: visibility, p: { gauge, edgeOn: i % 2 ? 0 : 1 },
      });
    }
    fx.feel({ at: pull, shake: 0.13 });
    fx.sound('hit', { at: pull, volume: 0.49, pitch: 0.73 });
    fx.sound('hit', { at: pull + 0.069, volume: 0.18, pitch: 1.51 });
  },
});
