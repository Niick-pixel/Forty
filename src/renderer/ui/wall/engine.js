// One canvas behind the page draws the wallpaper and the glass of every card in the same pass: that's what lets the
// wallpaper bend at a card's edge while it moves. The words are normal page text on top of it.
//   makeWall(canvas, options) → { set(patch), draw(t, cards), time(), stop() }, or throws when the PC can't do it
// cards: [{ x, y, w, h, r, o, clip }] in CSS pixels. Nothing here decides when to draw; that's wall.js.
const VS = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0,1); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform float t; uniform vec2 size; uniform vec3 c[6]; uniform int kind; uniform float mirror; uniform vec4 light; uniform sampler2D pic; uniform vec2 picSize;
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x), mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*n2(p); p=p*2.03+7.1; a*=.5; } return s; }`;
const WALL = `${HEAD}
vec3 dunes(vec2 q){ vec3 col = mix(c[0], c[1], q.y); float a = size.x/size.y;
  for (int i=0;i<6;i++){ float f=float(i); float x=q.x*a;
    float edge = .96 - f*.175 + .15*sin(x*(1.05+.13*f)+f*2.1+t*(.10+.013*f)) + .06*sin(x*2.3-f*1.7-t*.13) + (q.x-.5)*(mod(f,2.)<.5?-.34:.38);
    float d = edge - q.y; float k = smoothstep(-.0012,.0012,d);
    vec3 A=c[int(mod(f+1.,6.))], B=c[int(mod(f+3.,6.))]; vec3 body = mix(A,B, clamp(d*1.9+.25*sin(x*1.4+f+t*.06),0.,1.));
    body += .20*exp(-d*22.)*vec3(1.); body *= 1.-.10*smoothstep(.15,.7,d);
    col *= 1.-.20*exp(-max(-d,0.)*15.)*(1.-k); col = mix(col, body, k); col += .30*exp(-abs(d)*620.); }
  return col; }
vec3 aurora(vec2 q){ float a=size.x/size.y; vec3 col=mix(c[0],c[1],q.y); for(int i=0;i<4;i++){ float f=float(i); float x=q.x*a*1.1; float y=.30+.16*f+.13*sin(x*1.1+f*1.9+t*.09)+.10*(fbm(vec2(x*.8+f*3.,t*.05))-.5);
  float d=q.y-y; float ray=.55+.45*fbm(vec2(x*5.+f*9.,t*.12)); col+=c[2+i]*.62*ray*exp(-max(d,0.)*4.2)*smoothstep(-.10,.02,d); } return min(col, vec3(1.)); }
vec3 sheets(vec2 q){ float a=size.x/size.y; vec2 p=vec2(q.x*a,q.y); vec3 col=mix(c[0],c[3],q.y); 
  for(int i=0;i<5;i++){ float f=float(i); float ang=-.92+.20*f+.05*sin(t*.05+f*1.7); vec2 n=vec2(cos(ang),sin(ang)); float off=.62-.30*f+.05*sin(t*.07+f*2.3); float bend=.16*sin(dot(p,vec2(-n.y,n.x))*.9+f*1.3+t*.045); float d=dot(p-vec2(a*.52,.5),n)+off*1.35+bend-.30;
    float w=.42+.12*sin(f*2.1); float k=smoothstep(-.0012,.0012,d)*(1.-smoothstep(w*1.9,w*1.9+.0024,d)); vec3 A=c[int(mod(f+2.,6.))],B=c[int(mod(f+5.,6.))]; vec3 body=mix(A,B,clamp(d/w*.62+.16*sin(p.y*1.6+f+t*.05),0.,1.)); body+=.10*exp(-d*13.); body*=1.-.12*smoothstep(.1,.8,d);
    col*=1.-.16*exp(-max(-d,0.)*13.)*(1.-smoothstep(-.0012,.0012,d)); col=mix(col,body,k); col+=.17*exp(-abs(d)*520.); }
  return col; }
vec3 still(vec2 q){ float a=size.x/size.y, b=picSize.x/picSize.y; vec2 k=a>b?vec2(1.,b/a):vec2(a/b,1.); vec2 p=(q-.5)*k+.5; return texture(pic,vec2(p.x,1.-p.y)).rgb; }
void main(){ vec2 q=vec2(mix(uv.x,1.-uv.x,mirror),uv.y); vec3 v = kind==0?sheets(q):kind==1?dunes(q):kind==2?aurora(q):still(q); v=mix(v,light.rgb,light.a*mix(1.,.7,uv.y)); v += (h1(gl_FragCoord.xy)-.5)/200.; o=vec4(v,1); }`;
const BLUR = `${HEAD} uniform sampler2D src; uniform vec2 dir; void main(){ vec3 s=vec3(0); float w=0.; for(int i=-8;i<=8;i++){ float g=exp(-float(i*i)/28.); s+=g*texture(src,uv+dir*float(i)).rgb; w+=g; } o=vec4(s/w,1); }`;
// a soft shade at the top keeps the page's title readable, and the shapes are blurred there: no edge runs through the words. Only here: the glass of the cards shows the wallpaper itself
const COPY = `${HEAD} uniform sampler2D wall, soft; uniform vec4 veil; void main(){ float y=(1.-uv.y)*size.y; vec3 g=mix(texture(wall,uv).rgb,texture(soft,uv).rgb,1.-smoothstep(105.,240.,y)); o=vec4(mix(g,veil.rgb,veil.a*(1.-smoothstep(70.,190.,y))),1); }`;
// one small rectangle per card: only its own pixels are worked on
const QVS = `#version 300 es
in vec2 p; uniform vec4 box; uniform vec2 size; uniform float grow; out vec2 px; void main(){ px = box.xy-grow+(p*.5+.5)*(box.zw+grow*2.); vec2 q=px/size*2.-1.; gl_Position=vec4(q.x,-q.y,0,1); }`;
const QH = `#version 300 es
precision highp float; in vec2 px; out vec4 o; uniform vec4 box, opt; uniform vec2 size, ptr; uniform vec3 tint; uniform float dark; uniform sampler2D wall, soft;
float sd(vec2 p, float r){ vec2 q=abs(p-box.xy-box.zw*.5)-box.zw*.5+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
vec2 nrm(vec2 p, float r){ vec2 c=p-box.xy-box.zw*.5, q=abs(c)-box.zw*.5+r; vec2 g=(q.x>0.&&q.y>0.)?normalize(q):mix(vec2(0,1),vec2(1,0),smoothstep(-r*.35,r*.35,q.x-q.y)); return normalize(g+1e-5)*sign(c); }`;
const SHADOW = `${QH} void main(){ float d=sd(px-vec2(0,12.),opt.x); if(sd(px,opt.x)<-3.) discard; o=vec4(vec3(.08,.11,.22),(.12+.24*dark)*opt.y*(1.-smoothstep(-30.,46.,d))); }`;
const CARD = `${QH} void main(){ float r=min(opt.x,min(box.z,box.w)*.5), d=sd(px,r); if(d>1.) discard; float bez=min(30.,min(box.z,box.w)*.42), u=clamp(-d/bez,0.,1.);
  vec2 at=px/size; at.y=1.-at.y; float pd=length(px-ptr); vec3 g; float a=opt.y*smoothstep(.7,-.7,d);
  if(u>=1.){ g=mix(texture(soft,at).rgb, texture(wall,at).rgb, opt.z); g=mix(g,tint,opt.w); g+=.10*exp(-pd*pd/90000.)*(1.-dark*.5); o=vec4(g,a); return; }
  vec2 n=nrm(px,r); float slope=pow(1.-u,3.2); vec2 off=-n*slope*bez*1.05; at=(px+off)/size; at.y=1.-at.y; vec2 ca=n*slope*2.4/size*vec2(1,-1);
  vec3 sharp=vec3(texture(wall,at+ca).r,texture(wall,at).g,texture(wall,at-ca).b); g=mix(texture(soft,at).rgb,sharp,clamp(slope*.7+opt.z,0.,1.)); g=mix(g,tint,opt.w*(1.-.55*slope));
  vec2 L=vec2(-.6,-.8); float rim=smoothstep(1.7,0.,abs(d+1.)), lit=pow(max(dot(n,L),0.),2.)+.55*pow(max(dot(n,-L),0.),3.); g+=rim*mix(.05+.72*lit,.04+.5*lit,dark)+.10*exp(-pd*pd/90000.)*(1.-dark*.5)+rim*.6*exp(-pd*pd/26000.); g+=.10*slope*clamp(-n.y*1.5,-.5,1.); o=vec4(g,a); }`;

/** Six colours for each theme, the tone the glass is mixed with, and whether text on it is light. */
export const PALETTES = {
  day: { c: ['#dfe6ec', '#c9d6e6', '#a9d8dc', '#cdbff0', '#ffd9bd', '#9fb6e8'], tint: '#f7f9fc', veil: ['#e6e9ee', 0.5], dark: 0, fill: 0.62 },
  sand: { c: ['#f3ebdf', '#ecd9c3', '#f4cfae', '#dccdf0', '#cfe5da', '#e9c3a0'], tint: '#fdf9f2', veil: ['#f3eee6', 0.55], dark: 0, fill: 0.62 },
  night: { c: ['#0c1020', '#1b2352', '#3a2c7d', '#1b4a6e', '#5b2b6e', '#23306b'], tint: '#121624', veil: ['#12131f', 0.45], dark: 1, fill: 0.6 },
  dusk: { c: ['#1a1224', '#35204a', '#6e2b5a', '#3a2a6e', '#8b4a3a', '#4a2350'], tint: '#1e1529', veil: ['#1c1426', 0.45], dark: 1, fill: 0.62 },
  forest: { c: ['#0b1613', '#12342b', '#1f5a47', '#1b4a5c', '#4a6b2a', '#174039'], tint: '#101b18', veil: ['#0f1a17', 0.45], dark: 1, fill: 0.62 },
};
export const KINDS = ['sheets', 'dunes', 'aurora', 'still', 'own'];
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);

export function makeWall(canvas, { strict = true } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: strict });
  if (!gl) throw new Error('no graphics');
  const shader = (type, s) => { const x = gl.createShader(type); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) || 'shader'); return x; };
  const prog = (fs, vs = VS) => { const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'program'); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return { p, u }; };
  const P = { wall: prog(WALL), blur: prog(BLUR), copy: prog(COPY), shadow: prog(SHADOW, QVS), card: prog(CARD, QVS) };
  const buffer = (xs) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(xs), gl.STATIC_DRAW); return b; };
  const quad = buffer([-1, -1, 1, -1, -1, 1, 1, 1]); const full = buffer([-1, -1, 3, -1, -1, 3]); gl.enableVertexAttribArray(0);
  const use = (b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
  const texture = () => { const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return tx; };
  const target = (w, h) => { const tx = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); return { tx, f, w, h }; };
  const free = (x) => { if (x) { gl.deleteTexture(x.tx); gl.deleteFramebuffer(x.f); } };
  const S = { theme: 'day', kind: 'sheets', mirror: false, ptr: [-9999, -9999], light: [0, 0, 0, 0], clear: 0.85, res: 0.6, colours: null };
  let W = 0; let H = 0; let ratio = 1; let wall; let a; let b; let pic = null; let made = ''; const blank = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); // so the canvas never reads what it's painting
  function fit() {
    const dpr = Math.min(devicePixelRatio || 1, 2); const w = Math.max(2, canvas.clientWidth); const h = Math.max(2, canvas.clientHeight); const key = `${w} ${h} ${dpr} ${S.res}`; if (key === made) return; made = key;
    W = w; H = h; ratio = Math.min(dpr, Math.sqrt(6e6 / (w * h))); canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); [wall, a, b].forEach(free);
    wall = target(Math.round(w * S.res), Math.round(h * S.res)); a = target(Math.max(2, Math.round(w / 10)), Math.max(2, Math.round(h / 10))); b = target(a.w, a.h);
  }
  const run = (q, to, tex, extra) => { gl.useProgram(q.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to?.f || null); gl.viewport(0, 0, to?.w || canvas.width, to?.h || canvas.height); tex.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); }); extra(q.u); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  let last = ''; // the wallpaper is only made again when it changed: a card that moves over a still one costs much less
  function draw(t, cards) {
    fit(); const T = PALETTES[S.theme] || PALETTES.day; use(full); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    const kind = pic ? Math.min(3, KINDS.indexOf(S.kind)) : Math.min(2, Math.max(0, KINDS.indexOf(S.kind) % 3)); const now = [made, t.toFixed(3), S.theme, kind, S.mirror, S.light, S.colours].join();
    if (now !== last) {
      last = now;
      run(P.wall, wall, [pic?.tx || blank], (u) => { gl.uniform1f(u.t, t); gl.uniform2f(u.size, W, H); gl.uniform3fv(u.c, new Float32Array((S.colours || T.c).flatMap(hex))); gl.uniform1i(u.kind, kind); gl.uniform1f(u.mirror, S.mirror ? 1 : 0); gl.uniform4f(u.light, ...S.light); gl.uniform1i(u.pic, 0); gl.uniform2f(u.picSize, pic?.w || 1, pic?.h || 1); });
      run(P.blur, a, [wall.tx], (u) => { gl.uniform1i(u.src, 0); gl.uniform2f(u.dir, 1 / a.w, 0); }); run(P.blur, b, [a.tx], (u) => { gl.uniform1i(u.src, 0); gl.uniform2f(u.dir, 0, 1 / a.h); });
    }
    run(P.copy, null, [wall.tx, b.tx], (u) => { gl.uniform1i(u.wall, 0); gl.uniform1i(u.soft, 1); gl.uniform2f(u.size, W, H); gl.uniform4f(u.veil, ...hex(T.veil[0]), T.veil[1]); });
    if (!cards.length) return;
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.tx); use(quad); gl.enable(gl.SCISSOR_TEST);
    const fill = Math.min(0.94, T.fill + (1 - S.clear) * 0.3);
    for (const [q, grow] of [[P.shadow, 60], [P.card, 1]]) {
      gl.useProgram(q.p); const u = q.u; gl.uniform1i(u.wall, 0); gl.uniform1i(u.soft, 1); gl.uniform2f(u.size, W, H); gl.uniform2f(u.ptr, ...S.ptr); gl.uniform3fv(u.tint, hex(T.tint)); gl.uniform1f(u.dark, T.dark); gl.uniform1f(u.grow, grow);
      for (const k of cards) {
        const g = grow; const [l, tp, r, bt] = k.clip || [-99, -99, W + 99, H + 99]; const x = Math.max(l, k.x - g); const y = Math.max(tp, k.y - g); const x2 = Math.min(r, k.x + k.w + g); const y2 = Math.min(bt, k.y + k.h + g); if (x2 <= x || y2 <= y) continue;
        gl.scissor(Math.floor(x * ratio), Math.floor((H - y2) * ratio), Math.ceil((x2 - x) * ratio) + 1, Math.ceil((y2 - y) * ratio) + 1);
        gl.uniform4f(u.box, k.x, k.y, k.w, k.h); gl.uniform4f(u.opt, k.r, k.o, 0, fill); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    }
    gl.disable(gl.SCISSOR_TEST);
  }
  return {
    set: (patch) => Object.assign(S, patch), draw, state: S,
    /** The picture for "still" and "own". */
    picture(img) { if (pic) gl.deleteTexture(pic.tx); pic = null; last = ''; if (!img) return; const tx = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); pic = { tx, w: img.width, h: img.height }; },
    /** How long one drawing really takes, in ms: it waits for the graphics card. */
    time(t, cards) { const t0 = performance.now(); draw(t, cards); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - t0; },
    lost: () => gl.isContextLost(), stop() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
