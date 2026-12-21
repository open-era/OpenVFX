import { defineShape } from '../core/define.ts';

/** A horizontal spool seen from its drive end. The wrap grooves recede behind the front flange. */
export const wetWinchDrum = defineShape({
  name: 'wet-winch-drum',
  about: 'Ribbed wire drum with a keyed rotating flange and a recessed axle.',
  params: { turn: 0, pack: 0.53 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y - 0.10 * uv.x);
  vec2 front = vec2((q.x + 0.46) / 0.51, q.y);
  vec2 back = vec2((q.x - 0.46) / 0.51, q.y);
  float dFront = (length(front) - 0.81) * 0.65;
  float dBack = (length(back) - 0.81) * 0.65;
  float dWire = max(abs(q.y) - p_pack, (length(vec2(max(0.0, abs(q.x)-0.46) / 0.51, q.y)) - p_pack) * 0.68);
  float edge = min(dFront, min(dBack, dWire));
  vec3 farPlate = mix(c1, c0, 0.75 * stroke(dBack + 0.045, 0.052));
  float h = clamp(q.y / p_pack, -1.0, 1.0);
  float crown = sqrt(max(0.0, 1.0-h*h));
  float wrap = (q.x - 0.51*p_pack*crown - 0.04*h) * 7.5 - p_turn / 6.283185;
  float strand = 0.5 + 0.5*cos(6.283185*wrap);
  float shine = smoothstep(0.69, 1.0, strand) * exp(-8.0*(h-0.35)*(h-0.35));
  vec3 wire = mix(c1, c0, (0.2 + 0.78*strand) * (0.62 + 0.38*h));
  wire = mix(wire, c2, shine);
  vec3 body = mix(farPlate, wire, fillw(dWire, 0.14));
  float r = length(front);
  vec2 key = vec2(cos(p_turn), sin(p_turn));
  vec2 pin = vec2(dot(front, key), dot(front, vec2(-key.y, key.x)));
  float rib = min(abs(pin.x), abs(pin.y)) - 0.063;
  vec3 plate = mix(c1, c0, fillw(rib, 0.12));
  plate = mix(plate, c0, smoothstep(0.58,0.65,r));
  plate = mix(plate, c2, stroke(r-0.70, 0.045));
  plate = mix(plate, c2, fillw(length(pin-vec2(0.46,0.0))-0.105,0.13));
  plate = mix(plate, c2, fillw(r-0.26,0.2));
  plate = mix(plate, c1, fillw(max(abs(pin.x),abs(pin.y))-0.13,0.13));
  body = mix(body, plate, fillw(dFront, 0.12));
  return vec4(inked(body, edge), fillw(edge, 0.18));
}`,
});
