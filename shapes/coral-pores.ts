import { defineShape } from '../core/define.ts';

export const coralPores = defineShape({
  name: 'coral-pores',
  about: 'A colony of fluted coral cups with recessed, independently luminous mouths.',
  params: { layer: 0, band: -1, seed: 0, count: 6, height: 0.7, mouth: 0.22, ridges: 12, spread: 0.95, bloom: 0.85, clock: 0, depth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  // Curve the rows over the crown. The compressed edges carry smaller cups.
  vec2 q = vec2(uv.x, uv.y / p_height);
  q.y += 0.19*q.x*q.x + 0.055*sin(5.0*q.x+p_seed);
  float angle = atan(q.y, q.x + 0.00001);
  float edge = length(q) - 0.804 + 0.045*cos(5.0*angle+p_seed) + 0.021*sin(11.0*angle-p_seed);
  float scale = p_count / 1.72;
  vec2 grid = q * scale * (1.0 + 0.17*dot(q,q));
  grid += vec2(0.16*sin(p_seed + 3.6*q.y), 0.20*cos(p_seed*3.0 + 3.9*q.x));
  vec2 local = vec2(0.0);
  float best = 20.0;
  float id = 0.0;
  float rim = 0.0;
  for (int j = -1; j <= 1; j++) {
    float row = floor(grid.y/0.866 + 0.5) + float(j);
    float off = 0.5 * mod(row, 2.0);
    vec2 cell = vec2(floor(grid.x-off+0.5)+off, row*0.866);
    float h = hash21(cell + vec2(p_seed, 0.7));
    cell += 0.17 * (vec2(h,hash21(cell.yx-p_seed))-0.5);
    vec2 v = grid - cell;
    float dist = length(v);
    if (dist < best) {
      best = dist;
      local = v;
      id = h;
      rim = length(cell/scale) - 0.76 - 0.06*sin(cell.x*3.7 + p_seed);
    }
  }
  // Assign a whole rosette, including its luminous well, to one terrace.
  float terrace = clamp(floor(4.0 - length((grid-local)/scale)*5.0), 0.0, 3.0);
  if (p_band >= 0.0 && abs(terrace-p_band) > 0.5) return vec4(0.0);
  float a = atan(local.y,local.x+0.00001);
  float flute = 0.5 + 0.5*cos(p_ridges*a + id*5.0 + 1.9*best);
  float r = best * (1.0 + 0.057*sin(5.0*a+id*6.0) + 0.034*flute);
  float cup = 0.45 + 0.06*(id-0.5);
  float live = 1.0 - smoothstep(-0.09,0.04,rim);
  float shell = min(edge, (r-cup*live)/scale + 0.08*(1.0-live));
  float light = clamp(0.55 + 0.42*q.y - 0.23*q.x,0.0,1.0);
  if (p_layer < 0.5) {
    float grain = vnoise(grid*9.0 + p_seed);
    vec3 stone = mix(c0,c1,0.06+0.12*light+0.09*grain);
    stone = mix(stone,c2,0.24*smoothstep(0.62,0.88,grain));
    float seam = 1.0 - 0.44*live*smoothstep(0.37,0.58,r);
    return vec4(inked(stone*(0.58+0.30*light)*seam,shell),fillw(shell,0.19));
  }
  float phase = p_clock - p_spread*(0.45*q.x+0.22*q.y) + 0.26*id + p_seed;
  float wave = 0.5 + 0.5*cos(6.2831853*phase);
  float heat = mix(0.55,wave*wave,p_depth);
  float mouth = p_mouth*(0.88+0.24*id)*(0.87+0.17*heat);
  if (p_layer < 1.5) {
    float slope = 0.5 + 0.5*cos(a-2.2);
    float crest = 1.0-smoothstep(0.0,0.12,abs(r-mouth-0.08));
    vec3 lip = mix(c1,c0,(0.39+0.45*slope+0.14*light)*(1.0-smoothstep(0.32,0.44,r)));
    lip = mix(lip,c2,flute*(0.3+0.52*crest));
    lip *= (0.4+0.43*flute+0.32*crest)*(0.6+0.45*light);
    vec3 well = c1*(0.11+0.23*heat);
    vec3 col = mix(well,lip,smoothstep(mouth-0.01,mouth+0.038,r));
    float d = r-cup*live;
    return vec4(inked(col,d),fillw(d,0.42)*step(0.65,live));
  }
  float hot = r-mouth*(0.59+0.38*heat);
  float pool = fillw(hot,0.17);
  float spill = halo(max(hot,0.0), p_bloom*(0.13+0.18*heat));
  vec3 amber = mix(c1,c0,0.26+0.34*heat);
  float heart = 1.0 - smoothstep(0.0,mouth*0.58,length(local-vec2(-0.022,0.021)));
  vec3 fire = mix(amber,c2,heart*heat*0.62);
  float intensity = (0.62+0.38*heat)*max(pool,spill*(0.43+0.29*flute));
  if (EDGE < 0.2) intensity = max(pool,step(0.45,spill)*step(0.65,flute));
  return vec4(fire, intensity*step(0.65,live));
}`,
});
