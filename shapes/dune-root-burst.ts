import { defineShape } from '../core/define.ts';

/** A wind-rippled sand dune mound whose crest splits open in a dark breach as roots push through. */
export const duneMound = defineShape({
  name: 'dune-mound',
  about: 'A granular sand mound with wind ripples and a dark breach splitting its crest.',
  params: { breach: 0.8, grit: 0.04, facet: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float x = q.x;
  float seed = p_facet;
  // Rounded mound within |x| < 0.95 with a gentler windward left slope and a shoulder knoll.
  float ax = abs(x) / 0.95;
  float h = max(0.0, 1.0 - ax * ax);
  float notchX = 0.08 * sin(seed * 1.7);
  float notch = exp(-pow(abs((x - notchX) / 0.22), 2.0));
  float top = -1.08 + 1.86 * pow(h, 0.85) * (1.0 - 0.15 * x) + 0.05 * sin(x * 6.2 + seed) * h;
  top += 0.08 * exp(-pow(abs((x + 0.52) / 0.2), 2.0)) * h;
  top -= p_breach * 0.30 * notch * (0.86 + 0.14 * sin(x * 21.0 + seed));
  top -= 0.9 * smoothstep(0.96, 1.02, ax);

  float gs = max(p_grit, 0.018);
  vec2 cell = mod(floor((q + vec2(1.2, 1.2)) / gs), 48.0);
  float fleck = hash21(cell + vec2(seed * 11.0, 2.3));
  top += (fleck - 0.5) * p_grit * 0.55;
  float d = max(q.y - top, -(q.y + 0.88));

  // Sunlit windward face on the left, shaded lee flank and foot on the right, with wind ripples.
  float lit = 1.0 - smoothstep(-0.85, 0.55, x + 0.14 * sin(seed));
  float shade = 1.0 - lit;
  float foot = 1.0 - smoothstep(-1.0, -0.35, q.y);
  float band = sin(q.y * 26.0 + x * 4.2 + 1.2 * sin(x * 3.7 + seed) + seed * 2.0);
  float fine = sin(q.y * 54.0 - x * 9.0 + 1.6 * sin(x * 5.0 + seed));
  float crest = 1.0 - smoothstep(0.0, 0.1, top - q.y);
  vec3 col = mix(c0, c1, clamp(0.12 + 0.72 * shade + 0.42 * foot, 0.0, 1.0));
  col = mix(col, c2, 0.36 * smoothstep(0.38, 0.9, band) * (1.0 - 0.5 * foot));
  col = mix(col, c1 * 0.78, 0.28 * smoothstep(0.35, 0.9, -band));
  col = mix(col, c1, 0.18 * smoothstep(0.55, 0.95, fine));
  col = mix(col, c2, 0.52 * crest * (0.35 + 0.65 * lit));
  col = mix(col, c1 * 0.82, 0.35 * foot * (0.4 + 0.6 * shade));
  float fm = smoothstep(0.31, 0.46, abs(fleck - 0.5));
  col = mix(col, fleck > 0.5 ? c2 : c1, 0.6 * fm);

  // Jagged breach seam down the front and a dark mouth under the crest notch.
  float crackOn = smoothstep(0.03, 0.35, p_breach);
  float seamX = notchX + 0.05 * sin(q.y * 7.0 + seed * 3.0) + 0.02 * sin(q.y * 17.0 + seed);
  float seamW = 0.022 + 0.055 * p_breach + 0.012 * sin(q.y * 11.0 + seed);
  float seam = max(abs(x - seamX) - seamW, max(q.y - top + 0.02, -0.65 - q.y));
  float seamMask = (1.0 - smoothstep(-0.015, 0.03, seam)) * crackOn;
  float mouth = length(vec2(x - notchX, (q.y - (top - 0.02)) * 1.5)) - (0.09 + 0.17 * p_breach);
  float mouthMask = (1.0 - smoothstep(-0.025, 0.035, mouth)) * crackOn;
  float dark = max(seamMask, mouthMask);
  vec3 inner = mix(c1 * 0.28, c2, 0.14 * smoothstep(0.0, 0.07, abs(seam)));
  col = mix(col, inner, dark);
  float lip = (1.0 - smoothstep(0.0, 0.07, abs(seam))) * (1.0 - seamMask);
  col = mix(col, c2, 0.38 * lip);
  col = mix(col, c2, 0.30 * (1.0 - smoothstep(0.0, 0.055, abs(mouth))) * (1.0 - mouthMask));

  return vec4(inked(col, d * 1.5), fillw(d, 0.34));
}`,
});
