import { defineShape } from '../core/define.ts';

// All passes sample the same ground coordinates. The cut contracts just before the
// meniscus reaches it; the raised slip remains after the leading drop flattens.
export const claySeam = defineShape({
  name: 'clay-seam-seal',
  about: 'Two torn clay lips, a convex slip weld and the wet reflection on its moving tip.',
  params: { pass: 0, phase: 0, front: 0, bend: 0.12, gap: 0.1, gauge: 0.14, gloss: 1, grain: 1, pressure: 1, tinted: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y - p_bend * sin(4.1*x + p_phase) - 0.034*sin(11.0*x - p_phase);
  float dx = x - p_front;
  float grit = vnoise(uv*vec2(25.0,39.0) + p_phase) - 0.5;
  float clay = vnoise(uv*vec2(7.0,17.0) - p_phase) - 0.5;
  float torn = p_grain*(0.038*grit + 0.11*clay);
  float endCap = sqrt(max(0.0, 1.0 - pow(min(abs(x)/0.91, 1.0), 4.0)));
  float openGap = (1.0-smoothstep(0.68,0.78,p_front))*smoothstep(-0.065,0.11,dx) * max(0.032,p_gap + 0.35*torn + 0.016*sin(x*32.0));
  float edge = abs(y) - openGap;
  float outer = abs(y) - (0.46 + 0.055*sin(8.0*x + 2.0*y + p_phase) + torn)*endCap;
  float bank = max(max(outer,abs(x)-0.91),-edge-0.008);
  float radius = p_gauge * (1.0 + 0.075*sin(22.0*x+p_phase) + 0.28*torn);
  vec2 tip = vec2(dx*1.35,y)/p_gauge;
  float bulge = 1.6*p_pressure;
  float cap = (length(tip) - bulge)*p_gauge;
  float weld = length(vec2(1.55*max(max(dx, -0.78-x),0.0),y)) - radius;
  float blend = max(0.0,0.085-abs(cap-weld));
  float surface = min(weld,cap) - blend*blend/0.34;
  if (p_pass < 0.5) {
    float face = smoothstep(0.0,0.092,edge) * (1.0-smoothstep(-0.14,0.0,outer));
    float strokeLine = sin(51.0*y + 4.0*clay + x*5.0 + p_phase);
    float lightness = clamp(0.27 + 0.43*face + 0.14*sign(y) + p_grain*(0.17*grit + 0.19*clay + 0.04*strokeLine),0.0,1.0);
    vec3 body = mix(c0,c2,0.26+0.22*clay);
    vec3 shade = mix(body*0.32,c1,p_tinted);
    vec3 rgb = mix(shade,body,lightness);
    rgb = mix(rgb,c2,0.52*(1.0-smoothstep(0.0,0.035,abs(edge-0.043)))*smoothstep(0.0,0.1,dx));
    return vec4(inked(rgb,bank*2.4),fillw(bank,0.16));
  }
  float crown = clamp(1.0+surface/max(radius,0.01),0.0,1.0);
  float roll = smoothstep(-0.13,0.04,dx)*p_pressure;
  float crossY = y/(radius*(1.0+0.6*roll));
  if (p_pass < 1.5) {
    vec3 body = mix(c0,c2,0.27);
    vec3 shade = mix(body*0.38,c1,p_tinted);
    float lit = clamp(0.12 + 0.84*crown + 0.36*crossY - 0.3*roll*tip.x,0.0,1.0);
    vec3 rgb = mix(shade,body,lit);
    rgb = mix(rgb,c2,0.45*smoothstep(0.08,0.42,crossY)+0.16*roll);
    return vec4(inked(rgb,surface*2.8),fillw(surface,0.14));
  }
  // A broken reflection along the deposited cord and a curved window in the drop.
  float glint = length((tip - vec2(-0.32,0.61)*bulge)*vec2(0.62,1.55)) - 0.19*bulge*p_gloss;
  float pin = length(tip - vec2(0.36,0.57)*bulge) - 0.105*bulge*p_gloss;
  float skip = sin(x*24.0+p_phase) + 0.48*sin(47.0*x);
  float streak = abs(crossY - 0.37 - 0.065*sin(18.0*x+p_phase)) - 0.11*p_gloss;
  streak = max(streak,max(0.32*skip-0.16, (dx+0.13)*5.0));
  float shine = max(surface+0.016,min(streak,min(glint,pin))*p_gauge);
  vec3 reflection = mix(c0,c2,0.15*smoothstep(0.1,0.5,-dx));
  return vec4(mix(min(3.2*reflection + 0.42*c1, vec3(1.0)),reflection,p_tinted),fillw(shine,0.044));
}`,
});
