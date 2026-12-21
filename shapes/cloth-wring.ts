import { defineShape } from '../core/define.ts';

// Unroll the visible half of a twisted cylinder into weaving coordinates. The hems
// follow the same angular displacement as the pleats, but the tips hang loose.
export const wrungTowel = defineShape({
  name: 'wrung-towel',
  about: 'A wet towel with gathered folds, a woven check and double hems at its free ends.',
  params: { squeeze: 0.8, turns: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float ax = abs(x);
  float tip = smoothstep(0.56, 0.94, ax);
  float pull = p_squeeze * (1.0 - tip);
  float arc = 0.12 * x - 0.09 * cos(4.0*x) - tip * (0.23 + 0.21*x);
  float twist = (1.5 + 5.8 * p_turns * p_squeeze) * x + p_phase;
  float radius = 0.59 - 0.34 * pull + 0.13 * tip;
  radius *= 1.0 + 0.09 * sin(3.0 * twist) + 0.045 * cos(17.0*x + p_phase);
  float y = (uv.y - arc) / radius;
  float az = asin(clamp(y,-0.998,0.998));
  float thread = az - twist + 0.18 * sin(7.0*x + az);
  float endX = 0.89 + 0.045 * sin(3.0*az + 2.0*x + p_phase) + 0.025*y*x;
  float d = max((abs(y)-1.0)*radius, (ax-endX)*2.1);
  float pleat = sin(3.0*thread + 0.24*sin(9.0*x));
  float rib = 1.0 - smoothstep(0.02,0.29,abs(pleat+0.64));
  float loom = 0.5 + 0.5 * sin(11.0*thread + 0.6*cos(21.0*x));
  float across = smoothstep(-0.2,0.2,sin(33.0*x+0.65*az));
  float along = smoothstep(-0.2,0.2,sin(5.0*thread));
  float shade = clamp(0.47 + 0.27 * pleat + 0.18*y + 0.11*loom - 0.25*rib,0.0,1.0);
  vec3 cloth = mix(c1,c0,shade);
  cloth = mix(cloth,c2,0.19*along + 0.14*across + 0.18*along*across);
  float seam = endX-ax;
  float hems = max(1.0-smoothstep(0.023,0.033,abs(seam-0.099)),1.0-smoothstep(0.007,0.016,abs(seam-0.048)));
  cloth = mix(cloth,c2,hems*0.91);
  cloth *= 0.69 + 0.28*cos(az) + 0.09*pleat + 0.08*y;
  return vec4(inked(cloth,d),fillw(d,0.32));
}`,
});
