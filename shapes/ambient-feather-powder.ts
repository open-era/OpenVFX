import { defineShape } from '../core/define.ts';

export const powderFeather = defineShape({
  name: 'powder-feather',
  about: 'A bowed flight feather with a pale shaft and parted barbs along the vanes.',
  params: { bow: 0.21, split: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float h = clamp((uv.y + 0.68) / 1.61, 0.0, 1.0);
  float x = uv.x - p_bow * h * h;
  float side = step(0.0, x);
  float span = pow(max(0.0, 4.0*h*(1.0-h)), 0.64) * (0.81 - 0.21*h) * mix(1.0,0.84,side);
  float barb = uv.y - abs(x)*(0.42 + 0.5*h) + side*0.16;
  float gap = max(0.0, 1.0 - abs(barb + 0.34 - p_split*0.18)*14.0);
  gap += max(0.0, 1.0 - abs(barb - 0.08 - p_split*0.14)*19.0)*0.8;
  gap += max(0.0, 1.0 - abs(barb - 0.47 + p_split*0.07)*22.0)*0.6;
  float vane = max(abs(x) - span*(1.0 - 0.66*gap), max(-0.68-uv.y,uv.y-0.93)*3.0);
  float shaft = max(abs(x) - (0.054 - 0.046*h), max(-0.96-uv.y,uv.y-0.86)*3.0);
  float d = min(vane,shaft);
  float grain = smoothstep(0.52,1.0,cos(68.0*barb));
  vec3 paint = mix(c1,c0,0.14 + 0.54*side + 0.20*h + 0.09*grain);
  paint = mix(paint,c2,0.32*smoothstep(0.52,0.93,uv.y) + 0.12*grain);
  paint = mix(paint,c2,fillw(shaft,0.06));
  return vec4(inked(paint, d*1.6),fillw(d,0.22));
}`,
});
