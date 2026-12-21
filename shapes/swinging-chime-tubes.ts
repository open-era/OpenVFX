import { defineShape } from '../core/define.ts';

/** A turned metal sleeve. Coordinates run from the open foot to the suspension eye. */
export const chimeTube = defineShape({
  name: 'chime-tube',
  about: 'Hollow polished pipe with rolled ends, twin engraved bands and a moving reflection.',
  params: { slope: 0.06, stripe: 0, shine: 0.6, hang: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float extent = max(p_hang,0.001);
  vec2 local = (uv*1.18-vec2(0.0,0.91))/extent + vec2(0.0,0.91);
  float x = local.x / 0.87;
  float y = local.y;
  float arch = sqrt(max(0.0, 1.0-x*x));
  float rim = p_slope * arch;
  float d = max(abs(local.x)-0.87, abs(y)-0.91-rim);
  float wall = 0.20 + 0.73*arch;
  float spot = x - p_stripe - 0.14*y;
  float streak = 1.0-smoothstep(0.05,0.32,abs(spot));
  float stripe = 1.0-smoothstep(0.06,0.19,abs(x-0.69));
  vec3 col = mix(c1,c0,wall);
  col = mix(col,c1,0.72*smoothstep(0.03,0.28,x)*(1.0-stripe));
  col = mix(col,c2,max(stripe*0.81,streak*(0.42+0.58*p_shine)));
  float v = y-rim;
  float bands = min(abs(v-0.74),abs(v+0.76));
  col = mix(col,c1,1.0-smoothstep(0.026,0.04,bands));
  col = mix(col,c2,1.0-smoothstep(0.008,0.022,abs(bands-0.046)));
  float cap = abs(abs(y)-0.91)-rim;
  col = mix(col,c2,1.0-smoothstep(0.0,0.016,cap));
  col = mix(col,c1*0.44,1.0-smoothstep(-0.023,-0.009,cap+abs(x)*0.012));
  return vec4(inked(col,d*2.2),fillw(d,0.17));
}`,
});
