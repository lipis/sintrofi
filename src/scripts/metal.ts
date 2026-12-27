/** Draws the pieces of the sign as metal, and their shadows on the wall. */

/** Pixels from the top left of the canvas, and off the wall. */
export interface Piece {
  x: number;
  y: number;
  z: number;
  /** On the wall. */
  angle: number;
  /** In the air, around its own length and across it. */
  roll: number;
  flip: number;
}

export interface Light {
  /** Towards the light: right, down and off the wall. */
  to: [number, number, number];
  /** How wide the light is. Wide lights leave soft shadows. */
  size: number;
  color: [number, number, number];
  sky: [number, number, number];
  /** How dark its shadow is, and the soft one of everything around. */
  shadow: [number, number];
  /** At night, every piece has a light behind it, towards the wall. */
  glow: [number, number, number];
}

export interface Scene {
  pieces: Piece[];
  /** Pixels in one unit of the figures. */
  unit: number;
  light: Light;
  /** Where the visitor's eye is, in the pixels of the canvas. */
  eye: [number, number, number];
  /** How far down the page the canvas is. */
  top: number;
}

/** In units: how thick the metal is, how deep, and how far off the wall. */
export const thick = 0.27;
export const deep = 0.56;
export const gap = 0.24;

const samples = 24;
const soft = 28;

const place = `
  uniform mat4 pieces[13];
  uniform int first;
  uniform vec2 size;
  vec4 at(vec2 p, float z, float w) {
    vec2 c = p / size * 2. - 1.;
    return vec4(c.x * w, -c.y * w, z * w, w);
  }`;

const solid = [
  `#version 300 es
  layout(location = 0) in vec3 p;
  layout(location = 1) in vec3 n;
  ${place}
  uniform vec3 eye;
  out vec3 P;
  out vec3 N;
  out vec3 Q;
  flat out int id;
  void main() {
    id = first + gl_InstanceID;
    mat4 m = pieces[id];
    P = (m * vec4(p, 1)).xyz;
    N = mat3(m) * n;
    Q = p;
    float w = (eye.z - P.z) / eye.z;
    gl_Position = at(eye.xy + (P.xy - eye.xy) / w, -P.z / 4000., w);
  }`,
  `#version 300 es
  precision highp float;
  in vec3 P;
  in vec3 N;
  in vec3 Q;
  flat in int id;
  uniform vec3 eye, sun, color, sky, glow;
  uniform float unit;
  out vec4 o;
  float hash(float x) { return fract(sin(x * 91.7) * 4375.5); }
  float noise(float x) {
    float i = floor(x), f = fract(x);
    return mix(hash(i), hash(i + 1.), f * f * (3. - 2. * f));
  }
  void main() {
    vec3 n = normalize(N);
    vec3 v = normalize(eye - P);
    bool ring = id > 8;
    float across = ring ? (length(Q.xy) - .85) / .15 : Q.y;
    float along = ring ? atan(Q.y, Q.x) * 2. : Q.x * 5.;
    // Brushed along its length, and a little worn on the edges.
    float brush = noise(across * 11. + float(id) * 17.) - .5;
    float patina = noise(along + float(id) * 5.) - .5;
    n = normalize(n + vec3(0, brush * .09 - .3 * smoothstep(.6, 1., abs(across)), 0));
    vec3 r = reflect(-v, n);
    // The street that the metal reflects: light and dark bands.
    float street = smoothstep(-.7, .7, sin(r.y * 9. - r.x * 5. + patina * 1.4 + 1.2));
    vec3 room = mix(vec3(.16, .14, .13), sky + color * .25, street * .75 + .25 * smoothstep(-.6, .6, -r.y));
    float d = max(dot(n, sun), 0.);
    float s = pow(max(dot(n, normalize(sun + v)), 0.), 24.);
    vec3 base = id == 9 ? vec3(.86, .4, .19) : vec3(.68, .67, .65);
    base *= 1. + brush * .1 + patina * .12;
    vec3 c = base * (sky * .4 + color * d * .8) + mix(base, vec3(.7), .35) * room * .62 + color * s * .2;
    // What comes back from the wall, on the sides.
    c += base * glow * (1. - max(n.z, 0.)) * exp(-max(P.z, 0.) / unit * 2.);
    o = vec4(1. - exp(-1.55 * c), 1);
  }`,
];

const shadow = [
  `#version 300 es
  layout(location = 0) in vec3 p;
  ${place}
  uniform vec3 slope;
  uniform float part, fade;
  out float dark;
  void main() {
    vec3 P = (pieces[first + gl_InstanceID] * vec4(p, 1)).xyz;
    dark = part / (1. + fade * P.z * P.z);
    gl_Position = at(P.xy + slope.xy * max(P.z, 0.), slope.z, 1.);
  }`,
  `#version 300 es
  precision mediump float;
  in float dark;
  out vec4 o;
  void main() { o = vec4(dark); }`,
];

const wall = [
  `#version 300 es
  out vec2 uv;
  void main() {
    uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.;
    gl_Position = vec4(uv * 2. - 1., 1, 1);
  }`,
  `#version 300 es
  precision highp float;
  in vec2 uv;
  uniform sampler2D map, concrete;
  uniform vec2 size, shadow;
  uniform vec3 glow;
  uniform float top;
  out vec4 o;
  // The lights behind the pieces, smooth also when they are few pixels.
  float halo(int level) {
    vec2 size = vec2(textureSize(map, level));
    vec2 p = uv * size - .5, i = floor(p), f = p - i, g = 1. - f;
    vec2 a = g * g * g / 6., b = (4. - 6. * f * f + 3. * f * f * f) / 6.;
    vec2 d = f * f * f / 6., c = 1. - a - b - d;
    vec2 w = a + b;
    vec2 l = (i - .5 + b / w) / size, r = (i + 1.5 + d / (c + d)) / size;
    float z = float(level);
    return mix(
      mix(textureLod(map, r, z).b, textureLod(map, vec2(l.x, r.y), z).b, w.x),
      mix(textureLod(map, vec2(r.x, l.y), z).b, textureLod(map, l, z).b, w.x),
      w.y);
  }
  void main() {
    vec2 a = textureLod(map, uv, 0.).rg * shadow;
    float k = 1. - (1. - a.r) * (1. - a.g);
    o = vec4(vec3(.055, .04, .03) * k, k);
    if (glow.r > 0.) {
      vec2 tile = vec2(uv.x, 1. - uv.y) * size + vec2(0, top);
      float rough = texture(concrete, tile / vec2(textureSize(concrete, 0))).r * 2.;
      float h = halo(2) * .25 + halo(3) * .5 + halo(4) * .9 + halo(5) * .9 + halo(6) * .5;
      o.rgb += 1. - exp(-glow * h * rough);
    }
  }`,
];

/** A box and a ring, 2 units wide, as positions and normals. */
function shapes() {
  const box: number[] = [];
  const quad = (out: number[], points: number[][], normals: number[][]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) out.push(...points[i], ...normals[i]);
  };
  for (let axis = 0; axis < 3; axis++)
    for (const side of [-1, 1]) {
      const point = (a: number, b: number) => {
        const p = [0, 0, 0];
        p[axis] = side;
        p[(axis + 1) % 3] = a;
        p[(axis + 2) % 3] = b;
        return p;
      };
      const normal = [0, 0, 0];
      normal[axis] = side;
      quad(
        box,
        [point(-1, -1), point(1, -1), point(1, 1), point(-1, 1)],
        Array(4).fill(normal),
      );
    }
  const ring: number[] = [];
  const steps = 64;
  const inner = 1 - thick;
  for (let i = 0; i < steps; i++) {
    const [a, b] = [i, i + 1].map((j) => (j / steps) * Math.PI * 2);
    const at = (t: number, r: number, z: number) => [
      Math.cos(t) * r,
      Math.sin(t) * r,
      z,
    ];
    for (const [r, s] of [
      [1, 1],
      [inner, -1],
    ])
      quad(
        ring,
        [at(a, r, -1), at(b, r, -1), at(b, r, 1), at(a, r, 1)],
        [at(a, s, 0), at(b, s, 0), at(b, s, 0), at(a, s, 0)],
      );
    for (const z of [-1, 1])
      quad(
        ring,
        [at(a, inner, z), at(b, inner, z), at(b, 1, z), at(a, 1, z)],
        Array(4).fill([0, 0, z]),
      );
  }
  return [box, ring];
}

export function metal(canvas: HTMLCanvasElement, lengths: number[]) {
  const context = canvas.getContext('webgl2', {
    antialias: true,
    premultipliedAlpha: true,
  });
  if (!context) return;
  const gl = context;

  const program = ([vertex, fragment]: string[]) => {
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program) || 'The shaders failed');
    const cache = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!cache.has(name))
        cache.set(name, gl.getUniformLocation(program, name));
      return cache.get(name)!;
    };
    return { program, at };
  };
  const programs = {
    solid: program(solid),
    shadow: program(shadow),
    wall: program(wall),
  };

  const [box, ring] = shapes().map((points) => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12);
    }
    return { array, count: points.length / 6 };
  });
  const empty = gl.createVertexArray();

  const concrete = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, concrete);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([128, 128, 128, 255]),
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

  let map: WebGLTexture | null = null;
  const depth = gl.createRenderbuffer();
  const buffer = gl.createFramebuffer();
  let width = 0;
  let height = 0;

  /** The picture of the wall, so that the lights show its texture. */
  function paint(image: TexImageSource) {
    gl.bindTexture(gl.TEXTURE_2D, concrete);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  }

  function resize(w: number, h: number, ratio: number) {
    width = w;
    height = h;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    gl.deleteTexture(map);
    map = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texStorage2D(gl.TEXTURE_2D, 7, gl.RGBA8, w, h);
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      map,
      0,
    );
    gl.framebufferRenderbuffer(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.RENDERBUFFER,
      depth,
    );
  }

  const matrices = new Float32Array(16 * 13);

  const use = ({ program, at }: typeof programs.solid) => {
    gl.useProgram(program);
    gl.uniformMatrix4fv(at('pieces'), false, matrices);
    gl.uniform2f(at('size'), width, height);
    return at;
  };
  const all = (at: typeof programs.solid.at) => {
    gl.uniform1i(at('first'), 0);
    gl.bindVertexArray(box.array);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, box.count, lengths.length);
    gl.uniform1i(at('first'), lengths.length);
    gl.bindVertexArray(ring.array);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, ring.count, 4);
  };

  /**
   * The shadows, once for every point of the light. Each round is a little
   * closer, so that no round counts twice at the same spot. Red is the shadow
   * of the light, green the soft one of everything around, and blue is where
   * the lights behind the pieces are.
   */
  function cast(light: Light, unit: number) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const at = use(programs.shadow);
    gl.uniform1f(at('fade'), 0);
    const [x, y, z] = light.to;
    for (const [count, size, red, dx, dy] of [
      [samples, light.size, true, -x / z, -y / z],
      [soft, 1.5, false, 0, 0.25],
    ] as const) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.colorMask(red, !red, false, false);
      gl.uniform1f(at('part'), 1 / count);
      for (let i = 0; i < count; i++) {
        const r = Math.sqrt((i + 0.5) / count) * size;
        const t = i * 2.39996;
        gl.uniform3f(
          at('slope'),
          dx + Math.cos(t) * r,
          dy + Math.sin(t) * r,
          0.98 - (1.96 * i) / count,
        );
        all(at);
      }
    }
    if (light.glow[0]) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.colorMask(false, false, true, false);
      gl.uniform1f(at('part'), 1);
      gl.uniform1f(at('fade'), 0.8 / unit ** 2);
      gl.uniform3f(at('slope'), 0, 0, 0);
      all(at);
    }
    gl.colorMask(true, true, true, true);
    gl.bindTexture(gl.TEXTURE_2D, map);
    if (light.glow[0]) gl.generateMipmap(gl.TEXTURE_2D);
  }

  /** Only this part of the wall has shadows or light from the pieces. */
  function around(pieces: Piece[], unit: number) {
    const ratio = canvas.width / width;
    const reach = pieces.map(
      ({ z }, i) => ((lengths[i] ?? 2) / 2 + 5) * unit + z * 2,
    );
    const edges = (at: number[]) => [
      Math.floor(Math.min(...at.map((x, i) => x - reach[i])) * ratio),
      Math.ceil(Math.max(...at.map((x, i) => x + reach[i])) * ratio),
    ];
    const [left, right] = edges(pieces.map(({ x }) => x));
    const [top, bottom] = edges(pieces.map(({ y }) => y));
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(left, canvas.height - bottom, right - left, bottom - top);
  }

  /** The shadows stay as they were, unless something moved. */
  function draw({ pieces, unit, light, eye, top }: Scene, shadows = true) {
    pieces.forEach(({ x, y, z, angle, roll, flip }, i) => {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
      const [cf, sf] = [Math.cos(flip), Math.sin(flip)];
      const bar = i < lengths.length;
      const l = unit * (bar ? lengths[i] / 2 : 1);
      const t = unit * (bar ? thick / 2 : 1);
      const d = (unit * deep) / 2;
      // Turn on the wall, then around the length, then across it.
      matrices.set(
        [
          (c * cf - s * sr * sf) * l,
          (s * cf + c * sr * sf) * l,
          -cr * sf * l,
          0,
          -s * cr * t,
          c * cr * t,
          sr * t,
          0,
          (c * sf + s * sr * cf) * d,
          (s * sf - c * sr * cf) * d,
          cr * cf * d,
          0,
          x,
          y,
          z,
          1,
        ],
        i * 16,
      );
    });

    if (shadows) cast(light, unit);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    const on = use(programs.wall);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, concrete);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.uniform1i(on('concrete'), 1);
    gl.uniform2fv(on('shadow'), light.shadow);
    gl.uniform3fv(on('glow'), light.glow);
    gl.uniform1f(on('top'), top);
    gl.bindVertexArray(empty);
    around(pieces, unit);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);

    gl.enable(gl.DEPTH_TEST);
    const to = use(programs.solid);
    gl.uniform3fv(to('eye'), eye);
    gl.uniform3fv(to('sun'), light.to);
    gl.uniform3fv(to('color'), light.color);
    gl.uniform3fv(to('sky'), light.sky);
    gl.uniform3fv(to('glow'), light.glow);
    gl.uniform1f(to('unit'), unit);
    all(to);
  }

  return { paint, resize, draw };
}
