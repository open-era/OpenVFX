import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Role, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { girthBucklePlate } from '../../shapes/wind-girth-3d.ts';

/** Seconds. 2 s: the pulls take up to 1.1 s, then the buckle shuts and the saddle settles. */
const DURATION = 2;
// The first pull starts here.
const START = 0.16;
const ARCH = 1.35;

export default defineEffect({
  id: 'wind.fantasy-mounts',
  title: 'Girth cinch',
  category: 'wind',
  kind: 'cord',
  objects: ['strap', 'buckle', 'saddle'],
  use: 'A rider saddles a mount: play it on the mount\'s flank as the girth is tightened and the buckle shuts, for saddling, equipping a steed or readying a mount.',
  find: {
    en: ['girth cinch', 'saddle up', 'saddle', 'tighten strap', 'buckle', 'mount ready', 'equip mount', 'tack', 'steed', 'leather strap'],
    zh: ['马鞍', '束紧肚带', '肚带', '扣上搭扣', '坐骑装备', '备马', '皮带'],
  },
  events: ['ui.confirm', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 1.45,
  center: [0, 0.1],
  // length 1.4 makes the strap and the saddle taller; the dust it shakes out hangs under the saddle.
  extentMax: 1.9,
  source: 'fantasy-mounts/girth-cinch',
  params: {
    pulls: { default: 4, min: 1, max: 6, about: 'How many holes the strap is drawn up, one pull each. Rounded to a whole number.' },
    slack: { default: 1, min: 0.3, max: 1.6, about: 'How loose the strap hangs before the first pull: it waves more the higher it is.' },
    strapWidth: { default: 1, min: 0.7, max: 1.6, about: 'Width of the strap, as a share of the usual width.' },
    length: { default: 1, min: 0.7, max: 1.4, about: 'Length of the strap, so how tall the whole girth stands.' },
    stitching: { default: 1, min: 0.6, max: 2, about: 'Size of the stitches along both edges, as a share of the usual size.' },
    snap: { default: 0.6, min: 0, max: 1.5, about: 'How hard each pull jerks the strap: 0 is a smooth draw, 1.5 a violent tug.' },
    buckleSize: { default: 1, min: 0.7, max: 1.5, about: 'Size of the buckle.' },
    sheen: { default: 1, min: 0.5, max: 2, about: 'Length of the band of light that runs along the leather once it is tight.' },
    settle: { default: 1, min: 0, max: 2, about: 'How deep the saddle sinks as it settles; 0 holds it still.' },
    dust: { default: 8, min: 0, max: 24, about: 'How many puffs of dust the saddle shakes out as it settles; 0 for none.' },
    sparks: { default: 6, min: 0, max: 14, about: 'How many sparks the buckle throws as it clicks shut; 0 for none.' },
  },
  variants: {
    saddlery: {
      about: 'Plain brown saddle leather with pale thread and a brass buckle, for a farm horse or a quiet stable.',
      colors: ['#9a6330', '#4a2a12', '#d9a35f', '#ffe9b8'], params: { sparks: 3, dust: 12 },
    },
    enchanted: {
      about: 'A strap of glowing violet leather that throws bright sparks and a long gleam, and shakes out no dust, for a summoned steed.',
      colors: ['#7a5cff', '#3a1c9a', '#3fd8ff', '#e8f6ff'], params: { sparks: 14, sheen: 2, dust: 0, snap: 0.2 },
    },
    quick: {
      about: 'Two fast pulls and a click, played faster, for a rider who saddles up in a hurry or many mounts at once.',
      speed: 1.6, params: { pulls: 2, sparks: 3, dust: 4, slack: 0.5 },
    },
    plasticStrap: {
      about: 'A glossy blue plastic strap pulls tight through a dark buckle to secure a load.',
      colors: ['#11baff', '#0065b2', '#8deaff', '#ecfcff'], glow: 0.08, speed: 1.2,
      params: { pulls: 2, slack: 1.5, strapWidth: 1.08, length: 1.32, snap: 0.85, buckleSize: 0.86, settle: 0, dust: 0, sparks: 0 },
      parts: {
        saddle: { off: true }, stitching: { off: true }, click: { off: true }, sheen: { off: true },
        buckle: { colors: ['#55728b', '#1f3550', '#55728b', '#c4ddeb'] },
      },
    },
    heavy: {
      about: 'A broad war-horse girth: a wide, long strap hauled up hard, with a deep settle and a cloud of dust.',
      params: { strapWidth: 1.5, length: 1.2, snap: 1.2, settle: 2, dust: 22, buckleSize: 1.4, pulls: 5 }, volume: 1.2,
    },
    frozenCargo: {
      about: 'A frost-rimed cargo strap yanked tight with white ice creeping up its stitching and a cold gleam running along the leather, for frozen loads.',
      colors: ['#9de0f5', '#2a6488', '#ebfcff', '#ffffff'], glow: 0.7, speed: 1.15,
      params: { pulls: 3, slack: 0.45, strapWidth: 1.12, length: 1.15, stitching: 1.5, snap: 1.15, buckleSize: 1, sheen: 2, settle: 0, dust: 12, sparks: 10 },
      parts: {
        saddle: { off: true },
        stitching: { colors: ['#ffffff', '#d4f4ff'], size: 1.4 },
        sheen: { colors: ['#e6fbff', '#ffffff', '#e6fbff'], size: 1.5 },
        dust: { colors: ['#ffffff', '#bfe9ff'], size: 1.25 },
        buckle: { colors: ['#a8d8f2', '#3f6f8f', '#dff6ff', '#ffffff'] },
      },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;

    // ---- the timeline of the pulls, in seconds
    const P = Math.max(1, Math.round(fx.p.pulls));
    const gap = Math.min(0.3, 0.96 / P);
    const dur = 0.62 * gap;
    const click = START + P * gap + 0.03;
    const snap = fx.p.snap;
    // One pull's progress 0..1 (more than 1 for an instant when it jerks), from a time in seconds.
    const stroke = (t: number, k: number): number => {
      const x = Math.min(1, Math.max(0, (t - START - k * gap) / dur));
      return ease.outCubic(x) + snap * (ease.outBack(x) - ease.outCubic(x));
    };
    const drawn = (t: number): number => {
      let sum = 0;
      for (let k = 0; k < P; k += 1) sum += stroke(t, k);
      return sum;
    };
    // The strap bobs a little as each pull lands.
    const tug = (t: number): number => {
      let sum = 0;
      for (let k = 0; k < P; k += 1) {
        const x = Math.min(1, Math.max(0, (t - START - k * gap) / dur));
        sum += Math.sin(Math.PI * x);
      }
      return 0.04 * sum;
    };

    // ---- the geometry, in units
    const H = fx.p.length;
    const top = H - 0.2;
    const bottom = -H + 0.1;
    const w0 = 0.5 * fx.p.strapWidth;
    const buckleY = top - 0.17;
    const pitch = 0.28;
    const sagAt = (t: number): number => fx.p.slack * Math.max(0, 1 - drawn(t) / P);
    const phase = 0.4 + 3 * fx.rand.next();
    const at = (u: number): number => u * DURATION;
    // Seen at full strength from the start, gone again over the end.
    const strapAlpha = keys([0, 0], [0.04, 1], [0.8, 1], [0.97, 0]);

    // ---- colours: leather in the main colour, its lit and shaded edge, pale thread, metal fittings
    const lit: Role = 'accent';
    const shade: Role = 'secondary';
    const thread: Role = 'core';

    // The girth wraps around the mount's barrel: the near side bows toward the viewer at mid height and draws
    // back over the back and under the belly, so the whole strap is a curved band in space.
    const midY = (top + bottom) / 2;
    const halfH = (top - bottom) / 2;
    const wrap = 0.42;
    const wrapZ = (y: number): number => {
      const q = (y - midY) / halfH;
      return Math.abs(q) >= 1 ? 0 : wrap * Math.sqrt(1 - q * q);
    };
    const widthAt = (t: number): number => w0 * (1 - 0.14 * Math.min(1, drawn(t) / P));
    // Slack leather waves sideways below the buckle; a taut strap is straight, pinned at the top.
    const waveX = (y: number, t: number): number => {
      const q = Math.min(1, Math.max(0, (top - y - 0.05) / 1.15));
      const sag = sagAt(t);
      return sag * q * q * (3 - 2 * q) * (0.27 * Math.sin(y * 2.7 + phase) + 0.07 * Math.sin(y * 6.3 + phase * 1.7));
    };
    // Rounded ends of the band, as a share of its width.
    const endR = Math.min(w0 * 0.4, 0.09);
    const endTaper = (s: number): number => {
      const y = bottom + (top - bottom) * s;
      const d = Math.min(y - bottom, top - y);
      if (d >= endR) return 1;
      return ((w0 * 0.5 - endR) + Math.sqrt(Math.max(0, endR * endR - (endR - d) * (endR - d)))) / (w0 * 0.5);
    };
    // The band's centre line at s along its height (0 bottom, 1 top), in space.
    const band = (s: number, u: number): Vec3 => {
      const y0 = bottom + (top - bottom) * s;
      const t = at(u);
      const y = y0 + tug(t);
      return [waveX(y0, t), y, wrapZ(y)];
    };

    // The return side of the girth tucks behind the tooled face. Its loop
    // bows away from the buckle while loose and draws in with every pull.
    fx.ribbon({
      name: 'strap', segments: 24, alpha: strapAlpha, color: shade, glow: 0.12,
      width: 0.18 * Math.sqrt(fx.p.strapWidth),
      taper: (s) => Math.min(1, 0.35 + 4 * Math.min(s, 1 - s)),
      path: (s, u) => {
        const y0 = bottom + 0.09 + (top - bottom - 0.09) * s;
        const t = at(u);
        const y = y0 + tug(t);
        return [waveX(y0, t), y, -0.04 - Math.sin(Math.PI * s) * (0.19 + 0.36 * sagAt(t))];
      },
    });

    // The leather face itself: a solid band bowed round the barrel, its lit ridge and shaded edge laid on it.
    fx.ribbon({
      name: 'strap', segments: 40, color: 'primary', alpha: strapAlpha, glow: 0.25,
      width: (u) => widthAt(at(u)), taper: endTaper, path: band,
    });
    fx.ribbon({
      name: 'strap', segments: 24, color: lit, alpha: strapAlpha, glow: 0.2, taper: endTaper,
      width: (u) => 0.14 * widthAt(at(u)),
      path: (s, u) => {
        const p = band(s, u);
        return [p[0] - 0.26 * widthAt(at(u)) * endTaper(s), p[1], p[2] + 0.012];
      },
    });
    fx.ribbon({
      name: 'strap', segments: 24, color: shade, alpha: strapAlpha, glow: 0, taper: endTaper,
      width: (u) => 0.165 * widthAt(at(u)),
      path: (s, u) => {
        const p = band(s, u);
        return [p[0] + 0.3925 * widthAt(at(u)) * endTaper(s), p[1], p[2] + 0.012];
      },
    });

    // Launch on the unit depth axis. The flat projection starts at z = 0;
    // scaling the launch depth keeps the entire profile in its draw plane.
    const mount = { from3d: { shape: 'sphere' as const, at: [0, 0, 1] as const, r: 0 } };

    // A row of holes on the band, which slide up as the strap is drawn through the buckle. Each hole shrinks
    // away before it reaches the buckle, and grows as it comes in at the foot.
    const hole = 0.065 * Math.sqrt(chunk);
    const holeLow = bottom + 0.25;
    const holeHigh = top - 0.6;
    const holeK0 = Math.ceil((holeLow - pitch * P * 1.4) / pitch);
    const holeK1 = Math.floor(holeHigh / pitch);
    fx.sprites({
      name: 'strap', sprite: 'disc', count: Math.max(1, holeK1 - holeK0 + 1), life: DURATION, flight: mount,
      size: 0.05, sizeOver: 1, alphaOver: strapAlpha, color: shade, glow: 0.05,
      each(p) {
        const t = at(p.u);
        const cy = pitch * drawn(t) + (holeK0 + p.i) * pitch;
        const grow = Math.max(0, Math.min(1, (holeHigh - cy) / 0.14)) * Math.max(0, Math.min(1, (cy - holeLow) / 0.14));
        const y = cy + tug(t);
        p.x += waveX(cy, t);
        p.y += y;
        p.z *= wrapZ(y) + 0.024;
        p.size = hole * grow;
      },
    });

    // The stitching is crooked and uneven while the strap hangs slack and runs straight when it is taut.
    const stitchPitch = 0.2 * fx.p.stitching * Math.sqrt(chunk);
    const stitchLow = bottom + 0.14;
    const stitchHigh = top - 0.12;
    const stitchInset = 0.075 * Math.sqrt(chunk);
    const stitchK0 = Math.floor((stitchLow - pitch * P * 1.4) / stitchPitch - 0.5);
    const stitchK1 = Math.floor(stitchHigh / stitchPitch - 0.5);
    const stitchesPerRow = Math.max(1, stitchK1 - stitchK0 + 1);
    fx.sprites({
      name: 'stitching', sprite: 'disc', count: 2 * stitchesPerRow, life: DURATION, flight: mount,
      size: 0.03 * chunk, sizeOver: 1, alphaOver: strapAlpha, color: thread, glow: 0,
      each(p) {
        const row = p.i < stitchesPerRow ? -1 : 1;
        const k = stitchK0 + (p.i % stitchesPerRow);
        const t = at(p.u);
        const cy = pitch * drawn(t) + (k + 0.5) * stitchPitch;
        if (cy < stitchLow || cy > stitchHigh) { p.size = 0; return; }
        const pulled = Math.min(1, drawn(t) / P);
        const wNow = w0 * (1 - 0.14 * pulled);
        const wob = Math.max(0, 1 - 1.4 * pulled);
        const zig = wob * 0.055 * Math.sin(k * 2.9 + phase * 3 + row * 1.7);
        const tilt = wob * 0.55 * Math.sin(k * 1.7 + row * 2.1 + phase);
        const y = cy + tug(t);
        p.x += waveX(cy, t) + row * (wNow * 0.5 - stitchInset) + zig;
        p.y += y;
        p.z *= wrapZ(y) + 0.026;
        p.size = 0.03 * chunk;
        p.aspect = (0.05 * fx.p.stitching) / (0.03 * chunk);
        p.rot = Math.PI / 2 - Math.atan(tilt);
      },
    });

    // The buckle sits at the top of the strap: its prong lifted while the leather is drawn up, and snaps shut at the end.
    const bs = fx.p.buckleSize;
    // Flat themes cannot fade the buckle, so it grows in and shrinks out with the strap.
    const ends = strapAlpha;
    const openAt = (t: number): number => {
      if (t < click) return 1;
      const x = Math.min(1, (t - click) / 0.08);
      return Math.max(-0.15, 1 - ease.outBack(x));
    };
    // The buckle plate is laid on the curved leather, facing out along the barrel's normal at the buckle.
    const buckleZ = wrapZ(buckleY);
    const ny = (buckleY - midY) / (halfH * halfH);
    const nz = buckleZ / (wrap * wrap);
    const nLen = Math.hypot(ny, nz) || 1;
    const buckleNormal: Vec3 = [0, ny / nLen, nz / nLen];
    fx.shape(girthBucklePlate, {
      name: 'buckle', size: [(u) => 0.44 * bs * ends(u), (u) => 0.44 * bs * ends(u)],
      pos: [0, buckleY, buckleZ + 0.035], facing: buckleNormal,
      color: 'accent', color2: 'core', alpha: strapAlpha, glow: 0.35,
      p: {
        open: (u) => openAt(at(u)), glint: (u) => Math.max(0, 1 - Math.abs(at(u) - click - 0.05) / 0.16),
        frameW: 0.34 * bs, frameH: 0.26 * bs, bar: 0.07 * bs,
      },
    });

    // ---- the saddle: an arch over the top of the strap, which sinks and settles after the click
    const settle = fx.p.settle;
    const dipAt = (t: number): number => {
      const r = Math.max(0, t - click);
      return settle * (0.11 * Math.sin(r * 10) * Math.exp(-r * 4.5) + 0.04 * (1 - Math.exp(-r * 9)));
    };
    const saddleY = H + 0.02;
    fx.ribbon({
      name: 'saddle', segments: 32, width: 0.2, alpha: fade(0.06, 0.18), color: ['secondary', 'primary', 'secondary'], glow: 0.2,
      taper: (s) => Math.min(1, 0.3 + 4 * Math.min(s, 1 - s)),
      path: (s, u) => {
        const x = (s - 0.5) * 2 * ARCH;
        return [x, saddleY + 0.16 * (1 - (x / ARCH) ** 2) - dipAt(at(u)), -0.38 * (x / ARCH) ** 2];
      },
    });
    // A folded billet runs down from the arch and around the upper bar.
    const billetLow = buckleY + 0.26 * bs * buckleNormal[2];
    const billetZ = buckleZ + 0.035 - 0.26 * bs * buckleNormal[1] + 0.02;
    fx.sprites({
      name: 'saddle', sprite: 'disc', count: 16, life: DURATION, flight: mount,
      size: 0.069, sizeOver: 1, alphaOver: fade(0.06, 0.18), color: shade, glow: 0.1,
      each(p) {
        const s = p.i / Math.max(1, p.n - 1);
        const crown = saddleY + 0.16 - dipAt(at(p.u));
        p.y += crown + s * (billetLow - crown);
        p.z *= billetZ * Math.pow(s, 1.7) + 0.06 * Math.sin(Math.PI * s) * (1 - 0.4 * s);
        p.size = 0.069 * ends(p.u);
        p.aspect = 2.2 * bs;
        p.rot = 0;
      },
    });

    // ---- the click: a ring, sparks and a short light at the buckle
    const clickZ = buckleZ + 0.07;
    if (flat) {
      fx.shape(solidRing, {
        name: 'click', at: click, dur: 0.26, pos: [0, buckleY, clickZ], size: 0.55, color: 'core', color2: 'accent', glow: 0,
        p: { radius: ramp(0.2, 0.9, ease.outCubic), width: ramp(0.2 * chunk, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'click', at: click, dur: 0.26, pos: [0, buckleY, clickZ], size: 0.55, color: 'core', color2: 'accent', alpha: keys([0, 0.9], [1, 0]), glow: 0.9,
        p: { radius: ramp(0.2, 0.9, ease.outCubic), width: ramp(0.2, 0.03, ease.out) },
      });
    }
    fx.sprites({
      name: 'click', at: click, sprite: 'spark', count: fx.p.sparks * n, emit: 0.03, life: [0.16, 0.34], from: { shape: 'disc', r: 0.12, at: [0, buckleY] },
      flight: { from3d: { shape: 'sphere', r: 0.12, at: [0, buckleY, clickZ] }, dragZ: 4 },
      speed: [2, 4.6], drag: 5, gravity: 4, size: flat ? [0.035, 0.06] : [0.05, 0.09], aspect: flat ? [1.5, 2.4] : [2.5, 4.5], sizeOver: keys([0, 1], [0.7, 0.6], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 1,
    });
    fx.light({ name: 'click', at: click, dur: 0.3, pos: [0, buckleY], color: 'core', intensity: keys([0, 0], [0.12, 1], [1, 0]), radius: 2.2 });

    // ---- the sheen: a slanted gleam that runs up the wet leather as the saddle settles
    const gleam = 0.14 * fx.p.sheen;
    fx.ribbon({
      name: 'sheen', at: click + 0.04, dur: 0.62, segments: 16, color: ['accent', 'core', 'accent'], glow: 0.5,
      alpha: keys([0, 0], [0.12, 0.85], [0.8, 0.85], [1, 0]),
      width: 2 * gleam / Math.sqrt(1.25),
      taper: (s) => Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 4)),
      path: (s, u) => {
        const t = Math.min(DURATION, click + 0.04 + u * 0.62);
        const yAt = bottom + 0.1 + (top - 0.62 - bottom) * ease.inOut(u);
        const x = waveX(yAt, t) + (2 * s - 1) * 0.36 * widthAt(t);
        const y = yAt + 0.5 * (x - waveX(yAt, t)) + tug(t);
        return [x, y, wrapZ(y) + 0.03];
      },
    });

    // ---- the dust the saddle shakes out as it settles
    fx.field({
      from3d: { shape: 'box', w: 2.4, h: 0.06, d: 0.46, at: [0, saddleY - 0.12, -0.18] },
      flow: { strength: 0.1, z: 0.3 }, dragZ: 1.6,
      name: 'dust', at: click + 0.06, sprite: 'puff', count: fx.p.dust * n, emit: 0.08, life: [0.35, 0.55],
      from: { shape: 'line', from: [-1.2, saddleY - 0.12], to: [1.2, saddleY - 0.12] }, dir: -Math.PI / 2, spread: 1.4, speed: [0.25, 0.85],
      gravity: 0.5, drag: 2.4, size: [0.1, 0.19], sizeOver: pix ? keys([0, 0.5], [0.3, 1], [1, 0]) : ramp(0.5, 1.2, ease.out),
      alphaOver: pix || flat ? undefined : fade(0.1, 0.6), alpha: 0.7, color: ['secondary', 'accent'], glow: 0.15,
    });

    // ---- sound: a creak for each pull, the click, the saddle settling
    for (let k = 0; k < P; k += 1) {
      fx.sound('sweep', { at: START + k * gap, pitch: 0.55 + 0.06 * k, volume: 0.35 });
    }
    fx.sound('hit', { at: click, pitch: 2.2, volume: 0.7 });
    fx.sound('pop', { at: click + 0.1, pitch: 0.55, volume: 0.45 });
    fx.feel({ at: click, shake: 0.05 });
  },
});
