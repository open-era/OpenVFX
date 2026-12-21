import { defineShape } from '../core/define.ts';

// Local y is height above the shoes. Mirror the two drive units around the radiator.
export const crawler = defineShape({
  name: 'shutdown-crawler',
  about: 'A front view of a tracked carrier with sliding rams, a sprung cab and recessed work lamps.',
  params: { travel: 0.4, trim: 0.5, body: 0 },
  glsl: `float plate(vec2 v, vec2 halfSize, float clipSize) {
  vec2 d = abs(v) - halfSize;
  return max(max(d.x,d.y), (d.x+d.y+clipSize)*0.7071);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x)*1.8, uv.y*1.8+1.56);
  vec2 cab = q - vec2(0.0, p_travel);
  vec2 tread = q - vec2(1.04,0.45);
  float shoe = plate(tread,vec2(0.378,0.45),0.107);
  float ram = plate(q-vec2(0.9,0.76+p_travel*0.5),vec2(0.165,0.32+p_travel*0.5),0.04);
  float axle = plate(q-vec2(0.0,0.54),vec2(0.86,0.19),0.065);
  float hub = plate(q-vec2(0.0,0.57),vec2(0.35,0.274),0.126);
  float d = min(shoe,min(ram,min(axle,hub)));
  float glass = plate(vec2(cab.x+0.15*(cab.y-1.6),cab.y-1.68),vec2(0.71,0.36),0.088);
  float roof = plate(cab-vec2(0.0,2.055),vec2(0.79,0.083),0.061);
  float stack = plate(cab-vec2(0.93,1.66),vec2(0.081,0.283),0.034);
  float shell = min(glass,min(roof,stack));
  float deck = plate(cab-vec2(0.0,1.142),vec2(1.334,0.308),0.13);
  float grille = plate(cab-vec2(0.0,1.077),vec2(0.636,0.367),0.102);
  float bumper = plate(cab-vec2(0.0,0.749),vec2(0.808,0.102),0.049);
  float body = min(deck,min(grille,bumper));
  if (p_body > 0.5) {
    float ridgeBack = abs(fract((q.y+0.04)/0.155)-0.5);
    float dAll = min(d,min(shell,body));
    float sideShade = 0.28 + 0.18 * step(1.22, cab.y) + 0.16 * step(1.98, cab.y);
    vec3 hullBack = mix(c1 * sideShade, c0 * 0.42, step(1.36, cab.y) * step(cab.y, 1.50));
    hullBack = mix(hullBack, c1 * (0.16 + 0.28 * step(ridgeBack, 0.22)), fillw(shoe, 0.3));
    hullBack = mix(hullBack, c2 * 0.48, fillw(ram, 0.12) * step(0.84, q.x));
    return vec4(inked(hullBack, dAll * 1.32), fillw(dAll, 0.35));
  }
  vec3 metal = c1*(0.24+0.63*step(0.81,q.x)+0.13*step(0.88,q.x));
  metal = mix(metal,c0*0.62,fillw(hub+0.05,0.2));
  metal = mix(metal,c1*0.35,fillw(length(q-vec2(0.0,0.57))-0.123,0.1));
  metal = mix(metal,c2*0.83,fillw(ram,0.12)*step(0.84,q.x));
  float ridge = abs(fract((q.y+0.04)/0.155)-0.5);
  vec3 rubber = c1*(0.2+0.37*step(ridge,0.29)+0.21*step(ridge,0.09));
  rubber = mix(rubber,c0*0.72,step(0.255,abs(tread.x))*step(ridge,0.3));
  metal = mix(metal,rubber,fillw(shoe,0.3));
  vec3 enamel = mix(c1*0.53,c0,step(1.99,cab.y));
  vec3 windowTone = mix(c1*0.18,c0*0.47,0.5+0.5*step(1.735,cab.y));
  windowTone += c2*0.46*step(abs(cab.x-0.38*cab.y+0.31),0.058);
  enamel = mix(enamel,windowTone,fillw(max(glass+0.078,0.046-q.x),0.21));
  enamel = mix(enamel,c2*0.88,step(0.83,q.x)*step(1.843,cab.y));
  metal = mix(metal,enamel,fillw(shell,0.24));
  d = min(d,shell);
  vec3 hull = mix(c0*0.67,c0,step(1.22,cab.y));
  hull = mix(hull,c2,step(1.364,cab.y));
  float slot = abs(fract((cab.y-0.89)*8.0)-0.5);
  vec3 fins = mix(c1*0.14,c1*0.79,step(slot,0.194));
  hull = mix(hull,mix(c1*0.5,fins,fillw(grille+0.08,0.12)),fillw(grille,0.23));
  float stripe = step(0.5,fract(3.55*(cab.x+0.67*cab.y)+p_trim));
  hull = mix(hull,mix(c1*0.24,c2,stripe),fillw(bumper,0.13));
  vec2 socket = cab-vec2(1.018,1.152);
  float bezel = length(socket);
  hull = mix(hull,c1*0.18,fillw(bezel-0.257,0.23));
  hull = mix(hull,c2*0.59,fillw(bezel-0.195,0.15));
  hull = mix(hull,c1*0.33,fillw(bezel-0.157,0.13));
  metal = mix(metal,hull,fillw(body,0.28));
  d = min(d,body);
  return vec4(inked(metal,d*1.32),fillw(d,0.35));
}`,
});

export const workLights = defineShape({
  name: 'crawler-work-lights',
  about: 'A pair of downward floodlight fans with a widening penumbra and a footprint on the ground.',
  params: { height: 1.5, power: 1, reach: 1, spread: 0.45, part: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float level = p_power;
  if (p_part > 1.5) {
    vec2 g = vec2(abs(uv.x)*3.2, uv.y*0.65);
    float footprint = length((g-vec2(1.018+p_reach,0.0))/vec2(p_spread*1.19,0.28))-level;
    float pool = fillw(footprint,0.6);
    float cov = EDGE > 0.2 ? pool*0.75 : pool;
    return vec4(mix(c1,c2,0.75), cov*(EDGE > 0.2 ? level : 1.0));
  }
  vec2 q = vec2(abs(uv.x)*3.2,uv.y*1.45+1.1);
  vec2 offset = q-vec2(1.018,p_height);
  float along = -offset.y / p_height;
  float lateral = abs(offset.x - along*p_reach);
  float cone = max(lateral-(0.09+p_spread*along)*level,max(-along,along-1.0));
  float band = max(cone, lateral-(0.038+0.14*along)*level);
  float footprint = p_part > 0.5 ? 10.0 : length((q-vec2(1.018+p_reach,0.045))/vec2(p_spread*1.19,0.115))-level;
  float wide = fillw(cone,0.27);
  float pool = fillw(footprint,0.6);
  vec3 paint = mix(c1,c0,0.26+0.7*fillw(band,0.1));
  float coverage = max(wide,pool);
  if (EDGE > 0.2) {
    float spill = halo(max(0.0,cone),0.14)*0.32;
    coverage = max(pool*0.75,(wide*0.42+spill)*(1.0-0.57*clamp(along,0.0,1.0)));
  }
  return vec4(mix(paint,c2,pool*0.75),coverage*(EDGE > 0.2 ? level : 1.0));
}`,
});
