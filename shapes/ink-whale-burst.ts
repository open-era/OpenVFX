// Shapes for the ink whale breaching a fog bank: the fog bank, the whale silhouette and the liquid ink crown.
// Local coordinates are -1..1, +y up. Colours are roles only.
import { defineShape } from '../core/define.ts';

/** A wide fog bank with a billowing crest that dips and parts where the whale pushes through. */
export const inkFog = defineShape({
  name: 'ink-fog',
  about: 'A wide billowing fog bank; roll its noise and raise part to push a breach dip into the crest.',
  params: { drift: 0, swirl: 0, part: 0.15, gap: 0.5, breachX: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float xb = q.x - p_breachX;
  float open = exp(-(xb * xb) / max(p_gap * p_gap, 0.01));
  float n1 = fbm(vec2(q.x * 2.1 + p_drift, q.y * 1.9 - p_swirl * 0.45) + vec2(13.7, 4.2));
  float n2 = fbm(vec2(q.x * 4.8 - p_drift * 1.5, q.y * 4.2 + p_swirl * 0.7) + n1 * 1.7 + vec2(3.1, 8.9));
  float lift = (n1 - 0.47) * 0.62 + (n2 - 0.47) * 0.26;
  float crest = 0.42 + lift - p_part * 0.32 * open - 0.1 * q.x * q.x;
  float bot = -0.88 + (n2 - 0.47) * 0.2 + 0.1 * abs(q.x);
  float ends = (1.0 - smoothstep(0.7, 1.0, abs(q.x)));
  float mid = (crest + bot) * 0.5;
  float thick = max(0.01, (crest - bot) * 0.5) * ends;
  float d = max(abs(q.y - mid) - thick, abs(q.x) - 0.97);
  float topness = clamp((q.y - bot) / max(crest - bot, 0.05), 0.0, 1.0);
  float lit = clamp(topness * 0.8 + (n2 - 0.47) * 0.72 + 0.1, 0.0, 1.0);
  vec3 rgb = mix(c2, c1, smoothstep(0.04, 0.42, lit));
  rgb = mix(rgb, c0, smoothstep(0.74, 0.96, lit));
  float fold = smoothstep(0.36, 0.68, n2) * (1.0 - smoothstep(0.66, 0.92, lit));
  rgb = mix(rgb, c2, fold * 0.42);
  return vec4(inked(rgb, d), fillw(d, 0.8));
}`,
});

/** A whale in side view with a forked fluke, dorsal ridge and pectoral flipper; rises to fill the quad. */
export const inkWhale = defineShape({
  name: 'ink-whale',
  about: 'A whale silhouette with a pale pleated belly, a forked tail and a lit rim along its back.',
  params: { fluke: 1, arch: 0.5, gleam: 0.7, pleats: 1 },
  glsl: `float whaleEll(vec2 p, vec2 c, vec2 r, float ang) {
  vec2 d = p - c;
  float cs = cos(ang);
  float sn = sin(ang);
  vec2 e = vec2(d.x * cs + d.y * sn, -d.x * sn + d.y * cs);
  return (length(e / r) - 1.0) * min(r.x, r.y);
}
float whaleMix(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x, uv.y * 0.5);
  float bend = p_arch * 0.1 * (p.x * p.x - 0.3);
  vec2 q = vec2(p.x, p.y - bend) * 1.18;
  // long body, blunt head and tapering tail stock
  float d = whaleEll(q, vec2(0.04, 0.0), vec2(0.86, 0.245), 0.0);
  d = whaleMix(d, whaleEll(q, vec2(0.56, 0.0), vec2(0.41, 0.24), -0.03), 0.1);
  d = whaleMix(d, whaleEll(q, vec2(-0.5, 0.015), vec2(0.36, 0.095), 0.1), 0.09);
  // forked fluke, swept up and down behind the tail
  float f = p_fluke;
  float lobe = 0.75 + 0.25 * f;
  float up = whaleEll(q, vec2(-0.82, 0.02 + 0.16 * f), vec2(0.19 * lobe, 0.07), 2.58);
  float dn = whaleEll(q, vec2(-0.82, 0.02 - 0.15 * f), vec2(0.19 * lobe, 0.066), -2.58);
  d = whaleMix(d, whaleMix(up, dn, 0.04), 0.05);
  // dorsal fin swept back, pectoral flipper below
  d = whaleMix(d, whaleEll(q, vec2(-0.26, 0.25), vec2(0.17, 0.07), 2.3), 0.05);
  d = whaleMix(d, whaleEll(q, vec2(0.26, -0.2), vec2(0.26, 0.085), -2.5), 0.05);
  // pale core belly, accent back, secondary lines and eye
  float belly = (1.0 - smoothstep(-0.15, -0.01, q.y));
  vec3 rgb = mix(c1, c0, belly);
  float rim = smoothstep(-0.05, -0.008, d) * smoothstep(-0.1, 0.12, q.y);
  rgb = mix(rgb, c2, 0.7 * rim * p_gleam);
  vec2 sp = (q - vec2(0.56, 0.085)) * vec2(1.0, 2.6);
  rgb = mix(rgb, c2, 0.7 * exp(-dot(sp, sp) * 55.0) * p_gleam);
  float ly = abs(fract(q.y * 22.0 + 0.6 * sin(q.x * 4.4)) - 0.5) / 22.0;
  float groove = fillw(ly - 0.01, 0.16) * (1.0 - smoothstep(-0.07, 0.0, q.y)) * smoothstep(0.08, 0.25, q.x) * p_pleats;
  rgb = mix(rgb, c2, groove * 0.85);
  float eye = length(q - vec2(0.64, 0.075)) - 0.036;
  rgb = mix(rgb, c2, fillw(eye, 0.16));
  float ring = abs(eye - 0.022) - 0.012;
  rgb = mix(rgb, c0, fillw(ring, 0.14) * 0.8);
  return vec4(inked(rgb, d), fillw(d, 0.42));
}`,
});

/** An upright crown of ink tongues thrown up from a breach, with a ripple ellipse on the surface. */
export const inkSplash = defineShape({
  name: 'ink-splash',
  about: 'A fan of liquid ink tongues rising from the bottom of the quad; tear detaches the tips and ring spreads a ripple.',
  params: { reach: 0.95, fan: 1.5, tear: 0, ring: 0.2, swirl: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * 1.25, uv.y + 0.86);
  float r = length(q);
  float a = atan(q.x, q.y);
  float w = SEED * 6.2831853;
  float fan = exp(-(a * a) / max(p_fan * p_fan, 0.05));
  float lick = abs(cos(a * 4.2 + w * 0.5 + 0.4 * sin(a * 3.0 + w)));
  float tongues = pow(lick, 1.15);
  float churn = (vnoise(vec2(a * 3.6 + w, r * 3.4 - p_swirl)) - 0.47) * 0.16;
  float reach = p_reach * (0.4 + 1.32 * fan * (0.45 + 0.55 * tongues)) + churn * fan;
  float d = r - reach;
  float band = abs(r - (0.78 + 0.08 * sin(a * 4.0 + w))) - p_tear * 0.42;
  d = max(d, -band);
  // flat base cut so the crown sits inside the quad, on the fog surface
  d = max(d, -q.y);
  float lit = clamp(r / max(reach, 0.08), 0.0, 1.0);
  vec3 rgb = mix(c2, c1, smoothstep(0.0, 0.16, lit));
  rgb = mix(rgb, c0, smoothstep(0.66, 0.93, lit));
  float sheen = stroke(abs(fract(a * 3.2 + w * 0.5) - 0.5) / 3.2, 0.022) * smoothstep(0.45, 0.92, lit);
  rgb = mix(rgb, c0, 0.6 * sheen);
  float body = fillw(d, 0.7);
  vec3 col = inked(rgb, d);
  // ripple ellipse on the fog surface near the base
  vec2 rq = vec2(uv.x, (uv.y + 0.8) * 5.0);
  float er = length(rq) - p_ring * 0.82;
  float rr = stroke(er, 0.03 + 0.025 * (1.0 - p_ring));
  vec3 ringC = mix(c1, c0, smoothstep(0.35, 0.9, p_ring));
  float alpha = max(body, rr);
  vec3 outC = mix(ringC, col, clamp(body, 0.0, 1.0));
  return vec4(outC, alpha);
}`,
});
