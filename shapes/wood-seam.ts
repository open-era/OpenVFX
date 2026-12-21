import { defineShape } from '../core/define.ts';

/** A single grain field sampled on opposite sides of a closing, splintered crosscut. */
export const woodSeam = defineShape({
  name: 'wood-seam',
  about: 'Two sawn faces align their growth rings as a soft pressure front runs out to both edges.',
  params: { phase: 1, gap: 0.13, teeth: 0.08, grain: 6, blur: 0.1, progress: 0, trace: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float t = p_progress - 0.38 * abs(y);
  float openGap = 1.0 - smoothstep(0.0, 0.62, t);
  float rubbing = smoothstep(-0.10, 0.36, t) * (1.0 - smoothstep(0.46, 0.83, t));
  float rip = 4.0 * abs(fract(2.3*y + p_phase) - 0.5) - 1.0;
  float split = p_teeth * (rip + 0.45*sin(9.0*y+p_phase) + 0.23*sin(49.0*y));
  float x = uv.x - split;
  float halfGap = p_gap * openGap;
  float edge = abs(x) - halfGap;
  float soft = p_blur * rubbing;
  float px = max(0.008, PIXEL);
  float blurZone = 1.0 - smoothstep(0.0, 0.04 + soft * 2.2, abs(edge));
  float slide = p_gap * (1.0 - smoothstep(0.13, 0.76, p_progress));
  float shift = mix(halfGap, slide, smoothstep(0.24, 0.63, abs(x)));
  vec2 q = vec2(uv.x - sign(x)*shift, y);
  vec2 box = abs(vec2(uv.x,y)) - vec2(0.739 + slide, 0.725);
  float d = max(max(box.x, box.y), box.x+box.y+0.062);
  if (p_trace > 0.5) {
    float gleam = abs(edge - 0.012) - (0.011 + soft * 0.10) * rubbing;
    float width = max(gleam, max(d+0.026, abs(t-0.47)-0.236));
    float depth = max(edge + soft * 0.62, max(d + 0.017,0.012-halfGap));
    float lip = fillw(width,0.048);
    vec3 shadow = c1 * (0.13 + 0.27*smoothstep(-0.065,0.0,edge));
    vec3 shine = mix(c0, c2, smoothstep(0.0, 0.038, abs(edge)));
    return vec4(mix(shadow,shine,lip),max(lip,fillw(depth,0.08)));
  }
  // Flattened eyes in the grain bend adjacent bands around each knot.
  vec2 a = (q - vec2(-0.40 + 0.07*cos(p_phase), 0.21)) * vec2(0.69, 1.38);
  vec2 b = (q - vec2(0.39, -0.29 + 0.09*sin(p_phase))) * vec2(0.87, 1.57);
  float knot = min(length(a), length(b));
  float bend = 0.033*sin(q.x*6.0+p_phase+q.y*2.5) + 0.018*sin(q.x*13.0-q.y*6.0);
  float fiber = q.y + bend - 0.68*(a.y*exp(-24.0*dot(a,a))+b.y*exp(-29.0*dot(b,b)));
  float line = fiber * p_grain * 6.283185 + 1.5*sin(fiber*8.0+p_phase);
  float ring = cos(84.0*knot + bend*16.0);
  float stripe = mix(sin(line), ring, 1.0-smoothstep(0.065,0.20,knot));
  float fleck = vnoise(vec2(q.x*8.0, fiber*83.0 + p_phase));
  float detail = 1.0 - rubbing * blurZone;
  float latewood = smoothstep(0.35,0.89,stripe) * 0.49 + 0.18*(1.0-fleck);
  float heart = 1.0 - smoothstep(0.033,0.060,knot);
  vec3 wood = mix(c0,c1,0.11 + detail * (latewood+0.21*heart));
  float sapwood = smoothstep(0.14,0.74,-stripe) * (0.64 + 0.23*fleck);
  wood = mix(wood,c2,detail*sapwood + 0.15*blurZone*rubbing);
  float bevel = smoothstep(-0.078,-0.019,d);
  wood *= 1.0 + bevel*(q.y > 0.58 ? 0.18 : -0.33);
  float groove = 1.0-smoothstep(-px-soft,px+soft,edge);
  float shade = groove * smoothstep(0.0,0.27,openGap);
  wood *= 1.0 - 0.91*shade;
  return vec4(inked(wood,d),fillw(d,0.17));
}`,
});
