import { defineShape } from '../core/define.ts';

/** The broad right lobe is on the viewer's left in this anterior view. */
export const liverModel = defineShape({
  name: 'liver-engraving-model',
  about: 'A polished anatomical model with a sloping lower edge and a recessed interlobar fold.',
  params: { bevel: 0.06, polish: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float left = sqrt(max(0.0, 1.0 - pow(max(0.0, (-x - 0.49) / 0.43), 2.0)));
  float right = sqrt(max(0.0, 1.0 - pow(max(0.0, (x - 0.53) / 0.39), 2.0)));
  float fold = x - (0.085 - 0.20*y + 0.34*y*y);
  float notch = exp(-abs(fold)*27.0);
  float roof = 0.485 + 0.10*cos(4.0*(x+0.31)) - 0.075*smoothstep(0.26, 0.91, x);
  float base = -0.58 + 0.50*smoothstep(-0.68, 0.34, x) + 0.16*smoothstep(0.28, 0.92, x);
  float mid = mix(base,roof,0.5);
  float halfDepth = (roof-base)*0.5*left*right;
  float upper = mid + halfDepth - 0.035*notch;
  float lower = mid - halfDepth + 0.075*notch;
  float d = max(max(y-upper,lower-y),abs(x)-0.92);
  float z = clamp((y-mid)/max(0.01,halfDepth),-1.0,1.0);
  float key = clamp(0.46 + 0.34*z - 0.18*x,0.0,1.0);
  float lip = min(p_bevel,0.34*halfDepth+0.012);
  float edge = smoothstep(0.0,lip,-d);
  float crease = smoothstep(0.0,0.065,abs(fold));
  float side = min(edge,crease);
  vec3 paint = mix(c1,c0,key)*(0.36+0.46*side);
  float bevel = stroke(d+lip*0.52,0.015) * (0.38+0.38*z);
  float ridge = stroke(fold+0.041,0.016) * smoothstep(0.0,0.15,-d);
  vec2 sheen = vec2((z-0.74)*8.0,(x+0.46)*4.8);
  float gleam = exp(-dot(sheen,sheen));
  paint = mix(paint,c2,clamp(bevel+0.42*ridge+gleam*p_polish,0.0,1.0));
  return vec4(inked(paint, d*1.8),fillw(d,0.25));
}`,
});
