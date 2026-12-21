import { defineShape } from '../core/define.ts';

// Measure every fold across the current section of film. As the opening
// gathers, the same creases run up the shoulders and into the narrow neck.
export const gatheredFilm = defineShape({
  name: 'gathered-film',
  about: 'A gusseted plastic bag with a rolled open lip, pleated shoulders and a heat-sealed bottom.',
  params: { puff: 1, pinch: 1, breadth: 0.7, mouth: 0.45, pleats: 5, phase: 0, gloss: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float h = clamp((y + 0.83) / 1.29, 0.0, 1.0);
  float cuff = clamp((y - 0.46) / 0.36, 0.0, 1.0);
  float neck = mix(p_mouth, 0.082, p_pinch);
  float fullness = mix(0.33, p_breadth, p_puff);
  float shoulders = smoothstep(0.55 + 0.15 * (1.0 - p_pinch), 1.01, h);
  float foot = 1.0 - smoothstep(0.0, 0.21, h);
  float bulge = fullness * (1.0 - 0.10 * pow(abs(2.0*h-0.86), 2.0) - 0.19 * foot);
  float radius = mix(bulge, neck, shoulders) + (0.035 + 0.17*p_pinch)*cuff;
  float slack = 0.027 - 0.019*p_puff;
  float x = uv.x - (1.0-h)*slack*sin(12.0*y+p_phase) - cuff*cuff*0.048*sin(p_phase);
  float side = abs(x) / max(radius, 0.06);
  float fold = x / max(radius, 0.06) * p_pleats * 3.14159 + p_phase + 1.8*y;
  float rumple = sin(y*25.0 + p_phase + 2.0*x) + 0.45*sin(51.0*y - 8.0*x);
  float edge = abs(x) - radius + slack*rumple*(1.0-shoulders) + 0.014*sin(fold)*cuff;
  float bottom = -0.81 + 0.043*x*x - 0.055*smoothstep(0.62, 0.85, side) + 0.012*sin(11.0*x+p_phase);
  float lip = 0.79 + 0.036*sin(fold)*p_pinch + mix(0.054-0.075*side*side,0.036*side*side,p_pinch) + 0.019*sin(8.0*x+p_phase);
  float d = max(edge, max(bottom-y, y-lip));
  float fan = max(smoothstep(0.48,0.90,h), 0.6*foot);
  float pleat = sin(fold + 0.4*sin(7.0*y));
  float shade = smoothstep(0.44,0.95,side + 0.16*x + 0.09*sin(y*6.0));
  shade = max(shade, 0.70*foot + 0.20*pleat*foot);
  shade = max(shade, fan*smoothstep(-0.55,0.8,pleat));
  float seam = abs(y-bottom-0.045);
  float rim = lip-y;
  float opening = (1.0-p_pinch)*0.17*max(0.0,1.0-side*side);
  float interior = step(0.014,rim)*(1.0-smoothstep(opening,opening+0.015,rim));
  shade = max(shade, interior);
  vec3 film = mix(c0,c1,shade);
  float glint = abs(side - (0.76-0.13*sin(5.0*y+0.2)+0.027*rumple));
  float strip = (1.0-smoothstep(0.025,0.105,glint)) * smoothstep(0.08,0.34,h) * (1.0-smoothstep(0.58,0.79,h));
  float flash = max(strip*(x < 0.0 ? 1.0 : 0.58), fan*smoothstep(0.65,0.96,-pleat)*(1.0-interior));
  flash = max(flash, max(1.0-smoothstep(0.006,0.016,seam),1.0-smoothstep(0.01,0.032,abs(rim-opening))));
  float reflection = abs(x / max(radius,0.06) + 0.46 - 0.38*y + 0.024*rumple);
  float glossBand = 1.0-smoothstep(0.05,0.13,reflection + 0.18*abs(y+0.19));
  glossBand *= smoothstep(-0.53,-0.34,y) * (1.0-smoothstep(-0.09,0.085,y));
  glossBand *= smoothstep(0.014,0.047,abs(y+0.24-0.22*x));
  flash = max(flash, 0.83*glossBand);
  film = mix(film,c2,clamp(flash*p_gloss,0.0,1.0));
  float density = EDGE > 0.2 ? mix(0.41,0.98,max(max(shade,flash),smoothstep(-0.045,0.0,d))) : 1.0;
  return vec4(inked(film,d*1.8),fillw(d,0.22)*density);
}`,
});
