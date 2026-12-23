// Shapes for arcane.crystal-tunnels: a faceted crystal body, its front bevel/ridge overlay with a sweeping sheen,
// and the luminous tunnel passages woven through its interior. Every colour comes from c0, c1 and c2; soft halos are
// gated by EDGE so flat themes (toon, pixel) draw crisp opaque facets, tubes and ink outlines instead.
import { defineShape } from '../core/define.ts';

type CustomSolid = { readonly kind: 'custom'; readonly positions: readonly number[]; readonly indices: readonly number[] };

/** Exact double-terminated faceted hexagonal crystal body matching GEM_GLSL (radius 0.96, slightly inset so 2D stays crisp). */
export const crystalGemSolid: CustomSolid = (() => {
  const s = 0.94;
  const depth = 0.24;
  // CCW looking from the front (-away): top, upper-left, lower-left, bottom, lower-right, upper-right.
  const girdle: readonly (readonly [number, number])[] = [
    [0, 0.96 * s],
    [-0.56 * s, 0.42 * s],
    [-0.48 * s, -0.44 * s],
    [0, -0.96 * s],
    [0.48 * s, -0.44 * s],
    [0.56 * s, 0.42 * s],
  ];
  const table: readonly (readonly [number, number])[] = [
    [0, 0.5 * s],
    [-0.32 * s, 0.24 * s],
    [-0.265 * s, -0.243 * s],
    [0, -0.5 * s],
    [0.265 * s, -0.243 * s],
    [0.32 * s, 0.24 * s],
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  // 0..5 girdle (away = 0), 6..11 front table (away = -depth), 12..17 back table (away = +depth).
  for (let i = 0; i < 6; i++) positions.push(girdle[i]![0], 0, girdle[i]![1]);
  for (let i = 0; i < 6; i++) positions.push(table[i]![0], -depth, table[i]![1]);
  for (let i = 0; i < 6; i++) positions.push(table[i]![0], depth, table[i]![1]);
  for (let i = 0; i < 6; i++) {
    const k = (i + 1) % 6;
    // Front crown facets facing outward and toward the viewer (-away).
    indices.push(i, k, 6 + k, i, 6 + k, 6 + i);
    // Back crown facets facing outward and away (+away).
    indices.push(k, i, 12 + i, k, 12 + i, 12 + k);
  }
  for (let i = 1; i < 5; i++) {
    // Front table cap (-away) and back table cap (+away).
    indices.push(6, 6 + i, 6 + i + 1);
    indices.push(12, 12 + i + 1, 12 + i);
  }
  return { kind: 'custom', positions, indices };
})();

// Shared signed distances in the crystal's own quad space (uv -1..1, a tall pointed hexagonal gem). `gemDist` is
// negative inside the silhouette; `tableDist` is negative inside the elongated hexagonal table facet.
const GEM_GLSL = `
float gemDist(vec2 p) {
  float d = dot(p - vec2(0.0, 0.96), vec2(-0.6942, 0.7199));
  d = max(d, dot(p - vec2(-0.56, 0.42), vec2(-0.9957, -0.0926)));
  d = max(d, dot(p - vec2(-0.48, -0.44), vec2(-0.7348, -0.6783)));
  d = max(d, dot(p - vec2(0.48, -0.44), vec2(0.7348, -0.6783)));
  d = max(d, dot(p - vec2(0.56, 0.42), vec2(0.9957, -0.0926)));
  d = max(d, dot(p - vec2(0.0, 0.96), vec2(0.6942, 0.7199)));
  return d;
}
float tableDist(vec2 p) {
  float d = dot(p - vec2(0.0, 0.50), vec2(-0.6306, 0.7761));
  d = max(d, dot(p - vec2(-0.32, 0.24), vec2(-0.9936, -0.1131)));
  d = max(d, dot(p - vec2(-0.265, -0.243), vec2(-0.6961, -0.7178)));
  d = max(d, dot(p - vec2(0.265, -0.243), vec2(0.6961, -0.7178)));
  d = max(d, dot(p - vec2(0.32, 0.24), vec2(0.9936, -0.1131)));
  d = max(d, dot(p - vec2(0.0, 0.50), vec2(0.6306, 0.7761)));
  return d;
}
`;

/**
 * The faceted crystal body drawn behind the passages: six two-tone crown facets around a glowing hexagonal table
 * facet, with a bright rim where the table meets the crown and a soft halo around the silhouette in glowing themes.
 * c0 primary (lit facets), c1 secondary (shaded facets), c2 core (table and inner glow).
 */
export const crystalBody = defineShape({
  name: 'crystal-body',
  about: 'A tall pointed crystal gem with six shaded crown facets around a glowing table facet.',
  params: {
    radius: 0.96,
    phase: 0,
    solid: 0,
  },
  glsl: `${GEM_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float softEdge = smoothstep(0.15, 0.45, EDGE);
  vec2 p = uv / max(p_radius, 0.15);
  float d = gemDist(p);
  float td = tableDist(p);

  // Six cut-gem crown facets around the table, lit from the upper right.
  float ang = atan(p.x, p.y);
  vec3 col = c1;
  if (ang > 0.0) {
    if (ang < 0.927) col = c0;
    else if (ang < 2.312) col = mix(c0, c1, 0.38);
    else col = mix(c0, c1, 0.74);
  } else {
    if (ang > -0.927) col = mix(c0, c1, 0.52);
    else if (ang > -2.312) col = mix(c1, c0, 0.10);
    else col = c1;
  }

  // Warm core bleed around the table facet.
  float nearTable = halo(max(td, 0.0), 0.15);
  col = mix(col, c2, nearTable * mix(0.16, 0.32, S));

  // Glowing table facet with a slow breathing shimmer that closes over U.
  float breath = 0.5 + 0.5 * sin(6.2831853 * U + p_phase * 6.2831853);
  float tMix = mix(0.72 + 0.10 * breath, 0.18 + 0.10 * breath, S);
  vec3 tableCol = mix(c2, c0, tMix);
  float tabMask = fillw(td, 0.25);
  col = mix(col, tableCol, tabMask);
  col = mix(col, c0, 0.42 * (1.0 - smoothstep(0.0, 0.05, abs(td))));

  col = inked(col, d);

  // Soft halo around the crystal silhouette on glowing themes only.
  float quadEdge = (1.0 - smoothstep(0.82, 0.98, max(abs(uv.x), abs(uv.y))));
  float haloA = softEdge * 0.20 * halo(max(d, 0.0), 0.22) * quadEdge;
  float bodyA = fillw(d, 0.35) * mix(0.90, 1.0, S);
  float a = max(bodyA, haloA * (1.0 - bodyA));
  vec3 rgb = (col * bodyA + mix(c0, c2, 0.45) * haloA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * The crystal's front faces drawn over the passages: a bright bevel rim, carved ridge lines along the table and
 * crown edges, and a diagonal sheen that sweeps across the face once per loop. c0 core (ridge lines + sheen),
 * c1 primary (lit bevel), c2 secondary (shaded bevel).
 */
export const crystalFace = defineShape({
  name: 'crystal-face',
  about: 'Faceted crystal front: bevel rim, carved ridge lines and a diagonal sweeping sheen.',
  params: {
    radius: 0.96,
    phase: 0,
    solid: 0,
    sweep: 1,
  },
  glsl: `${GEM_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float softEdge = smoothstep(0.15, 0.45, EDGE);
  vec2 p = uv / max(p_radius, 0.15);
  float d = gemDist(p);
  float td = tableDist(p);
  float inside = fillw(d, 0.25);

  // Diagonal sheen band sweeping across the crystal face once per loop (rests still in reduced motion).
  float sCoord = (p.x + p.y) * 0.7071;
  float sPos = mix(0.30, mix(-1.55, 1.55, U), p_sweep);
  float sheenW = mix(0.19, 0.085, S);
  float sBand = abs(sCoord - sPos);
  float sheen = (1.0 - smoothstep(sheenW * 0.35, sheenW, sBand)) * fillw(d + 0.015, 0.3);
  float sBand2 = abs(sCoord - sPos - sheenW * 2.1);
  sheen = max(sheen, 0.8 * (1.0 - smoothstep(sheenW * 0.18, sheenW * 0.5, sBand2)) * fillw(d + 0.015, 0.3));

  // Carved ridge lines: the table outline plus the six crown rays from the table to the silhouette corners.
  float wLine = max(mix(0.022, 0.028, S), PIXEL * 0.65);
  float tableLine = abs(td);
  float ridge = 1.0 - smoothstep(wLine * 0.5, wLine, tableLine);
  float rTop = abs(p.x);
  float rUR = mix(9.0, abs(p.x * 0.6 - p.y * 0.8), step(0.0, p.x * 0.8 + p.y * 0.6));
  float rUL = mix(9.0, abs(p.x * 0.6 + p.y * 0.8), step(0.0, -p.x * 0.8 + p.y * 0.6));
  float rLR = mix(9.0, abs(-p.x * 0.676 - p.y * 0.737), step(0.0, p.x * 0.737 - p.y * 0.676));
  float rLL = mix(9.0, abs(-p.x * 0.676 + p.y * 0.737), step(0.0, -p.x * 0.737 - p.y * 0.676));
  float rayD = min(min(rTop, rUR), min(rUL, min(rLR, rLL)));
  float outsideTable = smoothstep(-0.012, 0.02, td);
  float ray = (1.0 - smoothstep(wLine * 0.45, wLine * 0.95, rayD)) * outsideTable;
  ridge = max(ridge, ray) * inside;
  float ridgeGlow = softEdge * 0.24 * halo(max(min(tableLine, mix(9.0, rayD, outsideTable)), 0.0), 0.09) * inside;
  float ridgeA = clamp(ridge + ridgeGlow, 0.0, 1.0);

  // Outer bevel rim: lit on the right, shaded with secondary on the left, brighter at the outer edge.
  float rimW = mix(0.085, 0.075, S);
  float rimSd = max(d, -d - rimW);
  float rimA = fillw(rimSd, 0.14);
  float bt = clamp(-d / rimW, 0.0, 1.0);
  float litSide = smoothstep(-0.12, 0.35, p.x);
  float upper = smoothstep(-0.25, 0.45, p.y);
  vec3 rimCol = mix(mix(c2, c1, 0.45), mix(c1, c0, 0.55), litSide);
  rimCol = mix(rimCol, c0, (1.0 - bt) * 0.40);
  rimCol = mix(rimCol, c0, upper * litSide * 0.45);
  rimCol = mix(rimCol, c2, (1.0 - litSide) * 0.45 * smoothstep(0.15, 0.8, bt));
  rimCol = inked(rimCol, d);

  // Compose bottom to top: sheen, ridge lines, bevel rim.
  float sheenA = sheen * mix(0.20, 0.92, S);
  float a = sheenA;
  vec3 rgb = c0;
  float outA = ridgeA + a * (1.0 - ridgeA);
  rgb = (c0 * ridgeA + rgb * a * (1.0 - ridgeA)) / max(outA, 1e-4);
  a = outA;
  outA = rimA + a * (1.0 - rimA);
  rgb = (rimCol * rimA + rgb * a * (1.0 - rimA)) / max(outA, 1e-4);
  a = outA;
  return vec4(rgb, a);
}`,
});

/**
 * One luminous tunnel passage through the crystal: a tapered, arched tube clipped to the crystal's inner silhouette,
 * with accent walls, a primary channel, a bright core spine, periodic cross-section ribs and light pulses that
 * travel along the passage each loop. c0 accent (walls + soft glow), c1 primary (channel), c2 core (spine, ribs,
 * pulses).
 */
export const crystalTunnel = defineShape({
  name: 'crystal-tunnel',
  about: 'A curved tapered glowing tunnel passage with depth ribs and travelling light pulses, clipped to a crystal.',
  params: {
    tilt: 0,
    offset: 0,
    bend: 0,
    span: 1.3,
    width: 0.105,
    taper: 0.62,
    ribs: 9,
    speed: 2,
    phase: 0,
    solid: 0,
    glowAmt: 1,
    clip: 0.085,
  },
  glsl: `${GEM_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float soft = smoothstep(0.15, 0.45, EDGE);
  vec2 q = rot2(-p_tilt) * uv;
  q.y -= p_offset;
  float sp = max(p_span, 0.05);
  float t = q.x / sp;
  float cy = p_bend * (1.0 - t * t);
  float slope = p_bend * (-2.0 * t / sp);
  float dy = q.y - cy;
  float d = abs(dy) / sqrt(1.0 + slope * slope);
  float taper = mix(1.12, p_taper, smoothstep(-1.0, 1.0, t));
  float w = max(p_width * taper, 0.01);

  // Clip to the crystal's inner silhouette and to the passage's own span ends.
  float clipMask = fillw(gemDist(uv) + p_clip, 0.18) * fillw(abs(q.x) - sp, 0.12);

  float rel = d / w;
  float inside = fillw(d - w, 0.08);

  // Cross-section ribs, bowed slightly across the tube.
  float ribScale = max(p_ribs, 1.0);
  float ribPhase = (t * 0.5 + 0.5) * ribScale;
  float ribCell = abs(fract(ribPhase + 0.22 * rel * rel + 0.5) - 0.5);
  float cellUv = 2.0 * sp / ribScale;
  float ribW = max(0.055, 0.55 * PIXEL / max(cellUv, 0.03));
  float rib = 1.0 - smoothstep(ribW * 0.5, ribW * 1.5, ribCell);

  // Light pulses riding the passage: periodic in U through the integer pulse count.
  float cnt = max(p_speed, 1.0);
  float pu = fract((t * 0.5 + 0.5) * cnt - U * p_speed + p_phase);
  float bdUv = abs(pu - 0.5) * (2.0 * sp / cnt);
  float beadLen = max(w * 0.7, 0.05);
  float be = bdUv / beadLen;
  float bead = exp(-be * be);
  float bh = bdUv / (beadLen * 2.2);
  float beadHalo = exp(-bh * bh);

  // Passage colours: deep accent channel inside bright accent walls, with a hot core spine, ribs and pulses.
  float wallMix = smoothstep(0.55, 0.66, rel);
  vec3 chanCol = c0 * mix(0.48, 0.76, 1.0 - smoothstep(0.0, 0.62, rel));
  float wallShade = 1.0 - 0.18 * smoothstep(0.80, 1.0, rel);
  vec3 col = mix(chanCol, c0 * wallShade, wallMix);
  float seam = 1.0 - smoothstep(0.0, 0.05, abs(rel - 0.60));
  col = mix(col, c2, seam * 0.65);
  float spine = 1.0 - smoothstep(0.0, mix(0.14, 0.26, S), rel);
  col = mix(col, c2, spine * mix(0.85, 0.95, S));
  col = mix(col, c2, rib * mix(0.65, 0.85, S));
  col = mix(col, c2, clamp(bead * 1.05 + beadHalo * 0.25, 0.0, 1.0));
  col *= 0.88 + 0.12 * beadHalo;
  // Soft top-to-bottom rounding of the tube.
  col *= 0.86 + 0.14 * smoothstep(-1.0, 1.0, dy / max(w, 1e-4));

  // Ink outline scaled to the tube width so thin passages stay luminous.
  float inkD = (d - w) * max(1.0, 0.30 / max(w, 0.03));
  col = inked(col, inkD);

  float bodyA = inside * clipMask;
  float gA = soft * p_glowAmt * 0.40 * halo(max(d - w * 0.9, 0.0), w * 1.5 + 0.04) * clipMask * (0.45 + 0.55 * beadHalo);
  vec3 gCol = mix(c0, c1, 0.2);
  float a = max(bodyA, gA * (1.0 - bodyA));
  vec3 rgb = (col * bodyA + gCol * gA * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});
