import { defineShape } from '../core/define.ts';

/** A spur wheel with a machined lip, open web and one contrasting timing tooth. */
export const backlashWheel = defineShape({
  name: 'backlash-wheel',
  about: 'Chamfered spur gear with a keyed hub, spoke windows and a timing mark.',
  params: { teeth: 14, phase: 0, spokes: 5, boss: 0.24, face: 1, knock: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.000001) - p_phase;
  float pitch = 6.2831853 / p_teeth;
  float h = 1.27 / p_teeth;
  float root = 0.79 - h * 1.15;
  float tip = 0.79 + h;
  float flank = abs(mod(a + 0.5*pitch, pitch) - 0.5*pitch) * 0.79;
  float cut = flank - 0.81*h + (r-0.79)*0.26;
  float tooth = max(max(r-tip, cut), (cut+r-tip+0.24*h)*0.707);
  float outside = min(r-root, tooth);
  float web = 6.2831853 / p_spokes;
  float spoke = abs(mod(a + web*0.5, web) - web*0.5) * r;
  float slot = max(max(p_boss-r, r-root+0.115), 0.059-spoke);
  float bore = max(0.102-r, min(0.143-r, 0.037-abs(sin(a)*r)));
  float d = max(max(outside, -slot), bore);
  vec2 n = uv / max(0.001,r);
  float key = dot(n, vec2(-0.6,0.8));
  float edge = 1.0 - smoothstep(0.012,0.048,-d);
  float lathe = 0.5 + 0.5*cos(2.0*a + 0.7);
  vec3 metal = mix(c1,c0,0.56 + 0.31*key + 0.1*lathe);
  metal = mix(metal,c1,0.76*fillw(root-0.097-r,0.1)*fillw(r-root+0.061,0.1));
  metal = mix(metal,c2,0.76*fillw(r-p_boss+0.024,0.15));
  metal = mix(metal,mix(c1,c2,0.5+0.5*key),edge*0.87);
  float marker = abs(mod(a+3.141593,6.2831853)-3.141593);
  float indexTooth = fillw(max(marker-pitch*0.34,p_boss-r),0.13);
  metal = mix(metal,c2,max(indexTooth,p_knock*smoothstep(root-0.03,tip,r)));
  return vec4(inked(mix(c1,metal,p_face),2.4*d),fillw(d,0.16));
}`,
});
