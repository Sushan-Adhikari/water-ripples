// Draws the water with WebGL 2. The heights go to the graphics card once per picture, and a shader works out the light.
const VERTEX = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p * vec2(.5, -.5) + .5; gl_Position = vec4(p, 0, 1); }`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 color;
uniform sampler2D heights, walls; uniform vec2 grid;

float one(ivec2 c) { return texelFetch(heights, clamp(c, ivec2(0), ivec2(grid) - 1), 0).r; }
// smooth height between cells (a quadratic B-spline), so that no grid shows
float height(vec2 g) {
  g -= .5; ivec2 c = ivec2(floor(g + .5)); vec2 f = g - vec2(c);
  vec3 wx = vec3(.5 * (.5 - f.x) * (.5 - f.x), .75 - f.x * f.x, .5 * (.5 + f.x) * (.5 + f.x));
  vec3 wy = vec3(.5 * (.5 - f.y) * (.5 - f.y), .75 - f.y * f.y, .5 * (.5 + f.y) * (.5 + f.y));
  float sum = 0.;
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) sum += wx[i] * wy[j] * one(c + ivec2(i - 1, j - 1));
  return sum;
}
float bank(vec2 g) { return texture(walls, g / grid).g; }
float solid(vec2 g) { return texture(walls, g / grid).r; }
float noise(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }

// the tiled floor of the tank
vec3 floorColor(vec2 g) {
  vec2 t = g / 15., cell = floor(t), f = abs(fract(t) - .5);
  float joint = smoothstep(.455, .485, max(f.x, f.y));
  vec3 tile = mix(vec3(.17, .70, .76), vec3(.24, .78, .82), noise(cell));
  return mix(tile, vec3(.60, .90, .91), joint);
}
void main() {
  vec2 g = uv * grid; const float e = 1.;
  float h = height(g), l = height(g - vec2(e, 0)), r = height(g + vec2(e, 0)), u = height(g - vec2(0, e)), d = height(g + vec2(0, e));
  vec2 slope = vec2(r - l, d - u) / (2. * e);
  // the surface bends the view of the floor, and its curves gather or spread the light on it
  vec2 seen = g + slope * 26.;
  float a = 2.5, curve = height(seen - vec2(a, 0)) + height(seen + vec2(a, 0)) + height(seen - vec2(0, a)) + height(seen + vec2(0, a)) - 4. * height(seen);
  float light = clamp(1. - curve * 1.5, .45, 2.1);
  vec3 floorTile = floorColor(seen), sand = vec3(.93, .86, .66) - .05 * noise(floor(seen * 2.));
  vec3 c = mix(floorTile, sand, smoothstep(.1, .5, bank(seen)) * .72) * light;
  c = mix(c, vec3(.03, .42, .52), clamp(.16 - h * .22, 0., .45));
  vec3 n = normalize(vec3(-slope * 3.2, 1.));
  c += vec3(1., .98, .9) * pow(max(dot(n, normalize(vec3(-.45, -.6, .75))), 0.), 60.) * .55 * smoothstep(.004, .05, length(slope));
  // walls stand a little above the water and throw a shadow
  float wall = smoothstep(.4, .6, solid(g)), shade = smoothstep(.3, .7, solid(g - vec2(2.2, 3.)));
  c *= 1. - .38 * shade * (1. - wall);
  vec3 stone = vec3(.97, .95, .89) - .10 * smoothstep(.55, .9, 1. - solid(g + vec2(1.4, 1.8))) + .02 * noise(floor(g * 2.));
  color = vec4(mix(c, stone, wall), 1);
}`;

export function drawer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(kind);
    gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  const textures = ['heights', 'walls'].map((name, unit) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    const smooth = name === 'walls' ? gl.LINEAR : gl.NEAREST;
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, smooth], [gl.TEXTURE_MAG_FILTER, smooth], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
    return t;
  });
  const grid = gl.getUniformLocation(program, 'grid');
  return water => {
    const { width, height, row } = water;
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(grid, width, height);
    // skip the frame of extra cells around the grid
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, row); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 1); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 1);
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, width, height, 0, gl.RED, gl.FLOAT, water.now);
    if (water.changed !== false) {
      const bytes = new Uint8Array(water.open.length * 2); // two numbers for each cell: wall, and how shallow it is
      water.open.forEach((x, i) => { bytes[2 * i] = x ? 0 : 255; bytes[2 * i + 1] = 255 * (1 - water.depth[i]); });
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, width, height, 0, gl.RG, gl.UNSIGNED_BYTE, bytes);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      water.changed = false;
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
