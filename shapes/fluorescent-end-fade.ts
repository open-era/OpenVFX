import { defineShape } from '../core/define.ts';

// The unlit glass stays the same length as the discharge recedes inside it.
export const lampGlass = defineShape({
  name: 'lamp-sleeve',
  about: 'Frosted cylindrical glass with a reflected strip along the upper lip.',
  params: { glint: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y;
    float d = max((abs(uv.x) - 0.89) * ASPECT, abs(y) - 0.88);
    float curve = sqrt(max(0.0, 1.0 - y*y));
    vec3 glass = mix(c0, c1, 0.19 * curve) * (0.2 + 0.24 * curve);
    float lip = stroke(y - 0.64, 0.15) * (1.0 - smoothstep(p_glint, p_glint+0.13, abs(uv.x)));
    glass += c2 * (0.61 * lip + 0.19 * stroke(y + 0.69, 0.11));
    return vec4(inked(glass,d), fillw(d,0.25));
  }`,
});

export const lampFerrule = defineShape({
  name: 'lamp-ferrule',
  about: 'Rolled end cap with a crimped rim and two projecting contact pins.',
  params: { side: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x * p_side;
    float y = abs(uv.y);
    float cap = max((abs(x+0.36)-0.57)*ASPECT, y-0.86);
    float lip = max((abs(x+0.78)-0.15)*ASPECT, y-0.94);
    float pins = max((abs(x-0.53)-0.4)*ASPECT, abs(y-0.39)-0.115);
    float d = min(pins,min(cap,lip));
    float band = smoothstep(-0.8,0.3,uv.y) * (1.0 - smoothstep(0.47,0.88,uv.y));
    vec3 metal = mix(c0 * 0.32, c1, 0.64 * band);
    metal += c2 * (0.45 * stroke(uv.y-0.36,0.14) + 0.26 * stroke(x+0.82,0.09));
    metal *= 1.0 - 0.66 * stroke(x+0.54,0.09);
    if (x > 0.21) metal = mix(c1,c2,0.43) * (0.63 + 0.36 * step(0.39,y));
    return vec4(inked(metal,d), fillw(d,0.17));
  }`,
});

export const lampDischarge = defineShape({
  name: 'lamp-discharge',
  about: 'A phosphor column with a steady heart and diffuse, independently cooling ends.',
  params: { retreat: 0.5, softness: 0.3, bias: 0.0, residual: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
    float y = abs(uv.y);
    float x = abs(uv.x) / 0.89;
    float front = 1.03 - p_retreat * (1.0 + p_bias * sign(uv.x)) - 0.06*y*y;
    float feather = min(p_softness, front * 0.88);
    float hot = 1.0 - smoothstep(front-feather,front+0.36*feather,x);
    float level = mix(p_residual,1.0,hot);
    float d = max((x-0.985)*ASPECT,y-0.79);
    vec3 coat = mix(c0,c1,smoothstep(0.0,0.85,level));
    float arc = 1.0-smoothstep(0.18,0.78,abs(uv.y-0.08));
    vec3 phosphor = mix(coat,c2,arc * (0.22 + 0.73*hot));
    if (EDGE < 0.2) {
      phosphor *= 0.35 + 0.65 * floor(level*4.0+0.5)*0.25;
      level = step(0.12,level);
    }
    return vec4(inked(phosphor,d),fillw(d,0.18)*level);
  }`,
});

export const lampSpill = defineShape({
  name: 'lamp-spill',
  about: 'Light thrown by the active length of a tube, rounding off at both ends.',
  params: { reach: 0.7, bias: 0.0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x) - p_reach + p_bias * sign(uv.x);
    float d = length(vec2(max(0.0,x)*ASPECT,uv.y));
    if (EDGE < 0.2) {
      float rim = d - 0.39;
      return vec4(inked(mix(c0,c1,0.42)*0.73,rim),fillw(rim,0.25));
    }
    float falloff = max(0.0,1.0-d);
    return vec4(mix(c0,c1,falloff), halo(d,0.58)*falloff);
  }`,
});
