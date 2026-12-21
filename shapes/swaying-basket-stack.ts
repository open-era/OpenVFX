import { defineShape } from '../core/define.ts';

// The rim and foot are circular sections of a flared basket. Project the front
// half of each course onto the wall, so the weave turns into the silhouette.
export const stackedWicker = defineShape({
  name: 'stacked-wicker',
  about: 'Open reed hamper with alternating woven courses, paired ear loops and a bound lip.',
  params: { pitch: 0.18, reeds: 10, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float a = abs(x);
  float depth = p_pitch;
  float rim = (length(vec2(x, (y - 0.22) / depth)) - 0.82) * depth;
  float ear = abs(length(vec2((a - 0.815)*1.2, y - 0.239)) - 0.127) - 0.032;
  float crown = sqrt(max(0.0, 1.0 - x*x / (0.82*0.82)));
  float heel = sqrt(max(0.0, 1.0 - x*x / (0.56*0.56)));
  float bottom = -0.32 - 0.56*depth*heel;
  float top = 0.22 - 0.82*depth*crown;
  float h = clamp((y - bottom)/(top - bottom), 0.0, 1.0);
  float r = mix(0.56, 0.82, h);
  float wall = max(a - r, max(y - top, bottom - y));
  float d = min(min(rim - 0.043, wall), ear);
  float az = asin(clamp(x/r, -1.0, 1.0)) + p_turn;
  float row = h*4.0;
  float rib = az*p_reeds;
  float over = cos(rib + 3.141593*floor(row));
  float reed = smoothstep(-0.4, 0.15, over);
  float thread = smoothstep(0.02, 0.17, min(fract(row), 1.0-fract(row)));
  vec3 straw = mix(c1, c0, 0.28 + 0.72*reed) * (0.7 + 0.3*thread);
  straw *= 0.68 + 0.32*cos(az + 0.38);
  vec3 col = mix(c1*0.52, c1, smoothstep(-0.12, 0.15, y-0.22));
  col = mix(col, straw, fillw(wall, 0.18));
  float braid = 0.84 + 0.16*cos(az*25.0 + 32.0*(y-top));
  float binding = min(abs(y - top) - 0.062, abs(y - bottom - 0.034) - 0.034);
  binding = max(binding, a - r - 0.024);
  float farLip = max(abs(rim) - 0.032, 0.22 - y);
  col = mix(col, c2*braid, fillw(min(min(binding, farLip),ear), 0.09));
  return vec4(inked(col, d*1.65), fillw(d, 0.32));
}`,
});
