import { defineShape } from '../core/define.ts';

/**
 * A rounded triangular rice ball packed with visible grains. Under pressure it squashes, bulges at the sides,
 * takes a dent under the press point, and a radial wave crosses its grainy surface, shoving and lighting the grains.
 * c0 shaded rice (secondary), c1 lit rice (primary), c2 wave crest and grain gleam (accent).
 */
export const riceBallSquish = defineShape({
  name: 'rice-ball-squish',
  about: 'A triangular grain-packed rice ball that squashes, dents and carries a deformation wave across its surface.',
  params: {
    sq: 0,
    dent: 0,
    front: 0,
    amp: 0,
    rings: 3,
    grain: 8,
    cy: 0.2,
    glow: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sq = clamp(p_sq, -0.55, 1.55);
  float vy = 1.0 - 0.17 * sq;
  float vx = 1.0 + 0.115 * sq;
  float bot = -0.50;
  vec2 q = vec2(uv.x / vx, bot + (uv.y - bot) / vy);

  // Rounded triangle body: intersection of three soft disks.
  vec2 cA = vec2(0.0, 0.38);
  vec2 cB = vec2(-0.42, -0.34);
  vec2 cC = vec2(0.42, -0.34);
  float rad = 0.88;
  float d = max(max(length(q - cA) - rad, length(q - cB) - rad), length(q - cC) - rad);

  // Dent pressed into the top centre.
  float dent = clamp(p_dent, 0.0, 1.5);
  float dentMask = exp(-(q.x * q.x) / 0.055) * smoothstep(-0.02, 0.36, q.y);
  d += dent * 0.18 * dentMask;

  // Radial deformation wave spreading from the press contact.
  vec2 rc = vec2(0.0, p_cy);
  vec2 dp = uv - rc;
  vec2 dir = dp / max(length(dp), 0.0001);
  float rd = length(dp * vec2(1.0, 0.94));
  float front = max(p_front, 0.0);
  float env = (1.0 - smoothstep(front - 0.03, front + 0.05, rd)) * smoothstep(front - 0.80, front - 0.40, rd);
  float phase = (rd - front) * max(p_rings, 1.0) * 7.2;
  float crest = pow(0.5 + 0.5 * cos(phase), 1.4);
  float amp = clamp(p_amp, 0.0, 2.0);
  float wave = crest * env * amp;
  float trough = pow(0.5 - 0.5 * cos(phase), 1.4) * env * amp;

  // The outline of the ball itself ripples as the wave travels through it.
  d -= 0.046 * sin(phase) * env * amp * smoothstep(0.03, 0.35, rd);

  // The grain field shifts radially as each wave crest passes through it.
  vec2 uvs = uv - dir * (0.085 * sin(phase) * env * min(amp, 1.5));
  vec2 qg = vec2(uvs.x / vx, bot + (uvs.y - bot) / vy);

  // Brick-packed rice grain mosaic.
  float gf = max(p_grain, 4.0);
  vec2 gp = rot2(0.16) * qg * gf;
  gp.x += 0.5 * mod(floor(gp.y), 2.0);
  vec2 cell = floor(gp);
  vec2 f = fract(gp) - 0.5;
  float r1 = hash21(cell + vec2(13.0, 7.0) + floor(PLAY * 17.0));
  float r2 = hash21(cell + vec2(3.7, 21.3) + floor(PLAY * 11.0));
  vec2 g = rot2((r1 - 0.5) * 1.7) * (f - vec2(r2 - 0.5, r1 - 0.5) * 0.10);
  float e = length(g / vec2(0.44, 0.30));
  float grainBody = 1.0 - smoothstep(0.76, 0.96, e);
  float grainHi = 1.0 - smoothstep(-0.55, 0.55, dot(g, vec2(0.75, 1.35)));

  // Warm upper-left light across the mound.
  float light = clamp(0.40 + 0.50 * (-uv.x * 0.85 + uv.y * 0.95), 0.0, 1.0);
  vec3 groove = mix(c0, c1, 0.08) * 0.58;
  groove = mix(groove, groove * 1.12 + c0 * 0.06, clamp(wave * 0.45, 0.0, 1.0));
  vec3 grainCol = mix(c0, c1, clamp(0.42 + 0.45 * light + 0.20 * (r2 - 0.5), 0.0, 1.0));
  grainCol = mix(grainCol, c2, 0.14 * grainHi * (0.40 + 0.60 * light));
  grainCol = mix(grainCol, c2, clamp(wave * 0.74, 0.0, 0.88));
  grainCol = mix(grainCol, c0 * 0.78, clamp(trough * 0.28, 0.0, 0.45));
  vec3 col = mix(groove, grainCol, grainBody);

  // Dent shadow and raised rim, then the bright travelling crests over the grain faces.
  float dentShade = exp(-(rd * rd) / 0.018) * min(dent, 1.3);
  float rimX = (rd - 0.13) / 0.075;
  float dentRim = exp(-(rimX * rimX)) * min(dent, 1.3);
  col = mix(col, c0 * 0.50, clamp(dentShade * 0.62, 0.0, 0.80));
  col = mix(col, c2, clamp(dentRim * 0.62, 0.0, 0.85));
  col = mix(col, c1, 0.20 * grainBody * light);

  // Soft upper-left rim highlight to lift the silhouette.
  float inside = max(-d, 0.0);
  float rimLit = 1.0 - smoothstep(0.0, 0.09, inside);
  float litSide = clamp(0.5 - 0.8 * q.x + 0.55 * q.y, 0.0, 1.0);
  col = mix(col, c2, 0.26 * rimLit * litSide);

  vec3 shaded = inked(col, d);
  float aBody = fill(d);
  float softHalo = EDGE * p_glow * halo(max(d, 0.0), 0.13);
  float a = max(aBody, softHalo);
  if (a < 0.002) return vec4(0.0);
  vec3 outward = mix(mix(c0, c1, 0.55), c2, 0.12);
  float keep = clamp(aBody / max(a, 0.0001), 0.0, 1.0);
  return vec4(mix(outward, shaded, keep), a);
}`,
});

/**
 * Expanding pressure rings trailing behind a leading front, centred on the squeezed ball.
 * c0 trailing accent, c1 bright core on the leading ring, c2 primary band.
 */
export const pressureRings = defineShape({
  name: 'rice-pressure-rings',
  about: 'Expanding pressure rings that are bright at the leading edge and fade back into trailing rings.',
  params: {
    front: 0.1,
    rings: 3,
    width: 0.035,
    amp: 1,
    glow: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float amp = clamp(p_amp, 0.0, 1.5);
  float w = p_width * (0.70 + 0.45 * amp);
  if (amp < 0.02 || w < 0.002) return vec4(0.0);

  vec2 q = uv * vec2(1.0, 1.05);
  float r = length(q - vec2(0.0, 0.06));
  float f = clamp(p_front, 0.02, 0.95);
  float inner = max(f - 0.80, 0.0);
  float env = (1.0 - smoothstep(f - 0.015, f + 0.035, r)) * smoothstep(inner - 0.04, inner + 0.20, r);
  env *= (1.0 - smoothstep(0.90, 0.98, r)) * amp;
  if (env < 0.01) return vec4(0.0);

  float k = max(p_rings, 1.0);
  float spacing = 0.95 / k;
  float s = (r - f) / spacing;
  float nearest = floor(s + 0.5);
  float ringR = f + nearest * spacing;
  float d = abs(r - ringR) - w;
  float behind = step(nearest, 0.5) * step(-k - 0.5, nearest);

  float cov = fill(d) * behind;
  float glow = EDGE * 0.55 * p_glow * halo(max(d, 0.0), w * 3.0 + 0.035) * behind;
  float cover = max(cov, glow);
  float flatMix = 1.0 - smoothstep(0.18, 0.26, EDGE);
  float a = mix(cover * env, step(0.30, env) * step(d, 0.0) * behind, flatMix);
  if (a < 0.004) return vec4(0.0);

  float lag = clamp((f - ringR) / 0.72, 0.0, 1.0);
  vec3 col = mix(mix(c2, c1, 0.65 * (1.0 - lag)), c0, clamp(lag * 1.15, 0.0, 1.0));
  float center = 1.0 - smoothstep(0.0, w * 1.4, abs(r - ringR));
  col = mix(col, c1, clamp(center * 0.55 * (1.0 - lag), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Soft pressing pad (a rounded thumb-like weight) that descends onto the rice ball, flattens slightly and lifts.
 * c0 primary pad, c1 secondary shade and crease, c2 hot core highlight and contact rim.
 */
export const pressPad = defineShape({
  name: 'rice-press-pad',
  about: 'A rounded pressing pad with a glossy highlight, knuckle crease and bright contact rim.',
  params: {
    sq: 0,
    glow: 0.6,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float sq = clamp(p_sq, 0.0, 1.5);
  vec2 p = vec2(uv.x / (1.0 + 0.09 * sq), uv.y);
  float d = sdRoundBox(p - vec2(0.0, 0.02), vec2(0.33, 0.48 - 0.03 * sq), 0.28);

  float light = clamp(0.48 - 0.75 * p.x + 0.55 * p.y, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.18 + 0.82 * light, 0.0, 1.0));

  // Knuckle crease arc across the upper half.
  float crease = abs(p.y - 0.19 + 0.55 * p.x * p.x);
  float creaseBand = 1.0 - smoothstep(0.012, 0.040, crease);
  col = mix(col, c1 * 0.72, creaseBand * 0.72);

  // Glossy highlight patch on the upper left.
  vec2 hq = (p - vec2(-0.10, 0.22)) / vec2(0.11, 0.19);
  float gloss = 1.0 - smoothstep(0.55, 1.0, length(hq));
  col = mix(col, c2, gloss * 0.62);

  // Bright contact rim along the bottom face.
  float band = (1.0 - smoothstep(-0.36, -0.18, p.y)) * smoothstep(-0.52, -0.40, p.y);
  col = mix(col, c2, band * 0.85);

  float litRim = 1.0 - smoothstep(0.0, 0.08, max(-d, 0.0));
  float sideLit = clamp(0.5 - 0.7 * p.x + 0.5 * p.y, 0.0, 1.0);
  col = mix(col, c2, 0.30 * litRim * sideLit);

  vec3 shaded = inked(col, d);
  float aBody = fill(d);
  float softHalo = EDGE * p_glow * halo(max(d, 0.0), 0.12);
  float a = max(aBody, softHalo);
  if (a < 0.002) return vec4(0.0);
  vec3 outward = mix(c0, c1, 0.45);
  float keep = clamp(aBody / max(a, 0.0001), 0.0, 1.0);
  return vec4(mix(outward, shaded, keep), a);
}`,
});
