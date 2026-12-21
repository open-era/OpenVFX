// Shapes for ice.frost-touch-puff: the intact glass pane the touch lands on (glassPane), the feathery frost
// bloom that spreads from the contact point (frostBloom), and the short billowing cold vapour puff (coldPuff),
// the ordinary fallback of the 3D volume and its flat face in every 2D host.
import { defineShape } from '../core/define.ts';

/**
 * An upright pane of intact glass: a soft tinted panel, a thin rounded bevel rim, two slim diagonal
 * reflections and a highlight along the top edge. `strength` 0..1.5 drives its width and visibility (0 draws
 * nothing), `tint` the amount of soft-theme panel tint. c0 lower glass shade, c1 rim glass, c2 reflections.
 */
export const glassPane = defineShape({
  name: 'frost-glass-pane',
  about: 'An intact glass pane with a thin bevel rim, soft panel tint and slim diagonal reflections.',
  params: { strength: 1, tint: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp(p_strength, 0.0, 1.5);
  if (s < 0.01) return vec4(c0, 0.0);
  vec2 q = abs(uv) - vec2(0.93, 0.86) + 0.07;
  float box = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.07;
  float rim = abs(box + 0.034) - 0.013 * s;
  float x = uv.x - 0.42 * uv.y;
  float band = min(abs(x + 0.44) - 0.018 * s, abs(x - 0.56) - 0.009 * s);
  band = max(band, box + 0.055);
  float top = abs(uv.y - 0.77 - 0.08 * uv.x) - 0.01 * s;
  top = max(top, box + 0.04);
  float sheen = min(band, top);
  float lit = smoothstep(-0.85, 0.85, dot(uv, vec2(-0.48, 0.72)));
  vec3 tint = mix(c0, c1, 0.3 + 0.55 * lit);
  vec3 glint = mix(c2, c1, 0.22);
  if (EDGE < 0.2) {
    float d = min(rim, sheen);
    vec3 col = mix(mix(c1, c0, 0.3), glint, fillw(sheen, 0.05));
    return vec4(col, fillw(d, 0.06));
  }
  float aRim = fillw(rim, 0.055) * 0.55;
  float aSheen = fillw(sheen, 0.07) * 0.3;
  float aPanel = fillw(box + 0.006, 0.45) * (0.045 + 0.095 * lit) * p_tint;
  float fade = min(1.0, s);
  vec3 col = tint;
  col = mix(col, glint, fillw(sheen, 0.07));
  col = mix(col, c1, fillw(min(rim, sheen), 0.055));
  float a = max(max(aRim, aSheen), aPanel) * fade;
  float glow = EDGE * 0.1 * halo(max(box, 0.0), 0.055) * fade;
  return vec4(col, max(a, glow));
}`,
});

/**
 * A radial frost bloom growing from the touch point: a bright crystalline centre, an irregular frosted
 * powder mantle around it and symmetric fern arms with paired feather barbs that reach out as reach grows.
 * c0 bright crystal, c1 frosted bloom body, c2 shaded rim. `reach` 0..1 radiates the whole bloom from the
 * centre, `arms` number of fern arms, `thick` crystal thickness, `frost` richness of the barbs and mantle
 * (0.35 thin .. 1.7 heavy), `turn` slight rotation over the layer.
 */
export const frostBloom = defineShape({
  name: 'frost-glass-bloom',
  about: 'A radial frost bloom of feathery crystal arms and frosted powder spreading from the touch on glass.',
  params: { reach: 1, arms: 6, thick: 1, frost: 1, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float reach = clamp(p_reach, 0.0, 1.0);
  if (reach < 0.015) return vec4(c0, 0.0);
  float r = length(uv);
  float R = 0.86 * reach;
  float ang = atan(uv.y, uv.x) + p_turn * U;
  float arms = max(3.0, floor(p_arms + 0.5));
  float sector = 6.2831853 / arms;
  float turn = ang / sector;
  float armIdx = floor(turn + 0.5);
  float ac = (turn - armIdx) * sector;
  float var = hash21(vec2(armIdx + 17.0, PLAY * 7.0 + SEED * 3.0));
  float armLen = R * (0.68 + 0.3 * var);
  float along = r * cos(ac);
  float perp = abs(r * sin(ac));
  float tn = clamp(along / max(armLen, 0.001), 0.0, 1.0);
  // Crystal spine of each arm.
  float sw = 0.038 * p_thick * (1.0 - 0.46 * tn);
  float spine = max(perp - sw, max(-along, along - armLen));
  // Paired feather barbs along the spine.
  float fr = clamp(p_frost, 0.35, 1.7);
  float gap = 0.24 * (1.12 - 0.2 * fr) * (0.88 + 0.22 * var);
  float k = clamp(floor(along / gap + 0.5), 1.0, 6.0);
  float pos = k * gap;
  float avail = max(armLen - pos, 0.0);
  float blen = min(0.66 * gap * (0.8 + 0.5 * fr) * (0.62 + 0.44 * var) * (1.0 - 0.34 * pos / max(R, 0.001)), avail * 0.68);
  float phi = 0.88;
  float dA = along - pos;
  float proj = dA * cos(phi) + perp * sin(phi);
  float off = abs(-dA * sin(phi) + perp * cos(phi));
  float bw = 0.026 * p_thick * (1.0 - 0.4 * clamp(proj / max(blen, 0.001), 0.0, 1.0));
  float barb = max(off - bw, max(-proj, proj - blen));
  barb = max(barb, along - armLen);
  barb = max(barb, abs(ac) - sector * 0.44);
  float fern = min(spine, barb);
  // Bright frosted core and ragged powder mantle.
  float coreR = R * (0.26 + 0.06 * fr);
  float coreD = r - coreR;
  vec2 q = rot2(p_turn * 0.5) * uv;
  float n = fbm(q * 2.7 + vec2(PLAY * 5.3, SEED * 3.7));
  float mantleR = R * (0.62 + 0.16 * n) * (0.86 + 0.08 * fr);
  float mantle = r - mantleR;
  float edge = smoothstep(0.15, 0.92, r / max(R, 0.001));
  vec3 body = mix(c1, c2, clamp(0.18 + (n - 0.47) * 1.25 + 0.5 * edge, 0.0, 1.0));
  vec3 col = mix(body, c0, (1.0 - smoothstep(0.0, coreR * 1.15, r)) * 0.78);
  col = mix(col, mix(c0, c2, 0.2), fillw(fern, 0.06));
  float front = smoothstep(0.0, 0.09, R - r + 0.04);
  if (EDGE < 0.2) {
    float dBody = min(coreD, mantle * 0.95);
    float dAll = min(dBody, fern);
    vec3 flatCol = mix(inked(col, dBody), col, step(fern, dBody));
    return vec4(flatCol, fillw(dAll, 0.12));
  }
  float aMantle = fillw(mantle, 0.42) * 0.62 * front;
  float aCore = fillw(coreD, 0.18) * 0.92 * front;
  float aFern = fillw(fern, 0.075) * front;
  float a = max(max(aMantle, aCore), aFern);
  float glow = EDGE * 0.32 * halo(max(r - R * 0.78, 0.0), 0.13) * front;
  return vec4(col, max(a, glow));
}`,
});

/**
 * A short cold vapour puff: a lobed billowing cloud lit from the upper left, with a wispy torn edge that
 * breaks into tatters as age rises. c0 shaded underside, c1 main body, c2 bright lit crests.
 * `age` 0..1 expands and tears the cloud, `billows` noise size, `fill` roundness and density,
 * `wisp` raggedness of the edge, `seed` a per-play offset so two plays never match.
 */
export const coldPuff = defineShape({
  name: 'cold-glass-puff',
  about: 'A lobed cold vapour puff that swells and tears into wisps as it disperses.',
  params: { age: 0.2, billows: 1.1, fill: 0.9, wisp: 0.9, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  vec2 q = uv * (1.0 - 0.2 * a);
  float r = length(q * vec2(0.9, 1.14));
  float ang = atan(q.y, q.x);
  float sc = 1.45 + 0.6 * p_billows;
  vec2 w = q * sc + vec2(PLAY * 11.0 + SEED * 4.0 + p_seed * 7.0, a * 0.9);
  float n = fbm(w);
  float n2 = vnoise(w * 1.9 + vec2(3.1, -a * 0.85));
  // Broad silhouette lobes around the cloud, plus finer billows on the outline.
  float lobes = vnoise(vec2(cos(ang), sin(ang)) * (1.1 + 0.4 * p_billows) + vec2(PLAY * 9.0 + p_seed * 5.0, a * 0.45));
  float bound = (0.42 + 0.18 * lobes + 0.12 * (n - 0.47)) * (0.72 + 0.3 * p_fill);
  float h = bound - r + 0.03;
  float tear = smoothstep(0.3, 0.95, a) * (0.45 + 0.35 * p_wisp);
  float d = max(-h, tear * (n2 * 1.6 - 0.98 - h * 0.5) - (1.0 - tear) * 0.6);
  vec2 l = vec2(-0.45, 0.72);
  float lit = clamp(0.5 + dot(q, l) * 0.62 + (n - 0.47) * 1.3 + 0.22 * (lobes - 0.5) - 0.12 * a, 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.1, 0.52, lit));
  col = mix(col, c0, smoothstep(0.58, 0.92, lit));
  if (EDGE < 0.2) return vec4(inked(col, d), fillw(d, 0.18));
  float soft = fillw(d, 0.26) * (0.38 + 0.34 * smoothstep(0.42, 0.86, lit));
  float glow = EDGE * 0.4 * halo(max(d, 0.0), 0.14);
  return vec4(col, min(1.0, soft + glow));
}`,
});
