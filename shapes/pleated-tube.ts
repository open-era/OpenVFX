import { defineShape } from '../core/define.ts';

// The wall and the fold crowns share one profile so their silhouettes meet even at full compression.
export const pleatedTube = defineShape({
  name: 'pleated-tube',
  about: 'A corrugated sleeve seen obliquely, with a contracting throat and rolled end collars.',
  params: { ribs: 12, depth: 0.2, throat: 0.46, pinch: 0, center: 0, bulge: 0, rim: 0.12, layer: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Allow room beyond the rolled rim for outline and edge filtering.
  float x = uv.x * 1.12;
  float y = uv.y;
  float t = abs(x - p_center) / p_throat;
  float squeeze = 1.0 - smoothstep(0.035, 1.0, t);
  float shoulder = 1.0 - smoothstep(0.0, 0.5, abs(t - 0.86));
  // Even at zero bore the two skins remain, flattened against one another.
  float radius = 0.77 * (1.0 - 0.91 * p_pinch * squeeze + p_bulge * shoulder);
  float h = clamp(y / radius, -1.0, 1.0);
  float z = sqrt(max(0.0, 1.0 - h*h));
  float edge = 0.905 - p_rim;
  // Keep the outer silhouette rounded; only the visible front of each fold bows towards the bore.
  float station = (x - 0.068 * radius * (1.0 - smoothstep(0.0, 1.0 - p_depth, abs(h)))) / edge;
  float angle = 3.141593 * p_ribs * (station + 1.0);
  float ridge = 0.5 - 0.5 * cos(angle);
  float d = max(abs(y) - radius * (1.0 - p_depth * (1.0 - ridge)), abs(x) - 0.89);
  float key = clamp(0.44 + 0.33*h + 0.23*z, 0.0, 1.0);
  float gleam = 1.0 - smoothstep(0.0, 0.25, abs(h - 0.47));
  vec3 col = mix(c1, c0, 0.15 + 0.70*ridge) * (0.40 + 0.65*key);
  col = mix(col, c2, 0.26 * gleam * ridge);
  if (p_layer > 1.5) {
    // Offset ellipses make the near bore visible and roll the far cuff away from the viewer.
    float arc = 0.095 * sqrt(max(0.0, 1.0 - (y*y)/(0.82*0.82)));
    float band = abs(x - arc) - edge;
    float outer = max(abs(y) - 0.82, max(-band, band - p_rim));
    float endCap = (length(vec2((abs(x) - 0.89)/0.095, y/0.82)) - 1.0) * 0.095;
    float cuff = min(outer, endCap);
    float stripe = band / p_rim;
    vec3 metal = mix(c1, c0, smoothstep(-0.9, 0.55, y)) * (0.6 + 0.4*z);
    metal = mix(metal, c2, 0.78 * gleam);
    metal *= 1.0 - 0.52 * (1.0 - smoothstep(0.06, 0.11, abs(stripe - 0.28)));
    if (x > 0.0) {
      float bore = length(vec2((x - 0.89)/0.095, y/0.82));
      vec3 lip = mix(c0, c2, 0.5 - 0.5*y);
      vec3 inside = c1 * (0.13 + 0.26 * smoothstep(0.2, 0.78, bore));
      metal = mix(metal, mix(inside, lip, smoothstep(0.685, 0.75, bore)), 1.0 - smoothstep(0.96, 1.0, bore));
    }
    return vec4(inked(metal, cuff*3.0), fillw(cuff, 0.23));
  }
  if (p_layer > 0.5) {
    float fold = max(d, (0.53 - ridge) / p_ribs);
    vec3 face = mix(c1, c0, 0.5 + 0.45 * sin(angle));
    face = mix(face, c2, 0.77 * gleam * ridge);
    return vec4(inked(face * (0.36 + 0.68*key), d*2.4), fillw(fold, 0.16));
  }
  return vec4(inked(col, d*2.4), fillw(d, 0.27));
}`,
});
