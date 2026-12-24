import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { cityMap, mapPin, zoomReticle } from '../../shapes/map-zoom-route.ts';

type Param = 'zoom' | 'blocks' | 'coast' | 'routeBend' | 'routeWidth' | 'markerSize' | 'zoomTime';

const DURATION = 3;
const HALF = 2.6;       // half-size of the map card quad in effect units (the effect extent)
const WIN = 0.855;      // half-size of the map window inside that quad, in uv units
const CARD = WIN * HALF; // map-unit scale in effect units
const EXIT0 = 0.82;     // normalized time the map starts to close
const EXIT1 = 0.94;     // normalized time the map is gone

/** Shared builder for the normal and reduced-motion builds so both tell the same story. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { zoom, blocks, coast, routeBend, routeWidth, markerSize, zoomTime } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(3, Math.min(8, Math.round(blocks)));
  const g = 2 / n;
  // The route sits in one grid cell near the centre of the map.
  const maxIdx = n - 2;
  const base = Math.max(0, Math.min(maxIdx, Math.floor((n - 1) / 2)));
  const i0 = Math.min(maxIdx, base + (fx.rand.next() < 0.5 ? 0 : 1));
  const j0 = Math.min(maxIdx, base + (fx.rand.next() < 0.5 ? 0 : 1));
  const x0 = -1 + i0 * g;
  const y0 = -1 + j0 * g;
  const x1 = x0 + g;
  const y1 = y0 + g;
  const cx = x0 + g * 0.5;
  const cy = y0 + g * 0.5;

  // The route runs along two streets of the cell from its lower-left to its upper-right intersection,
  // turning at the bottom-right or the top-left corner depending on the seed.
  const eastFirst = fx.rand.next() < 0.5;
  const cornerX = eastFirst ? x1 : x0;
  const cornerY = eastFirst ? y0 : y1;
  const u1x = (cornerX - x0) / g;
  const u1y = (cornerY - y0) / g;
  const u2x = (x1 - cornerX) / g;
  const u2y = (y1 - cornerY) / g;
  const r = clamp01(routeBend) * 0.42 * g;
  const leg = g - r;
  const arcLen = r * Math.PI * 0.5;
  const totalLen = 2 * leg + arcLen;
  const ox = cornerX - r * u1x + r * u2x;
  const oy = cornerY - r * u1y + r * u2y;
  const routeMap = (s: number): [number, number] => {
    const t = clamp01(s) * totalLen;
    if (t <= leg) return [x0 + u1x * t, y0 + u1y * t];
    if (t <= leg + arcLen) {
      const th = r > 1e-9 ? (t - leg) / r : 0;
      const cs = Math.cos(th);
      const sn = Math.sin(th);
      return [ox + r * (-u2x * cs + u1x * sn), oy + r * (-u2y * cs + u1y * sn)];
    }
    const rem = t - leg - arcLen;
    return [ox + r * u1x + u2x * rem, oy + r * u1y + u2y * rem];
  };

  // Zoom, pan and closing curves, all in normalized play time u.
  const tZoom0 = 0.12;
  const tZoom1 = Math.max(tZoom0 + 0.1, zoomTime);
  const progZ = (u: number): number => calm ? 1 : ease.outCubic(clamp01((u - tZoom0) / (tZoom1 - tZoom0)));
  const zoomAt = (u: number): number => 1 + (zoom - 1) * progZ(u);
  const appear = (u: number): number => calm ? 1 : ease.outCubic(clamp01((u - 0.008) / 0.067));
  const close = (u: number): number => {
    if (calm) return 1;
    const t = clamp01((u - EXIT0) / (EXIT1 - EXIT0));
    return (1 - t) * (1 - t);
  };
  // Reduced motion keeps the card still and lets it fade away slowly over the second half of the play.
  const calmFade = (u: number): number => calm ? 1 - ease.smooth(clamp01((u - 0.42) / 0.565)) : 1;
  const cardScale = (u: number): number => appear(u) * close(u);
  const toFx = (mx: number, my: number, u: number): [number, number] => {
    const z = zoomAt(u);
    const pan = progZ(u);
    const sc = cardScale(u);
    return [(mx - cx * pan) * z * CARD * sc, (my - cy * pan) * z * CARD * sc];
  };

  // One idea on a timeline: the map opens and zooms in on the route, the route draws, the pin lands and
  // marks the destination, a glint runs to it, and the reticle settles around the highlighted route.
  const routeStart = calm ? 0.12 : 0.20;
  const drawEnd = calm ? 0.24 : Math.max(routeStart + 0.12, tZoom1 + 0.04);
  const headAt = (u: number): number => calm ? 1 : ease.inOut(clamp01((u - routeStart) / (drawEnd - routeStart)));
  const pinAt = calm ? 0.26 : drawEnd + 0.02;
  const pinPop = (u: number): number => calm ? 1 : ease.outBack(clamp01((u - pinAt) / 0.1));
  const pinSize = (u: number): number => markerSize * k * cardScale(u) * Math.max(0, pinPop(u));
  const pinPos = (u: number): [number, number] => {
    const [tx, ty] = toFx(x1, y1, u);
    return [tx, ty + 0.88 * pinSize(u)];
  };
  const dotAt = calm ? 0.08 : routeStart - 0.02;
  const dotPop = (u: number): number => calm ? 1 : ease.outBack(clamp01((u - dotAt) / 0.08));

  // Sheen: a short bright window that sweeps the drawn route to the pin (static glint in reduced motion).
  const sheenStart = pinAt + 0.02;
  const sheenProg = (u: number): number => ease.inOut(clamp01((u - sheenStart) / 0.14));
  const sheenTail = calm ? 0.34 : (u: number) => 0.78 * sheenProg(u);
  const sheenHead = calm ? 0.60 : (u: number) => 0.78 * sheenProg(u) + 0.22;
  const sheenAmp = calm
    ? () => 1
    : keys([0, 0], [sheenStart, 0], [sheenStart + 0.025, 1], [1, 1]);
  const rw = (u: number): number => routeWidth * k * cardScale(u);

  // Markers and focus.
  const pingDur = calm ? 0.34 : 0.14;
  const ping1At = pinAt + 0.02;
  const ping2At = pinAt + (calm ? 0.14 : 0.10);
  const pingP = (at: number) => (u: number): number => clamp01((u - at) / pingDur);
  const p1 = pingP(ping1At);
  const p2 = pingP(ping2At);
  const ringAlpha = (at: number, p: (u: number) => number) => (u: number): number => {
    if (u < at) return 0;
    const t = p(u);
    return t >= 1 ? 0 : 1 - t;
  };
  const routeHalfEnd = (g * 0.5) * zoom * CARD;
  const reticleEnd = (routeHalfEnd + 0.32 * k) / 0.80;
  const reticleSize = (u: number): number => lerp(HALF * 0.98, reticleEnd, progZ(u)) * cardScale(u);

  fx.shape(cityMap, {
    name: 'map',
    size: (u) => HALF * cardScale(u),
    alpha: (u) => calmFade(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      zoom: (u) => zoomAt(u),
      pan: (u) => progZ(u),
      focusX: cx,
      focusY: cy,
      blocks: n,
      coast,
    },
  });

  const routePath = (s: number, u: number): [number, number] => {
    const [mx, my] = routeMap(s);
    return toFx(mx, my, u);
  };
  const routeAmp = (u: number): number => calm ? 1 : clamp01((u - routeStart) / 0.02);
  const routeSpec = {
    name: 'route', path: routePath, head: headAt, tail: 0, taper: () => 1, segments: 48,
    alpha: (u: number): number => close(u) * calmFade(u) * routeAmp(u),
  };
  fx.ribbon({ ...routeSpec, width: (u) => rw(u) * 1.45, color: 'ink', glow: 0 });
  fx.ribbon({ ...routeSpec, width: (u) => rw(u), color: 'primary', glow: 0.15 });
  fx.ribbon({ ...routeSpec, width: (u) => rw(u) * 0.52, color: 'core', glow: 0.2 });

  fx.ribbon({
    name: 'sheen', path: routePath, head: sheenHead, tail: sheenTail, taper: () => 1, segments: 48,
    width: (u) => rw(u) * 1.05 * sheenAmp(u), color: 'accent', glow: 0.3,
    alpha: (u: number): number => close(u) * calmFade(u) * sheenAmp(u),
  });

  fx.shape(zoomReticle, {
    name: 'focus',
    size: reticleSize,
    alpha: (u) => calmFade(u),
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.12,
  });

  fx.shape(disc, {
    name: 'marker',
    pos: (u) => toFx(x0, y0, u),
    size: (u) => 0.13 * k * cardScale(u) * dotPop(u),
    alpha: (u) => calmFade(u),
    color: 'primary', color2: 'core', glow: 0.2,
    p: { hole: -0.1, radius: 0.86, bloom: 0 },
  });

  const pingSpec = (at: number, p: (u: number) => number, color: 'accent' | 'primary', color2: 'primary' | 'accent') => ({
    name: 'marker',
    pos: (u: number): [number, number] => toFx(x1, y1, u),
    size: (u: number): number => 0.62 * k * cardScale(u),
    color, color2, glow: 0.15,
    alpha: (u: number): number => ringAlpha(at, p)(u) * calmFade(u),
    p: {
      radius: (u: number): number => 0.28 + 0.66 * ease.outCubic(p(u)),
      width: (u: number): number => 0.16 * (1 - 0.85 * clamp01(p(u))),
      bloom: 0.6,
    },
  });
  fx.shape(ring, pingSpec(ping1At, p1, 'accent', 'primary'));
  fx.shape(ring, pingSpec(ping2At, p2, 'primary', 'accent'));

  fx.shape(mapPin, {
    name: 'marker',
    pos: pinPos,
    size: pinSize,
    alpha: (u) => calmFade(u),
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.18,
  });

  fx.sound('whoosh', { at: 0.1, volume: 0.35, pitch: 0.9 });
  fx.sound('tick', { at: (calm ? 0.08 : routeStart) * DURATION, volume: 0.3, pitch: 1.1 });
  fx.sound('pop', { at: pinAt * DURATION, volume: 0.4, pitch: 1.05 });
}

export default defineEffect({
  id: 'ui.map-zoom-route',
  title: 'Map zoom to highlighted route',
  category: 'ui',
  use: 'Play over a navigation map panel when the view zooms in to frame a highlighted route and its destination pin.',
  find: {
    en: ['map zoom to highlighted route', 'navigation map zoom', 'route highlight zoom', 'zoom into map route', 'destination map focus'],
    zh: ['地图缩放到高亮路线', '导航地图缩放', '高亮路线聚焦', '地图放大到目的地'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: HALF,
  extentMax: HALF,
  kind: 'hud',
  objects: ['map'],
  params: {
    zoom: { default: 2.2, min: 1.5, max: 2.6, about: 'Final magnification of the map when it settles on the route.' },
    blocks: { default: 5, min: 4, max: 7, about: 'City blocks across the map, rounded to whole blocks.' },
    coast: { default: 0.45, min: 0, max: 1, about: 'Size of the coastal inlet biting into the map, 0 for dry land.' },
    routeBend: { default: 0.55, min: 0, max: 1, about: 'Roundness of the route turn, from a sharp corner to a curved bend.' },
    routeWidth: { default: 0.24, min: 0.16, max: 0.34, about: 'Thickness of the highlighted route in effect units.' },
    markerSize: { default: 0.44, min: 0.32, max: 0.48, about: 'Half-height of the destination pin in effect units.' },
    zoomTime: { default: 0.46, min: 0.30, max: 0.62, about: 'Fraction of the play spent zooming in before the pin lands.' },
  },
  variants: {
    inlet: {
      about: 'Zoom into a broad blue coastal inlet while the highlighted route traces along the shore.',
      colors: ['#6fe8ff', '#1d3f7a', '#2fa8e0', '#eaffff'],
      parts: { sheen: { colors: '#ffd166' } },
      params: { coast: 1, blocks: 4, zoom: 2.45, routeBend: 0.25, markerSize: 0.46, routeWidth: 0.26 },
    },
    quickScan: {
      about: 'A fast, tight zoom onto a thin route with a small pin and a dense street grid.',
      speed: 1.18,
      params: { zoomTime: 0.31, zoom: 2.55, blocks: 7, routeWidth: 0.17, markerSize: 0.34, routeBend: 0.9 },
    },
    goldenHour: {
      about: 'A warm amber city grid with a broad avenue route, a sharp bend and a large destination pin.',
      colors: ['#ff7a3d', '#9c2f1c', '#ffd166', '#fff2dc'],
      parts: { sheen: { colors: '#fff6d8' } },
      params: { routeWidth: 0.33, markerSize: 0.47, routeBend: 0.05, zoom: 1.65, zoomTime: 0.6, coast: 0 },
    },
    harbor: {
      about: 'A dusk harbour inlet in violet and pink where the route swings round a corner beside the water.',
      colors: ['#ff5fd2', '#4b2ea8', '#37d9ff', '#fff0ff'],
      params: { coast: 0.85, blocks: 6, zoom: 2.35, routeBend: 0.8, markerSize: 0.46 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
