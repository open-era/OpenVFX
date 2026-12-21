import { defineShape } from '../core/define.ts';

// Shared local coordinates keep the sand inside the blown glass throughout the turn.
export const rewindTimer = defineShape({
  name: 'rewind-timer',
  about: 'Twin glass bulbs, a stepped brass cage with a crown, or sand drawn back through the throat.',
  params: { layer: 0, breadth: 1, stock: 1, load: 0.6, draw: 0, grain: 0 },
  glsl: `float fillet(vec2 pt, vec2 halfSize, float r) {
  vec2 v = abs(pt) - halfSize + r;
  return length(max(v, vec2(0.0))) + min(max(v.x,v.y),0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(p_breadth, 1.0);
  float x = abs(q.x);
  float y = abs(q.y);
  float wall = 0.066 + 0.326 * smoothstep(0.0,0.57,y) - 0.06 * smoothstep(0.58,0.75,y);
  float jar = max((x - wall) * 0.78, y - 0.735);
  if (p_layer < 0.5) {
    float edge = abs(jar + 0.023) - 0.032;
    float gleam = max(abs(q.x + wall * 0.72) - 0.025, abs(y - 0.47) - 0.105);
    float lip = max(abs(y - 0.675) - 0.014, x - 0.28);
    float d = min(edge, min(gleam,lip));
    vec3 col = mix(c0,c1,smoothstep(-0.25,0.28,q.x));
    col = mix(col,c2,fillw(gleam,0.035));
    return vec4(col,fillw(d,0.05));
  }
  if (p_layer < 1.5) {
    // The upper cone refills from the neck. A diminishing heap feeds the dotted stream.
    float surface = 0.1 + p_load * (0.23 + 0.52 * p_draw);
    float heap = 0.69 - (1.0 - p_draw) * (0.59 - x * 0.6) * p_load + p_draw * 0.06;
    float level = min(max(-q.y,q.y - surface), q.y + heap);
    float sand = max(jar + 0.047,level);
    float dots = abs(fract(q.y * 9.0 - T * 6.0 + p_grain) - 0.5) / 9.0;
    float flow = max(max(x - 0.029, dots - 0.032), max(-q.y - min(heap,0.69), q.y - 0.06));
    float d = min(sand, flow + 0.09 * smoothstep(0.78,0.94,p_draw));
    float noise = hash21(floor(q * 39.0) + p_grain);
    vec3 tint = mix(c1,c0,0.28 + 0.52 * smoothstep(-0.34,0.24,-q.x) + noise * 0.18);
    tint = mix(tint,c2,max(fillw(abs(level)-0.025,0.04),fillw(flow,0.04)));
    return vec4(tint,fillw(d,0.05));
  }
  float rail = fillet(vec2(x - 0.477,y),vec2(0.033 * p_stock,0.76),0.018);
  float bead = fillet(vec2(x - 0.477,y - 0.58),vec2(0.055 * p_stock,0.046),0.018);
  float cap = fillet(vec2(x,y - 0.768),vec2(0.572,0.063 * p_stock),0.037);
  float stepEdge = fillet(vec2(x,y - 0.844),vec2(0.482,0.037 * p_stock),0.021);
  float gem = (x + abs(q.y - 0.858) - 0.118) * 0.707;
  float d = min(min(rail,bead),min(min(cap,stepEdge),gem));
  vec3 col = mix(c1,c0,0.25 + 0.68 * smoothstep(-0.52,0.52,-q.x));
  float bevel = max(abs(y - 0.79) - 0.014, x - 0.535);
  col = mix(col,c2,fillw(min(bevel,min(bead,gem)),0.045));
  col = mix(col,c1,fillw(gem+0.039,0.035));
  return vec4(inked(col,d*3.6),fillw(d,0.085));
}`,
});

export const rewindSweep = defineShape({
  name: 'rewind-sweep',
  about: 'A pair of tapered counterclockwise arrows and the minute divisions they pass.',
  params: { ticks: 16, sweep: 1.85, weight: 1, phase: 0, dial: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // The extra perimeter keeps the softened divisions clear of the quad edge.
  float rad = length(uv) * 1.16;
  float a = atan(uv.y,uv.x + 0.00001) - p_phase;
  if (p_dial > 0.5) {
    float n = floor(p_ticks * 0.5 + 0.5);
    float aTick = abs(fract(a * n / 3.141593 + 0.5) - 0.5) * 3.141593 / n;
    float d = max(aTick * 0.93 - 0.016 * p_weight, abs(rad - 0.936) - 0.035 * p_weight);
    return vec4(mix(c0,c1,smoothstep(0.88,0.96,rad)),fillw(d,0.04));
  }
  float back = mod(-a + 0.45,3.141593) - 0.45;
  float along = clamp(back / p_sweep,0.0,1.0);
  float line = max(abs(rad - 0.783) - 0.041 * p_weight * (1.0 - along),max(-back,back-p_sweep));
  float tip = max(abs(rad - 0.783) - (back + 0.166*p_weight)*0.49,back - 0.018*p_weight);
  float d = min(line,tip);
  vec3 col = mix(c0,c1,smoothstep(0.0,0.84,along));
  col = mix(col,c2,fillw(tip+0.032,0.03));
  return vec4(col,fillw(d,0.058));
}`,
});
