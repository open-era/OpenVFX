import { defineShape } from '../core/index.ts';

// All four pieces use the same cloth coordinates. In particular the embroidery
// is clipped by the coil, rather than being stretched to the exposed length.
export const royalBanner = defineShape({
  name: 'royal-banner',
  about: 'A hanging standard, with a turned crossbar, fluted silk, embroidered crown and winding hem.',
  params: { piece: 0, span: 0.49, drop: 1.54, open: 1, sway: 0.05, crest: 0.56, point: 0.23, folds: 5, seed: -1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float y = 0.76 - uv.y;
    float w = p_span;
    if (p_piece < 0.5) {
      float end = x - w - 0.165;
      float rod = max(x - w - 0.17, abs(y) - 0.036);
      float boss = abs(end) + abs(y) * 0.86 - 0.083;
      float collar = max(abs(end + 0.091) - 0.024, abs(y) - 0.061);
      float d = min(rod, min(boss, collar));
      vec3 metal = mix(c1, c0, smoothstep(-0.01, 0.014, -y));
      metal = mix(metal, c2, fillw(abs(y + 0.016) - 0.009, 0.03));
      metal = mix(metal, c2, fillw(abs(end + 0.009) + abs(y + 0.009) - 0.034, 0.07));
      return vec4(inked(metal, d * 1.9), fillw(d, 0.09));
    }

    float t = clamp(y / p_drop, 0.0, 1.0);
    float salt = p_seed < 0.0 ? 6.28 * PLAY : p_seed;
    float wave = 5.4 * t - 11.0 * U + salt;
    float drift = p_sway * t * (sin(wave) + 0.32 * sin(1.7 * wave));
    float a = (uv.x - drift) / w;
    float side = abs(a);
    float depth = y + t * (0.021 * cos(5.0 * a + wave) - 0.036 * (1.0 - side * side));
    float run = p_drop - p_point;
    float front = p_open * p_drop;
    float tip = run + p_point * (1.0 - side);
    float cloth = max(max((side - 1.0) * w, -depth), depth - min(tip, front));
    float roll = 1.0 - smoothstep(run - 0.1, run + 0.045, front);
    float radius = (0.115 - 0.062 * p_open) * roll;
    float ridge = 3.14159 * p_folds * (a + 0.095 * t * sin(wave + 2.0 * a));
    float satin = 0.5 + 0.5 * cos(ridge);

    if (p_piece < 1.5) {
      float shade = 0.09 + 0.76 * satin + 0.14 * cos(2.0 * ridge - 1.3);
      vec3 silk = mix(c1, c0, clamp(shade, 0.0, 1.0)) * (0.68 + 0.32 * satin);
      float inset = min((1.0 - side) * w, min(tip - depth, depth));
      float trim = min(abs(inset - 0.054) - 0.024, abs(inset - 0.106) - 0.008);
      silk = mix(silk, c2 * (0.79 + 0.21 * satin), fillw(trim, 0.035));
      silk *= 1.0 - 0.42 * roll * smoothstep(front - radius * 2.1, front, depth);
      return vec4(inked(silk, cloth * 1.55), fillw(cloth, 0.18));
    }
    if (p_piece < 2.5) {
      // Work in half-crown widths. Cut the valleys between the three tines
      // from the top edge and set a contrasting lozenge in the central tine.
      float unit = w * p_crest;
      float cx = side / p_crest;
      float cy = (depth - run * 0.49) / unit;
      float peak = min(-0.82 + 1.44 * cx, 0.46 - 1.06 * cx);
      float crown = max(max(cy - 0.29, peak - cy), cx + 0.25 * cy - 0.84);
      float band = max(abs(cy - 0.51) - 0.103, cx - 0.8);
      float jewels = min(length(vec2(cx, cy + 0.85)), length(vec2(cx - 1.0, cy + 0.625))) - 0.119;
      float gem = cx + abs(cy + 0.1) * 0.68 - 0.17;
      float star = cx + abs(cy - 1.04) * 0.7 - 0.17;
      float d = min(min(crown, band), min(jewels, star));
      vec3 thread = mix(c0, c1, fillw(gem * unit, 0.065));
      thread = mix(thread, c2, fillw(min(jewels, star) * unit, 0.06));
      thread *= 0.81 + 0.19 * satin;
      return vec4(thread, fillw(max(cloth, d * unit), 0.075));
    }
    float k = (depth - front) / max(radius, 0.0001);
    float rim = max((side - 1.0) * w - 0.013 * roll, abs(depth - front) - radius);
    float turn = 0.5 + 0.5 * cos(2.85 * k + 0.7);
    vec3 coil = mix(c1, c0, turn) * (0.52 + 0.48 * turn);
    coil = mix(coil, c2, fillw(abs((1.0 - side) * w - 0.054) - 0.024, 0.045));
    float seam = abs(k - 0.72 * sin(27.0 * p_open)) * radius;
    coil *= 1.0 - 0.38 * fillw(seam - 0.012, 0.025);
    coil = mix(coil, c2, 0.52 * fillw(abs(k + 0.33) * radius - 0.014, 0.024));
    return vec4(inked(coil, rim * 2.2), fillw(rim, 0.09) * smoothstep(0.0, 0.012, radius));
  }`,
});
