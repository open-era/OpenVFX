// Shapes for arcane.wrist-charm-snap-back: a braided cord bangle with beads and a clasp mount, and the faceted
// glowing pear-shaped charm that hangs from the clasp on the tether.
//
// Written in clean WGSL-portable GLSL ES 3.00.
import { defineShape } from '../core/define.ts';

/**
 * Braided cord bangle seen in slight perspective: an elliptical wrapped band with alternating beads and a clasp
 * mount with a small link ring on its right edge.
 * c0: braided band body (primary), c1: cord wrap seams and inner shade (secondary), c2: beads, clasp and lit rims (accent).
 */
export const wristBangle = defineShape({
  name: 'wrist-bangle',
  about: 'A braided cord bangle with alternating beads and a clasp link: c0 band, c1 seam shade, c2 beads and clasp.',
  params: {
    radius: 0.79,
    flat: 0.6,
    band: 1,
    wraps: 12,
    gleam: 1,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float rx = p_radius;
  float ry = p_radius * p_flat;
  float hw = 0.105 * p_band;
  float th = atan(uv.y / max(ry, 1e-4), uv.x / max(rx, 1e-4));
  vec2 p0 = vec2(rx * cos(th), ry * sin(th));
  float plen = max(length(p0), 1e-4);
  float off = dot(uv - p0, p0 / plen);
  float dBand = abs(off) - hw;
  float across = clamp(off / max(2.0 * hw, 1e-4) + 0.5, 0.0, 1.0);
  float cell = fract(th / 6.2831853 * p_wraps + across * 0.62 + p_phase);
  float seam = smoothstep(0.32, 0.47, abs(cell - 0.5) * 2.0);
  float lit = 0.5 + 0.5 * cos(th - 2.35);
  float spec = pow(max(0.0, cos(th - 2.35)), 4.0);
  float inner = 1.0 - across;
  vec3 band = mix(c0, c1, clamp(0.10 + 0.42 * inner + 0.40 * seam, 0.0, 0.9));
  band = mix(band, c2, clamp(0.5 * pow(lit, 2.5) + 0.6 * spec * p_gleam, 0.0, 0.95));
  band *= mix(0.86, 1.05, across);

  // Alternating round beads seated on the band.
  float bdBest = 1e3;
  vec2 bpos = vec2(0.0);
  float bro = 0.06;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float a = 6.2831853 * (fi + 0.35) / 8.0 + p_phase * 6.2831853;
    float br = 0.064 + 0.026 * step(mod(fi, 2.0), 0.5);
    vec2 bc = vec2(rx * cos(a), ry * sin(a));
    float dd = length(uv - bc) - br;
    if (dd < bdBest) {
      bdBest = dd;
      bpos = bc;
      bro = br;
    }
  }
  vec2 bq = (uv - bpos) / max(bro, 1e-4);
  float bl = clamp(0.62 - 0.45 * (bq.x * 0.75 + bq.y * 0.66), 0.0, 1.0);
  vec3 bead = mix(c2, c0, clamp(bl * 0.75 + 0.25 * p_gleam * step(length(bq), 0.42), 0.0, 0.9));
  bead = mix(bead, c1, 0.45 * smoothstep(0.82, 0.99, length(bq)));

  // Clasp mount at the right side of the band and the little link ring the tether ties to.
  vec2 pa = vec2(rx * cos(-0.22), ry * sin(-0.22));
  vec2 adir = normalize(pa);
  vec2 loopC = pa + adir * 0.092;
  float dClasp = length(uv - pa) - 0.094;
  float dLoop = abs(length(uv - loopC) - 0.048) - 0.020;
  vec2 cq = (uv - pa) / 0.094;
  float cl = clamp(0.62 - 0.4 * (cq.x * 0.75 + cq.y * 0.66), 0.0, 1.0);
  vec3 claspCol = mix(c2, c0, clamp(cl * 0.8 + 0.14 * p_gleam, 0.0, 0.9));
  vec3 loopCol = mix(c2, c1, clamp(0.45 + 0.35 * cos(th - 2.35), 0.0, 0.9));

  float dMain = min(dBand, bdBest);
  vec3 col = mix(band, bead, 1.0 - step(dBand, bdBest));
  if (dClasp < dMain) {
    dMain = dClasp;
    col = claspCol;
  }
  if (dLoop < dMain) {
    dMain = dLoop;
    col = loopCol;
  }

  float guard = 1.0 - smoothstep(0.93, 0.995, max(abs(uv.x), abs(uv.y)));
  float a = max(fillw(dMain, 0.16), EDGE * 0.32 * halo(max(dMain, 0.0), 0.085) * guard);
  return vec4(inked(col, dMain), a);
}`,
});

/**
 * A pear-cut faceted glowing charm gem hanging from a small round bail ring, with a four-point glint.
 * c0: lit gem facets (primary), c1: bright accent facets and star glint (accent), c2: deep facets and bail (secondary).
 */
export const charmPendant = defineShape({
  name: 'charm-pendant',
  about: 'A pear-cut faceted glowing charm gem with a bail loop and a four-point glint.',
  params: {
    shine: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 A = vec2(0.0, 0.16);
  float L = 0.84;
  float h = clamp((A.y - uv.y) / L, 0.0, 1.0);
  vec2 cp = vec2(0.0, A.y - h * L);
  float r = mix(0.44, 0.025, h);
  float dGem = length(uv - cp) - r;
  float dBail = abs(length(uv - vec2(0.0, 0.66)) - 0.15) - 0.045;

  float ang = atan(uv.y - 0.02, uv.x);
  float af = ang / 6.2831853 * 6.0 + 0.5;
  float cell = floor(af);
  float ridge = smoothstep(0.33, 0.48, abs(fract(af) - 0.5));
  float fid = mod(cell, 3.0);
  vec3 gem = mix(mix(c0, c1, step(0.5, fid)), c2, step(1.5, fid));
  float side = 0.5 + 0.5 * cos(ang + 2.35);
  gem = mix(gem, c0, 0.35 * side * side);
  gem = mix(gem, c1, ridge * 0.35);
  gem = mix(gem, c1, 0.5 * side * (1.0 - smoothstep(0.0, 0.055, abs(dGem + 0.055))));
  gem *= mix(0.82, 1.06, clamp((uv.y + 0.67) / 1.3, 0.0, 1.0));

  vec2 g = uv - vec2(-0.16, 0.2);
  vec2 ag = abs(g);
  float star = (ag.x * 0.34 + ag.y) * (ag.y * 0.34 + ag.x) - 0.042 * p_shine;
  float inGem = (1.0 - smoothstep(-0.03, 0.02, dGem));
  float starA = fillw(star, 0.1) * step(0.02, p_shine) * inGem;
  gem = mix(gem, c1, clamp(starA, 0.0, 1.0));

  float ba = atan(uv.y - 0.66, uv.x);
  vec3 bailCol = mix(c2, c1, clamp(0.45 + 0.35 * cos(ba - 2.35), 0.0, 0.9));
  float dAll = min(dGem, dBail);
  vec3 col = mix(bailCol, gem, 1.0 - step(dBail, dGem));

  float guard = 1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y)));
  float a = max(fillw(dAll, 0.16), EDGE * 0.3 * halo(max(dAll, 0.0), 0.075) * guard);
  return vec4(inked(col, dAll), a);
}`,
});
