import { defineShape } from '../core/define.ts';

// The bank and the water share a cross-section. Only the streaks move downstream;
// the scallops in the ice stay put while the water slides underneath them.
export const meltwater = defineShape({
  name: 'meltwater-channel',
  about: 'A tapering glacial runnel with rippled shallows and chipped shelves of ice.',
  params: { bend: 0.2, width: 0.2, phase: 0, flow: 2, shelf: 0.08, ice: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float phase = p_phase;
  float mid = -0.44*x - p_bend*sin(5.5*x + phase);
  float y = uv.y - mid;
  float bank = sign(y);
  float endCap = sqrt(max(0.0, 1.0 - pow(abs(x)/0.94, 4.0)));
  float waviness = 0.94 + 0.14*sin(10.0*x+phase) + 0.08*sin(19.0*x-bank);
  float halfWidth = p_width * waviness * endCap;
  float edge = abs(y) - halfWidth;
  float endD = abs(x) - 0.94;
  if (p_ice > 0.5) {
    float block = x*7.0 + 0.72*bank + phase + y*1.4;
    float cut = abs(fract(block)-0.5);
    float facet = hash21(vec2(floor(block),bank));
    float shelf = p_shelf * (0.46 + 0.88*facet - 0.7*cut) * endCap;
    float d = max(max(edge-shelf, -edge-0.018), max(endD, (cut-0.478)*0.15));
    float lip = smoothstep(0.0, 0.01, edge - 0.32*shelf);
    vec3 ice = mix(c1, mix(c0,c2,0.35 + 0.6*facet), lip);
    ice = mix(ice, c2, 0.8*step(shelf*0.78,edge));
    return vec4(inked(ice,d*3.5), fillw(d,0.08));
  }
  float d = max(edge, endD);
  float v = y / max(halfWidth,0.012);
  float t = 6.2831853 * U * p_flow;
  float ripples = 0.13*sin(11.0*x - t + v*4.0) + 0.09*sin(17.0*x - t*2.0 + phase);
  float lane = v + ripples;
  float shelfLight = smoothstep(0.26, 1.0, abs(lane));
  float eddy = sin(lane*8.0 + 2.0*sin(6.0*x-t)) * 0.12;
  vec3 water = mix(c1,c0,clamp(0.18 + shelfLight*0.75 + eddy,0.0,1.0));
  float glint = sin(15.0*x - t + lane*2.0) + cos(lane*13.0 + 0.8*sin(x*12.0-t));
  water = mix(water, c2, 0.94*smoothstep(1.25,1.62,glint));
  water = mix(water, c2, 0.67*smoothstep(0.84,1.0,abs(v)));
  return vec4(inked(water,d*2.2), fillw(d,0.22));
}`,
});
