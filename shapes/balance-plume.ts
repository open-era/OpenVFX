import { defineShape } from '../core/index.ts';

// The vane splits along oblique barb lines. The outer gaps cut into the silhouette,
// but never across the rachis, even at the deepest notch.
export const balancePlume = defineShape({
  name: 'balance-plume',
  about: 'A bent quill with asymmetric vanes, split barbs and a pale spine.',
  params: { bend: 0.18, roll: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float t = clamp((x + 0.57) / 1.47, 0.0, 1.0);
    float y = uv.y + p_bend * (0.82 - x*x);
    float side = y < 0.0 ? -1.0 : 1.0;
    float breadth = (0.305 + 0.045*side) * p_roll;
    float arch = sqrt(max(0.0, 4.0*t*(1.0-t))) * (1.18 - 0.43*t);
    float ribs = t*8.0 - abs(y)*3.35 + 0.24*side;
    float seam = abs(fract(ribs)-0.5);
    float split = (1.0-smoothstep(0.015,0.135,seam)) * (0.26+0.50*pow(abs(cos(2.1*floor(ribs)+side)),2.0));
    float vane = max(abs(y) - breadth*arch*(1.0-split), max(-0.57-x,x-0.9));
    float pin = max(abs(y) - (0.024 - 0.016*x), abs(x)-0.91);
    float d = min(vane, pin);
    vec3 tint = mix(c0,c1,step(0.0,y));
    tint = mix(tint,c2,0.25*smoothstep(0.29,0.49,seam));
    tint = mix(tint,c2,fillw(pin,0.16));
    return vec4(inked(tint,d), fillw(d,0.34));
  }`,
});
