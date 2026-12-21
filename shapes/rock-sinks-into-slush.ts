import { defineShape } from '../core/define.ts';

/**
 * Shared slush surface: the same organic coastline, milky clump texture, travelling ripple crests, dark wet well and
 * closing mound are painted by the pool behind the chunk and by the near lip that swallows it, so they meet seamlessly.
 */
const SLUSH = `
float slushAngle(vec2 uv) {
  return atan(uv.y, uv.x + 0.0001);
}
vec3 slushBody(vec2 uv, float ang, float r, vec3 a0, vec3 a1, vec3 a2) {
  vec2 q = uv * 1.7 + vec2(p_seed * 1.3, p_seed * 0.7);
  float clump = fbm(q * 2.2);
  float lump = fbm(q * 3.8 + 4.7);
  float grain = vnoise(q * 9.0 + 3.1);
  // far side (uv.y positive) catches the light, near side sits in shade
  float back = smoothstep(-0.78, 0.55, uv.y + 0.20 * uv.x);
  vec3 rgb = mix(a1, a0, 0.18 + 0.70 * back);
  // packed slush lumps and darker wet hollows
  rgb = mix(rgb, a0, 0.46 * smoothstep(0.50, 0.78, lump + 0.12 * back));
  rgb = mix(rgb, a1, 0.44 * smoothstep(0.46, 0.74, 0.5 - lump + 0.18 * (1.0 - back)));
  // pale frosted clumps
  rgb = mix(rgb, a2, 0.46 * smoothstep(0.60, 0.85, lump * 0.55 + grain * 0.55 + 0.10 * back));
  // sparse ice crumbs caught in the slurry
  vec2 cell = floor(uv * 15.0 + p_seed * 3.0);
  float crumb = smoothstep(0.88, 0.99, hash21(cell)) * smoothstep(0.35, 0.90, vnoise(cell * 1.7 + 2.0));
  rgb = mix(rgb, a2, 0.65 * crumb);
  // two travelling ripple crests pushed out across the slush
  for (int i = 0; i < 2; i++) {
    float prog = i == 0 ? p_wave : p_wave2;
    float amp = i == 0 ? p_amp : p_amp2;
    if (amp > 0.001) {
      float rr = p_reach * (0.36 + 0.58 * prog) + 0.02 * sin(ang * 5.0 + p_seed + prog * 3.0);
      float wv = (r - rr) + 0.024 * sin(ang * 6.0 + p_seed + prog * 4.5);
      float w = 0.08 * (1.0 - 0.35 * prog);
      float wd = wv / w;
      float band = exp(-wd * wd);
      float crest = 1.0 - smoothstep(-0.35, 0.55, wd);
      rgb = mix(rgb, a2, 0.72 * band * crest * amp);
      rgb = mix(rgb, a1, 0.58 * band * (1.0 - crest) * amp);
    }
  }
  // wet well around the chunk, with a heaped collar of pushed-up slush
  if (p_open > 0.001) {
    float hRad = p_open * (0.50 + 0.045 * sin(ang * 4.0 + p_seed * 2.0) + 0.025 * sin(ang * 7.0 - p_seed));
    float cr = r - hRad;
    float rimD = (cr - 0.10) / 0.075;
    float rim = exp(-rimD * rimD) * p_lip;
    float rimLit = 0.5 + 0.5 * sin(ang + 0.4);
    rgb = mix(rgb, a2, 0.72 * rim * smoothstep(0.10, 0.70, rimLit));
    rgb = mix(rgb, a1, 0.62 * rim * smoothstep(0.10, 0.70, 1.0 - rimLit));
    float hole = 1.0 - smoothstep(-0.06, 0.03, cr);
    vec3 wet = mix(a1 * 0.62, a0 * 0.42, smoothstep(-0.40, 0.02, cr) * 0.55);
    wet = mix(wet, a1 * 0.42, (1.0 - smoothstep(-0.30, 0.02, cr)) * 0.55);
    rgb = mix(rgb, wet, hole);
  }
  // the heaped mound of slush that closes over the chunk
  if (p_mound > 0.001) {
    float mRad = 0.46 + 0.07 * sin(ang * 3.0 + p_seed);
    float md = r - mRad;
    float dome = (1.0 - smoothstep(-0.16, 0.07, md)) * p_mound;
    float mr = clamp(r / max(mRad, 0.01), 0.0, 1.0);
    float h = sqrt(max(0.0, 1.0 - mr * mr));
    vec3 nrm = normalize(vec3(uv.x / max(mRad, 0.01) * 0.9, uv.y / max(mRad, 0.01) * 0.9, h + 0.35));
    float dl = clamp(0.5 + 0.5 * dot(nrm, normalize(vec3(-0.48, 0.72, 0.62))), 0.0, 1.0);
    vec3 mc = mix(a1, a0, smoothstep(0.15, 0.62, dl));
    mc = mix(mc, a2, smoothstep(0.62, 0.95, dl) * (0.55 + 0.25 * clump));
    mc = mix(mc, a1 * 0.82, (1.0 - smoothstep(0.15, 0.42, dl)) * 0.35);
    rgb = mix(rgb, mc, dome);
  }
  return rgb;
}
`;

/** The ground slush patch seen behind the chunk: its well, collar and ripples. */
export const slushPool = defineShape({
  name: 'slush-pool',
  about: 'A milky slush pool with a dark wet well and heaped rim that closes into a mound, with travelling ripples.',
  params: { seed: 1, reach: 0.88, open: 0.85, lip: 0.6, mound: 0, wave: 0, wave2: 0, amp: 1, amp2: 0 },
  glsl: `${SLUSH}
vec4 shape(vec2 uv) {
  float ang = slushAngle(uv);
  float r = length(uv);
  float wob = 0.050 * sin(ang * 3.0 + p_seed) + 0.028 * sin(ang * 5.0 - p_seed * 1.7) + 0.016 * sin(ang * 8.0 + p_seed *2.3);
  vec2 q = uv * 1.7 + vec2(p_seed * 1.3, p_seed * 0.7);
  float edge = p_reach * (1.0 + wob) + 0.045 * (fbm(q * 2.4) - 0.5);
  float d = r - edge;
  vec3 rgb = slushBody(uv, ang, r, c0, c1, c2);
  // thick wet lip around the outline, catching light on the far side
  float edgeRim = 1.0 - smoothstep(0.0, 0.10, -d);
  rgb = mix(rgb, c1, 0.42 * (1.0 - smoothstep(0.0, 0.04, -d)));
  float rimLit = (1.0 - smoothstep(0.0, 0.075, abs(d + 0.05))) * smoothstep(-0.1, 0.55, uv.y + 0.2 * uv.x);
  rgb = mix(rgb, c2, 0.42 * rimLit);
  rgb = mix(rgb, c1, 0.22 * edgeRim * (1.0 - smoothstep(-0.5, 0.1, uv.y)));
  return vec4(inked(rgb, d), fillw(d, 0.075));
}`,
});

/** The near side of the pool, drawn over the chunk: its lip heaves and closes until the slush seals the hole. */
export const slushFront = defineShape({
  name: 'slush-front',
  about: 'The near side of the slush pool heaving up in front of a sinking chunk until the surface seals over it.',
  params: { seed: 1, reach: 0.88, open: 0.85, lip: 0.6, mound: 0, wave: 0, wave2: 0, amp: 1, amp2: 0, rise: 0 },
  glsl: `${SLUSH}
vec4 shape(vec2 uv) {
  float ang = slushAngle(uv);
  float r = length(uv);
  float wob = 0.050 * sin(ang * 3.0 + p_seed) + 0.028 * sin(ang * 5.0 - p_seed * 1.7) + 0.016 * sin(ang * 8.0 + p_seed * 2.3);
  vec2 q = uv * 1.7 + vec2(p_seed * 1.3, p_seed * 0.7);
  float edge = p_reach * (1.0 + wob) + 0.045 * (fbm(q * 2.4) - 0.5);
  float lift = p_rise * (0.34 + 0.10 * sin(p_seed * 3.0));
  float bump = p_mound * 0.50 * exp(-(uv.x * uv.x) / 0.16);
  float rippleY = 0.035 * sin(uv.x * 6.2 + p_seed * 2.0) + 0.022 * sin(uv.x * 11.0 - p_seed);
  float lipY = -0.15 + lift + bump + rippleY;
  float dTop = uv.y - lipY;
  float d = max(dTop, r - edge);
  vec3 rgb = slushBody(uv, ang, r, c0, c1, c2);
  // bright crest along the heaving lip and a shade line just below it
  float crest = 1.0 - smoothstep(0.0, 0.075, abs(dTop + 0.025));
  rgb = mix(rgb, c2, 0.50 * crest);
  float under = smoothstep(-0.30, -0.10, dTop) * (1.0 - smoothstep(-0.10, 0.0, dTop));
  rgb = mix(rgb, c1, 0.38 * under);
  // near face in soft shade
  float near = 1.0 - smoothstep(-0.75, -0.12, dTop);
  rgb = mix(rgb, c1, 0.22 * near);
  // wet lip around the outline
  rgb = mix(rgb, c1, 0.42 * (1.0 - smoothstep(0.0, 0.04, -d)));
  return vec4(inked(rgb, d), fillw(d, 0.075));
}`,
});

/** A solid faceted chunk of glacial ice, cut off cleanly where the slush surface swallows it. */
export const iceChunk = defineShape({
  name: 'ice-chunk',
  about: 'A solid faceted ice boulder with planar crystal faces, a frosted crown and hairline fractures.',
  params: { seed: 1, frost: 0.6, turn: 0, cut: -1.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * uv;
  // angular crystal silhouette cut from uneven planes
  float d = dot(q, normalize(vec2(0.97, 0.22))) - 0.76;
  d = max(d, dot(q, normalize(vec2(0.45, 0.89))) - 0.82);
  d = max(d, dot(q, normalize(vec2(-0.40, 0.91))) - 0.80);
  d = max(d, dot(q, normalize(vec2(-0.96, 0.26))) - 0.83);
  d = max(d, dot(q, normalize(vec2(-0.66, -0.75))) - 0.79);
  d = max(d, dot(q, normalize(vec2(0.22, -0.97))) - 0.84);
  d = max(d, dot(q, normalize(vec2(0.90, -0.43))) - 0.79);
  d += (vnoise(q * 9.0 + p_seed * 5.0) - 0.5) * 0.035;
  // clean waterline cut where the slush swallows the base (in unrotated quad axes)
  d = max(d, p_cut - uv.y);
  float lit = dot(q, normalize(vec2(-0.52, 0.85)));
  // dominant accent face
  vec3 rgb = mix(c0, c2, 0.20 * smoothstep(-0.6, 0.8, lit));
  // bright upper-left plane
  float topPlane = smoothstep(-0.05, 0.045, q.y - 0.16 * q.x - 0.22);
  rgb = mix(rgb, mix(c0, c2, 0.58), 0.86 * topPlane);
  // lit left flank
  float leftPlane = smoothstep(-0.045, 0.045, -(q.x + 0.24 * q.y) - 0.16);
  rgb = mix(rgb, mix(c0, c2, 0.36), 0.78 * leftPlane);
  // shaded right flank
  float rightPlane = smoothstep(-0.045, 0.045, q.x - 0.32 * q.y - 0.26);
  rgb = mix(rgb, mix(c0 * 0.58, c1, 0.16), 0.88 * rightPlane);
  // deep underside
  float underPlane = smoothstep(-0.045, 0.045, -(q.y + 0.18 * q.x) - 0.34);
  rgb = mix(rgb, c0 * 0.44, 0.82 * underPlane);
  // frosted crown on the top faces
  float capN = fbm(q * 3.4 + p_seed * 4.0);
  float cap = smoothstep(0.30, 0.50, q.y + 0.12 * q.x + 0.16 * (capN - 0.5));
  rgb = mix(rgb, mix(c0, c2, 0.78), cap * p_frost * (0.62 + 0.28 * capN));
  // hairline fractures
  float crackA = abs(q.x * 0.62 + q.y * 0.78 - 0.06 + 0.045 * sin(q.y * 6.5 + p_seed));
  float crackB = abs(q.x * 0.80 - q.y * 0.60 + 0.24 + 0.04 * sin(q.x * 7.0 - p_seed));
  float crack = min(crackA, crackB) - 0.014;
  float crackMask = (1.0 - smoothstep(0.0, 0.016, crack)) * smoothstep(-0.45, 0.15, lit);
  rgb = mix(rgb, c2, 0.62 * crackMask);
  // glittering ice specks in the body
  float speck = smoothstep(0.90, 0.99, hash21(floor(q * 13.0 + p_seed * 2.0)));
  rgb = mix(rgb, c2, 0.55 * speck);
  // crisp bright rim on the lit edge, dark rim on the shaded edge
  float rimD = abs(d + 0.028);
  float rim = 1.0 - smoothstep(0.0, 0.07, rimD);
  rgb = mix(rgb, c2, 0.55 * rim * smoothstep(-0.1, 0.55, lit + 0.15 * uv.y));
  rgb = mix(rgb, c0 * 0.55, 0.45 * rim * (1.0 - smoothstep(-0.45, 0.05, lit)));
  return vec4(inked(rgb, d), fillw(d, 0.30));
}`,
});
