import { bump, clamp01, defineEffect, ease } from '../../core/index.ts';
import {
  BULB_BASE, ENVELOPE_PROFILE, FILM_BANDS, PANE_LIFT, glassEnvelope, paneSlab, screwBase, silveredGlass, silverGlint,
} from '../../shapes/bulb-silvering.ts';
import type { ProfilePoint } from '../../shapes/bulb-silvering.ts';

/** Glass silhouette radius at height y (effect units before size), from the envelope lathe profile. */
function radiusAt(y: number): number {
  const p = ENVELOPE_PROFILE;
  if (y <= p[0]![1] || y >= p[p.length - 1]![1]) return 0;
  for (let i = 0; i < p.length - 1; i += 1) {
    const a = p[i]!;
    const b = p[i + 1]!;
    if (y >= a[1] && y <= b[1]) return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  }
  return 0;
}

/**
 * Where the coating front (`slope · x − qy + 0.33 (x² + qy²) = front`) crosses the front
 * half of the glass envelope at horizontal position x. Null when it misses the glass.
 */
function frontAt(x: number, front: number, slope: number): readonly [number, number, number] | null {
  const c = 0.33 * x * x + slope * x - front;
  const d = 1 - 1.32 * c;
  if (!(d > 0)) return null;
  const qy = (1 - Math.sqrt(d)) / 0.66;
  const y = qy + 0.20;
  const r = radiusAt(y);
  if (r <= 0 || Math.abs(x) > r) return null;
  const z = Math.sqrt(Math.max(0, (r + 0.015) ** 2 - x * x));
  return [x, y, z];
}

/** Flow values covered by one shell band, including the coating grain's wobble. */
function flowRange(profile: readonly ProfilePoint[], slope: number, grain: number): readonly [number, number] {
  let lo = Infinity;
  let hi = -Infinity;
  for (const [r, y] of profile) {
    const qy = y - 0.20;
    const xm = -slope / 0.66;
    const xs = Math.abs(xm) <= r ? [-r, xm, r] : [-r, 0, r];
    for (const x of xs) {
      const f = slope * x - qy + 0.33 * (x * x + qy * qy);
      if (f < lo) lo = f;
      if (f > hi) hi = f;
    }
  }
  const m = grain * 0.5;
  return [lo - m, hi + m];
}

export default defineEffect({
  id: 'light.bulb-silvering', category: 'light', title: 'Silver flash on bulb glass',
  use: 'Place at the screw base of a standing flashbulb as a bright front plates the inner glass with a silver mirror.',
  find: {
    en: ['silver flash coating bulb glass', 'silvered light bulb', 'flashbulb mirror film', 'glass metallization', 'silvering glass'],
    zh: ['灯泡玻璃镀银闪光', '银镜反应', '玻璃银膜', '灯泡内壁镀银'],
  },
  events: ['ui.ready'], kind: 'sweep', objects: ['glass', 'reflections'],
  timing: 'once', duration: 1.2, center: [0, 1.3], extent: 1.75, extentMax: 3.4,
  params: {
    radius: { default: 1.55, min: 1, max: 2.1, about: 'Half-size of the glass and its reflections.' },
    sweep: { default: 0.43, min: 0.26, max: 0.65, about: 'Seconds for the film to spread over the glass.' },
    slope: { default: 0.48, min: -0.9, max: 0.9, about: 'Tilt of the coating front across the glass.' },
    band: { default: 0.079, min: 0.035, max: 0.16, about: 'Thickness of the incandescent edge.' },
    rim: { default: 0.038, min: 0.024, max: 0.066, about: 'Thickness of the glass rim and its reflected arcs.' },
    grain: { default: 0.092, min: 0.01, max: 0.32, about: 'Unevenness of the advancing edge of the film.' },
    count: { default: 3, min: 1, max: 6, about: 'Number of points that catch the light as the film settles.' },
    glint: { default: 0.25, min: 0.13, max: 0.34, about: 'Length of a specular ray relative to the glass.' },
    imprint: { default: 0, min: 0, max: 1, about: 'At half or more, plate a fingerprint on a pane instead of the bulb.' },
  },
  variants: {
    glassImprint: { about: 'A quick scan flashes a silver fingerprint onto a flat pane of glass.',
      params: { imprint: 1, sweep: 0.31, band: 0.13, count: 1, slope: -0.32 }, colors: ['#9fe9ff', '#478eaf', '#d4feff', '#ffffff'] },
    copper: { about: 'A slow, ragged copper deposit crawls in from the opposite side of a large bulb.',
      params: { radius: 1.85, slope: -0.82, grain: 0.29, sweep: 0.63, band: 0.046 }, colors: ['#f8a369', '#702944', '#ffd29e', '#fff5d7'] },
    pinFlash: { about: 'A tiny indicator bulb catches a single broad flash and goes out quickly.',
      params: { radius: 1.04, sweep: 0.27, count: 1, glint: 0.34, band: 0.15, rim: 0.062 }, speed: 1.35 },
  },
  build(fx) {
    const { radius, sweep, slope, band, rim, grain, count, glint, imprint } = fx.p as
      Record<'radius' | 'sweep' | 'slope' | 'band' | 'rim' | 'grain' | 'count' | 'glint' | 'imprint', number>;
    const calm = fx.reduced;
    const span = radius * Math.sqrt(fx.intensity);
    const pane = Math.round(imprint);
    const shift = fx.rand.range(-2.8, 2.8);
    const travel = calm ? 0.62 : sweep;
    const progress = (u: number) => clamp01((u * fx.duration - 0.072) / travel);
    const size = (u: number) => span * (0.78 + 0.22 * ease.outCubic(clamp01(u / 0.1))) *
      (1 - ease.inOut(clamp01((u - 0.68) / 0.27)));
    const surface = {
      slope, band: calm ? band * 0.57 : band, rim, shift, grain, imprint: pane,
      front: (u: number) => -0.84 + 2.14 * progress(u),
      polish: (u: number) => calm ? 0.5 : ease.out(clamp01(u / 0.73)),
    };
    const glassHigh = fx.recoloured('glass') ? 'accent' : 'core';

    if (pane) {
      // The imprint variant plates a flat pane: a solid glass slab standing upright in space,
      // with the original shader glass, film, flash and reflection passes on its face.
      const panePos = (u: number): [number, number, number] => [0, PANE_LIFT * size(u), 0];
      fx.mesh({
        name: 'glass', dur: fx.duration, geometry: paneSlab, pos: [0, 0, 0], size,
        color: 'primary', color2: 'secondary', color3: glassHigh,
        rim: 0.55, emissive: 0.06, fallback: 'none',
      });
      fx.shape(silveredGlass, { name: 'glass', size, dur: fx.duration, pos: panePos, facing: 'upright',
        color: 'primary', color2: 'secondary', color3: glassHigh,
        p: { ...surface, layer: 0, tint: fx.recoloured('glass') ? 1 : 0.38 } });
      fx.shape(silveredGlass, { name: 'film', size, dur: fx.duration, pos: panePos, facing: 'upright',
        color: 'primary', color2: 'secondary', color3: fx.recoloured('film') ? 'accent' : 'core',
        p: { ...surface, layer: 1, tint: fx.recoloured('film') ? 1 : 0.14 } });
      fx.shape(silveredGlass, { name: 'flash', size, dur: fx.duration, pos: panePos, facing: 'upright',
        color: 'accent', color2: 'secondary', color3: 'core', glow: calm ? 0.05 : 0.55,
        p: { ...surface, layer: 2, tint: fx.recoloured('flash') ? 1 : 0.17 } });
      fx.shape(silveredGlass, { name: 'reflections', size, dur: fx.duration, pos: panePos, facing: 'upright',
        color: 'primary', color2: 'secondary', color3: 'core',
        p: { ...surface, layer: 3, tint: fx.recoloured('reflections') ? 1 : 0.28 } });
    } else {
      // ---- 1. The bulb: lathe-turned glass envelope standing upright in space at the effect origin. ----
      fx.mesh({
        name: 'glass', dur: fx.duration, geometry: glassEnvelope, pos: [0, 0, 0], size,
        color: 'secondary', color2: 'primary', color3: glassHigh,
        rim: 0.5, emissive: 0.05, fallback: 'none',
      });
      // The metal screw base sits under the neck, its lathe profile carrying the ridged thread and contact tip.
      fx.mesh({
        name: 'glass', dur: fx.duration, geometry: screwBase, pos: [0, 0, 0], size,
        color: 'accent', color2: 'primary', color3: 'core',
        rim: 0.45, emissive: 0.04, fallback: 'none',
      });
      // The filament wire: one ribbon up the left lead, across the coiled bridge and down the right lead.
      fx.ribbon({
        name: 'glass', dur: fx.duration, segments: 24, color: glassHigh, glow: 0.3,
        width: (u: number) => 0.036 * size(u),
        alpha: (u: number) => clamp01(size(u) / span),
        taper: (s: number) => 0.55 + 0.45 * Math.sin(Math.PI * clamp01(s)),
        path: (s: number, u: number): [number, number, number] => {
          const sc = size(u);
          let x: number;
          let y: number;
          let z: number;
          if (s < 0.3) {
            const k = s / 0.3;
            y = -0.544 + 0.688 * k;
            x = -(0.087 + 0.19 * (y + 0.34));
            z = 0.16;
          } else if (s > 0.7) {
            const k = (1 - s) / 0.3;
            y = -0.544 + 0.688 * k;
            x = 0.087 + 0.19 * (y + 0.34);
            z = 0.16;
          } else {
            const k = (s - 0.3) / 0.4;
            x = -0.185 + 0.37 * k;
            y = 0.145 - 0.035 * Math.cos(13 * x);
            z = 0.16 + 0.10 * Math.sin(13 * x);
          }
          return [x * sc, (y + BULB_BASE) * sc, z * sc];
        },
      });

      // ---- 2. The silver film: three shell bands of the envelope that dissolve in, top to bottom,
      //         as the coating front crosses each band's flow range. ----
      for (const b of FILM_BANDS) {
        const [fLo, fHi] = flowRange(b.profile, slope, grain);
        const fSpan = Math.max(0.25, fHi - fLo);
        fx.mesh({
          name: 'film', dur: fx.duration, geometry: b.geometry, pos: [0, 0, 0], size,
          color: 'core', color2: 'primary', color3: fx.recoloured('film') ? 'accent' : 'core',
          rim: 0.45, emissive: 0.03,
          erode: (u: number) => 1 - clamp01((surface.front(u) - fLo) / fSpan),
          fallback: 'none',
        });
      }

      // ---- 3. The incandescent front: a band of light tracing the coating line around the bulb's front. ----
      const xLimits = (front: number): readonly [number, number] | null => {
        let lo = NaN;
        let hi = NaN;
        for (let i = 0; i <= 32; i += 1) {
          const x = -0.63 + (1.26 * i) / 32;
          if (frontAt(x, front, slope)) {
            if (Number.isNaN(lo)) lo = x;
            hi = x;
          }
        }
        return Number.isNaN(lo) ? null : [lo, hi];
      };
      fx.ribbon({
        name: 'flash', dur: fx.duration, segments: 16,
        color: ['accent', 'core', 'accent'], glow: calm ? 0.05 : 0.55,
        alpha: (u: number) => clamp01(size(u) / span),
        taper: (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(s))), 0.55),
        width: (u: number) => {
          const front = surface.front(u);
          const on = clamp01((front + 0.6) / 0.14) * clamp01((1.1 - front) / 0.16);
          return surface.band * 2.0 * size(u) * on;
        },
        path: (s: number, u: number): [number, number, number] => {
          const front = surface.front(u);
          const sc = size(u);
          const lim = xLimits(front);
          if (!lim) return [0, (0.2 + BULB_BASE) * sc, 0];
          const x = lim[0] + (lim[1] - lim[0]) * s;
          const p = frontAt(x, front, slope);
          if (!p) return [0, (0.2 + BULB_BASE) * sc, 0];
          return [p[0] * sc, (p[1] + BULB_BASE) * sc, p[2] * sc];
        },
      });

      // ---- 4. Two curved reflected windows on the mirror's front surface: upper-left rail and lower-right fleck. ----
      const arc = (cy: number, rr: number, a0: number, a1: number, zz: number) =>
        (s: number, u: number): [number, number, number] => {
          const a = a0 + (a1 - a0) * s;
          const sc = size(u);
          return [rr * Math.cos(a) * sc, (cy + rr * Math.sin(a) + BULB_BASE) * sc, zz * sc];
        };
      const railZ = Math.sqrt(0.61 * 0.61 - 0.508 * 0.508) + 0.02;
      const fleckZ = Math.sqrt(0.61 * 0.61 - 0.52 * 0.52) + 0.02;
      fx.ribbon({
        name: 'reflections', dur: fx.duration, segments: 12, color: ['primary', 'core', 'primary'],
        glow: calm ? 0.1 : 0.25, width: (u: number) => 1.7 * rim * size(u),
        alpha: (u: number) => clamp01(size(u) / span),
        path: arc(0.20, 0.508, 2.25, 3.00, railZ),
      });
      fx.ribbon({
        name: 'reflections', dur: fx.duration, segments: 8, color: ['primary', 'core', 'primary'],
        glow: calm ? 0.1 : 0.25, width: (u: number) => rim * size(u),
        alpha: (u: number) => clamp01(size(u) / span),
        path: arc(0.20, 0.52, -0.60, -0.075, fleckZ),
      });
      // A bright window streak arching over the mirror's upper face.
      fx.ribbon({
        name: 'reflections', dur: fx.duration, segments: 12,
        color: ['primary', 'core', 'primary'], glow: calm ? 0.12 : 0.35,
        width: (u: number) => 0.075 * size(u),
        alpha: (u: number) => clamp01(size(u) / span),
        taper: (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(s))), 0.8),
        path: (s: number, u: number): [number, number, number] => {
          const sc = size(u);
          const k = clamp01(s);
          const qx = -0.30 + 0.72 * k;
          const qy = 0.36 - 0.30 * k + 0.16 * (k - 0.45) * (k - 0.45);
          const rr = 0.61 * 0.61 - qx * qx - qy * qy;
          const z = Math.sqrt(Math.max(0, rr)) + 0.02;
          return [qx * sc, (qy + 0.20 + BULB_BASE) * sc, z * sc];
        },
      });
    }

    // ---- 5. Specular glints catching the light at points on the bulb's (or pane's) front surface. ----
    const points = calm ? 1 : Math.max(1, Math.round(count * fx.intensity));
    for (let i = 0; i < points; i++) {
      const angle = 2.29 - i * 2.4 + fx.rand.range(-0.22, 0.22);
      const r = pane ? 0.41 : 0.56;
      const x = r * Math.cos(angle);
      const y = r * Math.sin(angle) + (pane ? 0 : 0.2);
      const at = 0.072 + travel * clamp01((0.84 + slope * x - y + 0.2 + 0.33 * r * r) / 2.14);
      const ray = span * glint * (i === 0 ? 1 : fx.rand.range(0.45, 0.75));
      let z: number;
      let posY: number;
      if (pane) { z = 0.1 * span; posY = (y + PANE_LIFT) * span; }
      else {
        const qx = x;
        const qy = y - 0.2;
        z = (Math.sqrt(Math.max(0, 0.61 * 0.61 - qx * qx - qy * qy)) + 0.03) * span;
        posY = (y + BULB_BASE) * span;
      }
      fx.shape(silverGlint, { name: 'glints', at, dur: calm ? 0.32 : 0.21,
        pos: [x * span, posY, z], rot: fx.rand.range(-0.27, 0.27),
        size: u => ray * bump(0.36)(u) * (calm ? 0.52 : 1),
        color: 'core', color2: 'accent', glow: calm ? 0 : 0.42 });
    }
    fx.sound('sweep', { at: 0.075, volume: 0.32, pitch: 1.42 });
    fx.sound('sparkle', { at: 0.08 + sweep * 0.46, volume: 0.48, pitch: 1.32 });
  },
});
