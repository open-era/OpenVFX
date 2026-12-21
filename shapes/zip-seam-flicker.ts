import { defineShape } from '../core/define.ts';

// A pair of rolled edges with staggered metal stops. Coordinates are in the
// seam's local frame so the reflected strip can follow the same shallow bow.
export const zipTrack = defineShape({
  name: 'zip-track',
  about: 'Interleaved teeth with bevels, a slider and an open pull tab.',
  params: { pairs: 14, bow: 0.12, gauge: 1, shine: 0.5, spot: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = (uv.y - p_bow * (0.5 - x*x)) / p_gauge;
    float t = abs(y);
    float pitch = 1.65 / p_pairs;
    float slot = abs(fract((x+0.83)/pitch + step(0.0,y)*0.5)-0.5);
    float stem = max((slot-0.26)*pitch, abs(t-0.135)-0.070);
    float cap = max((slot-0.34)*pitch, abs(t-0.072)-0.043);
    float tooth = min(stem,cap);
    float hem = abs(t-0.23)-0.024;
    float track = max(min(hem,tooth),abs(x)-0.85);
    float shine = p_shine * exp(-24.0*(x-p_spot)*(x-p_spot));
    float bevel = smoothstep(0.16,0.31,slot) + 1.0-smoothstep(0.04,0.085,t);
    vec3 metal = mix(c0,c1,clamp(0.17 + 0.44*bevel + 0.42*shine,0.0,1.0));
    metal = mix(metal,c2,clamp(shine*bevel,0.0,1.0));
    if (hem < tooth) metal = mix(c0,c1,0.16+0.6*shine);
    vec2 k = vec2((x-0.76)*3.6,y);
    float slider = max(abs(k.x)-0.215,abs(k.y)-0.235+0.38*k.x)-0.024;
    vec2 h = vec2(0.69*k.x-0.724*k.y,0.724*k.x+0.69*k.y);
    float tab = max(abs(h.x-0.38)-0.33,abs(h.y)-0.128)-0.032;
    float hole = max(abs(h.x-0.46)-0.161,abs(h.y)-0.065);
    float pull = max(tab,-hole);
    float d = min(track,min(slider,pull)*0.28);
    if (slider < 0.0) metal = mix(c0,c1,0.42+0.34*smoothstep(-0.06,0.1,k.y));
    if (pull < 0.0) metal = mix(c1,c2,0.27+0.5*smoothstep(0.01,0.09,h.y));
    return vec4(inked(metal,d*5.0),fillw(d,0.022));
  }`,
});

export const zipGlint = defineShape({
  name: 'zip-glint',
  about: 'A pinched cross of light reflected across the seam.',
  params: { waist: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = abs(uv);
    float d = min(q.x + p_waist * (2.0*q.y - q.y*q.y), q.y + p_waist * (2.0*q.x - q.x*q.x)) - p_waist;
    return vec4(mix(c0,c1,smoothstep(0.03,0.57,length(q))),fillw(d,0.08));
  }`,
});

export const zipLeak = defineShape({
  name: 'zip-leak',
  about: 'A narrow light leak with a bright travelling reflection and a soft skirt.',
  params: { bow: 0.12, slit: 0.053, shine: 0.7, spot: 0, spill: 0.28, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float x = uv.x;
    float y = abs(uv.y-p_bow*(0.5-x*x));
    float along = exp(-28.0*(x-p_spot)*(x-p_spot));
    float edge = 1.0-smoothstep(0.69,0.855,abs(x));
    float grain = 0.7+0.3*vnoise(vec2(x*17.0+p_grain,0.3));
    float power = p_shine * (0.65*grain+0.65*along);
    float width = max(0.56*PIXEL, p_slit*(0.32+power)*edge);
    float d = max(y-width,abs(x)-0.85);
    float line = fillw(d,0.035);
    float spill = halo(y,p_spill*(0.38+power))*edge*power;
    vec3 tint = mix(c0,c1,clamp(power,0.0,1.0));
    tint = mix(tint,c2,(1.0-smoothstep(0.0,width,y))*min(1.0,power*1.4));
    float body = line * (0.35+0.65*p_shine);
    if (EDGE < 0.2) return vec4(tint,line);
    return vec4(mix(c0,tint,line),max(body,spill*0.8));
  }`,
});
