// Glass dispersion for the landing sand (handoff PRD "Glass dispersion and depth on the landing sand").
// The sand engine draws its grains into two flat 2D layers, far and near; this pass looks at them through thick glass:
// every grain gets a thin spectral fringe (red outside, blue inside, growing toward the screen's edges), the bottom of
// the screen smears into short vertical streaks, and the whole thing swells with the plate's beat.
// Nothing here changes the simulation. If WebGL2 is missing the Field draws flat sand exactly as before.

const VERT = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uNear;
uniform sampler2D uFar;
uniform sampler2D uFlat; // the sand as it always was, for the middle of the screen
uniform vec2 edge;       // the glass fades in between these distances from the lens
uniform vec2 res;        // canvas size in device pixels
uniform float dpr;       // device pixels per CSS pixel
uniform vec2 lens;       // optical centre, uv (y down)
uniform vec2 par;        // far layer shift, uv
uniform float k;         // strength
uniform float beat;      // 0..1, the plate's beat
uniform float blurOn;    // 1: soft far layer (9 taps per step), 0: sharp
uniform vec3 ink;        // grain colour at full coverage
uniform vec4 quiet[4];   // quiet rectangles in CSS px: x0, y0, x1, y1 (y down)
uniform int nq;
out vec4 o;

// Wavelength weights along one tap line: blue at t = 0, green in the middle, red at t = 1.
vec3 wl(float t) {
  float b = exp(-pow(t / 0.38, 2.0));
  float g = exp(-pow((t - 0.5) / 0.3, 2.0));
  float r = exp(-pow((t - 1.0) / 0.38, 2.0));
  return vec3(r, g, b);
}

// 7 taps from -amt to +amt along dir (px units in uv via 'step'). Taps outside the texture count as nothing.
vec3 disperse(sampler2D tex, vec2 uv, vec2 stepUv, float blur) {
  vec3 acc = vec3(0.0);
  vec3 wsum = vec3(0.0);
  for (int i = 0; i < 7; i++) {
    float t = float(i) / 6.0;
    vec3 w = wl(t);
    vec2 p = uv - stepUv * (2.0 * t - 1.0); // red (t = 1) samples inward, so its image lands outward
    float a = 0.0;
    if (blur > 0.5) {
      for (int x = -1; x <= 1; x++) {
        for (int y = -1; y <= 1; y++) {
          vec2 q = p + vec2(float(x), float(y)) / res;
          if (q.x >= 0.0 && q.x <= 1.0 && q.y >= 0.0 && q.y <= 1.0) a += texture(tex, q).a;
        }
      }
      a /= 9.0;
    } else if (p.x >= 0.0 && p.x <= 1.0 && p.y >= 0.0 && p.y <= 1.0) {
      a = texture(tex, p).a;
    }
    acc += w * a;
    wsum += w;
  }
  return acc / wsum;
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y) / res;
  float aspect = res.x / res.y;

  // Quiet zones: lower strength behind the headline, the buttons and the top bar, with a 48px soft edge.
  vec2 css = uv * res / dpr;
  float q = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= nq) break;
    vec4 r = quiet[i];
    vec2 d = max(r.xy - css, css - r.zw);
    float out_ = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    q = max(q, 1.0 - smoothstep(0.0, 48.0, out_));
  }
  float ks = k * mix(1.0, 0.35, q);

  vec2 c = (uv - lens) * vec2(aspect, 1.0);
  float r2 = dot(c, c);
  // Edge weight: 0 in the middle (flat sand), 1 toward the edges and corners (glass).
  float e = smoothstep(edge.x, edge.y, length((uv - lens) * 2.0));
  float amt = (0.0006 + 0.0028 * r2) * ks * (1.0 + 0.5 * beat) * e;

  // The glass edge: the bottom 18% turns the fringe vertical and smears grains into short streaks.
  float band = smoothstep(0.82, 0.98, uv.y);
  vec2 dir = normalize(c + vec2(1e-5, 0.0)); // away from the lens, in pixel space
  dir = normalize(mix(dir, vec2(0.0, 1.0), band));
  float amtB = amt + 0.008 * ks * band * e;
  vec2 sUv = uv - vec2(0.0, 0.004 * ks * band);

  // amt is a share of the screen's width; dir is a direction in pixels.
  vec2 unit = vec2(dir.x, dir.y * aspect);

  vec3 nearC = disperse(uNear, sUv, unit * amtB * 1.4, 0.0);
  vec3 farC = disperse(uFar, sUv + par, unit * amtB * 0.8, blurOn);

  vec3 glassC = 1.0 - (1.0 - nearC) * (1.0 - farC);
  vec3 cov = mix(vec3(texture(uFlat, uv).a), glassC, e);
  float a = max(cov.r, max(cov.g, cov.b));
  o = vec4(ink * cov, a); // premultiplied
}
`;

export interface GlassFrame {
  /** Strength: 1 desktop, 0.7 under 860px, 0.6 for the still frame. */
  k: number;
  beat: number;
  lens: [number, number];
  par: [number, number];
  ink: [number, number, number];
  /** Quiet rectangles in CSS px. */
  quiet: [number, number, number, number][];
  blur: boolean;
  from: number;
  to: number;
}

/** Whether this browser can run the pass. Probed on a scratch canvas so the real one stays free for 2D. */
export function glassSupported(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

export class Glass {
  private gl: WebGL2RenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private tex: (WebGLTexture | null)[] = [null, null, null];
  private u: Record<string, WebGLUniformLocation | null> = {};
  lost = false;
  private onLost = (e: Event) => {
    e.preventDefault();
    this.lost = true;
  };
  private onRestored = () => {
    this.lost = false;
    this.build();
  };

  private cv: HTMLCanvasElement;

  constructor(cv: HTMLCanvasElement) {
    this.cv = cv;
    cv.addEventListener('webglcontextlost', this.onLost);
    cv.addEventListener('webglcontextrestored', this.onRestored);
    this.build();
  }

  get ok() {
    return !!this.gl && !!this.prog;
  }

  private build() {
    const gl = this.cv.getContext('webgl2', { premultipliedAlpha: true, alpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return;
    this.gl = gl;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    this.prog = prog;
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['uNear', 'uFar', 'uFlat', 'edge', 'res', 'dpr', 'lens', 'par', 'k', 'beat', 'blurOn', 'ink', 'quiet', 'nq']) this.u[n] = gl.getUniformLocation(prog, n);
    for (let i = 0; i < 3; i++) {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.tex[i] = t;
    }
    gl.uniform1i(this.u.uNear, 0);
    gl.uniform1i(this.u.uFar, 1);
    gl.uniform1i(this.u.uFlat, 2);
  }

  render(near: HTMLCanvasElement, far: HTMLCanvasElement, flat: HTMLCanvasElement, f: GlassFrame, dpr: number) {
    const gl = this.gl;
    if (!gl || !this.prog || this.lost || gl.isContextLost()) return;
    const { width, height } = this.cv;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    [near, far, flat].forEach((cv, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.tex[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    });
    gl.uniform2f(this.u.edge, f.from, f.to);
    gl.uniform2f(this.u.res, width, height);
    gl.uniform1f(this.u.dpr, dpr);
    gl.uniform2f(this.u.lens, f.lens[0], f.lens[1]);
    gl.uniform2f(this.u.par, f.par[0], f.par[1]);
    gl.uniform1f(this.u.k, f.k);
    gl.uniform1f(this.u.beat, f.beat);
    gl.uniform1f(this.u.blurOn, f.blur ? 1 : 0);
    gl.uniform3f(this.u.ink, f.ink[0], f.ink[1], f.ink[2]);
    const q = new Float32Array(16);
    f.quiet.slice(0, 4).forEach((r, i) => q.set(r, i * 4));
    gl.uniform4fv(this.u.quiet, q);
    gl.uniform1i(this.u.nq, Math.min(4, f.quiet.length));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  destroy() {
    this.cv.removeEventListener('webglcontextlost', this.onLost);
    this.cv.removeEventListener('webglcontextrestored', this.onRestored);
    this.gl?.getExtension('WEBGL_lose_context')?.loseContext();
    this.gl = null;
  }
}
