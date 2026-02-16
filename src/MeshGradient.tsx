import { useRef, useEffect, type CSSProperties } from "react";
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
import vertexShader from "./shaders/vertex.glsl?raw";
import fragmentShader from "./shaders/fragment.glsl?raw";

export interface MeshGradientProps {
  /** CSS class name for the container div */
  className?: string;
  /** Inline styles for the container div */
  style?: CSSProperties;
  /** Rotation angle in degrees (default: 45) */
  rotation?: number;
  /** Animation speed multiplier (default: 0.2) */
  speed?: number;
  /** Array of hex color strings, up to 8 (default: []) */
  colors?: string[];
  /** Whether the background is transparent where no color (default: true) */
  transparent?: boolean;
  /** Auto-rotation speed in degrees per second (default: 0) */
  autoRotate?: number;
  /** Scale of the gradient pattern (default: 1) */
  scale?: number;
  /** Frequency of the warp pattern (default: 1) */
  frequency?: number;
  /** Strength of the warp distortion (default: 1) */
  warpStrength?: number;
  /** How much the mouse influences the gradient (default: 1) */
  mouseInfluence?: number;
  /** Parallax amount from mouse movement (default: 0.5) */
  parallax?: number;
  /** Amount of noise grain added (default: 0.1) */
  noise?: number;
}

function hexToColor(hex: string): Color {
  const cleaned = hex.replace("#", "").trim();
  let r: number, g: number, b: number;
  if (cleaned.length === 3) {
    r = parseInt(cleaned[0] + cleaned[0], 16);
    g = parseInt(cleaned[1] + cleaned[1], 16);
    b = parseInt(cleaned[2] + cleaned[2], 16);
  } else {
    r = parseInt(cleaned.slice(0, 2), 16);
    g = parseInt(cleaned.slice(2, 4), 16);
    b = parseInt(cleaned.slice(4, 6), 16);
  }
  return new Color(r / 255, g / 255, b / 255);
}

export function MeshGradient({
  className,
  style,
  rotation = 45,
  speed = 0.2,
  colors = [],
  transparent = true,
  autoRotate = 0,
  scale = 1,
  frequency = 1,
  warpStrength = 1,
  mouseInfluence = 1,
  parallax = 0.5,
  noise = 0.1,
}: MeshGradientProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<WebGLRenderer | null>(null);
  const rafRef = useRef<number | null>(null);
  const materialRef = useRef<ShaderMaterial | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const rotationRef = useRef(rotation);
  const autoRotateRef = useRef(autoRotate);
  const smoothPointer = useRef(new Vector2(0, 0));
  const targetPointer = useRef(new Vector2(0, 0));
  const lerpSpeed = useRef(8);

  // Setup Three.js scene
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new Scene();
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geometry = new PlaneGeometry(2, 2);

    const colorUniforms = Array.from({ length: 8 }, () => new Color(0, 0, 0));

    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uCanvas: { value: new Vector2(1, 1) },
        uTime: { value: 0 },
        uSpeed: { value: speed },
        uRot: { value: new Vector2(1, 0) },
        uColorCount: { value: 0 },
        uColors: { value: colorUniforms },
        uTransparent: { value: transparent ? 1 : 0 },
        uScale: { value: scale },
        uFrequency: { value: frequency },
        uWarpStrength: { value: warpStrength },
        uPointer: { value: new Vector2(0, 0) },
        uMouseInfluence: { value: mouseInfluence },
        uParallax: { value: parallax },
        uNoise: { value: noise },
      },
      premultipliedAlpha: true,
      transparent: true,
    });

    materialRef.current = material;

    const mesh = new Mesh(geometry, material);
    scene.add(mesh);

    const renderer = new WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
      alpha: true,
    });
    rendererRef.current = renderer;
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, transparent ? 0 : 1);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    el.appendChild(renderer.domElement);

    const clock = new Clock();

    const resize = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      material.uniforms.uCanvas.value.set(w, h);
    };

    resize();

    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(resize);
      ro.observe(el);
      observerRef.current = ro;
    } else {
      window.addEventListener("resize", resize);
    }

    const animate = () => {
      const delta = clock.getDelta();
      const elapsed = clock.elapsedTime;

      material.uniforms.uTime.value = elapsed;

      const angle =
        ((rotationRef.current % 360) + autoRotateRef.current * elapsed) *
        (Math.PI / 180);
      material.uniforms.uRot.value.set(Math.cos(angle), Math.sin(angle));

      const smooth = smoothPointer.current;
      const target = targetPointer.current;
      const t = Math.min(1, delta * lerpSpeed.current);
      smooth.lerp(target, t);
      material.uniforms.uPointer.value.copy(smooth);

      renderer.render(scene, camera);
      rafRef.current = requestAnimationFrame(animate);
    };

    rafRef.current = requestAnimationFrame(animate);

    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (observerRef.current) {
        observerRef.current.disconnect();
      } else {
        window.removeEventListener("resize", resize);
      }
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentElement === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, [frequency, mouseInfluence, noise, parallax, scale, speed, transparent, warpStrength]);

  // Update uniforms when props change
  useEffect(() => {
    const mat = materialRef.current;
    const renderer = rendererRef.current;
    if (!mat) return;

    rotationRef.current = rotation;
    autoRotateRef.current = autoRotate;
    mat.uniforms.uSpeed.value = speed;
    mat.uniforms.uScale.value = scale;
    mat.uniforms.uFrequency.value = frequency;
    mat.uniforms.uWarpStrength.value = warpStrength;
    mat.uniforms.uMouseInfluence.value = mouseInfluence;
    mat.uniforms.uParallax.value = parallax;
    mat.uniforms.uNoise.value = noise;

    const parsedColors = (colors || [])
      .filter(Boolean)
      .slice(0, 8)
      .map(hexToColor);

    for (let i = 0; i < 8; i++) {
      const target = mat.uniforms.uColors.value[i];
      if (i < parsedColors.length) {
        target.copy(parsedColors[i]);
      } else {
        target.set(0, 0, 0);
      }
    }

    mat.uniforms.uColorCount.value = parsedColors.length;
    mat.uniforms.uTransparent.value = transparent ? 1 : 0;
    if (renderer) {
      renderer.setClearColor(0x000000, transparent ? 0 : 1);
    }
  }, [rotation, autoRotate, speed, scale, frequency, warpStrength, mouseInfluence, parallax, noise, colors, transparent]);

  // Pointer tracking (listen on window so it works even with pointer-events:none parents)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onPointerMove = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / (rect.width || 1)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / (rect.height || 1)) * 2 - 1);
      targetPointer.current.set(nx, ny);
    };

    window.addEventListener("pointermove", onPointerMove);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        overflow: "hidden",
        ...style,
      }}
    />
  );
}

export default MeshGradient;
