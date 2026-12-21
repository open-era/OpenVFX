import { defineShape } from '../core/define.ts';

// All four passes share one moving section through the cap. The upper and lower
// skins part as the lip turns over, uncovering the fan of gills between them.
export const mushroomRoll = defineShape({
  name: 'mushroom-roll',
  about: 'A speckled dome with a rolled margin and radiating gills.',
  params: { part: 0, roll: 0, heat: 0, crown: 0.7, lean: 0, ribs: 17, band: 0.026, phase: 0, fleck: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  if (p_part < 0.5) {
    float h = clamp((y + 0.77) / 0.84, 0.0, 1.0);
    float spine = p_lean * h - 0.068 * sin(3.14159 * h);
    float w = 0.116 + 0.084 * pow(1.0 - h, 3.0) + 0.065 * pow(h, 5.0);
    float dx = uv.x - spine;
    float foot = length(vec2(dx, 2.4 * min(0.0, y + 0.74))) - w;
    float d = max(foot, y - 0.055);
    float vein = 0.055 * sin(57.0 * dx + 2.5 * h + p_phase);
    float shade = 0.24 + 0.68 * smoothstep(-0.9, 0.75, dx / w) + vein;
    vec3 stalk = mix(c0, c1, shade);
    stalk = mix(stalk, c2, (0.17 + 0.4 * p_heat) * h * h);
    return vec4(inked(stalk, d * 1.8), fillw(d, 0.32));
  }
  float x = uv.x - p_lean;
  float side = clamp(x * 2.0, -1.0, 1.0);
  float turn = p_roll * (1.0 + 0.07 * side * sin(p_phase));
  float span = 0.735 - 0.039 * turn;
  float t = min(1.0, abs(x) / span);
  float arch = 1.0 - t * t;
  float flutter = 0.013 * sin(13.0 * x + p_phase) + 0.009 * sin(23.0 * x - p_phase);
  float rise = turn * (0.105 + 0.37 * t * t * t * t);
  float lip = -0.07 + 0.064 * arch + rise + flutter;
  float lower = lip - (0.105 + 0.135 * turn) * sqrt(arch) - 0.013 + 0.048 * turn * arch * arch - 0.6 * flutter * arch;
  float top = lip + p_crown * pow(arch, 0.72) * (1.0 - 0.17 * turn) - flutter * arch;
  float endCap = abs(x) - span;
  if (p_part < 1.5) {
    float d = max(endCap, max(y - top, lip - y));
    float v = (y - lip) / max(0.01, top - lip);
    float light = clamp(0.12 + 0.8 * v - 0.38 * x, 0.0, 1.0);
    vec3 skin = mix(c1, c0, light);
    // Two staggered rows of oval scales follow the skin, not the world.
    float row = step(0.56, v);
    float lane = 4.5 * x + row * 0.47 + 0.23 * sin(p_phase);
    float cell = floor(lane + 0.5);
    float r = 0.23 + 0.075 * sin(cell * 7.23 + row * 2.1 + p_phase);
    vec2 q = vec2(lane - cell, (v - 0.32 - row * 0.425 - 0.043 * sin(cell * 4.1)) * 3.6);
    float scaleD = (length(q) - r * p_fleck) * 0.18;
    float spots = fillw(scaleD, 0.075) * (1.0 - smoothstep(0.74, 0.94, t));
    skin = mix(skin, c2, spots * 0.91);
    return vec4(inked(skin, d * 1.55), fillw(d, 0.34));
  }
  if (p_part < 2.5) {
    float d = max(endCap, max(y - lip - 0.018, lower - y));
    float f = clamp((y - lower) / (lip - lower), 0.0, 1.0);
    float vane = (x / span) * (1.0 + 0.56 * (1.0 - f) * arch) * p_ribs * 3.14159;
    float ridge = smoothstep(-0.4, 0.91, cos(vane + 0.3 * sin(p_phase)));
    vec3 gill = mix(c0, c1, (0.25 + 0.67 * f) * ridge);
    gill = mix(gill, c2, f * f * p_heat * 0.6);
    return vec4(inked(gill, d * 2.2), fillw(d, 0.18));
  }
  // A tightening spiral starts tangent to the lip and turns back towards the dome.
  float radius = 0.112 * turn;
  float endX = sign(x) * span;
  float endY = -0.07 + 0.475 * turn + 0.013 * sin(13.0 * endX + p_phase) + 0.009 * sin(23.0 * endX - p_phase);
  vec2 tip = vec2(endCap, y - endY - radius);
  float angle = mod(atan(tip.x, -tip.y + 0.00001) + 6.283185, 6.283185);
  float sweep = min(5.94, 6.5 * turn);
  float a = min(angle, sweep);
  vec2 coil = radius * (1.0 - 0.114 * a) * vec2(sin(a), -cos(a));
  float bandD = min(length(vec2(max(0.0, endCap), y - lip)), length(tip - coil));
  float fire = p_heat * (0.85 + 0.15 * smoothstep(-0.3, 0.9, cos(5.3 * t - 5.0 * p_heat)));
  float w = p_band * (0.45 + (0.83 + 0.32 * arch) * fire);
  float line = fillw(bandD - w, 0.08);
  float haze = EDGE * fire * halo(max(0.0, bandD - w), 0.085 + 0.07 * fire);
  vec3 edge = mix(c0, c1, fire);
  edge = mix(edge, c2, fire * (1.0 - smoothstep(0.0, w, bandD)));
  return vec4(edge, max(line, haze));
}`,
});
