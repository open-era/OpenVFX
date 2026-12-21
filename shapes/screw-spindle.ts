import { defineShape } from '../core/define.ts';

/** Side view of a spindle with a chamfered drive head and a milled shoulder. */
export const screwSpindle = defineShape({
  name: 'screw-spindle',
  about: 'A turned shaft with a foreshortened slotted head and a tapered pilot tip.',
  params: { turn: 0, gauge: 0.38, travel: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(3.5, 1.0);
  float g = p_gauge;
  float y = abs(q.y);
  float taper = 1.0 - 0.8 * smoothstep(2.4, 3.15, q.x);
  float shaft = max(y - g*taper, max(-2.52-q.x, q.x-3.15));
  float collar = max(y - g*1.33, abs(q.x+2.25)-0.13);
  float head = max(y-0.84, abs(q.x+2.71)-0.28);
  head = max(head, y + abs(q.x+2.71) - 1.01);
  vec2 face = vec2((q.x+2.95)*3.05, q.y);
  float cap = length(face)-0.8;
  float d = min(min(shaft,collar), min(head,cap));
  float h = q.y / max(0.01,g*taper);
  float polish = 0.23 + 0.6*smoothstep(-0.75,0.52,h);
  vec3 metal = mix(c1,c0,polish);
  metal = mix(metal,c2,0.72*(1.0-smoothstep(0.06,0.19,abs(h-0.48))));
  float shine = 1.0-smoothstep(0.0,0.85,abs(q.x-p_travel));
  metal = mix(metal,c2,0.46*shine);
  if (collar < 0.0 || head < 0.0) {
    float facet = cos(6.0*(asin(clamp(q.y/0.85,-1.0,1.0))-p_turn));
    metal = mix(c1,c0,0.42+0.22*facet+0.33*q.y);
    if (abs(q.x+2.56)<0.038 || abs(q.x+2.2)<0.045) metal = c2;
  }
  if (cap < 0.0) {
    float slot = abs(dot(face,vec2(cos(p_turn),sin(p_turn))));
    metal = mix(c0,c2,smoothstep(0.56,0.72,length(face)));
    metal = mix(c1,metal,smoothstep(0.09,0.14,slot));
  }
  return vec4(inked(metal,d),fillw(d,0.32));
}`,
});
