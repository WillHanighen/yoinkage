# yoinkage

Three.js mesh gradient background extracted from [eva.pink](https://eva.pink/).

## What is this?

A React component that renders an animated, interactive mesh gradient background using Three.js and custom GLSL shaders. The effect is a swirling, organic color field that responds to mouse movement.

## Tech stack

- **Three.js** — `WebGLRenderer` + `ShaderMaterial` on an orthographic full-screen quad
- **Custom GLSL fragment shader** — procedural warp-based color blending with configurable colors, frequency, warp strength, and noise
- **Mouse interactivity** — pointer position drives parallax shift and gradient deformation
- **Noise grain overlay** — a tiled PNG at low opacity with `mix-blend-mode: overlay` for film-grain texture

## How to run

```bash
bun install
bun run dev
```

Then open [http://localhost:5173](http://localhost:5173).

## Usage

```tsx
import { MeshGradient } from "./src";

<MeshGradient
  colors={["#9B5DE5", "#8A5CFF", "#C985FF", "#E1B2FF", "#e967ff"]}
  rotation={45}
  speed={0.35}
  scale={0.9}
  frequency={2}
  warpStrength={1.2}
  mouseInfluence={0.8}
  parallax={0.6}
  noise={0.09}
  transparent
/>
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `colors` | `string[]` | `[]` | Up to 8 hex color strings |
| `rotation` | `number` | `45` | Rotation angle in degrees |
| `speed` | `number` | `0.2` | Animation speed multiplier |
| `scale` | `number` | `1` | Pattern scale |
| `frequency` | `number` | `1` | Warp pattern frequency |
| `warpStrength` | `number` | `1` | Distortion strength |
| `mouseInfluence` | `number` | `1` | Mouse effect strength |
| `parallax` | `number` | `0.5` | Parallax shift amount |
| `noise` | `number` | `0.1` | Grain noise amount |
| `transparent` | `boolean` | `true` | Transparent where no color |
| `autoRotate` | `number` | `0` | Auto-rotation deg/sec |
| `className` | `string` | — | CSS class for container |
| `style` | `CSSProperties` | — | Inline styles for container |

## How it works

1. A full-screen `<div>` with `position: fixed; z-index: -1; filter: blur(4px)` holds the background
2. Inside, a Three.js `WebGLRenderer` renders a custom fragment shader on a `PlaneGeometry(2,2)` with an `OrthographicCamera`
3. The fragment shader creates organic, swirling color blobs using sinusoidal warp functions with configurable frequency and distortion
4. Mouse position is tracked and smoothly interpolated (lerp) to drive parallax and attraction effects in the shader
5. A noise grain overlay `<div>` with a tiled base64 PNG at 16% opacity and `mix-blend-mode: overlay` adds film-grain texture on top

## eva.pink's exact configuration

```tsx
colors={["#9B5DE5", "#8A5CFF", "#C985FF", "#E1B2FF", "#e967ff"]}
rotation={45}
speed={0.35}
scale={0.9}
frequency={2}
warpStrength={1.2}
mouseInfluence={0.8}
parallax={0.6}
noise={0.09}
transparent={true}
// + blur(4px) on the container
// + noise grain overlay at 16% opacity
```
