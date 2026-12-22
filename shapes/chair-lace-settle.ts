import { defineShape } from '../core/define.ts';

export const parlorChair = defineShape({
  name: 'parlor-chair-back',
  about: 'An arched upholstered back with turned posts, a piped seat and splayed feet.',
  params: { rail: 0.055, part: -1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float arch = 0.74 - 0.4*x*x;
  float a = 0.63 + 0.04*y;
  float w = p_rail;
  float panel = max(x-a, max(y-arch, -0.38-y));
  float rim = max(x-a-w, abs(y-arch+0.034)-w);
  float post = max(abs(x-a)-w, abs(y-0.135)-0.52);
  float knob = length(vec2(x-0.656, y-0.7))-w*1.28;
  float cuff = max(abs(x-0.654)-w*1.32,abs(y-0.594)-0.022);
  float legX = x - 0.596 + 0.15*(y+0.49);
  float legs = max(abs(legX)-w*(1.02+0.7*(y+0.5)),abs(y+0.679)-0.212);
  float wood = min(min(rim, min(post, legs)), min(knob, cuff));
  vec2 cushion = vec2(x-0.664+0.31*(y+0.45),abs(y+0.392)-0.052);
  float seat = length(max(cushion,0.0)) + min(max(cushion.x,cushion.y),0.0)-0.09;
  float base = max(x-0.709, abs(y+0.554)-0.048);
  float d = min(min(wood, panel), min(seat, base));
  float dOut = d;
  if (p_part > -0.5) {
    dOut = p_part < 0.5 ? min(wood, panel) : p_part < 1.5 ? min(seat, base) : legs;
  }
  float piping = stroke(panel+0.11, 0.014);
  vec2 tuft = vec2(uv.x, y+0.1)*vec2(3.5,4.4);
  float seam = abs(abs(fract(tuft.x)-0.5)+abs(fract(tuft.y)-0.5)-0.5);
  vec3 pad = mix(c0,c1,0.25+0.07*y)*(0.52-0.16*x-0.1*exp(-24.0*seam));
  vec3 col = mix(pad, c2*0.6, piping);
  float lathe = max(0.0,1.0-abs(wood+w*0.66)/w);
  vec3 trim = mix(c0*0.48, c1*0.83,lathe);
  trim = mix(trim,c2,0.78*max(stroke(knob+0.032,0.015),stroke(y-0.595,0.018)));
  col = mix(col, trim, fillw(p_part > 1.5 ? legs : wood, 0.05));
  if (p_part < -0.5 || (p_part > 0.5 && p_part < 1.5)) {
    col = mix(col,c0*(0.5+0.25*stroke(y+0.533,0.014)),fillw(base,0.05));
    vec3 velvet = mix(c0*0.58,c1*0.78,smoothstep(-0.48,-0.27,y));
    velvet = mix(velvet,c2*0.9,stroke(y+0.414+0.02*x*x,0.016));
    col = mix(col,velvet,fillw(seat,0.09));
  }
  return vec4(inked(col, dOut*2.8),fillw(dOut,0.075));
}`,
});

export const chairLace = defineShape({
  name: 'chair-lace-stitch',
  about: 'A pinned openwork cloth with a travelling fold, flower medallions and a scalloped picot border.',
  params: { progress: 0, span: 0.54, drop: 0.86, count: 5, thread: 0.009, curl: 0.14, seedFold: 0, trim: 0, calm: 0, rail: 0.055 },
  glsl: `vec4 shape(vec2 uv) {
  // Invert the drape from the fixed crown down to the loose, late-arriving edge.
  float top = 0.718 + p_rail - 0.40*uv.x*uv.x;
  float down = top - uv.y;
  float t = clamp(p_progress-0.105*uv.x/p_span,0.0,1.0);
  float loose = (1.0-smoothstep(0.13,0.92,t))*(1.0-p_calm);
  float fall = smoothstep(0.0,0.55,t);
  float swing = cos(t*10.0+p_seedFold*0.3);
  float reach = p_drop*(1.0-(1.0-fall)*(0.71-0.56*p_calm)+0.095*loose*sin(13.0*t+1.6));
  float v = down/max(0.12,reach);
  float shift = p_curl*loose*(swing*v+0.36*sin(v*4.4-t*8.0)*v);
  float u = (uv.x-shift)/(p_span*(1.0+v*(0.025+0.09*loose)));
  float fold = u*10.5 + p_seedFold + v*(0.7+2.2*loose) - 6.0*t*loose;
  float ridge = sin(fold);
  v += v*(0.032*ridge + 0.054*loose*sin(u*5.0-t*11.0) - 0.045*u*u);
  float s = (u+1.0)*0.5*p_count;
  float petalX = fract(s)-0.5;
  float scallop = 0.89+0.12*sqrt(max(0.0,1.0-4.0*petalX*petalX));
  float edge = (scallop-v)*reach;
  float side = (1.0-abs(u))*p_span;
  float cloth = min(min(down,side),edge);
  float pitch = 2.0*p_span/p_count;
  float yarn = max(min(p_thread*1.48,pitch*(0.03+2.9*p_thread)),PIXEL*0.43);
  vec2 net = vec2(s*2.0,v*8.0);
  float diagonal = abs(abs(fract(net.x)-0.5)+abs(fract(net.y)-0.5)-0.5);
  float mesh = stroke(diagonal*pitch*0.36,yarn);
  float binding = min(side,down);
  float braid = max(stroke(binding-0.012,yarn*2.8),stroke(down-0.064,yarn*1.5));
  float shine = (0.88+0.1*ridge+0.02*cos(fold*2.0)) * (1.0+0.72*(1.0-max(max(c0.r,c0.g),c0.b)));
  if (p_trim < 0.5) {
    float weave = max(mesh,braid);
    vec3 cotton = mix(c0,c1,0.43+0.34*ridge);
    cotton = mix(cotton,c2,braid);
    return vec4(cotton*shine, weave*fillw(-cloth,0.025));
  }
  // Centred six-petal rosettes with open eyes; the bottom row hangs in each lobe.
  vec2 bud = vec2(petalX,(fract((v-0.1)*2.5)-0.5)*1.28);
  float r = length(bud);
  float angle = atan(bud.y,bud.x+0.00001);
  float flower = (r-0.275-0.091*cos(angle*6.0))*pitch;
  float petals = stroke(flower,yarn*2.3);
  float eye = stroke((r-0.095)*pitch,yarn*2.1);
  float blooms = max(eye,petals)*fillw(max(0.11-v,v-0.9)*reach,0.024);
  float loops = stroke(edge-0.018, yarn*3.3);
  float lace = max(loops,stroke(edge-0.068,yarn*1.45));
  float beads = stroke((length(vec2(fract(s*5.0)-0.5,(edge-0.034)*5.0/pitch))-0.3)*pitch*0.2, yarn);
  float border = max(lace,beads);
  vec3 floss = mix(mix(c0,c1,0.42),c1,0.8*max(eye,beads));
  floss = mix(floss,c2,0.48*loops);
  return vec4(floss*shine,max(blooms,border)*fillw(-cloth,0.024));
}`,
});
