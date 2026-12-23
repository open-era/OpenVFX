import { defineShape } from '../core/define.ts';

// The white horse for ambient.shimmering-cloak-horse: a side-on steed facing +x, drawn as a signed distance field
// of rounded tapered limbs so the silhouette fills a single quad. The coat is painted from c0 (main pale coat) and
// c1 (cooler underside and far-side legs), with mane, tail and hooves in c2, and an ink contour from the theme.

const STEED_SDF = `
float steedSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return min(a, b) - h * h * k * 0.25;
}
float steedLimb(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = q - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}
`;

export const paleSteed = defineShape({
  name: 'pale-steed',
  about: 'A side-on white horse standing in profile facing right, with arched neck, flowing mane, tail and four legs.',
  params: { sway: 0.6, phase: 0 },
  glsl: `${STEED_SDF}
vec4 shape(vec2 uv) {
  float tailA = p_sway * 0.045 * sin(p_phase);
  float tailB = p_sway * 0.085 * sin(p_phase * 2.0 + 0.7);
  float maneA = p_sway * 0.04 * sin(p_phase + 1.1);

  // barrel, rump and chest
  float body = steedLimb(uv, vec2(-0.40, 0.01), vec2(0.33, 0.04), 0.27, 0.24);
  body = steedSmin(body, steedLimb(uv, vec2(-0.44, 0.04), vec2(-0.59, 0.08), 0.245, 0.155), 0.10);
  body = steedSmin(body, steedLimb(uv, vec2(0.32, 0.03), vec2(0.43, 0.10), 0.23, 0.185), 0.08);
  // arched neck rising to the poll
  float neck = steedLimb(uv, vec2(0.36, 0.20), vec2(0.495, 0.435), 0.21, 0.155);
  neck = steedSmin(neck, steedLimb(uv, vec2(0.495, 0.435), vec2(0.60, 0.60), 0.155, 0.105), 0.07);
  body = steedSmin(body, neck, 0.10);
  // long head sloping down to a blunt muzzle, with a full jaw and cheek
  float head = steedLimb(uv, vec2(0.585, 0.645), vec2(0.825, 0.475), 0.132, 0.074);
  head = steedSmin(head, steedLimb(uv, vec2(0.825, 0.475), vec2(0.878, 0.438), 0.07, 0.055), 0.03);
  head = steedSmin(head, steedLimb(uv, vec2(0.60, 0.585), vec2(0.665, 0.55), 0.115, 0.095), 0.06);
  body = steedSmin(body, head, 0.055);
  // two pricked ears
  float earA = steedLimb(uv, vec2(0.585, 0.73), vec2(0.558, 0.895), 0.05, 0.014);
  float earB = steedLimb(uv, vec2(0.678, 0.715), vec2(0.705, 0.885), 0.05, 0.014);
  body = min(body, min(earA, earB));

  // legs: near and far forelegs, near and far hind legs, each ending in a small hoof
  float hoofA = steedLimb(uv, vec2(0.395, -0.875), vec2(0.462, -0.875), 0.042, 0.042);
  float hoofB = steedLimb(uv, vec2(0.195, -0.865), vec2(0.257, -0.865), 0.036, 0.036);
  float hoofC = steedLimb(uv, vec2(-0.455, -0.875), vec2(-0.39, -0.875), 0.042, 0.042);
  float hoofD = steedLimb(uv, vec2(-0.33, -0.865), vec2(-0.265, -0.865), 0.036, 0.036);
  float nearFore = steedLimb(uv, vec2(0.325, -0.10), vec2(0.36, -0.50), 0.088, 0.056);
  nearFore = steedSmin(nearFore, steedLimb(uv, vec2(0.36, -0.50), vec2(0.385, -0.84), 0.048, 0.033), 0.03);
  nearFore = steedSmin(nearFore, hoofA, 0.02);
  float farFore = steedLimb(uv, vec2(0.19, -0.10), vec2(0.165, -0.82), 0.07, 0.031);
  farFore = steedSmin(farFore, hoofB, 0.015);
  float nearHind = steedLimb(uv, vec2(-0.43, -0.04), vec2(-0.555, -0.46), 0.13, 0.06);
  nearHind = steedSmin(nearHind, steedLimb(uv, vec2(-0.555, -0.46), vec2(-0.445, -0.84), 0.052, 0.032), 0.03);
  nearHind = steedSmin(nearHind, hoofC, 0.02);
  float farHind = steedLimb(uv, vec2(-0.28, -0.05), vec2(-0.31, -0.43), 0.10, 0.05);
  farHind = steedSmin(farHind, steedLimb(uv, vec2(-0.31, -0.43), vec2(-0.335, -0.82), 0.046, 0.03), 0.03);
  farHind = steedSmin(farHind, hoofD, 0.015);
  body = steedSmin(body, nearFore, 0.04);
  body = steedSmin(body, farFore, 0.04);
  body = steedSmin(body, nearHind, 0.05);
  body = steedSmin(body, farHind, 0.05);

  // tail: three tapering sections flowing back and down, swaying gently
  vec2 t0 = vec2(-0.67, 0.17);
  vec2 t1 = vec2(-0.83 + tailA * 0.6, 0.08);
  vec2 t2 = vec2(-0.91 + tailA + tailB * 0.4, -0.17);
  vec2 t3 = vec2(-0.85 + tailA + tailB, -0.46);
  float tail = steedLimb(uv, t0, t1, 0.082, 0.058);
  tail = steedSmin(tail, steedLimb(uv, t1, t2, 0.058, 0.038), 0.035);
  tail = steedSmin(tail, steedLimb(uv, t2, t3, 0.038, 0.011), 0.03);

  // mane: overlapping tufts along the crest of the neck, plus a short forelock
  float mane = steedLimb(uv, vec2(0.485, 0.365), vec2(0.355 + maneA, 0.455), 0.068, 0.024);
  mane = steedSmin(mane, steedLimb(uv, vec2(0.545, 0.475), vec2(0.41 + maneA, 0.575), 0.066, 0.024), 0.04);
  mane = steedSmin(mane, steedLimb(uv, vec2(0.605, 0.595), vec2(0.47 + maneA, 0.705), 0.056, 0.02), 0.04);
  mane = steedSmin(mane, steedLimb(uv, vec2(0.60, 0.68), vec2(0.525 + maneA, 0.78), 0.045, 0.016), 0.03);

  float d = min(body, min(tail, mane));
  // The far-side limbs sit in shade: inside the far legs but not the near ones.
  float farOnly = fillw(min(farFore, farHind), 0.3) * (1.0 - fillw(min(nearFore, nearHind), 0.3));
  float under = (1.0 - smoothstep(-0.75, 0.05, uv.y));
  float back = (1.0 - smoothstep(-0.55, 0.55, uv.x));
  vec3 coat = mix(c0, c1, clamp(0.10 + 0.42 * under + 0.30 * farOnly + 0.13 * back, 0.0, 0.92));
  // mane, tail and hooves take the accent role
  float hair = max(fillw(mane, 0.35), fillw(tail, 0.35));
  float hoof = max(max(fillw(hoofA, 0.12), fillw(hoofB, 0.12)), max(fillw(hoofC, 0.12), fillw(hoofD, 0.12)));
  coat = mix(coat, c2, clamp(0.85 * hair + 0.72 * hoof, 0.0, 1.0));
  // small dark eye and nostril on the head
  float eye = length((uv - vec2(0.69, 0.62)) * vec2(1.0, 0.85)) - 0.021;
  coat = mix(coat, c2 * 0.45, fillw(eye, 0.06));
  float nostril = length((uv - vec2(0.862, 0.445)) * vec2(1.0, 0.8)) - 0.014;
  coat = mix(coat, c2 * 0.5, fillw(nostril, 0.05));
  return vec4(inked(coat, d * 2.6), fillw(d, 0.42));
}
`,
});

// The cloak for ambient.shimmering-cloak-horse: a shimmering cloth pinned along a horse's back, hanging down the
// flanks with pleated satin folds, a scalloped hem, an embroidered border and a short fringe. Set border 1 on a
// second layer to draw only the border and fringe. All colours come from c0, c1 and c2.

export const cloakDrape = defineShape({
  name: 'cloak-drape',
  about: 'A shimmering cloth draped over a horse\'s back and flanks with satin pleats, a scalloped hem, stitched border and fringe; border 1 draws only the trim.',
  params: { phase: 0, sway: 0.08, folds: 7, sheen: 1, trim: 0.02, border: 0, drape: 0.14, fringe: 14, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float xL = -0.68;
  float xR = 0.505;
  float across = clamp((uv.x - xL) / (xR - xL), 0.0, 1.0);
  float wave = p_phase;
  // Cloth pinned on the back, round at the top corners; the hanging lower edge flutters gently.
  float top = 0.17 + 0.16 * smoothstep(0.0, 0.45, across) + 0.05 * smoothstep(0.75, 1.0, across);
  top -= 0.05 * (1.0 - smoothstep(0.0, 0.11, across)) + 0.05 * smoothstep(0.89, 1.0, across);
  float drop = clamp((top - uv.y) / 0.78, 0.0, 1.0);
  float bulge = 0.035 * sin(drop * 3.14159265);
  float flutter = p_sway * (0.035 * sin(wave + across * 5.2) + 0.02 * sin(wave * 2.0 + across * 9.5 + 1.3)) * drop;
  float side = uv.x + flutter;
  // Fold coordinate: pleats fan a little wider toward the hem.
  float fan = 1.0 + 0.24 * drop;
  float ph = p_folds * 3.14159265 * (across * fan) + 0.55 * sin(wave * 2.0 + across * 4.0) + p_seed;
  float ridge = 0.5 + 0.5 * cos(ph);
  // the hem hangs deepest over the flank and rises toward the rump and shoulder, scalloped between pleats
  float hemMid = -0.10 - p_drape - 0.15 * sin(across * 3.14159265);
  float hem = hemMid - 0.05 * (0.5 + 0.5 * cos(ph + 0.9));
  float d = max(max(side - (xR + bulge), (xL - bulge) - side), max(uv.y - top, hem - uv.y));

  if (p_border > 0.5) {
    float thread = max(p_trim, PIXEL);
    float inside = fillw(d, 0.3);
    float hemDist = uv.y - hem;
    float topDist = top - uv.y;
    float sideDist = min(xR - side, side - xL);
    float hemLine = fillw(abs(hemDist - thread * 0.95) - thread * 0.58, 0.022);
    float topLine = fillw(abs(topDist - thread * 0.85) - thread * 0.45, 0.018);
    float sideLine = fillw(abs(sideDist - thread * 0.75) - thread * 0.45, 0.018);
    float band = max(max(hemLine, topLine), sideLine) * inside;
    // a shine travels along the stitched border
    float glint = 0.5 + 0.5 * sin(across * 9.0 - wave + 0.8 * sin(ph));
    vec3 threadCol = mix(mix(c0, c2, 0.35 + 0.4 * ridge), c1, pow(glint, 4.0) * clamp(p_sheen, 0.0, 1.5));
    // short fringe tassels hanging from the hem, swaying with the cloth
    float fxp = (side - xL) / (xR - xL) * p_fringe;
    float cell = abs(fract(fxp) - 0.5) / p_fringe * (xR - xL);
    float tLen = 0.10 + 0.02 * sin(fxp * 2.4 + wave * 2.0) + 0.015 * sin(wave + fxp * 5.1);
    float fTop = hem + 0.004;
    float fd = max(cell - 0.021 * (0.8 + 0.2 * cos(across * 6.2831853)), max(uv.y - fTop, (hem - tLen) - uv.y));
    float fringeMask = fillw(fd, 0.03) * step(0.015, across) * step(across, 0.985);
    vec3 fringeCol = mix(mix(c0, c2, 0.45), c1, 0.35 * (0.5 + 0.5 * sin(fxp * 3.7 - wave * 2.0)));
    float inFringe = step(fd, 0.0);
    vec3 col = mix(threadCol, fringeCol, inFringe);
    return vec4(col, clamp(max(band, fringeMask), 0.0, 1.0));
  }

  // Body of the cloth: soft satin pleats with an iridescent shimmer travelling along the folds.
  float shimmer = 0.5 + 0.5 * sin(ph * 0.5 - wave + drop * 2.2 + 0.4 * sin(wave + across * 3.1));
  float shade = clamp(0.30 + 0.55 * ridge + 0.08 * (1.0 - drop), 0.0, 1.0);
  vec3 cloth = mix(c1, c0, shade);
  // a faint second ripple in the valleys
  cloth = mix(cloth, c1, 0.16 * (0.5 + 0.5 * sin(ph * 1.1 + wave * 2.0 - across * 4.3)) * (1.0 - 0.55 * ridge));
  // narrow bright crests and a broad luminous ripple sweeping across the cloth
  float crest = pow(max(ridge, 0.0), 11.0);
  float gleam = crest * (0.4 + 0.6 * shimmer) * clamp(p_sheen, 0.0, 1.8);
  cloth = mix(cloth, c2, clamp(gleam * 0.85, 0.0, 0.85));
  float sweep = smoothstep(0.80, 1.0, 0.5 + 0.5 * sin(across * 3.2 + drop * 2.4 - wave)) * clamp(p_sheen, 0.0, 1.5);
  cloth = mix(cloth, c2, 0.30 * sweep * (0.35 + 0.65 * ridge));
  // darken the top and hem edges slightly so the drape reads against the horse
  float edgeShade = (1.0 - smoothstep(0.0, 0.09, min(uv.y - hem, top - uv.y)));
  cloth = mix(cloth, c1 * 0.72, 0.35 * edgeShade);
  return vec4(inked(cloth, d * 2.2), fillw(d, 0.36));
}
`,
});
