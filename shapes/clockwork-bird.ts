import { defineShape } from '../core/define.ts';

export const clockworkBird = defineShape({
  name: 'clockwork-bird',
  about: 'A songbird in profile with overlapping flight feathers and a recessed breastplate.',
  params: { wing: 0.4, span: 1, nod: 0, socket: 0.34 },
  glsl: `float plume(vec2 q, vec2 a, vec2 b, float w) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
  return length(q - a - v*t) - w*(1.0 - 0.91*t*t);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float tail = plume(q, vec2(-0.23,-0.02), vec2(-0.88,-0.28), 0.106);
  float fork = plume(q, vec2(-0.23,-0.08), vec2(-0.76,-0.42), 0.093);
  float feet = min(plume(q, vec2(-0.09,-0.35), vec2(-0.14,-0.508), 0.045),
                   plume(q, vec2(0.04,-0.36), vec2(0.02,-0.508), 0.042));
  feet = min(feet,min(plume(q,vec2(-0.14,-0.492),vec2(-0.035,-0.54),0.028),
                      plume(q,vec2(0.02,-0.492),vec2(0.125,-0.54),0.028)));
  vec2 h = q - vec2(0.304, 0.398 + p_nod);
  float bill = plume(h, vec2(0.174,0.012), vec2(0.478,-0.025), 0.085);
  float tuft = plume(h, vec2(-0.035,0.139), vec2(-0.292,0.282), 0.075);
  float head = min(length(h)-0.267,tuft);
  float body = length(q*vec2(0.93,1.0))-0.432;
  float neck = plume(q, vec2(0.192,0.177), vec2(0.34,0.40), 0.249);
  float hull = min(body,min(neck,head));
  float outline = min(min(tail,fork),min(feet,bill));
  vec3 col = mix(c0,c2,fillw(min(feet,bill),0.1));
  col = mix(col,c1,fillw(tail,0.16));
  vec2 w = q + vec2(0.18,-0.04);
  float ca = cos(p_wing), sa = sin(p_wing);
  w = vec2(-w.x*ca+w.y*sa, w.x*sa+w.y*ca);
  for (int i=0; i<4; i++) {
    float j = float(i);
    vec2 tip = vec2((0.70-0.058*j)*p_span, 0.172-0.141*j);
    float feather = plume(w, vec2(0.01,0.0),tip,0.115);
    outline = min(outline,feather);
    vec3 vane = mix(c0,c1,0.32+0.57*step(0.14,w.x));
    vane = mix(vane,c2,0.72*fillw(length(w-tip*0.80)-0.032,0.06));
    col = mix(col,mix(c0,vane,fillw(feather+0.016,0.1)),fillw(feather,0.13));
  }
  vec3 breast = mix(c0,c1,0.65*fillw(length(q-vec2(0.23,-0.18))-0.46,0.35));
  breast = mix(breast,c1,fillw(head+0.024,0.28));
  breast = mix(breast,c2,fillw(length((h-vec2(-0.047,-0.05))*vec2(0.87,1.22))-0.065,0.07));
  float eye = length(h-vec2(0.078,0.049));
  breast = mix(breast,c2,fillw(eye-0.082,0.09));
  breast = mix(breast,c0*0.26,fillw(eye-0.057,0.07));
  breast = mix(breast,c2,fillw(length(h-vec2(0.096,0.072))-0.019,0.035));
  float bezel = length(q)-p_socket;
  breast = mix(breast,c1,fillw(bezel-0.024,0.1));
  breast = mix(breast,c0*0.25,fillw(bezel,0.1));
  col = mix(col,breast,fillw(hull,0.35));
  float d = min(hull,outline);
  return vec4(inked(col,1.95*d), fillw(d,0.26));
}`,
});

export const clockworkCog = defineShape({
  name: 'clockwork-cog',
  about: 'A cut-out gear with broad machined teeth, four spokes and a chamfered rim.',
  params: { teeth: 10, turn: 0, heat: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y,uv.x+0.00001)-p_turn;
  float pitch = 6.2831853 / p_teeth;
  float sector = mod(a+0.5*pitch,pitch)-0.5*pitch;
  vec2 tooth = vec2(cos(sector),abs(sin(sector)))*r;
  float tip = max(tooth.x-0.915,tooth.y-pitch*0.235+0.105*(tooth.x-0.76));
  float annulus = max(min(tip,r-0.708),0.445-r);
  vec2 spokes = abs(vec2(cos(a),sin(a)))*r;
  float crossbar = max(min(spokes.x,spokes.y)-0.072,r-0.56);
  float d = min(annulus,min(crossbar,r-0.235));
  vec3 metal = mix(c0,c1,fillw(d+0.058,0.14)*(0.26+0.38*p_heat));
  metal = mix(metal,c2,fillw(0.588-r,0.12)*fillw(r-0.633,0.12));
  metal = mix(metal,c1,fillw(r-0.18,0.17));
  return vec4(inked(metal,d*1.8),fillw(d,0.24));
}`,
});

export const clockworkShine = defineShape({
  name: 'clockwork-shine',
  about: 'Light leaking from the teeth and a star glancing off the axle.',
  params: { heat: 0.5, spread: 0.2, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float star = (abs(uv.x)+abs(uv.y))*0.39 + 1.6*min(abs(uv.x),abs(uv.y));
  float pin = fillw(star-0.054-0.043*p_heat,0.08);
  float rim = abs(r-0.45);
  float light = halo(rim,p_spread)*(0.24+0.38*p_heat);
  float band = stroke(r-0.577,0.012+(0.02+0.09*p_spread)*p_heat);
  float shine = mix(light+0.52*halo(r,0.2),band,p_flat);
  return vec4(mix(c0,c1,pin),max(pin,shine));
}`,
});
