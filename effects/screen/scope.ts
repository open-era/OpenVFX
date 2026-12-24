import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { scopeBezel, scopeGlint, scopeMask, scopeReticle } from '../../shapes/scope.ts';

type Params = 'radius' | 'sway' | 'zoom' | 'rim' | 'thickness' | 'ticks' | 'glint' | 'tint';

/** Four seconds: one calm breathing figure-eight cycle, a whole number of drawings at both 15 fps (60) and 12 fps (48). */
const PERIOD = 4;
/** Seconds after stop() for the scope mask to open outward past the screen edges and fade away. */
const RELEASE = 0.45;
const EXTENT = 4;

/** Smooth outward opening curve on stop(): expands clear view past screen corners so the mask pulls back cleanly. */
const openOut = (u: number): number => 1 + 2.4 * ease.in(u);

/** Shared builder for full and reduced-motion versions; `calm` holds the view steady without breathing sway. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, sway, zoom, rim, thickness, ticks, glint, tint } = fx.p;
  const px = fx.look.theme.pixel;
  const chunk = fx.look.chunk;
  const swaySign = fx.rand.sign();
  const glintStart = 0.55 + fx.rand.next() * 0.95;

  // Live 'sway' input (breathing amplitude) and 'zoom' input (tightens view radius and shadow edge).
  const swayAmp = (): number => (calm ? 0 : Math.max(0, Math.min(0.22, fx.input('sway', sway))));
  const zoomVal = (): number => Math.max(0, Math.min(1, fx.input('zoom', zoom)));
  // Higher zoom gently narrows the clear view radius (up to 16% tighter at zoom = 1).
  const viewRadius = (): number => radius * (1 - 0.16 * zoomVal());

  // Smooth Lissajous figure-eight breathing sway, seamless across every PERIOD boundary (0 at u = 0 and u = 1).
  const swayX = (u: number): number => swaySign * swayAmp() * Math.sin(u * TAU);
  const swayY = (u: number): number => swayAmp() * 0.52 * Math.sin(2 * u * TAU);

  // Standing layers hand off immediately on stop() to their matching when:'stop' layers, because core/layers.ts
  // postLayer does not apply close.p to fx.post layers — using when:'stop' lets the mask & bezel genuinely open outward!
  const handOff = { alpha: 0 };
  const rimWidth = rim * (px > 0 ? 1 : Math.sqrt(chunk));
  const wireThick = thickness * (px > 0 ? 1 : Math.sqrt(chunk));

  // ---- 1. Whole-screen dark scope housing mask with zoom-tightened eye-relief shadow edge.
  const maskRecol = fx.recoloured('mask') ? 1 : 0;
  fx.post(scopeMask, {
    name: 'mask',
    anchored: true,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    p: { radius: viewRadius, open: 1, sx: swayX, sy: swayY, zoom: zoomVal, tint, recol: maskRecol, px },
    close: handOff,
  });
  fx.post(scopeMask, {
    name: 'mask',
    when: 'stop',
    dur: RELEASE,
    anchored: true,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 1], [0.22, 0.90], [0.90, 0]),
    p: { radius: viewRadius, open: openOut, sx: 0, sy: 0, zoom: zoomVal, tint, recol: maskRecol, px },
  });

  // ---- 2. Faint optical lens glint drifting smoothly across the curved inner edge of the glass.
  if (glint > 0) {
    fx.post(scopeGlint, {
      name: 'glint',
      anchored: true,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      alpha: 1,
      p: {
        radius: viewRadius,
        open: 1,
        sx: swayX,
        sy: swayY,
        // Smooth drift back and forth along the upper glass arc, seamless across u = 0..1.
        angle: (u) => (calm ? glintStart : glintStart + 0.58 * Math.sin(u * TAU)),
        strength: glint,
        px,
      },
      close: handOff,
    });
    fx.post(scopeGlint, {
      name: 'glint',
      when: 'stop',
      dur: RELEASE,
      anchored: true,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      alpha: keys([0, 1], [0.55, 0]),
      p: { radius: viewRadius, open: openOut, sx: 0, sy: 0, angle: glintStart, strength: glint, px },
    });
  }

  // ---- 3. Machined optical bezel ring with 12 compass notches and inner coating lip framing the clear view.
  fx.post(scopeBezel, {
    name: 'bezel',
    anchored: true,
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: 1,
    p: { radius: viewRadius, open: 1, sx: swayX, sy: swayY, rim: rimWidth, zoom: zoomVal, px },
    close: handOff,
  });
  fx.post(scopeBezel, {
    name: 'bezel',
    when: 'stop',
    dur: RELEASE,
    anchored: true,
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: keys([0, 1], [0.72, 0]),
    p: { radius: viewRadius, open: openOut, sx: 0, sy: 0, rim: rimWidth, zoom: zoomVal, px },
  });

  // ---- 4. Crisp sniper crosshair with duplex outer posts, rangefinder ticks, stadia brackets and aiming dot.
  fx.post(scopeReticle, {
    name: 'reticle',
    anchored: true,
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: 1,
    p: { radius: viewRadius, open: 1, sx: swayX, sy: swayY, thick: wireThick, ticks: Math.round(ticks), zoom: zoomVal, px },
    close: handOff,
  });
  fx.post(scopeReticle, {
    name: 'reticle',
    when: 'stop',
    dur: RELEASE,
    anchored: true,
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    alpha: keys([0, 1], [0.52, 0]),
    p: {
      radius: viewRadius,
      open: (u) => 1 + 0.45 * ease.out(u),
      sx: 0,
      sy: 0,
      thick: wireThick,
      ticks: Math.round(ticks),
      zoom: zoomVal,
      px,
    },
  });

  // ---- Sound and subtle optic zoom feel.
  fx.sound('sweep', { volume: 0.45, pitch: 1.18 });
  fx.sound('whoosh', { at: 0.04, volume: 0.2, pitch: 1.45 });
  fx.sound('sweep', { when: 'stop', volume: 0.35, pitch: 0.82 });
  if (!calm) {
    fx.feel({ zoom: 0.05 });
  }
}

export default defineEffect({
  id: 'screen.scope',
  title: 'Sniper scope',
  category: 'screen',
  kind: 'hud',
  objects: ['bezel'],
  use: 'Looking down a rifle scope: a dark optical mask surrounds a swaying clear view with a rangefinder crosshair and drifting lens glint. Drive "sway" and "zoom" live with handle.set and stop when lowering the scope.',
  find: {
    en: ['sniper scope', 'rifle scope', 'scope', 'aim down sights', 'ads', 'crosshair', 'reticle', 'binoculars', 'zoom view', 'sniper overlay'],
    zh: ['狙击镜', '瞄准镜', '倍镜', '准星', '开镜', '狙击视野', '全屏遮罩'],
  },
  events: [],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.16,
  extent: EXTENT,
  params: {
    radius: { default: 0.68, min: 0.38, max: 0.88, about: 'Radius of the round clear view in the middle, as a share of half the screen height.' },
    sway: { default: 0.055, min: 0, max: 0.14, about: 'Breathing figure-eight sway of the scope view, as a share of half the screen height; 0 holds it still. Also driven live by handle.set("sway", n).' },
    zoom: { default: 0.45, min: 0, max: 1, about: 'Magnification tightness: higher values narrow the view slightly and tighten the dark ring\'s inner shadow edge. Also driven live by handle.set("zoom", n).' },
    rim: { default: 0.038, min: 0.016, max: 0.085, about: 'Width of the machined optical bezel ring around the clear view, as a share of half the screen height.' },
    thickness: { default: 1, min: 0.55, max: 2.2, about: 'Thickness of the crosshair wires, outer duplex posts and rangefinder ticks.' },
    ticks: { default: 4, min: 0, max: 8, about: 'Small rangefinder ticks along each arm of the crosshair; 0 leaves plain crosshairs. Rounded to a whole number.' },
    glint: { default: 0.65, min: 0, max: 1.5, about: 'Brightness of the faint lens glint drifting along the edge of the glass; 0 for none.' },
    tint: { default: 0.1, min: 0, max: 0.75, about: 'How much the dark outer scope mask takes the theme\'s deep colour: 0 is plain dark ink, 0.75 a richly tinted housing.' },
  },
  variants: {
    thermal: {
      about: 'A thermal imaging optic: deep indigo housing, bold amber-orange bezel and glowing gold rangefinder ticks.',
      colors: ['#1d1145', '#ff6a00', '#ffe44d'],
      params: { radius: 0.74, rim: 0.06, thickness: 1.4, ticks: 6, glint: 0.9, tint: 0.6 },
    },
    nightVision: {
      about: 'A phosphor-green night scope: dark olive housing, glowing emerald bezel and fine low-sway mil-dot reticle.',
      colors: ['#0c2e14', '#22a63f', '#8aff70'],
      params: { radius: 0.78, sway: 0.03, rim: 0.05, ticks: 6, glint: 1.1 },
    },
    longRange: {
      about: 'High-magnification sniper glass: tight narrow tunnel view, crisp shadow edge, dense range ticks and steadier breathing.',
      params: { radius: 0.50, zoom: 0.95, sway: 0.035, ticks: 8, thickness: 0.85, rim: 0.065 },
    },
    cyber: {
      about: 'A holographic sci-fi optic: wide cyan-magenta rim, bold glowing reticle and sweeping neon lens glint.',
      colors: ['#1b0e3d', '#00e5ff', '#ff2de0'],
      params: { radius: 0.82, rim: 0.07, thickness: 1.6, glint: 1.35, sway: 0.08 },
    },
    clean: {
      about: 'A minimal optical scope: plain dark mask, thin crosshair with no range ticks and no lens glint.',
      params: { tint: 0, ticks: 0, glint: 0, rim: 0.024, thickness: 0.75 },
      parts: { glint: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
