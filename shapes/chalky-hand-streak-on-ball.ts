import { defineShape } from '../core/define.ts';

export const gripBall = defineShape({
  name: 'grip-ball',
  about: 'A pebbled leather ball with recessed channels curving around the far side.',
  params: { seam: 0.02 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.94;
  float z = sqrt(max(0.0, 1.0 - dot(q,q)));
  float key = clamp(dot(vec3(q,z), vec3(-0.52,0.62,0.58)), 0.0, 1.0);
  float grain = vnoise(q * 64.0 + PLAY * 13.0) - 0.5;
  float shade = mix(key, floor(key * 3.99) / 3.0, 1.0 - EDGE);
  float across = q.y + 0.32*z;
  float divide = q.x - 0.21*z;
  float side = abs(q.x + 0.13*z) - 0.66 + 0.23*q.y*q.y;
  // Alternate leather panels meet at the recessed seams, not across the chalk.
  vec3 hide = mix(c0, c1, step(0.0, across * divide));
  hide = mix(hide, c2, step(0.0,side));
  vec3 leather = hide * (0.52 + 0.32 * shade + grain * 0.15);
  leather = mix(leather, c0, 0.22 * (1.0 - smoothstep(0.0,0.34,z)));
  float crossGroove = min(abs(across), abs(divide));
  float panel = abs(side);
  float groove = min(crossGroove, panel);
  float width = max(p_seam, 0.55 * PIXEL);
  leather = mix(leather, c2, 0.42 * fillw(groove - width * 1.65, 0.05));
  leather = mix(leather, c1 * 0.32, fillw(groove - width, 0.04));
  float d = length(uv) - 0.94;
  return vec4(inked(leather,d), fillw(d,0.28));
}`,
});

export const gripChalk = defineShape({
  name: 'grip-chalk',
  about: 'Dry palm pads and dragged fingertips, foreshortened around a sphere and worn away in flecks.',
  params: { front: 0, reach: 1, spread: 1, pressure: 1, curl: 0.34, wear: 0, salt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.94;
  float x = q.x;
  float y = (q.y + p_curl * (x*x - 0.28)) / (1.0 - 0.32*x*x);
  vec2 pt = vec2(x,y);
  float pad = length((pt - vec2(-0.47,0.04)) * vec2(1.17,0.89)) - 0.29 * p_pressure;
  float heel = length((pt - vec2(-0.58,-0.19)) * vec2(1.25,1.0)) - 0.165 * p_pressure;
  float crease = abs(y + 0.12 - 0.82 * (x+0.51)*(x+0.51)) - 0.021;
  float palm = max(min(pad,heel), -crease);
  float best = 2.0;
  float contact = 0.0;
  for (int i = 0; i < 5; i++) {
    float f = float(i);
    float thumb = step(3.5,f);
    float start = mix(-0.43 + 0.035 * abs(f-1.0), -0.52, thumb);
    float endX = mix(0.79 - 0.094 * (f-1.2)*(f-1.2),0.15,thumb) * p_reach;
    float tip = mix(start,endX,p_front);
    float along = clamp((x-start) / (endX-start),0.0,1.0);
    float lane = mix(0.335 - f*0.176, -0.255 - 0.19*along, thumb);
    lane *= p_spread * (0.61 + 0.49 * along);
    lane += 0.024 * sin(5.0*along + f + p_salt);
    float thick = mix(0.071 - 0.01 * step(2.5,f),0.097,thumb) * p_pressure;
    float tuft = 1.0 - smoothstep(0.0,0.18,abs(x-tip));
    float dx = x - clamp(x,start,tip);
    float d = length(vec2(dx,y-lane)) - thick * (0.78 + 0.36*tuft);
    best = min(best,d);
    contact = max(contact,tuft * (1.0 - smoothstep(0.0,thick,abs(y-lane))));
  }
  float grit = hash21(floor(pt * 89.0) + p_salt);
  float fibre = vnoise(pt * vec2(11.0,109.0) + p_salt);
  float tooth = 0.48 * grit + 0.52 * fibre;
  float d = min(best, palm) + (tooth-0.51)*0.095;
  d = max(d, (tooth - 0.79 - 0.12*contact + p_wear*1.02)*0.24);
  d = max(d, length(q) - 0.968);
  vec3 chalk = mix(c1,c0,smoothstep(0.08,0.55,1.0-tooth+contact*0.35));
  chalk = mix(chalk,c2,0.55*smoothstep(0.38,0.78,tooth));
  return vec4(chalk, fillw(d,0.052));
}`,
});
