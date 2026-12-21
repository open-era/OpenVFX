import { defineShape } from '../core/index.ts';

// One displaced steel surface sampled by three passes: the riveted plate, the shadowed folds and the bright
// shimmer of the travelling ripple. The two relief passes also read on their own over a game's own metal wall.
export const metalWallShimmer = defineShape({
  name: 'metal-wall-shimmer',
  about: 'A riveted steel plate, dented at its centre, with a shimmering ripple travelling out across it.',
  params: {
    pass: 0, panels: 3, rivets: 1, dent: 1, waves: 2.4, front: 0.9, lift: 1, shimmer: 1, phase: 0, grain: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 box = vec2(0.95, 0.71);
  float corner = 0.035;
  vec2 edge = abs(uv) - box + corner;
  float d = length(max(edge, vec2(0.0))) + min(max(edge.x, edge.y), 0.0) - corner;
  float cover = fillw(d, 0.16);

  // Staggered riveted plates: seams, bevels and countersunk studs.
  float pitch = 1.9 / p_panels;
  float rows = max(2.0, floor(p_panels * 0.65 + 0.5));
  float hpitch = 1.42 / rows;
  float vrow = (uv.y + 0.71) / hpitch;
  float roff = mod(floor(vrow), 2.0) * 0.5;
  float col = (uv.x + 0.95) / pitch + roff;
  vec2 cell = vec2(floor(col), floor(vrow));
  float cx = (fract(col) - 0.5) * pitch;
  float cy = (fract(vrow) - 0.5) * hpitch;
  float jx = 0.5 * pitch - abs(cx);
  float jy = 0.5 * hpitch - abs(cy);
  float joint = min(jx, jy);
  float groove = min(joint, -d);
  float bevel = 1.0 - smoothstep(0.007, 0.036, groove);
  float gap = 1.0 - smoothstep(0.002, 0.010, groove);
  float side = jx < jy ? -cx : cy;
  float lip = bevel * step(0.0, side);
  float key = hash21(cell + vec2(p_grain, p_phase * 3.0));
  float grain = hash21(vec2(floor(uv.y * 250.0), floor(col) + p_grain * 5.0));

  float rscale = max(p_rivets, 0.04);
  float rOn = step(0.05, p_rivets);
  vec2 rv = vec2(abs(cx) - (0.5 * pitch - 0.07), abs(cy) - (0.5 * hpitch - 0.07));
  vec2 rd = vec2(sign(cx) * rv.x, sign(cy) * rv.y);
  float rr = length(rv) / rscale;
  float seat = fillw(rr - 0.046, 0.030) * rOn;
  float stud = fillw(rr - 0.032, 0.026) * rOn;
  float cap = stud * smoothstep(-0.010, 0.012, dot(rd, vec2(-0.55, 0.835)) / rscale);

  // Displaced surface: a dented bowl at the strike and a ripple wavefront moving outward from it.
  vec2 q = uv;
  float r = length(q);
  float ang = atan(q.y, q.x);
  vec2 radial = q / max(r, 0.0001);
  float wobble = 1.0 + 0.045 * sin(ang * 5.0 + p_phase);
  float ring = r * wobble - p_front;
  float env = (1.0 - smoothstep(0.14, 0.60, abs(ring))) * p_lift;
  float phase = ring * 6.2831853 * p_waves + p_phase;
  float waveSlope = -sin(phase) * p_waves * env * 0.62;
  float bowl = exp(-r * r / 0.046);
  float bowlSlope = p_dent * bowl * r * 11.0;
  float slope = waveSlope + bowlSlope;
  float facing = dot(radial, vec2(-0.55, 0.835));
  float litWave = -waveSlope * facing;
  float litBowl = -bowlSlope * facing;
  float lit = litWave + litBowl;
  float inset = smoothstep(0.0, 0.10, -d);
  float lipRing = smoothstep(0.06, 0.15, r) * (1.0 - smoothstep(0.17, 0.34, r));
  float dentOn = smoothstep(0.15, 0.70, p_dent);

  // The leading crest and a broad sheen behind it are the shimmer.
  float bandW = 0.050 * (0.55 + 0.45 * p_shimmer);
  float crest = exp(-(ring * ring) / (bandW * bandW)) * p_lift * inset;
  float sheen = exp(-((ring + 0.14) * (ring + 0.14)) / 0.040) * p_lift * inset;
  float sparkle = 0.72 + 0.28 * sin(ang * 7.0 + p_phase * 2.0 + ring * 18.0);
  float glint = 0.76 + 0.24 * sin(ang * 11.0 - p_phase * 2.0 + ring * 14.0);
  float rimGlow = clamp(max(litBowl, 0.0) * 1.6, 0.0, 1.0) * lipRing * dentOn * inset;
  float rimDark = clamp(max(-litBowl, 0.0) * 1.4, 0.0, 1.0) * lipRing * dentOn * inset;
  float shine = clamp(max(litWave, 0.0) * 0.85 + crest * 1.30 * p_shimmer * sparkle
    + sheen * 0.34 * p_shimmer * glint + rimGlow * 0.80, 0.0, 1.6);
  float dark = clamp(max(-litWave, 0.0) * 0.85 + rimDark * 0.7
    + p_dent * bowl * (0.16 + 0.30 * max(facing, 0.0)), 0.0, 1.0) * inset;

  if (p_pass < 0.5) {
    float tone = 0.42 + 0.20 * key + 0.09 * grain + 0.10 * uv.y + 0.14 * (0.5 - 0.5 * cx / max(pitch, 0.1));
    tone += 0.34 * clamp(litWave, -1.0, 1.0) + 0.26 * clamp(litBowl, -1.0, 1.0)
      - 0.24 * clamp(p_dent * bowl, 0.0, 1.0);
    vec3 steel = mix(c1, c0, clamp(tone, 0.0, 1.0));
    float sheenMix = clamp(0.70 * lip + 0.55 * cap + 0.28 * stud
      + 0.95 * clamp(crest * 1.15 * p_shimmer, 0.0, 1.0) * glint
      + 0.55 * rimGlow
      + 0.22 * clamp(sheen * p_shimmer, 0.0, 1.0), 0.0, 1.0);
    steel = mix(steel, c2, sheenMix);
    float finish = 1.0 - 0.80 * gap - 0.52 * max(0.0, seat - stud) - 0.26 * clamp(dark, 0.0, 1.0);
    finish *= 1.0 - 0.30 * smoothstep(-0.10, 0.0, d);
    return vec4(inked(steel * finish, d), cover);
  }

  if (p_pass < 1.5) {
    float strength = dark;
    float mask = smoothstep(0.08, 0.55, strength);
    if (EDGE < 0.2) mask = smoothstep(0.21, 0.27, strength);
    vec3 body = mix(c0, c1, 0.30 * smoothstep(0.45, 0.98, strength));
    body *= (1.0 - 0.55 * max(gap, 0.5 * seat)) * 0.66;
    return vec4(body, mask * cover);
  }

  float strength = shine;
  float mask = smoothstep(0.10, 0.46, strength);
  if (EDGE < 0.2) mask = smoothstep(0.235, 0.285, strength);
  vec3 crestCol = mix(c0, c1, smoothstep(0.35, 1.05, strength));
  return vec4(crestCol, mask * cover);
}`,
});
