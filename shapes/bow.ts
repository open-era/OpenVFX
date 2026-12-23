import { defineShape } from '../core/define.ts';

/**
 * A crisp aerodynamic ring of displaced air popping forward along +x as an arrow leaves the bowstring.
 * The leading +x arc is fuller and brighter than the trailing edge. Flat themes draw a clean solid band
 * that thins to zero without alpha ghosts or pixel checkerboard dither.
 */
export const airPop = defineShape({
  name: 'air-pop',
  about: 'A forward-weighted ring of popped air: c0 main arc, c1 leading highlight, c2 trailing rim.',
  params: { radius: 0.72, width: 0.16, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float front = smoothstep(-0.6, 0.85, uv.x / max(r, 0.001));
  float w = p_width * 0.5 * (0.76 + 0.48 * front);
  float rim = r - p_radius;
  float d = abs(rim) - w;

  float softMask = (1.0 - smoothstep(0.74, 0.98, r));
  float softFill = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), w * 1.9 + 0.02) * softMask);
  // Flat/pixel themes stay 100% solid and drop cleanly once thinner than ~1 art pixel (zero ghost or dither).
  float solidFill = stroke(rim, max(w, 0.8 * PIXEL)) * step(0.55 * px, w);
  float a = mix(solidFill, softFill, step(0.2, EDGE));

  float inkD = d * max(1.0, 0.14 / max(w, 0.0001));
  vec3 base = mix(c2, c0, front);
  vec3 col = mix(base, c1, smoothstep(0.25, 0.95, front) * (1.0 - smoothstep(0.0, max(w, 0.01), abs(rim))));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * A sleek taut release glint at the bowstring nock: tall and narrow along the vertical string with a sharp
 * forward +x pinch where the arrow departs. Crisp solid glint in flat themes, luminous glint in soft themes.
 */
export const nockPinch = defineShape({
  name: 'nock-pinch',
  about: 'A crisp vertical bowstring release glint with a forward +x pinch: c1 centre, c0 body, c2 forward edge.',
  params: { tall: 0.84, wide: 0.52, pinch: 0.62, bloom: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float sx = uv.x >= 0.0 ? p_wide : p_wide * 0.46;
  vec2 q = vec2(uv.x / max(sx, 0.01), uv.y / max(p_tall, 0.01));
  float l1 = abs(q.x) + abs(q.y);
  float curve = pow(abs(q.x), 0.68) + pow(abs(q.y), 0.68);
  float d = (mix(l1, curve, p_pinch) - 1.0) * min(sx, p_tall) * 0.85;

  float body = fill(d);
  float r = length(uv);
  float softHalo = EDGE * 0.5 * p_bloom * halo(max(d, 0.0), 0.22) * (1.0 - smoothstep(0.68, 0.96, r));
  float a = max(body, softHalo);

  float forward = smoothstep(-0.08, 0.48, uv.x);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.48, r));
  col = mix(col, c2, forward * smoothstep(0.15, 0.58, r));
  return vec4(inked(col, d), a);
}`,
});
