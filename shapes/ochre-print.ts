import { defineShape } from '../core/define.ts';

// Both passes use the same fabric coordinates so the pigment stays on the threads as they flex.
export const ochrePrint = defineShape({
  name: 'ochre-print',
  about: 'Frayed woven swatch and the broken contact patches of a hand pressed into it.',
  params: { cloth: 0, grain: 38, spread: 1, pressure: 0.6, reach: 1, phase: 0, press: 1, ripple: 0, natural: 1 },
  glsl: `float padDist(vec2 q, vec2 centre, vec2 axes) {
    return (length((q-centre)/axes)-1.0)*min(axes.x,axes.y);
  }
  float fingerDist(vec2 q, vec2 a, vec2 b, float r) {
    vec2 axis = b-a;
    float t = dot(q-a,axis)/dot(axis,axis);
    float offset = length(q-a-axis*clamp(t,0.0,1.0));
    float joint = min(abs(t-0.36),abs(t-0.72));
    float notch = 1.0-smoothstep(0.012,0.07,joint);
    float contour = offset-r*(1.0-0.12*clamp(t,0.0,1.0)-0.22*notch);
    return max(contour, (0.014-joint)*length(axis)-0.18*offset);
  }
  vec4 shape(vec2 uv) {
    float phase = p_phase;
    vec2 q = uv;
    float fold = sin(10.0*q.x+2.2*q.y+phase)+0.45*sin(21.0*q.x-4.5*q.y+phase);
    q.y += 0.013*fold;
    q.x += 0.012*sin(7.0*q.y+phase);
    float wave = sin(19.0*length(q+vec2(0.0,0.2))-p_press*6.0)*p_ripple;
    q *= 1.0+0.027*wave;
    vec2 loom = q*p_grain;
    vec2 thread = sin(6.28318*loom);
    float over = step(1.0,mod(floor(loom.x)+floor(loom.y),2.0));
    float yarn = mix(thread.x,thread.y,over);
    float fleck = hash21(floor(loom*2.0)+floor(phase*83.0));
    float dry = vnoise(q*22.0+phase);
    float shade = 0.88+0.054*fold+0.05*wave+0.073*yarn+0.08*(fleck-0.5);
    if (p_cloth > 0.5) {
      vec2 rim = abs(q)-vec2(0.77,0.87);
      float cut = max(rim.x,rim.y);
      float fringe = mix(hash21(vec2(floor(loom.x),phase)),hash21(vec2(phase,floor(loom.y))),step(rim.y,rim.x));
      float edge = cut-0.055*fringe+0.024*(dry-0.5);
      if (p_cloth > 1.5) {
        float stripe = min(abs(rim.x+0.021)-0.034,abs(rim.x+0.087)-0.009);
        float stitch = step(0.48,fract(loom.y*0.58))*step(0.0,rim.x+0.03);
        vec3 edging = mix(c0,c1,0.23+0.19*thread.x);
        edging = mix(edging,c2,0.48*stitch);
        return vec4(edging*shade,fillw(max(edge,stripe),0.035));
      }
      vec3 linen = mix(c0,c1,0.16+0.11*dry);
      linen = mix(linen,c2,0.09+0.07*thread.x*thread.y);
      // Uncoloured linen scatters light between fibres, even when the palette has a dark core.
      float fibre = sqrt(max(linen.r,max(linen.g,linen.b)));
      linen = mix(linen,vec3(fibre),0.64*p_natural);
      linen = mix(linen,c2,(1.0-p_natural)*(0.28+0.13*yarn));
      return vec4(inked(linen*shade,edge*3.0),fillw(edge,0.09));
    }
    vec2 h = q/p_reach;
    h += 0.017*(vec2(dry,vnoise(q*31.0-phase))-0.5);
    float s = p_spread;
    float d = fingerDist(h,vec2(-0.225,0.126),vec2(-0.225-0.116*s,0.588),0.076);
    d = min(d,fingerDist(h,vec2(-0.05,0.17),vec2(-0.05-0.024*s,0.697),0.078));
    d = min(d,fingerDist(h,vec2(0.128,0.143),vec2(0.128+0.082*s,0.604),0.072));
    d = min(d,fingerDist(h,vec2(0.282,0.070),vec2(0.282+0.139*s,0.414),0.063));
    d = min(d,fingerDist(h,vec2(-0.30,-0.269),vec2(-0.40-0.13*s,0.019),0.093));
    float palm = padDist(h,vec2(0.02,-0.079),vec2(0.342,0.178));
    palm = min(palm,padDist(h,vec2(-0.16,-0.332),vec2(0.176,0.264)));
    palm = min(palm,padDist(h,vec2(0.157,-0.309),vec2(0.155,0.274)));
    palm = min(palm,padDist(h,vec2(0.0,-0.542),vec2(0.216,0.124)));
    float line = abs(h.y+0.107+0.18*h.x+0.54*h.x*h.x);
    float arc = abs(length(h-vec2(-0.364,-0.427))-0.351);
    palm = max(palm,0.012-min(line,arc));
    d = min(d,palm);
    float grain = 0.44*dry+0.41*fleck+0.15*(0.5+0.5*yarn);
    d += 0.047*(grain-0.42)+0.023*(0.56-p_pressure);
    float skip = grain-0.64-0.36*p_pressure-0.05*smoothstep(0.18,0.5,h.y);
    float arrive = length(h-vec2(-0.06,-0.27))+0.13*grain-1.32*p_press;
    d = max(d,max(0.12*skip,arrive));
    vec3 pigment = mix(c0,c0*c0*c0,p_natural);
    vec3 paint = mix(pigment,c1,(1.0-0.84*p_natural)*(0.2+0.43*dry));
    paint = mix(paint,c2,(1.0-0.91*p_natural)*0.28*fleck);
    return vec4(inked(paint*shade*(0.40+0.42*grain),d*6.0),fillw(d,0.045));
  }`,
});
