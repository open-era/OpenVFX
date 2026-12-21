import { defineShape } from '../core/define.ts';

export const pearlLid = defineShape({
  name: 'pearl-lid',
  about: 'A low, rolled metal bezel and clasp around an oval of layered nacre.',
  params: { phase: 0, lip: 0.19, grain: 6, shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv / vec2(0.93,0.85);
    q.y -= 0.11;
    float r = length(q);
    float wall = length(vec2(q.x, q.y + clamp(-q.y, 0.0, p_lip))) - 1.0;
    float height = (sqrt(max(0.0, 1.0 - q.x*q.x)) + q.y) / p_lip;
    float shine = pow(abs(cos(q.x * 4.1 + 0.55 + p_shift)), 8.0);
    vec3 metal = mix(c1, c2, 0.19 + 0.54*shine);
    metal *= 0.54 + 0.36*smoothstep(-1.0, 0.0, height);
    metal = mix(metal, c0, 0.54*stroke(height + 0.73, 0.13));
    metal *= 1.0 - 0.65*stroke(height + 0.48, 0.13);
    vec3 lip = mix(c1, c0, 0.25 + 0.57*shine);
    lip = mix(lip, c2, 0.66*stroke(r-0.954, 0.032));
    lip *= 1.0 - 0.55*stroke(r-0.904, 0.032);
    vec3 col = mix(metal, lip, fillw(r-1.0, 0.12));

    // Buried shell growth lines refract differently from the smooth surface above.
    float drift = p_phase*6.283 + p_shift;
    float vein = q.y + 0.27*q.x + 0.14*sin(4.7*q.x + drift + q.y*2.0);
    float strata = vein*p_grain + 0.37*sin(vein*12.0 + drift) + q.x*q.x*1.8;
    float pearl = 0.5 + 0.5*cos(strata*2.1 + drift);
    vec3 under = mix(c1, c2, 0.24 + 0.72*pearl);
    float dome = 1.0-smoothstep(0.13, 0.91, length(q + vec2(0.18,-0.2)));
    vec3 shell = mix(under, c0, 0.43 + 0.38*dome + 0.07*sin(4.6*strata));
    float crescent = stroke(length(q-vec2(0.055,-0.08))-0.865, 0.05);
    shell = mix(shell, c0, crescent*smoothstep(0.1,0.6,q.y-q.x));
    shell = mix(shell, c0, 0.7*stroke(r-0.86, 0.021));
    col = mix(col, shell, fillw(r-0.883, 0.1));
    vec2 clasp = vec2(q.x, q.y+1.0+p_lip*0.4);
    float plate = length(max(abs(clasp)-vec2(0.106, 0.05), 0.0))-0.044;
    vec3 latch = mix(c1, c0, 0.22+0.72*smoothstep(-0.05,0.09,clasp.y));
    latch = mix(latch, c2, fillw(abs(clasp.x)+abs(clasp.y)*1.2-0.064,0.06));
    col = mix(col, inked(latch, plate*2.5), fillw(plate,0.1));
    float d = min(wall,plate);
    return vec4(inked(col,d),fillw(d,0.16));
  }`,
});

export const pearlSpectrum = defineShape({
  name: 'pearl-spectrum',
  about: 'Two bowed reflections disperse into a spectrum and skim the inset face.',
  params: { travel: 0, slant: 0.46, span: 0.26, split: 1, echo: 0.52 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv / vec2(0.93,0.85);
    q.y -= 0.11;
    float r = length(q);
    float x = q.x - q.y*p_slant + 0.14*(r*r - 0.36) - p_travel;
    float a = x/p_span;
    float b = (x+p_echo)/(p_span*0.43);
    float band = abs(a) < abs(b) ? a : b;
    float t = clamp(0.5+0.5*band,0.0,1.0);
    vec3 color = mix(c0, c1, smoothstep(0.0,0.5,t));
    color = mix(color,c2,smoothstep(0.5,1.0,t));
    // Rotate the incident tint around the neutral axis; custom palettes keep their own hues.
    vec3 axis = normalize(vec3(1.0));
    float theta = (t-0.5)*5.5*p_split;
    vec3 light = mix(color,c0,p_split*0.92);
    vec3 neutral = axis*dot(axis,light);
    light += (light-neutral)*p_split*0.76 - neutral*p_split*0.16;
    vec3 prism = light*cos(theta) + cross(axis,light)*sin(theta) + axis*dot(axis,light)*(1.0-cos(theta));
    float edge = smoothstep(0.65,1.0,abs(band));
    vec3 beam = mix(max(prism,vec3(0.0)),c2,0.18+0.44*edge);
    float hair = stroke(x-p_span*1.21,0.022);
    float mask = fillw((abs(band)-1.0)*p_span,0.32);
    float clip = fillw(r-0.862,0.09);
    return vec4(mix(beam,c2,hair), max(mask,hair)*clip);
  }`,
});

export const pearlGlint = defineShape({
  name: 'pearl-glint',
  about: 'A pin of reflected light with four concave points.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = abs(uv);
    float d = (sqrt(p.x)+sqrt(p.y)-0.94)*0.55;
    return vec4(mix(c0,c1,smoothstep(-0.25,0.0,d)),fillw(d,0.44));
  }`,
});
