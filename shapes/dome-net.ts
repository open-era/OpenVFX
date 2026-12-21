import { defineShape } from '../core/define.ts';

// At a 30 degree elevation the visible equator is the lower half of a 2:1 ellipse.
export const domeNet = defineShape({
  name: 'dome-net',
  about: 'A moving diamond shadow projected onto a hemisphere, with softer edges high above the rim.',
  params: { drift: 0, twist: 0, count: 4, cord: 0.055, slant: 0.2, softness: 0.06, offset: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.045;
  float edge = length(vec2(q.x, q.y / 0.89)) - 1.0;
  float depth = sqrt(max(0.0, 1.0 - dot(q,q)));
  float height = max(0.0, 0.8660254*q.y + 0.5*depth);
  float away = 0.5*q.y - 0.8660254*depth;
  // Intersect a slanted light ray through the shell with the hanging net.
  vec2 net = vec2(q.x + p_slant*height, 0.74*height + 0.68*away);
  net.x -= p_drift + p_twist*(net.y+0.45);
  net.y += 0.065*sin(3.0*net.x+p_offset) + 0.22*p_drift;
  vec2 knots = vec2(net.x + net.y, net.x - net.y) * (0.707107*p_count) + vec2(p_offset, 0.31);
  vec2 cell = abs(fract(knots+0.5)-0.5);
  float hem = -0.105 + 0.115*q.x*q.x + p_twist*0.26*q.x + 0.09*p_drift;
  edge = max(edge + 0.018, hem - q.y);
  float d = min(min(cell.x,cell.y) - p_cord, (q.y-hem)*p_count - 2.4*p_cord);
  float blur = p_softness * (1.3 - 0.8*height);
  float shadow = 1.0 - smoothstep(-0.5*blur, blur, d);
  float fringe = 1.0 - smoothstep(0.0, 2.2*blur, d);
  vec3 tint = mix(c0,c1,0.15+0.65*height);
  tint = mix(tint,c2,0.35*(1.0-shadow));
  float coverage = EDGE > 0.2 ? 0.72*shadow+0.2*fringe : fillw(d / p_count, 0.05);
  float falloff = smoothstep(0.0,0.16,-edge);
  float border = EDGE > 0.2 ? mix(0.22,1.0,falloff) : 1.0;
  return vec4(tint * (0.24 + 0.21*height), fillw(edge, 0.1)*coverage*border);
}`,
});

export const domeFace = defineShape({
  name: 'dome-face',
  about: 'The visible cap of a hemisphere under a high side light.',
  params: { lip: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.1;
  float d = length(vec2(q.x,min(q.y,2.0*q.y))) - 1.0;
  float z = sqrt(max(0.0,1.0-dot(q,q)));
  float key = clamp(-0.45*q.x+0.71*q.y+0.54*z,0.0,1.0);
  vec3 body = mix(c1,c0,key);
  body = mix(body,c2,0.55*smoothstep(0.8,1.0,key));
  if (p_lip > 1.5) {
    // Glazed upper shell: a broad sky reflection and a shaded return under the net.
    float crown = length(vec2(q.x, q.y / 0.89));
    d = max(crown - 0.97, -0.12 + 0.18*q.x*q.x - q.y);
    float sun = clamp(0.74*q.y - 0.53*q.x + 0.33*z, 0.0, 1.0);
    vec3 glaze = mix(c1, c0, smoothstep(0.12,0.68,sun));
    glaze = mix(glaze, c2, smoothstep(0.62,0.96,sun));
    float mask = EDGE > 0.2 ? 0.88*smoothstep(0.0,0.14,-d) : fillw(d,0.12);
    return vec4(glaze,mask);
  }
  if (p_lip > 0.0) {
    d = abs(length(vec2(q.x,q.y*2.0))-1.0)-0.055;
    body = mix(c0,c1,0.5+0.5*q.x);
    d = max(d,q.y-0.03);
  }
  return vec4(inked(body,d*2.0),fillw(d,0.14));
}`,
});
