// Shapes for ambient.grill-hot-spots: the charcoal bed under a grill, the metal grate that sits on it,
// and one irregular thermal hot spot lying on the grate (white-hot core, gold band, cooler fringe).
// All three are drawn on the ground plane and repeat cleanly over a loop period.
import { defineShape } from '../core/define.ts';

/**
 * The charcoal bed beneath the grate: a mottled dark crust of cold ash and char, with glowing ember seams
 * that breathe slowly at different phases across the bed.
 * c0: cool ash crust (accent), c1: glowing ember seams (primary), c2: deep char and seam shadows (secondary).
 */
export const grillHotBed = defineShape({
  name: 'grill-hot-bed',
  about: 'A mottled charcoal bed with breathing ember seams, filling the inside of a grill.',
  params: { lumps: 3.4, heat: 1, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  // Rounded rectangle tucked under the grate frame, with a slightly ragged charred edge.
  vec2 halfB = vec2(ASPECT * 0.86, 0.84);
  float rad = 0.14;
  vec2 dqb = abs(q) - (halfB - vec2(rad));
  float d = length(max(dqb, 0.0)) + min(max(dqb.x, dqb.y), 0.0) - rad;
  float so = fract(PLAY * 13.73) * 19.0;
  d += (vnoise(q * 5.2 + so) - 0.5) * 0.06 + (vnoise(q * 12.5 - so) - 0.5) * 0.025;

  float n1 = fbm(q * p_lumps + vec2(so * 0.7, so * 0.2));
  float n2 = vnoise(q * (p_lumps * 2.6) - vec2(so, so * 0.6));
  float lumps = n1 * 0.62 + n2 * 0.38;
  // Ember seams breathe in two whole cycles per loop, each part of the bed at its own phase; calm flattens it.
  float phase = n1 * 3.1 + q.x * 0.55 - q.y * 0.35;
  float wave = 0.5 + 0.5 * cos(6.2831853 * (U * 2.0 + phase));
  float breath = mix(0.72, wave, 0.55 + 0.45 * p_calm);

  float crust = smoothstep(0.32, 0.78, n1);
  float seam = smoothstep(0.58, 0.78, lumps + 0.08 * (breath - 0.5));
  float fleck = smoothstep(0.76, 0.9, lumps + 0.10 * (breath - 0.5));

  // Cold dark char tinted by accent and secondary, warmed by primary embers in the seams.
  vec3 base = mix(c0 * 0.24, c2 * 0.34, crust * 0.8);
  base = mix(base, c0 * 0.54, crust * 0.3);
  vec3 col = mix(base, c1, seam * (0.32 + 0.44 * breath) * (0.7 + 0.3 * p_heat));
  col = mix(col, mix(c1, c0, 0.28), fleck * (0.35 + 0.35 * breath));
  col *= 0.92 + 0.08 * clamp(p_heat, 0.0, 1.5);

  float body = fillw(d, 0.5);
  if (EDGE > 0.2) {
    float rim = EDGE * 0.34 * halo(max(d, 0.0), 0.12) * 0.42;
    return vec4(mix(c0 * 0.55, col, clamp(body, 0.0, 1.0)), clamp(max(body, rim), 0.0, 1.0));
  }
  return vec4(inked(col, d * 2.2), body);
}`,
});

/**
 * The metal grate: a rounded rectangular frame with parallel rods and two cross ties beneath them.
 * The rods are shaded as rounded bars so they read as cool metal in the thermal view.
 * c0: cool metal body (accent), c1: warm glint along each bar (primary), c2: shadowed underside (secondary).
 */
export const grillHotGrate = defineShape({
  name: 'grill-hot-grate',
  about: 'A rounded metal grill frame with parallel rods and two cross ties.',
  params: { bars: 6, gauge: 0.055, rim: 0.13 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  // Outer rim: a rounded rectangular band around the opening.
  vec2 ho = vec2(ASPECT * 0.90, 0.88);
  float ro = 0.15;
  vec2 dqo = abs(q) - (ho - vec2(ro));
  float dOuter = length(max(dqo, 0.0)) + min(max(dqo.x, dqo.y), 0.0) - ro;
  vec2 hi = ho - vec2(p_rim);
  float ri = max(ro - p_rim, 0.03);
  vec2 dqi = abs(q) - (hi - vec2(ri));
  float dInner = length(max(dqi, 0.0)) + min(max(dqi.x, dqi.y), 0.0) - ri;
  float dFrame = max(dOuter, -dInner);

  // Parallel rods laid across the opening along x, spaced evenly along y.
  float n = max(p_bars, 2.0);
  float pitch = 2.0 * hi.y / (n - 1.0);
  float yy = (q.y + hi.y) / pitch;
  float bi = clamp(floor(yy + 0.5), 0.0, n - 1.0);
  float barY = -hi.y + bi * pitch;
  float reach = hi.x + p_rim * 0.45;
  float dBar = max(abs(q.y - barY) - p_gauge, abs(q.x) - reach);
  // Two thin cross ties under the rods.
  float dTie = max(abs(abs(q.x) - hi.x * 0.42) - p_gauge * 0.58, abs(q.y) - hi.y - p_rim * 0.4);
  float d = min(dFrame, min(dBar, dTie));

  // Rounded-cylinder shading: brightest along the middle of each rod, dark at its edges.
  float bevel = clamp(-d / max(p_gauge * 1.3, 0.04), 0.0, 1.0);
  float spec = pow(bevel, 2.3);
  float grain = 0.86 + 0.14 * vnoise(vec2(q.x * 4.2 - q.y * 2.4, q.y * 5.6) + fract(PLAY * 7.3) * 11.0);
  vec3 metal = mix(c2 * 0.72, c0 * 0.94, 0.22 + 0.78 * bevel);
  metal = mix(metal, c1, spec * 0.68 * grain);
  metal *= 0.7 + 0.3 * smoothstep(0.0, 0.42, bevel);

  float detail = min(0.14, max(p_gauge * 2.0, 0.075));
  float body = fillw(d, detail);
  if (EDGE > 0.2) {
    float aura = EDGE * 0.42 * halo(max(d, 0.0), 0.08 + 0.05 * p_gauge / 0.06) * 0.34;
    return vec4(mix(c1, metal, clamp(body, 0.0, 1.0)), clamp(max(body, aura), 0.0, 1.0));
  }
  return vec4(inked(metal, d * 2.6), body);
}`,
});

/**
 * One irregular patch of intense heat: a white-hot core, a gold hot band and a cooler outer fringe,
 * with organic band contours that thin or widen as the patch pulses.
 * c0: cooler outer fringe (secondary), c1: gold hot band (gold), c2: white-hot core (core).
 */
export const grillHotPatch = defineShape({
  name: 'grill-hot-patch',
  about: 'One irregular patch of intense heat with a white-hot core, a gold band and a cooler outer fringe.',
  params: { seed: 0.3, heat: 1, wobble: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.1, 0.5, EDGE);
  float r = length(uv);
  vec2 dir = uv / max(r, 0.0001);
  float so = p_seed * 37.0 + 1.7;
  float n1 = vnoise(dir * 1.35 + vec2(so, so * 0.7));
  float n2 = vnoise(dir * 2.85 - vec2(so * 1.9, so * 0.3));
  float n3 = vnoise(uv * 2.2 + vec2(so * 0.4, so * 1.3));
  // A lobed organic boundary that keeps well inside the quad so its glow is never clipped.
  float edgeR = 0.48 + p_wobble * (0.10 * (n1 - 0.5) * 2.0 + 0.055 * (n2 - 0.5) * 2.0) + 0.03 * (n3 - 0.5) * 2.0;
  edgeR = clamp(edgeR, 0.30, 0.64);
  float d = r - edgeR;

  // Thermal contours: white-hot core, gold band, warmer mid and the cooler outer fringe.
  float t = clamp(r / max(edgeR, 0.001), 0.0, 1.0);
  float warp = vnoise(uv * 3.1 + vec2(so * 0.9, so * 2.1)) - 0.5;
  t = clamp(t + 0.10 * warp * p_wobble, 0.0, 1.0);
  float h = clamp(p_heat, 0.0, 1.5);
  float bw = mix(0.015, 0.14, soft);
  float coreEdge = 0.08 + 0.15 * h;
  float goldEdge = 0.24 + 0.24 * h;
  float warmEdge = 0.46 + 0.24 * h;
  float coreM = 1.0 - smoothstep(coreEdge - bw, coreEdge + bw, t);
  float goldM = 1.0 - smoothstep(goldEdge - bw, goldEdge + bw, t);
  float warmM = 1.0 - smoothstep(warmEdge - bw, warmEdge + bw, t);

  vec3 col = c0;
  col = mix(col, mix(c0, c1, 0.5), warmM);
  col = mix(col, c1, goldM);
  col = mix(col, c2, coreM);
  col = mix(col, c0 * 0.76, smoothstep(0.82, 1.0, t) * 0.6);
  col *= 0.93 + 0.07 * vnoise(uv * 5.5 + vec2(so * 0.6, so * 1.7));

  float body = fillw(d, 0.55);
  if (soft < 0.5) {
    return vec4(inked(col, d * 2.2), body);
  }
  float aura = EDGE * halo(max(d, 0.0), 0.16 + 0.05 * h) * (0.14 + 0.24 * clamp(h, 0.0, 1.0));
  vec3 outCol = mix(c0 * 0.92, col, clamp(body, 0.0, 1.0));
  return vec4(outCol, clamp(max(body, aura), 0.0, 1.0));
}`,
});
