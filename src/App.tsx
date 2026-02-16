import { useRef, useEffect } from "react";
import {
  Scene,
  OrthographicCamera,
  PlaneGeometry,
  ShaderMaterial,
  Mesh,
  WebGLRenderer,
  Vector2,
  Color,
  Clock,
  SRGBColorSpace,
} from "three";

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}
`;

const FRAG = `
#define MAX_COLORS 8
uniform vec2 uCanvas;
uniform float uTime;
uniform float uSpeed;
uniform vec2 uRot;
uniform int uColorCount;
uniform vec3 uColors[MAX_COLORS];
uniform int uTransparent;
uniform float uScale;
uniform float uFrequency;
uniform float uWarpStrength;
uniform float uNoise;
varying vec2 vUv;

void main() {
  float t = uTime * uSpeed;
  vec2 p = vUv * 2.0 - 1.0;
  vec2 rp = vec2(p.x * uRot.x - p.y * uRot.y, p.x * uRot.y + p.y * uRot.x);
  vec2 q = vec2(rp.x * (uCanvas.x / uCanvas.y), rp.y);
  q /= max(uScale, 0.0001);
  q /= 0.5 + 0.2 * dot(q, q);
  q += 0.2 * cos(t) - 7.56;

  vec3 col = vec3(0.0);
  float a = 1.0;

  if (uColorCount > 0) {
    vec2 s = q;
    vec3 sumCol = vec3(0.0);
    float cover = 0.0;
    for (int i = 0; i < MAX_COLORS; ++i) {
      if (i >= uColorCount) break;
      s -= 0.01;
      vec2 r = sin(1.5 * (s.yx * uFrequency) + 2.0 * cos(s * uFrequency));
      float m0 = length(r + sin(5.0 * r.y * uFrequency - 3.0 * t + float(i)) / 4.0);
      float kBelow = clamp(uWarpStrength, 0.0, 1.0);
      float kMix = pow(kBelow, 0.3);
      float gain = 1.0 + max(uWarpStrength - 1.0, 0.0);
      vec2 disp = (r - s) * kBelow;
      vec2 warped = s + disp * gain;
      float m1 = length(warped + sin(5.0 * warped.y * uFrequency - 3.0 * t + float(i)) / 4.0);
      float m = mix(m0, m1, kMix);
      float w = 1.0 - exp(-6.0 / exp(6.0 * m));
      sumCol += uColors[i] * w;
      cover = max(cover, w);
    }
    col = clamp(sumCol, 0.0, 1.0);
    a = uTransparent > 0 ? cover : 1.0;
  } else {
    vec2 s = q;
    for (int k = 0; k < 3; ++k) {
      s -= 0.01;
      vec2 r = sin(1.5 * (s.yx * uFrequency) + 2.0 * cos(s * uFrequency));
      float m0 = length(r + sin(5.0 * r.y * uFrequency - 3.0 * t + float(k)) / 4.0);
      float kBelow = clamp(uWarpStrength, 0.0, 1.0);
      float kMix = pow(kBelow, 0.3);
      float gain = 1.0 + max(uWarpStrength - 1.0, 0.0);
      vec2 disp = (r - s) * kBelow;
      vec2 warped = s + disp * gain;
      float m1 = length(warped + sin(5.0 * warped.y * uFrequency - 3.0 * t + float(k)) / 4.0);
      float m = mix(m0, m1, kMix);
      col[k] = 1.0 - exp(-6.0 / exp(6.0 * m));
    }
    a = uTransparent > 0 ? max(max(col.r, col.g), col.b) : 1.0;
  }

  if (uNoise > 0.0001) {
    float n = fract(sin(dot(gl_FragCoord.xy + vec2(uTime), vec2(12.9898, 78.233))) * 43758.5453123);
    col += (n - 0.5) * uNoise;
    col = clamp(col, 0.0, 1.0);
  }

  vec3 rgb = (uTransparent > 0) ? col * a : col;
  gl_FragColor = vec4(rgb, a);
}
`;

function hexToVec3(hex: string): [number, number, number] {
  const c = hex.replace("#", "");
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;
  return [r, g, b];
}

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    console.log("[MeshGradient] Mounting, container size:", el.clientWidth, "x", el.clientHeight);

    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geometry = new PlaneGeometry(2, 2);

    const colorValues = ["#9B5DE5", "#8A5CFF", "#C985FF", "#E1B2FF", "#e967ff"].map((h) => {
      const [r, g, b] = hexToVec3(h);
      return new Color(r, g, b);
    });
    const padded = Array.from({ length: 8 }, (_, i) =>
      i < colorValues.length ? colorValues[i] : new Color(0, 0, 0)
    );

    const material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uCanvas: { value: new Vector2(el.clientWidth || 1, el.clientHeight || 1) },
        uTime: { value: 0 },
        uSpeed: { value: 0.35 },
        uRot: { value: new Vector2(Math.cos(Math.PI / 4), Math.sin(Math.PI / 4)) },
        uColorCount: { value: 5 },
        uColors: { value: padded },
        uTransparent: { value: 1 },
        uScale: { value: 0.9 },
        uFrequency: { value: 2.0 },
        uWarpStrength: { value: 1.2 },
        uNoise: { value: 0.09 },
      },
      premultipliedAlpha: true,
      transparent: true,
    });

    const mesh = new Mesh(geometry, material);
    scene.add(mesh);

    const renderer = new WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
      alpha: true,
    });

    renderer.outputColorSpace = SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    const w = el.clientWidth || window.innerWidth;
    const h = el.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    material.uniforms.uCanvas.value.set(w, h);

    renderer.domElement.style.position = "absolute";
    renderer.domElement.style.top = "0";
    renderer.domElement.style.left = "0";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    el.appendChild(renderer.domElement);

    console.log("[MeshGradient] Renderer created, canvas size:", w, "x", h);
    console.log("[MeshGradient] GL context:", renderer.getContext() ? "OK" : "FAILED");

    renderer.render(scene, camera);
    console.log("[MeshGradient] First render done");

    const clock = new Clock();
    let raf: number;

    const animate = () => {
      clock.getDelta();
      material.uniforms.uTime.value = clock.elapsedTime;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };

    raf = requestAnimationFrame(animate);

    const onResize = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      material.uniforms.uCanvas.value.set(w, h);
    };

    const ro = new ResizeObserver(onResize);
    ro.observe(el);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        background: "#0f0c16",
      }}
    >
      {/* Three.js gradient fills this div */}
      <div
        ref={containerRef}
        style={{
          position: "absolute",
          inset: 0,
          filter: "blur(4px)",
        }}
      />

      {/* Noise grain overlay */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 1,
          opacity: 0.16,
          mixBlendMode: "overlay",
          pointerEvents: "none",
          backgroundImage:
            'url("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGQAAABkCAYAAABw4pVUAAAABHNCSVQICAgIfAhkiAAAAQFJREFUeJzt1zEKgkAQRdH6/2t1iw0C+Uo8LBzME2r5RMV5x1zHz1zijB2ZsAAAAAAAAAAD4bBeL8S98r4wENG07F8uGdqyE3sJjd9v5gJfQ1HG/N4aOacZx4XzUvZoxnYlV6LF9lxl2J7NbBZcP0qPjFl0WV+2JU5X5v0dq7srNormL6K0q3ebOHOm3u5n2fbiWbrnA11/i/g1NVeb2BWKkZ5tmVSRijNMlWkIozTJWpCKM0yVaQijNMlaglLwAqOASj7yHQCLgAAAABJRU5ErkJggg==")',
          backgroundRepeat: "repeat",
        }}
      />

      {/* Content on top */}
      <main
        style={{
          position: "relative",
          zIndex: 2,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
          color: "#e0d9f6",
          fontFamily: "system-ui, -apple-system, sans-serif",
          textAlign: "center",
          padding: "2rem",
        }}
      >
        <h1 style={{ fontSize: "clamp(2rem, 5vw, 4rem)", fontWeight: 700, marginBottom: "1rem" }}>
          yoinkage
        </h1>
        <p style={{ fontSize: "clamp(0.9rem, 2vw, 1.25rem)", color: "#8b84a6", maxWidth: 480, lineHeight: 1.6 }}>
          Three.js mesh gradient background, yoinked from{" "}
          <a
            href="https://eva.pink"
            target="_blank"
            rel="noopener noreferrer"
            style={{ color: "#d8b4fe", textDecoration: "none" }}
          >
            eva.pink
          </a>
        </p>
      </main>
    </div>
  );
}
