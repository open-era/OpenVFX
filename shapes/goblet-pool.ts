import { defineShape } from '../core/define.ts';

/** A spreading glossy puddle with ripples where the pour lands and a bright wet rim. */
export const gobletPool = defineShape({
  name: 'goblet-pool',
  about: 'A spreading puddle with a wobbly edge, concentric ripples from the splash point and a wet rim line.',
  params: { spread: 1, ripple: 0, hitX: 0.5, hitY: -0.14 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  vec2 dir = vec2(cos(ang), sin(ang));
  float wob = vnoise(dir * 2.1 + vec2(PLAY * 7.3, 0.0));
  float lump = vnoise(dir * 5.3 + vec2(0.0, PLAY * 4.1 + 3.0));
  float edge = p_spread * (0.60 + 0.30 * wob + 0.10 * lump);
  float d = r - edge;
  vec2 q = uv - vec2(p_hitX, p_hitY);
  float qr = length(q);
  float fall = exp(-qr * 1.5);
  float rings = sin(qr * 15.0 - p_ripple * 6.2831) * fall * smoothstep(0.0, 0.14, qr);
  float rim = (1.0 - smoothstep(0.0, 0.11, abs(r - edge + 0.11)));
  float sheen = (1.0 - smoothstep(0.1, 0.55, length((uv - vec2(-0.26, 0.38)) / vec2(1.25, 0.7))));
  float body = clamp(0.34 + 0.44 * clamp(1.0 - r / max(edge, 0.06), 0.0, 1.0) + 0.22 * rings, 0.0, 1.0);
  vec3 paint = mix(c1, c0, body);
  paint = mix(paint, c2, clamp(0.7 * max(rings, 0.0) + 0.4 * sheen + 0.45 * rim, 0.0, 1.0));
  if (EDGE < 0.2) {
    paint = mix(c1, c0, floor(body * 3.99) / 3.0);
    paint = mix(paint, c2, max(step(0.42, rings), step(0.3, rim)));
  }
  return vec4(paint, fill(d));
}`,
});

/** The brimming surface seen inside the cup rim: bright centre, deep meniscus and a twinkling highlight. */
export const gobletSurface = defineShape({
  name: 'goblet-surface',
  about: 'A brimming pool of liquid seen inside a cup rim, with a deep meniscus and glossy highlights.',
  params: { swell: 1, ripple: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float edge = (0.82 + 0.02 * p_swell) + 0.02 * sin(p_ripple * 6.2831);
  float d = r - edge;
  float wave = 0.5 + 0.5 * sin(r * 16.0 - p_ripple * 12.0);
  float shine = (1.0 - smoothstep(0.06, 0.46, length(uv - vec2(-0.30, 0.22))));
  float glint = (1.0 - smoothstep(0.03, 0.14, length(uv - vec2(0.30, -0.20))));
  float body = clamp(0.5 * (1.0 - r / max(edge, 0.08)) + 0.28 * wave, 0.0, 1.0);
  vec3 paint = mix(c1, c0, body);
  paint = mix(paint, c2, clamp(0.8 * shine + glint, 0.0, 1.0));
  if (EDGE < 0.2) {
    paint = mix(c1, c0, floor((body + 0.2) * 3.99) / 3.0);
    paint = mix(paint, c2, step(0.5, shine + glint));
  }
  return vec4(paint, fillw(d, 0.5));
}`,
});
