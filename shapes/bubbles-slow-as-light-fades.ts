import { defineShape } from '../core/define.ts';

/** A soap bubble: a lit film ring, a crescent reflection, a pin glint and a lower caustic. */
export const slowBubble = defineShape({
  name: 'slow-bubble',
  about: 'A clear bubble with a luminous film, a crescent highlight, a pin glint and a lower caustic arc.',
  params: { rim: 0.15, gleam: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float r = length(uv);
    float R = 0.68;
    float thick = EDGE > 0.2 ? p_rim : max(1.15 * PIXEL, 0.12 + p_rim * 0.78);
    float outer = r - R;
    float band = max(outer, R - thick - r);
    float edge = fillw(band, 0.16);
    float turn = clamp(0.5 + 0.5 * dot(uv, vec2(-0.62, 0.78)) / max(r, 1e-4), 0.0, 1.0);
    vec3 film = mix(c1, c0, turn);
    float veil = EDGE > 0.2 ? fillw(outer, 0.14) * (0.09 + 0.22 * turn) : 0.0;
    float crescent = max(abs(r - 0.44) - 0.052 * p_gleam, 0.19 - dot(uv, vec2(-0.62, 0.78)));
    float shine = fillw(crescent, 0.07);
    float lower = max(abs(r - 0.47) - 0.045 * p_gleam, 0.21 - dot(uv, vec2(0.62, -0.78)));
    float caustic = fillw(lower, 0.06) * 0.85;
    float pin = fillw(length(uv - vec2(-0.30, 0.30)) - 0.05 * p_gleam, 0.05);
    float bright = max(pin, shine);
    vec3 paint = mix(inked(film, band), c2, bright * 0.92);
    paint = mix(paint, c1, caustic * (1.0 - bright));
    float alpha = max(edge, max(bright, caustic));
    if (EDGE > 0.2) {
      float light = halo(abs(outer + 0.02), 0.26);
      paint = mix(film, paint, alpha);
      alpha = max(alpha, max(veil, light * 0.42));
    }
    float margin = 1.0 - smoothstep(0.84, 0.99, r);
    return vec4(paint, clamp(alpha, 0.0, 1.0) * margin);
  }`,
});
