import { defineShape } from '../core/define.ts';

export const skyWhale = defineShape({
  name: 'roost-whale',
  about: 'A broad baleen whale with a pleated throat, beating flukes and a long swept flipper.',
  params: { facing: 1, beat: 0, fin: 0, girth: 1 },
  glsl: `float blade(vec2 q, vec2 start, vec2 endPt, float breadth, float bend) {
  vec2 axis = endPt - start;
  float t = clamp(dot(q - start, axis) / dot(axis, axis), 0.0, 1.0);
  vec2 norm = vec2(-axis.y, axis.x) / length(axis);
  float arc = 4.0 * t * (1.0 - t);
  return length(q - start - t * axis - norm * bend * arc) - breadth * arc;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_facing, uv.y * 0.56);
  float x = q.x;
  float tail = smoothstep(0.06, 0.73, -x);
  float arch = 0.16 + p_beat * 0.105;
  float lift = arch * tail;
  float y = (q.y - lift) / p_girth;
  float a = clamp((x + 0.69) / 0.98, 0.0, 1.0);
  float rear = 0.052 + 0.264 * a * a * (3.0 - 2.0 * a);
  vec2 head = max(vec2(x - 0.55,abs(y) - 0.056),vec2(0.0));
  float front = length(head * vec2(0.76,1.0)) - 0.26;
  float hull = x < 0.29 ? max(abs(y) - rear, -0.69 - x) : front;
  vec2 root = vec2(-0.625, arch);
  float top = blade(q, root + vec2(0.02,-0.035), root + vec2(-0.33,0.17), 0.085, -0.066);
  float bottom = blade(q, root + vec2(0.025,0.035), root + vec2(0.03,0.265), 0.081, 0.046);
  float dorsal = blade(q, vec2(-0.045,0.132), vec2(-0.315,0.295), 0.055, -0.035);
  float body = min(min(hull, dorsal), min(top, bottom));
  float fin = blade(q, vec2(0.28,-0.045), vec2(-0.285,-0.42 + p_fin * 0.092), 0.085, 0.055);
  float d = min(body, fin);
  float jaw = y + 0.076 - 0.205 * (x - 0.35) * (x - 0.35);
  float throat = smoothstep(-0.26,0.28,x) * fillw(jaw,0.12);
  vec3 skin = mix(c1, c0, 0.2 + 0.8 * smoothstep(-0.18,0.23,y));
  float pleat = smoothstep(0.5,0.95,cos(53.0 * (x - 0.76*y + 1.6*y*y)));
  skin = mix(skin, mix(c2,c0,0.33 * pleat), throat);
  skin = mix(skin,c1,stroke(jaw,0.016) * smoothstep(0.32,0.46,x));
  skin = mix(skin,c2,fillw(hull + 0.023,0.07) * smoothstep(0.17,0.265,y) * 0.66);
  float eye = length(vec2(x-0.412,y+0.012));
  skin = mix(skin,c2,fillw(eye - 0.045,0.05));
  skin = mix(skin,c1 * 0.21,fillw(eye - 0.028,0.025));
  skin = mix(skin, mix(c1,c0,smoothstep(-0.38,-0.04,q.y)*0.52), fillw(fin,0.12));
  return vec4(inked(skin, d * 2.6), fillw(d,0.28));
}`,
});

export const whaleShelf = defineShape({
  name: 'roost-shelf',
  about: 'A projecting stone shelf with a narrow turf rim, cut facets and a broken underside.',
  params: { crag: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float top = 0.51 + 0.06 * x + 0.09 * abs(sin(8.0 * x)) + 0.16 * smoothstep(0.4,0.9,x);
  float tooth = max(0.0,1.0-abs(3.6*x-2.25));
  float splinter = max(0.0,1.0-abs(6.5*x+2.64));
  float lip = -0.04 - 0.26 * x - p_crag * (0.41 * tooth + 0.27 * splinter + 0.16 * abs(sin(9.0*x+1.2)));
  float left = -0.96 + max(0.0,0.35-y) * 0.44;
  float d = max(max(y-top,lip-y),max(left-x,x-0.96+0.07*abs(y)) * 4.0);
  float cut = fract((x - 0.067*y) * 4.7 + 0.21 * cos(11.0*x));
  float seam = 0.25 + 0.06 * x - 0.24 * abs(2.0 * cut - 1.0);
  vec3 rock = mix(c0,c1,0.49 * step(0.56,cut) + 0.18 * smoothstep(-0.7,0.5,y));
  rock = mix(rock,c0*0.42,fillw(y-seam,0.12)*0.8);
  rock = mix(rock,c2,fillw(top-y-0.17,0.11));
  return vec4(inked(rock,d),fillw(d,0.38));
}`,
});

export const roostCloud = defineShape({
  name: 'roost-cloud',
  about: 'A thin wind-sheared cloud with a level base and three rounded crests.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x,uv.y * 0.32);
  float d = min(length(q - vec2(-0.18,0.0))-0.26,length(q - vec2(0.14,-0.044))-0.198);
  d = min(d,length(q - vec2(0.39,-0.085))-0.135);
  d = min(d,length((q+vec2(0.0,0.115))*vec2(0.116,1.0))-0.105);
  d = max(d,-0.175-q.y);
  return vec4(mix(c0,c1,smoothstep(-0.15,0.23,q.y)), fillw(d,0.25));
}`,
});
