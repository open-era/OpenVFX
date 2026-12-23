import { defineShape } from '../core/define.ts';

// Shared sphere and bead helpers. The ball is a unit sphere projected into the quad (xy in the unit disc, z toward
// the viewer); the moving highlight is the 3D halfway vector between view and a light sweeping round a tilted axis,
// so the glint is foreshortened and curves around the wet face as the sphere really would.
const COMMON = `
vec3 viewAxis() {
  vec3 v = vec3(0.0);
  v.z = 1.0;
  return v;
}
vec3 glintNormal(float az, float tilt, float elev) {
  float ce = cos(elev);
  vec2 p = vec2(ce * sin(az), sin(elev));
  vec2 r = vec2(p.x * cos(tilt) - p.y * sin(tilt), p.x * sin(tilt) + p.y * cos(tilt));
  return normalize(vec3(r, ce * cos(az) + 1.0));
}
vec4 beadLayer(vec2 xy, float count, float phase, vec3 H) {
  if (count <= 0.6) return vec4(0.0);
  vec2 g = xy * count + vec2(0.37, 0.61);
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h1 = hash21(id + vec2(phase * 1.7, 3.7));
  float h2 = hash21(id + vec2(11.3, phase * 2.1));
  float h3 = hash21(id + vec2(phase * 3.3, 0.5));
  vec2 c = (vec2(h1, h2) - 0.5) * 0.52;
  vec2 bc = (id + 0.5 + c) / count;
  float rad = mix(0.19, 0.34, h3);
  rad = max(rad, (PIXEL / 0.78) * 1.55);
  vec2 lp = (f - c) / rad;
  float dist = length(lp);
  float onBall = 1.0 - step(0.82, dot(bc, bc));
  float mask = (1.0 - smoothstep(0.78, 1.0, dist)) * onBall;
  float hl = (1.0 - smoothstep(0.15, 0.44, length(lp - vec2(-0.32, 0.36)))) * mask;
  float shade = smoothstep(0.34, 0.96, dist) * mask;
  float zb = sqrt(max(0.001, 1.0 - dot(bc, bc)));
  float tw = pow(max(dot(normalize(vec3(bc, zb)), H), 0.0), 18.0) * mask;
  return vec4(mask, hl, shade, tw);
}
`;

/** The wet ball itself: a glossy sphere with a water film, a transmitted caustic and beads fixed on its face. */
export const wetBall = defineShape({
  name: 'wet-ball',
  about: 'A glossy wet sphere shaded from a key light, with a rippling water film, caustic and water beads.',
  params: { beads: 0, film: 5, phase: 0, time: 0, amp: 0.07 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 xy = uv / 0.78;
  float edge = length(uv) - 0.78;
  float inside = fillw(edge, 0.14);
  float z = sqrt(max(0.0, 1.0 - dot(xy, xy)));
  vec3 n = vec3(xy, z);
  vec3 K = normalize(vec3(-0.38, 0.60, 0.70));
  float lit = max(dot(n, K), 0.0);
  float fres = pow(1.0 - z, 2.2);
  vec2 fq = xy * p_film + vec2(p_phase, p_time * 0.45);
  float f1 = vnoise(fq * 1.6);
  float f2 = vnoise(fq * 3.2 + vec2(4.3, 1.7));
  float film = 0.5 + 0.5 * sin(6.2832 * (f1 * 1.3 + f2 * 0.6 - p_time * 0.7));
  float tone = 0.22 + 0.82 * lit;
  if (EDGE < 0.2) tone = floor(tone * 5.0 + 0.5) / 5.0;
  vec3 body = mix(c1, c0, smoothstep(0.05, 0.9, tone));
  body *= 0.42 + 0.66 * tone;
  body = mix(body, c1 * 0.55, 0.34 * (1.0 - smoothstep(0.0, 0.48, z)) * (1.0 - 0.45 * lit));
  body = mix(body, mix(c0, c2, 0.55), 0.2 * film * smoothstep(0.1, 0.85, z));
  body = mix(body, c2, 0.62 * fres);
  float tr = max(dot(n, normalize(vec3(0.46, -0.5, 0.44))), 0.0);
  float caustic = smoothstep(0.74, 0.97, tr) * (0.55 + 0.45 * f2);
  body = mix(body, mix(c0, c2, 0.35), 0.55 * caustic);
  vec3 KH = normalize(K + viewAxis());
  vec4 bd = beadLayer(xy, p_beads, p_phase, KH);
  body = mix(body, c1 * 0.58, 0.72 * bd.x * bd.z);
  body = mix(body, mix(c0, c1, 0.28), 0.46 * bd.x * (1.0 - bd.z));
  body = mix(body, mix(c0, c2, 0.25), clamp(0.9 * bd.y, 0.0, 1.0));
  body = mix(body, mix(c0, c2, 0.3), clamp(0.7 * bd.w, 0.0, 1.0));
  return vec4(inked(body, edge), inside);
}`,
});

/** The travelling glint: a broad wet sheen, hot core and trailing echo sweeping round the curved face. */
export const wetBallSheen = defineShape({
  name: 'wet-ball-sheen',
  about: 'A travelling specular sheen and hot core that wraps round the wet sphere and breaks on the water film.',
  params: { az: 0, tilt: 0.44, elev: 0.27, width: 0.17, trail: 0.5, echo: 0.34, film: 5, phase: 0, time: 0, amp: 0.07, beads: 0 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 xy = uv / 0.78;
  float edge = length(uv) - 0.78;
  float inside = fillw(edge, 0.14);
  float z = sqrt(max(0.0, 1.0 - dot(xy, xy)));
  vec3 n = vec3(xy, z);
  vec3 H = glintNormal(p_az, p_tilt, p_elev);
  vec3 He = glintNormal(p_az - p_echo, p_tilt, p_elev);
  vec2 q = xy * p_film + vec2(p_phase, p_time * 0.5);
  float e = 0.08;
  float n0 = vnoise(q);
  vec2 grad = vec2(vnoise(q + vec2(e, 0.0)) - n0, vnoise(q + vec2(0.0, e)) - n0) / e;
  vec3 nw = normalize(n + vec3(grad * p_amp * (0.25 + 0.75 * z), 0.0));
  float k = 0.72 / max(0.002, p_width * p_width);
  float a1 = max(dot(nw, H), 0.0);
  float a2 = max(dot(nw, He), 0.0);
  float broad = pow(a1, k);
  float glow = pow(a1, k * 0.22);
  float hot = pow(a1, k * 8.0);
  float echo = pow(a2, k * 1.5) * p_trail;
  float echoHot = pow(a2, k * 9.0) * p_trail;
  float film = 0.72 + 0.42 * (vnoise(q * 2.1 + vec2(7.3, p_time * 1.3)) - 0.5);
  float sheen = clamp((broad + 0.46 * glow + 0.62 * echo) * film, 0.0, 1.2);
  float core = hot + 0.5 * echoHot;
  vec4 bd = beadLayer(xy, p_beads, p_phase, H);
  float tw = bd.w;
  vec3 rgb = mix(c2, c1, smoothstep(0.0, 0.42, sheen));
  rgb = mix(rgb, c0, smoothstep(0.35, 0.85, sheen + core));
  rgb = mix(rgb, c0, clamp(tw * 1.4, 0.0, 1.0));
  float cov = clamp(sheen * 0.92 + core + 0.8 * tw, 0.0, 1.0) * inside;
  if (EDGE < 0.2) cov = step(0.33, sheen * 0.92 + core + 0.8 * tw) * inside;
  float bloom = step(0.2, EDGE) * EDGE * 0.55 * halo(max(edge, 0.0), 0.2) * (hot + 0.3 * broad + tw);
  return vec4(rgb, max(cov, bloom));
}`,
});

/** The point flare sitting on the highlight: a four-point star with a long streak and a hub. */
export const wetBallFlare = defineShape({
  name: 'wet-ball-flare',
  about: 'A four-point glint star with a long lens streak and a hot hub.',
  params: { long: 0.9, short: 0.66, waist: 0.1, hub: 0.18, halo: 0.46 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float ax = abs(q.x);
  float ay = abs(q.y);
  float wx = p_waist * max(0.0, 1.0 - ax / p_long);
  float wy = p_waist * 0.85 * max(0.0, 1.0 - ay / p_short);
  float dx = max(ay - wx, ax - p_long);
  float dy = max(ax - wy, ay - p_short);
  float d = min(min(dx, dy), length(q) - p_hub);
  float r = length(q);
  float cov = fillw(d, 0.12);
  float t = clamp(max(ax / p_long, ay / p_short), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.05, 0.45, t));
  rgb = mix(rgb, c2, smoothstep(0.45, 0.95, t));
  rgb = mix(rgb, c0, 1.0 - smoothstep(0.0, 0.26, r));
  float fog = step(0.2, EDGE) * EDGE * 0.6 * halo(r, p_halo);
  return vec4(rgb, max(cov, fog));
}`,
});

/** The wet pool on the ground under the ball: a dark pool, spreading rings and the glint's reflection smear. */
export const wetPuddle = defineShape({
  name: 'wet-puddle',
  about: 'A wet pool on the floor with spreading ripples and a bright reflected smear of the ball glint.',
  params: { x: 0, beam: 0, spread: 0.24, rings: 6, phase: 0, time: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.0001);
  float wob = vnoise(vec2(ang * 1.7 + p_phase, 4.7)) - 0.5;
  float edge = r - (0.80 + 0.15 * wob);
  float inside = fillw(edge, 0.15);
  float nx = vnoise(uv * 2.2 + vec2(p_phase, p_time * 0.35));
  vec3 body = mix(c1 * 0.72, mix(c1, c0, 0.35) * 0.9, 0.35 + 0.55 * nx);
  float rp = r * p_rings - p_time * 2.0 + wob * 1.2;
  float ring = 0.5 + 0.5 * sin(6.2832 * rp);
  float rings = pow(max(0.0, ring), 7.0) * smoothstep(0.08, 0.34, r) * (1.0 - smoothstep(0.6, 0.84, r));
  body = mix(body, c2, 0.34 * rings);
  vec2 d = vec2((uv.x - p_x) / max(0.04, p_spread), (uv.y + 0.30) / (0.9 * max(0.04, p_spread) + 0.16));
  float smear = exp(-dot(d, d) * 1.6);
  float refl = clamp(smear * p_beam * (0.62 + 0.55 * ring), 0.0, 1.0);
  body = mix(body, mix(c2, c0, smoothstep(0.25, 0.95, refl)), 0.9 * refl);
  float fringe = (1.0 - smoothstep(0.0, 0.055, abs(edge + 0.03))) * inside;
  body = mix(body, c2, 0.34 * fringe);
  if (EDGE < 0.2) {
    body = mix(body, c2, step(0.68, rings) * step(r, 0.82));
    body = mix(body, c0, step(0.6, refl));
  }
  return vec4(inked(body, edge), inside);
}`,
});
