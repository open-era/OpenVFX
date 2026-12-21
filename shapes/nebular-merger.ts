import { defineShape } from '../core/define.ts';

/** Folded, backlit ionisation fronts bordering the cavity in the gas. */
export const nebularMantle = defineShape({
  name: 'nebular-mantle',
  about: 'A torn, two-lobed rim of ionised gas with bright nested folds.',
  params: { twist: 1, wave: 0, grain: 0, dissolve: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = r * p_twist - p_wave * 0.18;
  vec2 q = vec2(uv.x*cos(turn) - uv.y*sin(turn), uv.x*sin(turn) + uv.y*cos(turn));
  vec2 offset = vec2(5.0*PLAY, p_grain + p_wave * 0.12);
  float n = fbm(4.5*q + offset);
  float filaments = fbm(11.0*q + vec2(n*2.7, n) - offset);
  float front = length(q*vec2(1.0,1.44)) + 0.40*(n-0.5) + 0.15*(filaments-0.5);
  float inner = 0.31 + p_wave*0.14;
  float d = max(max(front-0.79, inner-front),r-0.94);
  float gap = EDGE > 0.2 ? 0.32 : 0.39;
  d = max(d, gap - 0.57*n - 0.33*filaments + p_dissolve*0.48);
  float ridge = abs(front - inner - 0.085 - 0.08*n);
  float light = 1.0-smoothstep(0.0,0.09,ridge);
  float fleck = smoothstep(0.44,0.72,filaments);
  vec3 col = mix(c0,c1,clamp(0.66*light+0.45*fleck,0.0,1.0));
  col = mix(col,c2,light*fleck);
  float a = fillw(d,0.19);
  if (EDGE > 0.2) a *= (0.24+0.63*fleck+0.13*light)*(1.0-smoothstep(0.75,0.94,r));
  return vec4(col,a);
}`,
});

/** A photosphere, its ragged corona and a pair of orthogonal diffraction rays. */
export const stellarHeart = defineShape({
  name: 'stellar-merger-heart',
  about: 'A bright stellar disc with a hot rim and four long tapered rays.',
  params: { flare: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 q = abs(uv);
  float grain = vnoise(uv*16.0 + vec2(p_phase,4.0*PLAY));
  float limb = r - 0.285 - 0.064*(grain-0.5);
  vec2 rays = q/vec2(0.94,0.74);
  float arm = sqrt(rays.x)+sqrt(rays.y)-sqrt(p_flare);
  float d = min(limb,0.38*arm);
  float hot = 1.0-smoothstep(0.115,0.27,r);
  vec3 col = mix(c1,c0,smoothstep(0.24,0.42,r));
  col = mix(col,c2,hot);
  float corona = halo(max(0.0,limb),0.29)*(0.48+0.45*grain);
  float a = max(fillw(d,0.18),EDGE*corona);
  return vec4(inked(col,d*2.0),a);
}`,
});
