import { defineShape } from '../core/define.ts';

// Both passes follow the same wet edge. The two long pools of pigment lead
// forked, nearly dry tails; the finer grain moves through them as they turn.
export const inkBrush = defineShape({
  name: 'inklight-brush',
  about: 'A rotating brush wash with two pools of ink and a split luminous edge.',
  params: { turn: 0, flow: 0, width: 0.1, tooth: 1, lip: 0.02, edgePass: 0, depth: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) - p_turn;
  float b = a + 0.13 * sin(3.0*a + p_flow) + 0.06 * sin(5.0*a - p_flow);
  float load = pow(0.5 + 0.5*cos(2.0*b + 0.5*sin(b)), 2.0);
  float grain = sin(13.0*b + p_flow) + 0.48*sin(31.0*a - p_flow) + 0.25*sin(53.0*a);
  float axis = 0.655 + p_tooth * (0.022*sin(3.0*b) + 0.009*grain);
  float nib = pow(0.5 + 0.5*cos(b - 0.55), 6.0);
  float w = p_width * (0.52 + 0.59*load + 0.37*nib + 0.07*p_tooth*grain);
  float x = r - axis - p_width*0.25*nib;
  float d = abs(x) - w;
  float thread = x - w*(0.22 + 0.55*sin(2.0*b + 0.35*sin(p_flow)) + 0.06*grain);
  if (p_edgePass < 0.5) {
    float streak = 1.0 - smoothstep(0.0, 0.023, abs(thread));
    float wet = smoothstep(0.46, 1.0, abs(x)/max(w, 0.001));
    vec3 dye = mix(c0, c1, wet) * min(1.0, p_depth + 0.32*wet);
    dye = mix(dye, c2, streak*(0.1 + 0.56*load + 0.23*nib));
    return vec4(inked(dye, d*2.0), fillw(d, 0.18));
  }
  float lit = 0.5 + 0.5*sin(b + 0.8 + 1.3*sin(3.0*b));
  float outer = abs(x - w) - p_lip*(0.48 + 1.06*lit);
  float inner = abs(x + w) - p_lip*(1.26 - 1.1*lit + 0.44*nib);
  float split = abs(x - w - (0.049 + 0.019*sin(5.0*b)) * (1.0 - smoothstep(0.80, 0.93, axis+w))) - p_lip*(0.94*load - 0.27);
  float edge = min(inner, min(outer, split));
  float gleam = smoothstep(0.49, 0.88, lit) * (1.0-smoothstep(0.0, p_lip*1.5, abs(x-w)));
  float catchLight = max(gleam, smoothstep(0.25, 0.78, load)*smoothstep(0.0, 0.04, x));
  vec3 rim = mix(mix(c0, c1, smoothstep(-0.02, 0.02, x)), c2, catchLight);
  float strength = mix(1.0 - 0.79*lit, 0.43 + 0.57*lit, step(0.0, x));
  float light = EDGE * 0.56 * strength * halo(max(0.0, min(outer, inner)), p_lip*2.8);
  return vec4(inked(rim, edge*5.0), max(fillw(edge, 0.045), light));
}`,
});

export const inkSpatter = defineShape({
  name: 'inklight-spatter',
  about: 'Uneven pairs of satellite drops dragged along a turning brush stroke.',
  params: { turn: 0, flow: 0, count: 12, spread: 0.21, bead: 0.03 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float cell = (atan(uv.y, uv.x + 0.00001) - p_turn) * p_count / 6.2831853;
  float n = mod(floor(cell), p_count);
  float f = hash21(vec2(n, 7.0 + PLAY*41.0));
  float side = f > 0.38 ? 1.0 : -1.0;
  float orbit = 0.655 + side * p_spread * (0.73 + 0.36*f + 0.08*sin(p_flow + n));
  float along = (fract(cell) - 0.48 - 0.18*(f-0.5))*6.2831853*orbit/p_count;
  float size = min(1.36*orbit/p_count, p_bead * (0.64 + 0.59*hash21(vec2(n, PLAY*19.0))));
  vec2 q = vec2(along, r-orbit);
  float d = length(q*vec2(0.78, 1.0)) - size;
  float tail = length(q + vec2(2.0, 0.53*side)*size) - size*0.43;
  float drop = min(d, tail);
  float span = max(0.0001, size);
  vec3 dye = mix(c0*0.13, c1, smoothstep(-span, -0.1*span, drop));
  return vec4(inked(mix(dye, c2, smoothstep(0.0, span, along)), drop*4.0), fillw(drop, 0.05)*step(0.001, size));
}`,
});
