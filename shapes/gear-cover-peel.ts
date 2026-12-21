import { defineShape } from '../core/define.ts';

// Head-on view. Mirror everything but the specular edge across the centreline.
export const airframe = defineShape({
  name: 'gear-peel-airframe',
  about: 'Swept wings, fan intakes and the nose above a recessed wheel bay.',
  params: { span: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(2.1*p_span, 0.84);
  float x = abs(q.x);
  float y = q.y;
  float w = x / p_span;
  float wing = max(abs(y + 0.09 - 0.15*w) - (0.15 - 0.053*w), w - 1.97);
  float body = length(vec2(x, (y - 0.07)*0.97)) - 0.63;
  float fin = max(x + 0.18*y - 0.189, abs(y-0.49) - 0.307);
  float d = min(min(wing, body), fin);
  vec3 col = mix(c1, c0, smoothstep(-0.11, 0.035, y-0.15*w+0.09));
  col = mix(col, c2, step(1.72, w));
  col = mix(col, c0 * (0.49 + 0.48*smoothstep(-0.36, 0.5, y-0.25*q.x)), fillw(body, 0.16));
  float glass = max(max(abs(y-0.29+0.21*x)-0.094, x+0.43*y-0.55), 0.034-x);
  col = mix(col, c1*0.23, fillw(glass, 0.09));
  col = mix(col, c2, fillw(max(glass, abs(y-0.35+0.21*x)-0.017), 0.04));
  float hatch = max(x-0.52, y+0.206);
  col = mix(col, c1*0.22, fillw(hatch, 0.1));
  float fan = length(vec2(x-1.26*p_span, y+0.167));
  d = min(d, fan-0.265);
  col = mix(col, c2, fillw(fan-0.265, 0.15));
  col = mix(col, c1*0.24, fillw(fan-0.196, 0.13));
  col = mix(col, c0, fillw(fan-0.065, 0.05));
  return vec4(inked(col, d*1.6), fillw(d, 0.15));
}`,
});

export const noseGear = defineShape({
  name: 'gear-peel-strut',
  about: 'Telescoping oleo, diagonal drag braces and paired treaded tires.',
  params: { travel: 0, tire: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(0.78, 1.35);
  float x = abs(q.x);
  float y = q.y;
  float axle = -0.02 - p_travel;
  float piston = max(abs(y-(0.76+axle)*0.5)-(0.76-axle)*0.5, x-0.084);
  float tube = max(abs(y-0.56)-0.24, x-0.143);
  float cuff = max(abs(y-0.325)-0.066, x-0.19);
  float crossbar = max(abs(y-axle)-0.091, x-0.355);
  float brace = max(abs(x-0.405*(y-axle)/(0.78-axle))-0.054, abs(y-(0.78+axle)*0.5)-(0.78-axle)*0.5);
  float d = min(min(min(piston, tube), min(cuff, crossbar)), brace);
  vec3 col = mix(c1, c0, fillw(piston, 0.1));
  col = mix(col, c0*(0.5+0.5*step(q.x, 0.047)), fillw(tube, 0.1));
  col = mix(col, c2, fillw(min(cuff, crossbar), 0.08));
  vec2 wheel = vec2(x-0.293, y-axle) / p_tire;
  vec2 a = abs(wheel) - vec2(0.086, 0.24);
  float tire = length(max(a, vec2(0.0))) + min(max(a.x,a.y),0.0) - 0.123;
  vec3 rubber = c1 * (0.39 + 0.43*smoothstep(-0.205, 0.11, wheel.x));
  float grooves = abs(abs(wheel.x)-0.068)-0.023;
  rubber = mix(rubber, c1*0.16, fillw(grooves, 0.033));
  rubber = mix(rubber, mix(c0, c1, 0.27), fillw(max(abs(wheel.x-0.143)-0.028, abs(wheel.y-0.058)-0.21), 0.04));
  col = mix(col, rubber, fillw(tire, 0.1));
  d = min(d, tire);
  return vec4(inked(col, d*2.4), fillw(d, 0.115));
}`,
});

export const gearDoor = defineShape({
  name: 'gear-peel-door',
  about: 'A bowed half fairing with a rolled lip, diagonal paint stripe and rows of fasteners.',
  params: { side: 1, bend: 0, turn: 0, bolts: 4 },
  glsl: `vec4 shape(vec2 uv) {
  float t = (0.88-uv.y)/1.76;
  float arch = 4.0*t*(1.0-t);
  float x = p_side*uv.x + p_bend*arch;
  float r = 0.531 - 0.14*p_turn - 0.58*max(t-0.77, 0.0);
  float d = max(abs(x)-r, abs(uv.y)-0.875);
  d = max(d, abs(x)+1.7*abs(uv.y)-r-1.37);
  float face = x/r;
  vec3 col = mix(c0, c1, smoothstep(0.18, 0.94, face)*0.73);
  float stripe = abs(t-0.68+0.079*face)-0.085;
  col = mix(col, c2, fillw(stripe, 0.08));
  col = mix(col, c1*0.49, fillw(abs(stripe-0.037)-0.016, 0.026));
  float lip = face+1.0-(0.11+1.07*p_turn*arch);
  col = mix(col, mix(c1, c2, 0.18), fillw(lip, 0.1));
  col = mix(col, c2, fillw(abs(lip)-0.06, 0.07));
  vec2 pin = vec2(x-0.69*r, (fract(t*p_bolts)-0.5)*1.76/p_bolts);
  col = mix(col, c1*0.23, fillw(length(pin)-0.043, 0.045));
  return vec4(inked(col, d*1.6), fillw(d, 0.14));
}`,
});
