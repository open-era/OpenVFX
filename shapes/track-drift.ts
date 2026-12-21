import { defineShape } from '../core/define.ts';

// A swept cross-section on the ground. Clamp the polar angle before measuring
// distance so both ends of the growing bank have rounded caps, not radial cuts.
export const trackDrift = defineShape({
  name: 'track-drift',
  about: 'Scalloped snow shelf with a wind-carved lip and a shaded inner face.',
  params: { radius: 0.7, bend: 1.6, offset: -0.3, end: 1.6, breadth: 0.17, phase: 0, roughness: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, p_offset);
  float a = clamp(atan(q.x, q.y), -p_bend, p_end);
  vec2 n = vec2(sin(a), cos(a));
  float t = a + p_phase;
  float roll = 0.5*sin(9.0*t) + 0.32*sin(17.0*t+0.6) + 0.18*sin(31.0*t);
  float outer = smoothstep(-0.5,0.55,(length(q)-p_radius)/max(p_breadth,0.001));
  float swell = mix(0.89,0.85 + 0.15*cos(2.6*a),outer) + p_roughness*roll*(0.34 + 0.66*outer);
  float w = p_breadth * swell;
  vec2 v = q - n*(p_radius + p_breadth*p_roughness*0.29*sin(12.0*t));
  float fleck = vnoise(uv*42.0 + p_phase);
  float d = length(v) - w + p_breadth*0.09*(fleck-0.5);
  float h = dot(v,n)/max(w,0.001);
  float lip = h + p_roughness*(0.6*sin(13.0*t) + 0.32*sin(21.0*t)) + 0.1*(fleck-0.5);
  float soft = 0.035 + EDGE*0.21;
  vec3 snow = mix(c2,c1,smoothstep(-0.48-soft,-0.48+soft,lip));
  snow = mix(snow,c0,smoothstep(0.03-soft,0.03+soft,lip));
  snow = mix(snow,c1,0.35*smoothstep(0.54,1.0,h));
  float pocket = smoothstep(0.54,0.8,vnoise(uv*19.0 + p_phase));
  snow = mix(snow,c1,0.48*pocket*smoothstep(0.12,0.32,h));
  return vec4(inked(snow,d*2.2),fillw(d,0.095));
}`,
});
