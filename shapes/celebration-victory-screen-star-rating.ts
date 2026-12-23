import { defineShape } from '../core/define.ts';

/**
 * Faceted 5-point victory medal star with crisp metallic relief, impact squash and diagonal glint sweep.
 * c0: main metallic gold/body colour, c1: deeper facet bevel tint, c2: bright rim highlight and specular sweep.
 */
export const medalStar = defineShape({
  name: 'medal-star',
  about: 'A bevelled 5-point victory medal star with impact squash and a passing metallic glint sweep.',
  thin: '',
  params: {
    radius: 0.68,
    inner: 0.45,
    squash: 0,
    shine: -2,
    bloom: 1,
  },
  glsl: `float sdStar5(vec2 p, float r, float rf) {
  // Exact 5-point star SDF (polar sector fold into 1/10th wedge).
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / max(dot(ba, ba), 1e-5), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}

vec4 shape(vec2 uv) {
  float sx = 1.0 + 0.22 * p_squash;
  float sy = 1.0 - 0.20 * p_squash;
  vec2 p = vec2(uv.x / sx, uv.y / sy);

  float d = sdStar5(p, p_radius, p_inner);
  float cov = fillw(d, 0.44);
  float glowA = EDGE * 0.44 * p_bloom * halo(max(d, 0.0), 0.14);
  float a = max(cov, glowA);

  // Crisp 3D faceted medal relief: keep c0 pure and dominant while shading alternating ridges and lower bevels.
  float ang = atan(p.y, p.x);
  float facet = 0.5 + 0.5 * sin(ang * 5.0 - 1.5707963);
  float bevel = smoothstep(-0.16, -0.015, d);
  float relief = 0.84 + 0.24 * facet + 0.12 * clamp(p.y, -0.6, 0.6);
  float secTint = clamp(0.10 + 0.22 * (1.0 - facet) + 0.16 * max(0.0, -p.y), 0.0, 0.36);
  vec3 body = mix(c0 * relief, c1, secTint);
  // Crisp raised bevel rim catchlight.
  body = mix(body, c2, bevel * 0.48);

  // Diagonal metallic polish glint sweeping cleanly across the medal face.
  float diag = (p.x * 0.78 + p.y * 0.62) - p_shine;
  float glint = (1.0 - smoothstep(0.03, 0.24, abs(diag))) * step(-0.01, -d);
  body = mix(body, c2, glint * 0.88);

  vec3 haloCol = mix(c0, c2, 0.35);
  return vec4(mix(haloCol, inked(body, d), cov), a);
}`,
});

/**
 * Recessed 5-point star slot socket waiting on the victory results panel.
 * c0: outer bezel rim, c1: recessed socket bed, c2: crisp upper bevel highlight.
 */
export const starSlot = defineShape({
  name: 'star-slot',
  about: 'A bold recessed 5-point star medal socket with bevelled rim for victory panels.',
  thin: '',
  params: {
    radius: 0.70,
    inner: 0.46,
    bloom: 1,
  },
  glsl: `float sdStar5(vec2 p, float r, float rf) {
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / max(dot(ba, ba), 1e-5), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}

vec4 shape(vec2 uv) {
  float outerD = sdStar5(uv, p_radius, p_inner);
  float innerD = sdStar5(uv, p_radius * 0.56, p_inner);
  // Generous bezel rim so toon outlines never swallow the coloured socket frame.
  float rimD = max(outerD, -innerD);
  float covRim = fillw(rimD, 0.44);
  float covBed = fillw(innerD, 0.44) * (EDGE < 0.2 ? 0.0 : 0.42);
  float glowA = EDGE * 0.28 * p_bloom * halo(max(outerD, 0.0), 0.11);
  float a = max(max(covRim, covBed), glowA);

  float topLip = smoothstep(-0.22, 0.36, uv.y);
  vec3 rimCol = mix(c0, c2, topLip * 0.52);
  vec3 col = mix(c1, inked(rimCol, rimD * 1.4), covRim);
  return vec4(mix(c0, col, max(covRim, covBed)), a);
}`,
});

/**
 * Crisp expanding 5-point star shockwave ring emitted when a medal star slams into its slot.
 * c0: ring colour, c1: outer blend, c2: hot inner edge.
 */
export const starWave = defineShape({
  name: 'star-wave',
  about: 'An expanding 5-point star shock ring that thins cleanly away on impact.',
  params: {
    radius: 0.55,
    width: 0.12,
    bloom: 1,
  },
  glsl: `float sdStar5(vec2 p, float r, float rf) {
  const vec2 k1 = vec2(0.809016994375, -0.587785252292);
  const vec2 k2 = vec2(-k1.x, k1.y);
  p.x = abs(p.x);
  p -= 2.0 * max(dot(k1, p), 0.0) * k1;
  p -= 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y -= r;
  vec2 ba = rf * vec2(-k1.y, k1.x) - vec2(0.0, 1.0);
  float h = clamp(dot(p, ba) / max(dot(ba, ba), 1e-5), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}

vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = p_width * 0.5;
  float sd = sdStar5(uv, p_radius, 0.46);
  float d = abs(sd) - w;

  float vis = step(0.65 * px, w);
  float cov = fillw(d, 0.45) * vis;
  float glowA = EDGE * 0.48 * p_bloom * halo(max(d, 0.0), w * 1.4 + 0.02) * vis;
  float a = max(cov, glowA);

  float across = clamp(sd / max(w, 0.005) * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(c0, c1, across * 0.65);
  col = mix(col, c2, pow(1.0 - across, 2.4) * 0.6);
  float inkD = d * max(1.0, 0.12 / max(w, 1e-4));

  return vec4(mix(c0, inked(col, inkD), cov), a);
}`,
});
