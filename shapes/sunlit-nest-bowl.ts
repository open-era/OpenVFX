import { defineShape } from '../core/define.ts';

/**
 * Front view of a woven nest cup for hosts that draw layers flat: a rounded bowl of woven straw rows, a rolled rim
 * and a dark hollow opening. c0 is the lit straw, c1 the shaded straw and hollow, c2 the sunlit rim.
 */
export const sunlitNestBowl = defineShape({
  name: 'sunlit-nest-bowl',
  about: 'A woven nest cup seen from the front: straw rows, a rolled lip around a dark hollow and a sunlit upper rim.',
  params: { rows: 9, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float X = uv.x;
  float Y = uv.y;
  // Bowl outline: narrow rounded foot flaring to a thick rolled rim.
  float t = clamp((Y + 1.0) / 1.68, 0.0, 1.0);
  float s = t * t * (3.0 - 2.0 * t);
  float W = 0.24 + 0.74 * pow(s, 0.62) - 0.05 * smoothstep(0.86, 1.0, t);
  float dBody = max(abs(X) - W, Y - 0.7);
  // Dark hollow opening at the top.
  float hRaw = length(vec2(X / 0.74, (Y - 0.17) / 0.5)) - 1.0;
  float dHole = hRaw * 0.5;
  // Woven straw rows crossed by warp fibres.
  float rowF = (Y + 1.0) * p_rows + 0.55 * sin(X * 6.0 + p_seed);
  float row = floor(rowF);
  float warp = X * 4.4 + 0.85 * row + 0.2 * Y + p_seed;
  float over = 0.5 + 0.5 * sin(3.141593 * warp);
  float fibre = fract(rowF + 0.07 * over);
  float light = smoothstep(0.1, 0.85, fibre) * (0.7 + 0.3 * over);
  vec3 straw = mix(c1, c0, 0.22 + 0.78 * light);
  // Cross strands catch the light in the rim colour.
  straw = mix(straw, c2, 0.34 * smoothstep(0.52, 0.95, over) * (0.45 + 0.55 * light));
  // Sun catching the upper right of the woven body.
  float sun = smoothstep(0.0, 0.66, Y) * smoothstep(-0.15, 0.72, X);
  straw = mix(straw, mix(c0, c2, 0.5), 0.38 * sun);
  // Rolled lip around the opening.
  float lip = smoothstep(-0.02, 0.07, hRaw) * (1.0 - smoothstep(0.13, 0.25, hRaw));
  straw = mix(straw, mix(c0, c2, 0.6 + 0.3 * over), 0.85 * lip);
  vec3 col = mix(straw, c1 * 0.42, fillw(dHole, 0.2));
  if (uStyle.z > 0.0) {
    float o = uStyle.z * 0.22;
    float aa = fwidth(dHole) * 0.75 + 0.0005;
    col = mix(col, INK, 1.0 - smoothstep(o - aa, o + aa, abs(dHole)));
  }
  return vec4(inked(col, dBody), fillw(dBody, 0.5));
}`,
});
