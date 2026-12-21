import { defineShape } from '../core/define.ts';

// All three passes use the same coordinates. The wire stays put as the soft banks move over it.
export const clayWire = defineShape({
  name: 'clay-wire-glint',
  about: 'Thumb-pressed clay parting along a twisted armature, with a travelling reflection.',
  params: { slice: 0, pass: 0, pressure: 0, reach: 0, gap: 0.18, gauge: 0.035, turns: 4, bend: 0.08, grain: 0.5, phase: 0, shine: 0.18 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float h = p_bend * sin(5.6*x + p_phase);
  float y = uv.y - h;
  float shift = p_reach;
  float slip = p_pressure * (0.74 + 0.26*cos(4.5*(x-shift)));
  float wrinkle = vnoise(vec2(12.0*x + p_phase, 2.0 + slip));
  float opening = p_gap * slip * (1.0 - 1.9*(x-shift)*(x-shift) + 0.36*(wrinkle-0.5));
  float seam = y + 0.023*sin(13.0*x-p_phase) + 0.022*(wrinkle-0.5);
  float edgeSeal = smoothstep(0.54,0.71,abs(x));
  float bank = abs(seam) - opening + 0.045*(1.0-p_pressure) + 0.32*edgeSeal;
  if (p_pass < 0.5) {
    vec2 q = vec2(x - 0.043*sin(8.0*uv.y+p_phase), uv.y - 0.46*h);
    q.y -= smoothstep(-0.11,0.11,seam) * 0.68 * p_gap * slip * (1.0-edgeSeal);
    q.y += 0.34 * p_gap * slip * (1.0-edgeSeal);
    vec2 clay = q * vec2(1.18, 1.89);
    float ridges = vnoise(q*6.5 + p_phase);
    float outline = length(clay) - 0.96 + 0.12*(ridges-0.5) + 0.032*sin(16.0*q.x + 7.0*q.y);
    float groove = max(0.0, opening + 0.065) * smoothstep(0.0,0.12,0.74-abs(x));
    float cut = abs(seam) - groove;
    float depth = 1.0-smoothstep(-0.065,0.04,cut);
    float side = smoothstep(-0.12,0.13,seam);
    float tooth = vnoise(q*vec2(49.0,73.0) + p_phase);
    float light = 0.48 + 0.31*clay.y - 0.24*clay.x - 0.4*smoothstep(-0.22,0.02,outline);
    light += 0.23*(ridges-0.5) + 0.30*p_grain*(tooth-0.5);
    // A pair of shallow fingerprint whorls stretch with the outer skin.
    vec2 pad = q - vec2(mix(0.28,-0.32,side), mix(-0.29,0.26,side));
    float arc = length(pad * vec2(0.84,1.55)) + 0.022*ridges;
    float printMask = smoothstep(0.03,0.13,arc)*(1.0-smoothstep(0.19,0.36,arc));
    light += p_grain * printMask * 0.2*sin(109.0*arc);
    light += 0.24*halo(abs(cut-0.042),0.054) * (1.0-side);
    vec3 body = mix(c1,c0,clamp(light,0.0,1.0));
    float ridgeLight = 0.46*smoothstep(0.4,0.9,light) + 0.19*halo(abs(cut-0.052),0.084);
    body = mix(body,c2,ridgeLight);
    body *= 0.48 + 0.49*clamp(light+0.4,0.0,1.0);
    body = mix(body,c1*0.23,depth*(0.42+0.58*p_pressure));
    // Rounded shoulders recede on both sides of the widest cross section.
    // Only the front skin opens, leaving dark clay behind the armature.
    outline += 0.095*p_slice*p_slice;
    if (p_slice > 0.0) {
      float inner = -bank + p_pressure*0.038*p_slice;
      body = mix(body, c1*0.23, (1.0-smoothstep(0.45,1.0,p_slice))*smoothstep(-0.18,-0.035,inner));
      outline = max(outline, inner);
    }
    body *= 0.79 + 0.21*smoothstep(-0.6,0.5,p_slice);
    return vec4(inked(body,outline*1.9),fillw(outline,0.18));
  }
  if (p_pass < 1.5) {
    float r = max(p_gauge,0.7*PIXEL);
    float twist = x * p_turns * 6.283185 + p_phase;
    float a = (y - 0.66*r*sin(twist))/r;
    float b = (y + 0.66*r*sin(twist))/r;
    float z = mix(b,a,step(0.0,cos(twist)));
    float strand = abs(a) < abs(b) ? a : b;
    if (abs(z) < 1.0) strand = z;
    float d = max((min(abs(a),abs(b))-1.0)*r, max(bank,abs(x)-0.74));
    float reflection = halo(abs(strand-0.28),0.46);
    vec3 metal = mix(c2*0.35,c0,0.78*(1.0-min(abs(strand),1.0)));
    vec3 specular = 1.65*c1 + 0.62*c2;
    metal = mix(metal,specular,0.86*reflection);
    metal = mix(metal,specular,0.97*halo(abs(x-shift),0.12));
    return vec4(metal,fillw(d,0.038));
  }
  vec2 f = uv - vec2(shift,p_bend*sin(5.6*shift+p_phase));
  float rad = max(0.001,p_shine*p_pressure);
  vec2 n = abs(rot2(-0.46)*f)/rad;
  float star = (sqrt(n.x*1.24)+sqrt(n.y)-1.0)*rad;
  float aura = EDGE * halo(length(f),rad*1.45);
  vec3 flare = mix(2.4*c1 + 0.5*c2,mix(c0,c2,0.48),smoothstep(0.2,0.93,length(n)));
  return vec4(flare,max(fillw(star,0.032),0.48*aura)*smoothstep(0.18,0.62,p_pressure));
}`,
});
