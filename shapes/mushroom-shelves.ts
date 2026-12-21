import { defineShape } from '../core/define.ts';

export const bracketCap = defineShape({
  name: 'bracket-cap',
  about: 'A scalloped shelf fungus with concentric growth zones and a ribbed underside.',
  params: { phase: 0, curl: 0.1, rim: 0.17, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x / 0.93;
    float phi = p_phase;
    float dome = sqrt(max(0.0, 1.0 - x*x));
    float ripple = 0.052*sin(12.0*x+phi) + 0.026*sin(23.0*x-phi);
    float lift = p_curl*x*x + 0.06*sin(4.0*x+phi);
    float y = uv.y - lift;
    float crown = (0.65 + 0.22*dome*dome + ripple*0.56)*dome;
    float lip = (0.05 - 0.25*p_open + ripple*1.45)*dome;
    float bottom = lip - 0.51*dome;
    float dist = max(abs(x)-1.0, max(y-crown, bottom-y));
    float band = (crown-y) / max(0.08, crown-lip);
    float grain = 0.5+0.5*sin(29.0*x + phi + band*2.0);
    float zone = band + 0.035*grain + 0.048*sin(6.0*x+phi);
    vec3 top = mix(c1, c0, 0.2 + 0.68*smoothstep(0.05,0.65,zone));
    top = mix(top, c2, 0.68*stroke(zone-0.42,0.085));
    top = mix(top, c1, 0.82*stroke(zone-0.68,0.15));
    top *= 0.86 + 0.14*grain;
    float rib = smoothstep(0.22,0.74,sin(39.0*x/(1.2+y*0.48) + phi));
    vec3 gills = mix(c1, c0, 0.12 + 0.52*rib);
    gills *= 0.56 + 0.38*smoothstep(0.0,0.45,lip-y);
    vec3 cap = mix(gills,top,fillw(lip-y,0.1));
    cap = mix(cap,c2,stroke(y-lip, p_rim));
    return vec4(inked(cap,dist),fillw(dist,0.38));
  }`,
});

export const shelfBark = defineShape({
  name: 'shelf-bark',
  about: 'A broken piece of bark with fluted grain and splintered ends.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float y = uv.y;
    float x = uv.x + 0.12*sin(3.9*y+p_phase) + 0.05*sin(11.0*y);
    float flutes = sin(10.0*x+sin(6.0*y+p_phase)+0.5*sin(18.0*y));
    float split = 0.055*sin(8.0*x+p_phase) + 0.03*sin(17.0*x);
    float d = max(abs(x)-0.64+0.12*y+0.04*flutes, 3.0*(abs(y)-0.89+split));
    vec3 bark = mix(c0,c1,0.12+0.22*smoothstep(0.1,0.9,flutes));
    bark *= 0.44+0.32*smoothstep(-0.9,0.6,-x) + 0.12*flutes;
    return vec4(inked(bark,d),fillw(d,0.35));
  }`,
});
