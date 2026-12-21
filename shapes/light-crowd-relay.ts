import { defineShape } from '../core/define.ts';

// A tier uses the same seat coordinates for the spectators, strands and lights.
// Working in seat units keeps the strokes proportional as the crowd gets denser.
export const relayTier = defineShape({
  name: 'crowd-relay-tier',
  about: 'Cheering spectators, a slack strand between raised wrists and a light travelling along it.',
  params: {
    pass: 0, seats: 5, step: 0.38, level: 0, unit: 0.21, side: 1, size: 1, seed: 0,
    cable: 0.12, bulb: 0.63, bow: 0.14, front: 1, tail: 0, calm: 0, beat: 0,
  },
  glsl: `float sleeve(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(p-a-v*clamp(dot(p-a,v)/max(dot(v,v),0.0001),0.0,1.0));
}
vec4 seatData(float i) {
  float x = (i-0.5*(p_seats-1.0))*p_step;
  float a = p_seed + 4.53*i;
  float rise = -0.12 + 0.09*sin(a) + 0.33*x*x;
  float scale = p_size*(0.98+0.06*cos(a*1.6));
  float reach = 0.72 + 0.13*sin(1.85*a);
  return vec4(x+0.23*p_side*scale*p_unit,p_level+p_unit*(rise+reach*scale),scale,reach);
}
float charge(float i) {
  float d = p_front - i;
  float w = 0.56*p_front + 0.44*p_tail - i;
  if (p_calm > 0.5) return 0.44 + 0.17*cos(p_beat - i*0.45);
  return 0.71*exp(-3.7*d*d) + 0.29*exp(-1.5*w*w);
}
vec2 onWire(float seat) {
  float j = clamp(floor(seat),0.0,p_seats-2.0);
  float f = seat-j;
  vec2 q = mix(seatData(j).xy,seatData(j+1.0).xy,f);
  q.y -= p_unit*4.0*p_bow*f*(1.0-f);
  return q;
}
vec4 shape(vec2 uv) {
  float col = uv.x/p_step + 0.5*(p_seats-1.0);
  float offset = p_pass < 0.5 ? -0.23 : 0.23;
  float i = clamp(floor(col+0.5-p_side*offset*p_unit/p_step),0.0,p_seats-1.0);
  vec4 seat = seatData(i);
  float power = charge(i);
  if (p_pass < 0.5) {
    float a = p_seed + 4.53*i;
    float lean = 0.085*sin(2.73*a);
    float pose = 0.55 + 0.4*cos(0.83*a);
    vec2 q = (uv-seat.xy)*vec2(p_side,1.0)/(p_unit*seat.z)+vec2(0.46,seat.w);
    float lift = 0.095*power;
    vec2 shoulder = vec2(0.0, -0.21 + lift);
    vec2 elbow = vec2(0.52 + lean, 0.17);
    vec2 hand = vec2(0.46, seat.w);
    vec2 other = vec2(-0.54, -0.38 + 0.52*pose + lift);
    vec2 fist = other + vec2(-0.12 + lean, 0.78*pose - 0.4 + lift);
    float arms = min(min(sleeve(q,shoulder,elbow), sleeve(q,elbow,hand)),
                     min(sleeve(q,shoulder,other), sleeve(q,other,fist))) - 0.093;
    float palm = length(q-fist) - 0.111;
    vec2 h = q - vec2(lean, 0.215 + lift);
    float head = length(h*vec2(1.04,0.92)) - 0.224;
    vec2 t = q - shoulder;
    float shirt = max(max(length(vec2(t.x, max(0.0,t.y+0.135))) - 0.329,
                      abs(t.x) - 0.306 - 0.092*t.y), -q.y - 0.78);
    float d = min(min(head,shirt),min(arms,palm));
    float band = 1.0 - smoothstep(0.048,0.066,abs(t.y+0.18+0.38*abs(t.x)));
    float trim = max(band,step(0.29,-t.y)*step(0.205,abs(t.x)));
    vec3 jersey = mix(c0,c1,0.14 + 0.48*power);
    vec3 paint = mix(jersey,c2,trim*step(shirt,d)*0.83);
    if (head < min(shirt,arms)) paint = mix(c1,c2,0.23 + 0.7*power);
    paint = mix(paint,c2,power*0.68*smoothstep(0.0,0.59,q.x));
    return vec4(inked(paint,d*1.45),fillw(d*p_unit*seat.z,0.26*p_unit));
  }
  // Invert the strand's horizontal interpolation to find the exact point under this pixel.
  float j = clamp(i-step(uv.x,seat.x),0.0,p_seats-2.0);
  vec2 left = seatData(j).xy;
  vec2 right = seatData(j+1.0).xy;
  float s = j + clamp((uv.x-left.x)/(right.x-left.x),0.0,1.0);
  float wire = length(uv-onWire(s));
  float width = max(p_cable*p_unit,PIXEL*1.1);
  if (p_pass < 1.5) {
    float wave = 0.5+0.5*cos(p_beat-1.8*s);
    vec3 line = mix(c0,c1,0.22+0.44*wave);
    return vec4(line,stroke(wire,width*(0.92+0.16*wave)));
  }
  bool chase = p_pass > 2.5;
  vec2 centre = chase ? onWire(p_front) : seat.xy;
  float scale = p_unit*p_bulb;
  if (chase) {
    scale *= mix(1.12,0.65,p_calm);
    power = mix(1.0,0.56,p_calm);
  }
  vec2 v = (uv-centre)/scale;
  float r = length(v);
  float bulb = 0.247 + 0.143*power;
  vec2 b = abs(v);
  float star = max(b.x,b.y) + 3.8*min(b.x,b.y) - 0.91*power;
  float d = min(r-bulb,star*0.27);
  float soft = EDGE * halo(max(r-bulb,0.0),0.18+0.34*power);
  vec3 lamp = mix(c0,c1,power);
  lamp = mix(lamp,c2,(1.0-smoothstep(0.42*bulb,bulb,r))*power);
  float coverage = max(fillw(d*scale,0.2*scale),soft);
  vec3 paint = inked(lamp,3.0*d);
  if (chase) {
    float gap = p_front-p_tail;
    float f = clamp((s-p_tail)*gap/(gap*gap+0.0001),0.0,1.0);
    float streak = stroke(wire,width*2.5*(0.1+0.9*f))*smoothstep(0.0,0.08,f);
    streak *= 1.0-smoothstep(0.0,0.06,abs(s-p_tail-gap*f));
    paint = mix(mix(c0,c2,f),paint,coverage);
    coverage = max(coverage,streak);
  }
  return vec4(paint,coverage);
}`,
});
