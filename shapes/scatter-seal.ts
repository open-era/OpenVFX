import { defineShape } from '../core/define.ts';

// Use the same signed edge for both impressions so the rim never shifts as the face lifts.
export const scatterSeal = defineShape({
  name: 'scatter-seal',
  about: 'A cut paper sign with a separate foil perimeter and a travelling erasure front.',
  params: { sign: 0, line: 0.14, rim: 0, clear: 0 },
  glsl: `vec4 shape(vec2 coord) {
  vec2 uv = coord * 1.29;
  vec2 q = abs(uv);
  float d = 0.0;
  if (p_sign < 0.5) {
    // A four point star, folded to the single edge between tip and valley.
    vec2 a = vec2(max(q.x,q.y), min(q.x,q.y)) - vec2(0.82,0.0);
    vec2 b = vec2(-0.55,0.27);
    float side = a.x*b.y - a.y*b.x;
    d = length(a - b*clamp(dot(a,b)/dot(b,b), 0.0, 1.0))*sign(side);
  } else if (p_sign < 1.5) {
    d = max(length(uv)-0.73, 0.58-length(uv-vec2(0.405,0.245)));
  } else if (p_sign < 2.5) {
    d = dot(q,vec2(0.8,0.6))-0.49;
  } else if (p_sign < 3.5) {
    d = max(max(q.x,q.y)-0.69, min(q.x,q.y)-0.255);
  } else if (p_sign < 4.5) {
    d = max(-uv.y-0.43, dot(vec2(q.x,uv.y),vec2(0.8660254,0.5))-0.41);
  } else {
    d = max(q.y, dot(q,vec2(0.8660254,0.5)))-0.64;
  }
  float sweep = uv.y + 0.36*uv.x - mix(-1.18,1.18,p_clear);
  float gleam = 1.0-smoothstep(0.0,0.13,abs(sweep));
  if (p_rim > 0.5) {
    float band = abs(d)-0.5*max(p_line,PIXEL);
    vec3 rim = mix(c0,c1,smoothstep(-0.64,0.55,uv.y-uv.x*0.38));
    rim = mix(rim,c2,0.85*gleam);
    float cover = max(stroke(d,p_line),EDGE*0.38*halo(max(0.0,band),0.12));
    return vec4(inked(rim,band*2.3),cover);
  }
  float face = fillw(d,0.5);
  // Flat paint recedes as a clean cut; soft paint also loses opacity across the whole face.
  float remain = EDGE < 0.2 ? step(0.0,sweep) : smoothstep(-0.32,0.27,sweep)*(1.0-p_clear*0.75);
  vec3 paint = mix(c0,c1,smoothstep(-0.58,0.52,uv.y+0.46*uv.x));
  return vec4(mix(paint,c2,gleam),face*remain);
}`,
});
