import { defineShape } from '../core/define.ts';

// A shallow oblique view of a wheel. Projecting along the axle adds z*sin(yaw) to x.
export const wheelCasting = defineShape({
  name: 'wheel-casting',
  about: 'Grooved tyre, machined lip, vented spokes and a recessed centre cap.',
  params: { rubber: 0, yaw: 0.36, phase: 0, spokes: 5, bore: 0.34, rim: 0.76 },
  glsl: `vec4 shape(vec2 uv) {
  float k = cos(p_yaw);
  vec2 v = vec2(uv.x / k, uv.y);
  float r = length(v);
  float a = atan(v.y, v.x + 0.00001) - p_phase;
  float key = dot(v, vec2(-0.46, 0.88)) / max(0.01, r);
  if (p_rubber > 0.5) {
    float run = 0.19 * tan(p_yaw);
    vec2 barrel = vec2(v.x + clamp(-v.x, 0.0, run), v.y);
    float edge = length(barrel) - 0.88;
    float d = max(edge, p_rim - 0.025 - r);
    float tread = smoothstep(0.06, 0.26, sin(a*34.0 + 18.0*r));
    float band = fillw(abs(r - 0.835) - 0.007, 0.03);
    vec3 col = c0 * (0.28 + 0.16*key + 0.12*tread);
    col = mix(col, c0 * (0.14 + 0.16*tread), smoothstep(0.87,0.89,r));
    col = mix(col, c1, band * 0.55);
    col = mix(col, c2, fillw(abs(r-p_rim-0.024)-0.008,0.04)*0.62);
    return vec4(inked(col, d*2.8), fillw(d,0.18));
  }
  float sector = 6.2831853 / p_spokes;
  float local = mod(a + 0.5*sector, sector) - 0.5*sector;
  float along = cos(local)*r;
  float across = sin(local)*r;
  float spoke = abs(across) - (0.135 - 0.105*along);
  float plate = min(r - (p_bore+0.165), spoke);
  float lip = abs(r - (p_rim - 0.042)) - 0.047;
  float casting = max(min(plate, lip), r-p_rim);
  vec3 shade = c1 * (0.22 + key*0.08);
  vec3 metal = mix(c1, c0, 0.42 + 0.23*key);
  metal = mix(metal, c2, 0.62*fillw(abs(spoke+0.027)-0.012,0.05));
  metal = mix(metal, c1*0.55, fillw(r-p_bore-0.144,0.1));
  metal = mix(metal, c0, fillw(r-p_bore-0.117,0.1)*0.47);
  metal = mix(metal, mix(c0,c2,0.39+0.36*key), fillw(lip,0.1));
  metal = mix(metal, c1*0.4, fillw(abs(r-p_rim+0.062)-0.009,0.04));
  vec3 col = mix(shade,metal,fillw(casting,0.09));
  float cap = r - (p_bore - 0.19);
  col = mix(col,c1*0.22,fillw(cap-0.021,0.07));
  col = mix(col,mix(c0,c2,0.48+0.39*key),fillw(cap,0.08));
  col = mix(col,c1*0.56,fillw(cap+0.035,0.06));
  float d = r-p_rim;
  return vec4(inked(col, d*3.0),fillw(d,0.16));
}`,
});

export const wheelFastener = defineShape({
  name: 'wheel-fastener',
  about: 'An extruded hex with a painted witness stripe and a stud rising through its tapped centre.',
  params: { yaw: 0.36, angle: 0, depth: 0.5, seat: 0, torque: 0, cue: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = vec2(uv.x/cos(p_yaw), uv.y);
  float run = tan(p_yaw)*p_depth;
  vec2 top = v - vec2(run,0.0);
  float r = length(top);
  vec2 mark = vec2(cos(p_angle),sin(p_angle));
  vec2 face = vec2(dot(top,mark),dot(top,vec2(-mark.y,mark.x)));
  if (p_cue > 0.5) {
    float turn = atan(face.y,face.x+0.00001);
    float sweep = mod(turn+6.2831853,6.2831853);
    float w = 0.097 * p_torque;
    float arc = max(abs(r-0.70)-w*(1.0-0.15*sweep),max(sweep-4.65,-sweep)*0.42);
    float tip = max(abs(face.x-0.70)-max(0.0,0.21+face.y*0.85)*p_torque,abs(face.y+0.105)-0.13);
    float d = min(arc,tip);
    return vec4(mix(c0,c1,0.8*smoothstep(0.0,3.8,sweep)),fillw(d,0.1)*p_torque);
  }
  // Intersect the six half planes at the head and the swept planes of the side walls.
  float front = -1.0;
  float side = abs(v.y)-0.46;
  float facet = 0.0;
  for (int i=0; i<6; ++i) {
    float a = p_angle + float(i)*1.04719755;
    vec2 n = vec2(cos(a),sin(a));
    float f = dot(top,n)-0.395;
    front = max(front,f);
    float plane = dot(v,n)-0.395-max(0.0,n.x*run);
    if (plane > side) { facet = n.y; }
    side = max(side,plane);
  }
  float washer = length(v)-0.532;
  vec3 col = mix(c1*0.21,c0*0.84,fillw(abs(washer+0.056)-0.022,0.06));
  col = mix(col,c1*(0.52+0.35*facet),fillw(side,0.2));
  vec3 head = mix(c0,c2,p_seat*0.88);
  float bevel = fillw(front+0.067,0.1);
  vec3 facePaint = mix(mix(c0,c2,0.52)*(1.04+top.y*0.68),head,bevel);
  facePaint = mix(facePaint,mix(c2,c1*0.2,p_seat),fillw(max(abs(face.y)-0.076,0.12-face.x),0.09));
  facePaint = mix(facePaint,c1*0.18,fillw(r-0.204,0.14));
  facePaint = mix(facePaint,c0*0.89,fillw(r-0.13*p_seat,0.1)*p_seat);
  col = mix(col,facePaint,fillw(front,0.14));
  float d = min(side,washer);
  return vec4(inked(col,d*1.5),fillw(d,0.28));
}`,
});
