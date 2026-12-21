// Bespoke shapes for metallic ink spreading freely across a perforated stencil sheet on a circuit board:
// a routed circuit board slab, a punched metal stencil plate with cutout apertures, an organic spreading
// liquid-metal pool, and a glossy rolling metal bead.
import { defineShape } from '../core/define.ts';

/**
 * A rounded rectangular circuit board slab on the workbench: dark substrate, routed copper traces with
 * diagonal jogs, and annular pads at the trace ends. c0 substrate, c1 traces, c2 pads and edge bevel.
 */
export const circuitBoard = defineShape({
  name: 'circuit-board',
  about: 'A routed circuit board slab with copper traces, annular pads and a bevelled edge. c0 board, c1 traces, c2 pads.',
  params: {
    hw: 0.88,
    hh: 0.82,
    bevel: 0.055,
    trace: 1,
    pad: 1,
  },
  glsl: `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float segD(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float dOuter = sdBox(q, vec2(p_hw, p_hh), p_bevel);
  float body = fill(dOuter);
  float grain = vnoise(q * 13.0 + vec2(3.1, 1.7)) * 0.6 + vnoise(q * vec2(31.0, 6.0)) * 0.4;

  // Routed copper traces: horizontal buses with diagonal jogs and vertical rails.
  float tr = 100.0;
  tr = min(tr, segD(q, vec2(-0.84, 0.60), vec2(-0.30, 0.60)));
  tr = min(tr, segD(q, vec2(-0.30, 0.60), vec2(-0.16, 0.46)));
  tr = min(tr, segD(q, vec2(-0.16, 0.46), vec2(0.18, 0.46)));
  tr = min(tr, segD(q, vec2(0.18, 0.46), vec2(0.30, 0.34)));
  tr = min(tr, segD(q, vec2(0.30, 0.34), vec2(0.84, 0.34)));
  tr = min(tr, segD(q, vec2(-0.84, -0.52), vec2(-0.42, -0.52)));
  tr = min(tr, segD(q, vec2(-0.42, -0.52), vec2(-0.22, -0.32)));
  tr = min(tr, segD(q, vec2(-0.22, -0.32), vec2(0.12, -0.32)));
  tr = min(tr, segD(q, vec2(0.12, -0.32), vec2(0.26, -0.18)));
  tr = min(tr, segD(q, vec2(0.26, -0.18), vec2(0.84, -0.18)));
  tr = min(tr, segD(q, vec2(-0.84, 0.14), vec2(0.84, 0.14)));
  tr = min(tr, segD(q, vec2(-0.84, -0.74), vec2(0.84, -0.74)));
  tr = min(tr, segD(q, vec2(-0.66, 0.76), vec2(-0.66, -0.76)));
  tr = min(tr, segD(q, vec2(0.66, 0.76), vec2(0.66, -0.76)));

  float traceMask = fillw(tr - 0.019, 0.16) * p_trace;

  // Annular pads at the trace terminals.
  float rings = 100.0;
  rings = min(rings, abs(length(q - vec2(-0.84, 0.60)) - 0.030) - 0.011);
  rings = min(rings, abs(length(q - vec2(0.84, 0.34)) - 0.030) - 0.011);
  rings = min(rings, abs(length(q - vec2(-0.84, -0.52)) - 0.030) - 0.011);
  rings = min(rings, abs(length(q - vec2(0.84, -0.18)) - 0.030) - 0.011);
  rings = min(rings, abs(length(q - vec2(-0.84, 0.14)) - 0.026) - 0.009);
  rings = min(rings, abs(length(q - vec2(0.84, -0.74)) - 0.026) - 0.009);
  rings = min(rings, abs(length(q - vec2(-0.66, 0.76)) - 0.026) - 0.009);
  rings = min(rings, abs(length(q - vec2(0.66, 0.76)) - 0.026) - 0.009);
  float padMask = fillw(rings, 0.14) * p_pad;

  // Deep substrate with a soft directional light, vivid traces and bright pad rings.
  vec3 sub = c0 * (0.38 + 0.10 * grain + 0.10 * clamp(q.y * 0.6 + 0.5, 0.0, 1.0));
  vec3 trCol = mix(c1 * 0.72, c1, 0.45 + 0.55 * clamp(0.55 - 0.45 * q.y, 0.0, 1.0));
  vec3 col = mix(sub, trCol, traceMask);
  col = mix(col, c2, padMask * 0.92);

  float bevel = 1.0 - smoothstep(0.0, 0.045, -dOuter);
  col = mix(col, c2, 0.55 * bevel);

  return vec4(inked(col, dOuter), body);
}`,
});

/**
 * A perforated brushed-metal stencil plate: rounded frame, inner field of rounded cutout apertures arranged
 * in a grid, and a moving brushed sheen. The apertures are fully transparent so the board shows through.
 * c0 sheet metal, c1 shaded metal, c2 bright sheen and bevel highlights.
 */
export const stencilPlate = defineShape({
  name: 'stencil-plate',
  about: 'A perforated brushed-metal stencil plate with cutout apertures and sheen. c0 metal, c1 shade, c2 highlights.',
  params: {
    hw: 0.80,
    hh: 0.74,
    bevel: 0.05,
    cols: 4,
    rows: 3,
    frame: 0.09,
    aperture: 1,
    sheen: 0.85,
    phase: 0,
  },
  glsl: `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float dOuter = sdBox(q, vec2(p_hw, p_hh), p_bevel);

  float c = max(floor(p_cols + 0.5), 1.0);
  float r = max(floor(p_rows + 0.5), 1.0);
  vec2 w = vec2(p_hw - p_frame - 0.025, p_hh - p_frame - 0.025);
  float dField = sdBox(q, w, 0.015);

  vec2 cellDim = vec2(2.0 * w.x / c, 2.0 * w.y / r);
  vec2 g = vec2((q.x + w.x) / cellDim.x, (q.y + w.y) / cellDim.y);
  vec2 l = (fract(g) - 0.5) * cellDim;
  vec2 hb = cellDim * vec2(0.26 * p_aperture, 0.24 * p_aperture);
  float dHoleCell = sdBox(l, hb, min(hb.x, hb.y) * 0.42);
  float dHoles = max(dHoleCell, dField);
  float dSolid = max(dOuter, -dHoles);

  float body = fill(dSolid);
  float edge = 1.0 - smoothstep(0.0, 0.045, -dOuter);
  float fieldEdge = 1.0 - smoothstep(0.0, 0.035, -dField);
  float holeBevel = (1.0 - smoothstep(0.0, 0.050, -dHoleCell)) * fill(dField) * step(dHoleCell, 0.0);

  // Brushed metal streaks along x, light gradient down the sheet, and a diagonal sheen band.
  float brush = fbm(vec2(q.x * 2.6 + 4.0, q.y * 34.0 + 1.3));
  float shade = clamp(0.30 + 0.40 * (q.y * 0.55 + 0.45) + 0.34 * (brush - 0.5), 0.0, 1.0);
  vec3 col = mix(c1 * 0.78, c0, shade);
  float ph = PLAY * 6.2831853 + p_phase;
  float sweep = 0.5 + 0.5 * sin((q.x * 0.55 + q.y * 0.85) * 9.0 + ph + T * 0.9);
  float band = smoothstep(0.70, 1.0, sweep);
  col = mix(col, c2, 0.55 * p_sheen * band);
  // Frame is slightly darker with a bright raised lip, and the apertures have a bright inner wall.
  col = mix(col, c1 * 0.58, 0.45 * fieldEdge);
  col = mix(col, c2, 0.62 * edge);
  col = mix(col, c2, 0.65 * p_sheen * holeBevel);

  return vec4(inked(col, dSolid), body);
}`,
});

/**
 * An organic pool of liquid metal spreading freely across the surface: lobed ragged front, deep shaded body,
 * sweeping specular bands, a bright meniscus rim and a soft central dome highlight. c0 metal, c1 shade, c2 sheen.
 */
export const metalInkSpread = defineShape({
  name: 'metal-ink-spread',
  about: 'An organic spreading pool of liquid metal with a lobed ragged front, sweeping specular bands and a meniscus rim.',
  params: {
    radius: 0.86,
    lobes: 0.65,
    sheen: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float r = length(q);
  float ang = atan(q.y, q.x + 1e-4);
  float ph = PLAY * 6.2831853;

  // Ragged lobed boundary: three fixed harmonics plus angular noise so the edge never looks round.
  float l1 = sin(ang * 3.0 + ph + 0.7);
  float l2 = sin(ang * 5.0 - ph * 0.6 + 1.9);
  float l3 = sin(ang * 2.0 + ph * 1.3 + 0.2);
  float ln = vnoise(vec2(cos(ang), sin(ang)) * 2.7 + vec2(ph * 0.37, 3.4)) - 0.5;
  float lobe = (0.38 * l1 + 0.26 * l2 + 0.18 * l3 + 0.9 * ln) * p_lobes * 0.15;
  float rad = max(p_radius, 0.0) * (1.0 + lobe);
  float f = r - rad;
  float inside = fill(f);
  if (inside < 0.001 && EDGE < 0.2) return vec4(0.0);

  // Liquid-metal body: deep shadowed centre shading toward a brighter rim, with swirling fbm grain.
  float grain = fbm(q * 3.1 + vec2(ph * 0.19, 2.0));
  float swirl = 0.5 + 0.5 * sin((q.x * 3.2 + q.y * 2.3 + grain * 2.2) * 3.3 + ph);
  float depth = clamp(r / max(rad, 0.05), 0.0, 1.0);
  vec3 body = mix(c1 * 0.55, c0, clamp(0.12 + 0.45 * swirl + 0.28 * (grain - 0.5) + 0.22 * depth, 0.0, 1.0));

  // Sweeping crescent highlight across the pool.
  float sweepX = q.y * 0.82 - q.x * 0.56 + 0.24 * sin(T * 1.5 + ph) + 0.06;
  float sweep = exp(-sweepX * sweepX / 0.032);
  body = mix(body, c2, 0.50 * p_sheen * sweep * (1.0 - smoothstep(-0.10, 0.0, f)));

  // Dark outer lip and bright meniscus rim just inside the edge.
  float lip = exp(-(f + 0.012) * (f + 0.012) / 0.0012);
  body = mix(body, c1 * 0.45, 0.50 * lip);
  float rim = exp(-(f + 0.078) * (f + 0.078) / 0.0034);
  body = mix(body, c2, 0.55 * p_sheen * rim);

  // Small soft specular spot near the middle of the wet pool.
  vec2 dc = q - vec2(-0.14, 0.13);
  float dome = exp(-dot(dc, dc) / 0.055) * (1.0 - smoothstep(-0.72, -0.06, f));
  body = mix(body, c2, 0.22 * p_sheen * dome);

  float a = inside;
  if (EDGE > 0.2) a = max(a, 0.08 * EDGE * halo(max(f, 0.0), 0.06));
  return vec4(inked(body, f), a);
}`,
});

/**
 * A glossy rolling bead of liquid metal: a sphere with a rotating bright reflection band, sharp specular
 * glint, rim light and underside shade. c0 metal, c1 deep shade, c2 highlights.
 */
export const metalBead = defineShape({
  name: 'metal-bead',
  about: 'A glossy rolling metal bead with a rotating reflection band, specular glint and rim light.',
  params: {
    radius: 0.80,
    roll: 0,
    sheen: 0.9,
    squash: 0,
    wobble: 0.35,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x /= max(1.0 + p_squash, 0.4);
  q.y *= 1.0 + 0.30 * p_squash;
  float ang = atan(q.y, q.x + 1e-4);
  float wob = p_wobble * (0.028 * sin(ang * 3.0 + p_roll * 2.0 + PLAY * 6.2831853) + 0.016 * sin(ang * 5.0 - p_roll));
  float r = length(q);
  float R = max(p_radius, 0.02);
  float d = r - R * (1.0 + wob);
  float body = fill(d);

  vec2 n = q / R;
  float nz = sqrt(max(1.0 - dot(n, n), 0.0));
  vec3 nrm = vec3(clamp(n.x, -1.0, 1.0), clamp(n.y, -1.0, 1.0), nz);
  vec3 L = normalize(vec3(-0.45, 0.62, 0.64));
  float diff = clamp(dot(nrm, L), 0.0, 1.0);
  vec3 col = mix(c1 * 0.45, c0, 0.24 + 0.74 * diff);

  // A bright reflection band that rolls with the bead.
  float rc = cos(p_roll);
  float rs = sin(p_roll);
  float bandCoord = q.x * rc - q.y * rs;
  float band = exp(-(bandCoord - 0.20) * (bandCoord - 0.20) / 0.060);
  col = mix(col, c2, 0.75 * p_sheen * band);

  // Sharp specular glint and a soft bounce light on the underside.
  vec3 H = normalize(vec3(L.x, L.y, L.z + 1.0));
  float spec = pow(clamp(dot(nrm, H), 0.0, 1.0), 20.0);
  col = mix(col, c2, clamp(spec * 1.15 * p_sheen, 0.0, 1.0));
  vec3 Lb = normalize(vec3(0.58, -0.52, 0.62));
  float bounce = pow(clamp(dot(nrm, Lb), 0.0, 1.0), 7.0);
  col = mix(col, c2, 0.42 * p_sheen * bounce);
  float rim = (1.0 - smoothstep(-0.16, -0.02, d)) * smoothstep(-0.04, 0.0, d);
  col = mix(col, c2, 0.55 * p_sheen * rim);
  col = mix(col, c1 * 0.50, 0.35 * (1.0 - diff) * (1.0 - smoothstep(-0.5, 0.0, q.y / R)));

  float a = body;
  if (EDGE > 0.2) a = max(a, 0.42 * EDGE * halo(max(d, 0.0), 0.14));
  return vec4(inked(col, d), a);
}`,
});
