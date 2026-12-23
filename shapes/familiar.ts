// Familiar spirit orb shape: a luminous companion orb with a lively offset inner core, delicate breathing sheen,
// and soft halo. All animation reads U with integer period so loops join seamlessly in every theme.
import { defineShape } from '../core/define.ts';

/**
 * A small glowing companion spirit orb: c0 main spirit body, c1 bright inner soul-core and specular glint,
 * c2 deeper lower shade for charm and light-background contrast. On flat themes (`solid: 1`) it draws opaque
 * with a crisp ink outline and jewel-like specular highlight instead of translucent glow.
 */
export const familiarOrb = defineShape({
  name: 'familiar-orb',
  about:
    'A glowing companion spirit orb with an expressive offset bright core, subtle lower shading and soft halo: ' +
    'c0 spirit body, c1 bright core and highlight, c2 deeper shade.',
  params: {
    radius: 0.38,
    glow: 1,
    beat: 0,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  if (p_radius < 0.02 || min(SIZE.x, SIZE.y) < 0.04) return vec4(0.0);

  // Subtle lively squash-and-stretch breathing on the 2 s gentle pulse.
  float b = clamp(p_beat, 0.0, 1.0);
  float R = p_radius * (1.0 + 0.14 * b);
  vec2 p = uv * vec2(1.0 - 0.04 * b, 1.0 + 0.04 * b);
  float r = length(p);
  float d = r - R;

  float body = fillw(d, 0.55);
  float edgeFade = 1.0 - smoothstep(0.76, 0.96, length(uv));
  float haloR = clamp(0.26 + 0.24 * p_glow + 0.10 * b, 0.14, 0.56);
  float haloA = (1.0 - S) * EDGE * clamp(0.38 + 0.38 * p_glow, 0.0, 0.95) * halo(max(d, 0.0), haloR) * edgeFade;
  float cover = max(body, haloA);

  // Lively offset inner core slightly above centre + crisp twin specular glints so it reads as an alive companion.
  vec2 corePos = vec2(R * 0.08, R * 0.12);
  float dCore = length(p - corePos) - R * (0.48 + 0.12 * b);
  float coreMask = fillw(dCore, 0.45);
  float dGlint = length(p - vec2(-R * 0.28, R * 0.30)) - R * 0.20;
  float glint = fillw(dGlint, 0.32) * body;

  // Lower crescent shade in c2 keeps depth and readability on light backgrounds.
  float shade = (1.0 - smoothstep(-0.82, 0.18, p.y / max(R, 0.01))) * 0.54;
  vec3 fillRgb = mix(c0, c2, shade);
  fillRgb = mix(fillRgb, c1, clamp(coreMask * (0.72 + 0.24 * b) + glint * 0.92, 0.0, 1.0));

  float inkD = d * max(1.15, 0.09 / max(R, 0.05));
  vec3 haloCol = mix(c0, c2, smoothstep(0.0, haloR * 0.85, max(d, 0.0)) * 0.75);
  vec3 rgb = mix(haloCol, inked(fillRgb, inkD), clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});
