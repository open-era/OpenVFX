import { defineShape } from '../core/define.ts';

// Side elevation. The same local coordinates keep the heel on the floor and the hip on the cushion.
const profile = `
float seam(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0));
}
float padBox(vec2 p, vec2 h, float corner) {
  vec2 q = abs(p) - h + corner;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - corner;
}
`;

export const upholsteredSeat = defineShape({
  name: 'upholstered-seat',
  about: 'A high rolled back on splayed feet and a seat that dips most under the hips.',
  params: { side: 1, load: 0, back: 0.55 },
  glsl: profile + `vec4 shape(vec2 uv) {
    vec2 p = vec2(uv.x * p_side, uv.y);
    float x = abs(p.x + 0.14);
    float feet = seam(vec2(x, p.y), vec2(0.32, -0.52), vec2(0.37, -0.733)) - 0.044;
    float base = padBox(p - vec2(-0.14,-0.495), vec2(0.493,0.132), 0.082);
    vec2 q = vec2(p.x + 0.5 + 0.18*p.y, p.y);
    float back = padBox(q - vec2(0.0,(p_back-0.53)*0.5),vec2(0.175,(p_back+0.53)*0.5),0.159);
    float frame = min(base,back);
    float tuft = length(vec2(q.x-0.038, abs(q.y-p_back+0.317)-0.137));
    float indent = p_load * (1.0 - smoothstep(0.05,0.53,x));
    float h = 0.182 - 0.5*indent;
    float seat = padBox(p-vec2(-0.09,-0.296-0.5*indent),vec2(0.475,h), min(h,0.098));
    vec3 cloth = c0 * (0.55 + 0.35*smoothstep(-0.55,0.51,p.y));
    cloth = mix(cloth,c1,0.62*stroke(back+0.049,0.018)*step(0.0,p.y));
    cloth = mix(cloth,c0*0.38,fillw(tuft-0.031,0.05));
    vec3 col = mix(c0*0.46,inked(cloth,1.7*frame),fillw(frame,0.16));
    vec3 cushion = mix(c1*0.67,c1, smoothstep(-0.42,-0.19,p.y+indent));
    col = mix(col,inked(cushion,seat*2.2),fillw(seat,0.13));
    return vec4(col,fillw(min(feet,min(frame,seat)),0.16));
  }`,
});

export const restingProfile = defineShape({
  name: 'resting-profile',
  about: 'A jointed seated silhouette, with a separate pass for the sleeve resting on the near bolster.',
  params: { side: 1, load: 0, lean: 0, height: 1, sleeve: 0, bun: 0 },
  glsl: profile + `vec4 shape(vec2 uv) {
    vec2 p = vec2(uv.x*p_side,uv.y);
    vec2 hip = vec2(-0.09-0.24*p_load,-0.012-p_load);
    vec2 shoulder = hip + vec2(0.025-p_lean,0.39*p_height-0.24*p_load);
    vec2 head = shoulder + vec2(0.065-0.34*p_lean,0.251*p_height);
    if (p_sleeve > 0.5) {
      vec2 elbow = vec2(-0.052-p_lean,0.087-0.31*p_load);
      vec2 wrist = vec2(0.201-0.5*p_lean,0.081-0.38*p_load);
      float arm = min(seam(p,shoulder,elbow)-0.08,seam(p,elbow,wrist)-0.066);
      float hand = seam(p,wrist,wrist+vec2(0.099,-0.048))-0.054;
      vec3 sleeve = mix(c0*0.71,c0, smoothstep(-0.06,0.11,p.y-elbow.y));
      vec3 col = mix(inked(sleeve,arm*2.8),inked(c1,hand*2.7),fillw(hand,0.07));
      return vec4(col,fillw(min(arm,hand),0.1));
    }
    vec2 knee = vec2(0.421-0.10*p_load,-0.018-0.32*p_load);
    vec2 ankle = vec2(0.454+0.41*p_load,-0.657);
    float legs = min(seam(p,hip,knee)-0.102,seam(p,knee,ankle)-0.081);
    vec2 shoe = p-ankle;
    float toe = padBox(shoe-vec2(0.081,-0.042),vec2(0.171,0.078),0.057);
    vec2 farKnee = knee + vec2(0.106,0.027);
    vec2 farAnkle = ankle + vec2(0.091,0.063);
    float farLeg = min(seam(p,hip,farKnee)-0.087,seam(p,farKnee,farAnkle)-0.072);
    float farToe = padBox(p-farAnkle-vec2(0.076,-0.04),vec2(0.156,0.068),0.051);
    vec3 pants = mix(c2*0.68,c2, smoothstep(-0.58,0.11,p.y));
    vec3 col = mix(c2*0.44,pants,fillw(legs,0.09));
    col = mix(col,mix(c0*0.6,c1,1.0-smoothstep(-0.095,-0.075,shoe.y)),fillw(toe,0.1));
    float neck = seam(p,shoulder,head)-0.069;
    float body = seam(p,hip,shoulder)-0.147;
    col = mix(col,c1*0.73,fillw(neck,0.1));
    vec3 shirt = mix(c0*0.66,c0,smoothstep(hip.y,shoulder.y,p.y));
    col = mix(col,inked(shirt,2.0*body),fillw(body,0.14));
    vec2 f = p-head;
    float face = min(length(f*vec2(1.06,0.94))-0.157,length(f-vec2(0.147,-0.023))-0.036);
    float hair = max(length(f-vec2(-0.023,0.04))-0.164,min(f.x+0.052,0.067+0.23*f.x-f.y));
    float knot = length(f-vec2(-0.153,0.111))-0.078*p_bun;
    hair = min(hair,knot);
    float eye = seam(f,vec2(0.06,0.008),vec2(0.104,0.014))-0.014;
    vec3 skin = mix(mix(c1,c0,0.28),c2*0.18,fillw(eye,0.04));
    col = mix(col,inked(skin,face*2.3),fillw(face,0.12));
    col = mix(col,c2*0.29,fillw(hair,0.12));
    col = mix(col,mix(c1,c0,0.42),fillw(length(f-vec2(-0.07,-0.018))-0.037,0.05));
    float d = min(min(legs,toe),min(body,neck));
    d = min(d,min(farLeg,farToe));
    d = min(d,min(hair,face));
    return vec4(inked(col,2.5*d),fillw(d,0.13));
  }`,
});

export const rolledArm = defineShape({
  name: 'rolled-arm',
  about: 'Piped armrest with a rolled front and a welt curving under the elbow.',
  params: { side: 1, load: 0 },
  glsl: profile + `vec4 shape(vec2 uv) {
    vec2 p = vec2(uv.x*p_side,uv.y);
    float dip = p_load*(0.19+0.18*(1.0-smoothstep(0.0,0.44,abs(p.x+0.18))));
    float d = padBox(p-vec2(-0.147,-0.242-0.5*dip),vec2(0.451,0.27-0.5*dip),0.122);
    float cap = padBox(p-vec2(-0.137,-0.056-dip),vec2(0.468,0.102),0.098);
    vec3 col = mix(c0*0.64,c0,smoothstep(-0.52,-0.19,p.y));
    col = mix(col,c1,stroke(d+0.061,0.017)*0.68);
    vec3 roll = mix(c1*0.64,c1,smoothstep(-0.15,0.025,p.y+dip));
    roll = mix(roll,c0,stroke(length(p-vec2(0.224,-0.055-dip))-0.05,0.018));
    col = mix(col,inked(roll,cap*2.8),fillw(cap,0.09));
    return vec4(inked(col,d*2.4),fillw(min(d,cap),0.13));
  }`,
});

export const seatCreases = defineShape({
  name: 'seat-creases',
  about: 'Two tapering arcs squeeze out to either side of a loaded seat.',
  params: { side: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 p = vec2(uv.x*p_side+0.128,uv.y+0.168);
    float x = abs(p.x)-0.565-0.102*p_phase;
    float y = p.y+0.13*p_phase;
    float d = abs(x+1.55*y*y);
    float a = 1.0-smoothstep(0.03,0.21,abs(y));
    float b = 1.0-smoothstep(0.01,0.14,abs(y-0.016));
    float w = 0.034*sin(3.14159*p_phase);
    float dist = min(d-w*a,abs(x+1.55*y*y-0.088)-0.7*w*b);
    return vec4(mix(c0,c1,a),fillw(dist,0.05)*max(a,b));
  }`,
});
