import { defineShape } from '../core/define.ts';

/** Both passes use the same scalloped shoreline, including the cut into the upstream bank. */
export const terrace = defineShape({
  name: 'thermal-terrace',
  about: 'A fluted travertine shelf, its changing pool and the wavelets around a vent.',
  params: { pass: 0, seed: 0, lip: 0.12, phase: 0, vent: 0, ripple: 1, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, (uv.y - 0.13) * 1.24);
  q.y += 0.14 * sin(4.7*q.x + p_seed) + 0.09 * cos(q.x*8.0 - p_seed);
  float grain = vnoise(q*vec2(12.0, 7.0) + p_seed);
  float d = length(q*vec2(0.94, 1.16)) - 0.79 + 0.075 * sin(6.0*q.x + 3.0*q.y + p_seed)
            + 0.05 * cos(10.0*q.x - 5.0*q.y - p_seed) + 0.085 * (grain-0.5);
  float shore = d + p_lip;
  if (p_pass < 0.5) {
    // The outer bank casts a deep scalloped face, with streaks of calcite down the front.
    float flute = vnoise(vec2(uv.x*44.0 + p_seed, uv.y*2.2));
    float drop = (0.29 + 0.08*flute) * smoothstep(0.04, 0.54, -q.y);
    float wall = length(vec2(0.94*q.x, 1.16*min(0.0,q.y+drop))) - length(q*vec2(0.94,1.16));
    float face = max(d + min(0.0, wall)*step(q.y,0.0), abs(uv.x)-0.985);
    vec3 rock = mix(c1*0.38, c2, flute*0.65 + grain*0.19);
    rock *= 0.72 + 0.24 * sin(49.0*d + grain*3.0);
    rock = mix(rock, c0, 0.44*stroke(d-0.07, 0.024));
    vec3 crust = mix(c2, c0, 0.45 + 0.4*grain + 0.13*cos(d*74.0));
    vec3 bank = mix(rock, crust, fillw(d, 0.1));
    bank = mix(bank, c1*0.48, 0.65*fillw(shore-0.03, 0.09));
    return vec4(inked(bank, face), fillw(face, 0.16));
  }
  vec2 delta = (uv-vec2(p_vent, 0.13))*vec2(1.0, 0.86);
  float t = 6.2831853 * U;
  float r = length(delta);
  float wave = r*37.0 - t*4.0 + p_seed;
  float ripple = 0.5 + 0.5*cos(wave);
  // A front arrives at the vent first, then travels through the shallows.
  float cycle = (U - p_phase - 0.09*r + 0.012*grain) * 6.2831853;
  vec3 w = max(vec3(0.0), cos(vec3(cycle, cycle-2.0943951, cycle+2.0943951))+0.38);
  w *= w;
  vec3 water = (w.x*c0 + w.y*c1 + w.z*c2) / max(0.01, w.x+w.y+w.z);
  float shallows = smoothstep(-0.34, -0.01, shore + 0.018*sin(wave));
  vec3 pool = water*(0.6 + 0.30*shallows + 0.10*grain);
  pool = mix(pool, c0, 0.32*shallows + 0.21*stroke(shore+0.08, 0.023));
  pool *= 1.0 + 0.12*p_ripple*p_motion*ripple;
  float crest = stroke(sin(wave*0.5)*0.054, 0.014) * (1.0-smoothstep(0.09, 0.38, r));
  float fleck = vnoise(vec2(uv.x*9.0 + sin(t+p_seed), uv.y*37.0 + 1.5*cos(t*2.0)));
  float glint = smoothstep(0.75,0.92,fleck) * (0.38+0.62*ripple);
  float edge = stroke(shore+0.037, 0.025) * smoothstep(0.28,0.82,grain);
  float light = max(edge, max(crest,glint)*p_ripple*p_motion);
  vec3 reflection = mix(c0, c1, 0.18) * 1.28 + 0.18*water;
  return vec4(mix(pool, reflection, clamp(light,0.0,1.0)), fillw(shore, 0.1));
}`,
});
