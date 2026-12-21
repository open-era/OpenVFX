import { defineShape } from '../core/define.ts';

// An oblique frustum: the foot spreads out below the raised mouth. Both the
// calcareous plates and the light follow the same chipped contours.
export const acornShell = defineShape({
  name: 'barnacle-sunset-rim',
  about: 'Fluted shell plates, a recessed diamond aperture and a grazing reflection on the lip.',
  params: { seed: 0, lip: 0.48, rise: 0.3, tooth: 1, beam: 0, line: 0.065, pass: 0, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 mouth = vec2(0.075 * sin(p_seed), p_rise);
  vec2 q = (uv - mouth) / vec2(1.0, 0.71);
  vec2 foot = (uv + vec2(0.0, 0.21)) / vec2(1.0, 0.72);
  float a = atan(q.y, q.x + 0.00001);
  float b = atan(foot.y, foot.x + 0.00001);
  float ribs = a * 6.0 + p_seed;
  float chip = 0.066 * sin(ribs) + 0.046 * sin(11.0*a - p_seed) + 0.037 * cos(19.0*a + p_seed);
  float skirt = 0.043 * sin(6.0*b + p_seed) + 0.027 * cos(15.0*b - p_seed);
  float base = length(foot) - 0.81 - skirt * p_tooth;
  float rim = length(q) - p_lip * (1.0 + chip * p_tooth);
  float h = clamp((uv.y + 0.21) / (p_rise + 0.21), 0.0, 1.0);
  float side = abs(uv.x - mouth.x*h) - mix(0.81 + skirt*p_tooth, p_lip*(1.0+chip*p_tooth), h);
  float wall = max(side, max(-0.21 - uv.y, uv.y - p_rise));
  float outer = min(base, min(wall, rim));
  vec2 n = q / max(0.001, length(q));
  float facing = dot(n, vec2(sin(p_beam), cos(p_beam)));
  float sun = smoothstep(-0.48, 0.88, facing);
  float gleam = pow(max(0.0, facing), 16.0) * p_strength;
  vec2 gap = rot2(0.32*sin(p_seed)) * q / p_lip;
  float door = (abs(gap.x)*0.78 + abs(gap.y) - 0.55 - chip*0.42) * p_lip;
  float plate = atan(uv.x - mouth.x, mouth.y + 0.22 - uv.y);
  float grooves = plate * 16.0 + p_seed + 0.18*sin(uv.y*12.0 + p_seed);
  if (p_pass < 0.5) {
    float flute = 0.5 + 0.5*cos(grooves);
    float growth = 0.5 + 0.5*sin(52.0*base + 1.5*flute);
    float facet = (0.22 + 0.61*flute + 0.17*growth) * (0.70 - 0.30*uv.x);
    vec3 shell = mix(c0*0.54, c0*0.84 + c1*0.14, facet);
    float crestLight = smoothstep(0.52, 0.98, flute) * smoothstep(-0.78, -0.16, uv.y);
    shell = mix(shell, c2*0.86, 0.86*crestLight);
    shell *= 0.65 + 0.35*smoothstep(-0.03, 0.2, -base);
    float crest = 0.5 + 0.5*cos(3.0*ribs + 0.8*sin(ribs));
    vec3 lip = mix(c0*0.58, c1, 0.27 + 0.31*sun + 0.24*crest);
    lip = mix(lip, c2, 0.36 * smoothstep(0.45, 1.0, crest) * sun);
    shell = mix(shell, lip, fillw(rim, 0.25));
    float slit = abs(gap.y + 0.12 * sin(4.0*gap.x));
    vec3 hollow = c0 * (0.075 + 0.27 * smoothstep(0.08, 0.32, slit));
    shell = mix(shell, hollow, fillw(door, 0.15));
    return vec4(inked(shell, outer), fillw(outer, 0.38));
  }
  float w = p_line * (0.29 + 0.72*sun + 0.44*gleam) * (0.88 + 0.23*sin(ribs));
  float line = stroke(rim, w) * smoothstep(-0.88, -0.25, facing);
  float inner = stroke(door, 0.56*p_line) * smoothstep(0.05, 0.9, -facing);
  float ridge = stroke(outer, p_line*0.68) * smoothstep(0.14, 0.65, -uv.x);
  float bloom = EDGE * 0.64 * halo(abs(rim), 0.09 + 1.08*p_line) * sun;
  bloom *= 1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y)));
  vec3 fire = mix(c0, c1, 0.62 + 0.34*sun);
  fire = mix(fire, c2, clamp(gleam*0.92, 0.0, 1.0));
  float catchLight = smoothstep(0.58, 0.98, cos(plate - p_beam*0.5 + 0.35));
  float groove = smoothstep(0.96 - p_line*0.95, 1.0, cos(grooves + 0.42));
  float skim = groove * catchLight * fillw(outer, 0.15) * smoothstep(0.0, 0.12, rim);
  skim *= (1.0 - smoothstep(0.1, 0.6, rim)) * (1.0 - smoothstep(-0.12, 0.16, uv.y));
  return vec4(fire, max(max(line, inner), max(max(ridge, bloom), skim)));
}`,
});
