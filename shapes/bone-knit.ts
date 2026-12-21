import { defineShape } from '../core/define.ts';

// The cortex, open cut and new tissue share the same local surface coordinates.
export const boneKnit = defineShape({
  name: 'bone-knit',
  about: 'A long bone with paired condyles and a slant fracture closed by interlocking rows of cells.',
  params: { layer: 0, shaft: 0.18, gap: 0.021, bend: 0.035, phase: 0, front: 0, cells: 10, swell: 1 },
  glsl: `float knitJoin(float a, float b, float r) {
  float h = max(r - abs(a-b), 0.0) / r;
  return min(a,b) - h*h*r*0.25;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y * 0.18 / p_shaft);
  float shaft = length(vec2(max(q.x - 0.59, 0.0), q.y)) - 0.18 - 0.058*q.x*q.x;
  vec2 end = q - vec2(0.725 + 0.033*sign(uv.x)*q.y, 0.0);
  float knobs = length(vec2(end.x, abs(end.y)-0.147)) - 0.198;
  float bone = knitJoin(shaft,knobs,0.125);
  if (p_layer < 0.5) {
    float sun = clamp(0.48 + q.y*1.8 - end.x*0.6*smoothstep(0.56,0.76,q.x),0.0,1.0);
    float grain = vnoise(uv * vec2(5.0,49.0) + p_phase);
    float pits = smoothstep(0.72,0.89,vnoise(uv * 31.0 + p_phase)) * smoothstep(0.51,0.71,q.x);
    float rim = smoothstep(-0.095,-0.012,bone);
    vec3 shell = mix(c1,c0,clamp(0.28 + sun*0.69 + grain*0.12 - pits*0.36,0.0,1.0));
    shell = mix(shell,c2,0.23 + rim*0.45);
    shell = mix(shell,c0,0.55*stroke(q.y - 0.108 + 0.03*q.x,0.018)*(1.0-smoothstep(0.38,0.69,q.x)));
    return vec4(inked(shell,bone*1.7),fillw(bone,0.19));
  }
  float t = uv.x / 0.92 + 0.5;
  float tooth = t*4.0+p_phase+0.17*sin(t*12.0+p_phase*6.0);
  float zig = (4.0*abs(fract(tooth)-0.5)-1.0)*(0.83+0.24*cos(t*17.0));
  float y = q.y - (t-0.5)*0.364 - p_bend*zig;
  float taper = smoothstep(0.0,0.14,min(t,1.0-t));
  float gap = max(p_gap,PIXEL*0.58)*taper;
  float closed = smoothstep(-0.045,0.075,p_front-t);
  float limit = max(bone+0.004,abs(uv.x)-0.46);
  if (p_layer < 1.5) {
    float cut = max(limit,abs(y) - 1.48*gap);
    vec3 edge = mix(c1,c0,smoothstep(0.33,1.45,abs(y)/max(gap,0.001)));
    return vec4(edge,fillw(cut,0.024)*(1.0-closed));
  }
  float ridge = p_swell * (1.0-smoothstep(0.15,0.72,p_front-t));
  float row = t*p_cells + 0.19*sin(t*19.0+p_phase) + sign(y)*0.19;
  float cx = fract(row)-0.5;
  float size = gap * (1.18 + 2.25*ridge);
  float cell = length(vec2(cx*1.48,(abs(y)/max(size,0.001)-0.32)*1.5));
  float brush = max(abs(y) - size*(1.0-0.88*cx*cx), (t-p_front)*0.78 + abs(y)*0.5);
  float tissue = max(limit,brush);
  vec3 flesh = mix(c1,c0,smoothstep(0.55,0.91,cell));
  flesh = mix(flesh,c2,0.85*(1.0-smoothstep(0.1,0.37,cell)));
  flesh = mix(flesh,c2,0.68*smoothstep(0.28,0.75,p_front-t));
  return vec4(flesh,fillw(tissue,0.035));
}`,
});
