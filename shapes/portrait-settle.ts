import { defineShape } from '../core/define.ts';

// Local units are half the frame height. The glass is at z = 0, the canvas behind it.
export const portraitCase = defineShape({
  name: 'portrait-settle',
  about: 'A wire-hung shadow box with mitred rails, a glazed oval and a cut-paper profile.',
  params: { box: 2.7, height: 2.6, aspect: 0.78, wire: 0.59, angle: 0.45, damping: 2.25,
    moulding: 0.15, cycles: 2.55, settle: 3.12, twist: 0.26, facing: 1, layer: 0 },
  glsl: `float oval(vec2 p, vec2 centre, vec2 r) {
  return (length((p - centre) / r) - 1.0) * min(r.x, r.y);
}
float slab(vec2 p, vec2 r) {
  vec2 g = abs(p) - r;
  return max(g.x, g.y);
}
vec4 shape(vec2 uv) {
  float t = clamp(T / p_settle, 0.0, 1.0);
  float phase = 6.2831853 * p_cycles * t;
  float amp = pow(max(0.0,1.0 - t*t), p_damping) * exp(-1.3 * t * (1.0 - exp(-12.0*t)));
  float a = p_angle * amp * cos(phase);
  float yaw = p_twist * amp * sin(phase + 0.47);
  float c = cos(yaw), s = sin(yaw);
  float h = p_height * 0.5;
  float drop = p_wire / h;
  vec2 v = (uv * p_box - vec2(0.0, 1.6)) / h;
  vec2 q = vec2(dot(v,vec2(cos(a),sin(a))),dot(v,vec2(-sin(a),cos(a))));
  vec2 bounds = vec2(p_aspect,1.0);
  if (p_layer < 0.5) {
    vec2 end = vec2(0.73 * p_aspect * c, -drop - 0.05);
    vec2 m = vec2(abs(q.x),q.y);
    float rope = length(m - end * clamp(dot(m,end)/dot(end,end),0.0,1.0));
    float nail = length(v);
    vec3 paint = mix(c1,c0,fillw(rope-0.017,0.025));
    paint = mix(paint,c1,fillw(nail-0.089,0.08));
    paint = mix(paint,c2,fillw(length(v-vec2(-0.009,0.014))-0.061,0.05));
    return vec4(paint,fillw(min(rope-0.033,nail-0.09),0.04));
  }
  // Orthographic ray through the yawed case, intersected at the front, rear and canvas depths.
  q.y += 1.0 + drop;
  vec3 ray = vec3(-s,0.0,c);
  vec3 front = vec3(q.x/c,q.y,0.0);
  vec3 rear = front - ray * (0.16/c);
  vec3 canvas = front - ray * (0.053/c);
  vec2 aperture = bounds - p_moulding;
  float opening = slab(front.xy,aperture);
  if (p_layer < 1.5) {
    float face = slab(front.xy,bounds);
    float edge = min(face,slab(rear.xy,bounds));
    vec2 bevel = bounds - abs(front.xy);
    float rail = min(bevel.x,bevel.y) / p_moulding;
    float light = step(0.0,bevel.x < bevel.y ? -front.x : front.y);
    vec3 wood = mix(c1,c0,0.34 + 0.48*light);
    wood = mix(wood,c2,fillw(abs(rail-0.24)-0.105,0.07));
    wood = mix(wood,c1,fillw(abs(rail-0.70)-0.12,0.08));
    wood = mix(wood,c2,fillw(abs(rail-0.88)-0.065,0.06));
    float stud = abs(bevel.x-0.5*p_moulding)+abs(bevel.y-0.5*p_moulding);
    wood = mix(wood,c2,fillw(stud-0.38*p_moulding,0.055));
    wood = mix(c1,wood,fillw(face,0.05));
    return vec4(inked(wood,edge*2.0),fillw(edge,0.07));
  }
  vec2 art = canvas.xy / aperture;
  float rim = length(art*vec2(1.10,1.065));
  vec3 paint = mix(c1,c2,0.42) * 0.58;
  paint = mix(paint,c0,fillw(rim-1.0,0.065));
  paint = mix(paint,c1,fillw(abs(rim-0.939)-0.018,0.02));
  // A sitter facing right: chignon, forehead, bridge of nose, lips, chin and a high collar.
  vec2 p = vec2(art.x*p_facing,art.y);
  float head = oval(p,vec2(-0.047,0.247),vec2(0.37,0.375));
  float bun = oval(p,vec2(-0.399,0.32),vec2(0.161,0.152));
  float jaw = oval(p,vec2(0.153,0.077),vec2(0.156,0.231));
  float nose = max(abs(p.y-0.137+0.43*(p.x-0.396))-0.69*(0.413-p.x),0.237-p.x);
  float lips = oval(p,vec2(0.295,0.008),vec2(0.042,0.032));
  float neck = slab(vec2(p.x+0.067-0.22*p.y,p.y+0.19),vec2(0.179,0.253));
  float coat = oval(p,vec2(-0.081,-0.78),vec2(0.71,0.443));
  float profile = min(min(min(head,bun),min(jaw,nose)),min(min(neck,lips),coat));
  vec3 figure = c1 * (0.23 + 0.22 * fillw(p.x+0.11,0.08));
  float ribbon = abs(p.y+0.316+0.19*p.x)-0.042;
  figure = mix(figure,c2,fillw(ribbon,0.04));
  figure = mix(figure,c0,fillw(length(p-vec2(-0.081,0.051))-0.045,0.045));
  figure = mix(figure,c0,fillw(length(p-vec2(0.068,-0.404))-0.05,0.05));
  paint = mix(paint,figure,fillw(max(profile,rim-0.903),0.038));
  float gleam = abs(art.x-0.38*art.y+0.74*s+0.81);
  paint = mix(paint,c0,0.31 * fillw(gleam-0.066,0.056) * smoothstep(0.49,0.86,rim));
  return vec4(paint,fillw(opening,0.048));
}`,
});
