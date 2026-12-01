import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import {
  cancelAnimation,
  Easing,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/**
 * Soft aurora light in the logo's colours (blues and cyan) over the app's own
 * background colour. Still by default (drawn once); with `animate` the light drifts slowly (one loop in
 * LOOP_MS), and stops for Reduce Motion or when `animate` turns off (UI-53).
 *
 * `fade` is how far down the screen the light reaches (0–1); below that it is the plain
 * background, so body text there keeps the theme's measured contrast. Strengths are tuned so
 * even the brightest spot keeps the theme's text colour at 4.5:1 or more.
 */
export const AURORA_SKSL = `
uniform float2 size;
uniform float3 base;
uniform float dark;
uniform float fade;
uniform float t;
uniform float motion;

float3 mixTo(float3 c, float3 k, float w) { return c + (k - c) * w; }
float blob(float2 uv, float2 c, float r) { float2 d = uv - c; return exp(-dot(d, d) / r); }

half4 main(float2 p) {
  float2 uv = p / max(size.x, 1.0);
  float y = p.y / max(size.y, 1.0);
  float reach = 1.0 - smoothstep(fade * 0.55, fade, y);
  // One loop per t 0→1, seamless (whole multiples of a); motion 0 keeps the still picture.
  float a = t * 6.2831853;
  float2 o1 = motion * float2(0.10 * sin(a), 0.05 * sin(2.0 * a));
  float2 o2 = motion * float2(-0.10 * sin(a + 1.3) + 0.10 * sin(1.3), 0.06 * (sin(a + 0.7) - sin(0.7)));
  float2 o3 = motion * float2(0.18 * sin(2.0 * a), 0.04 * sin(a));
  float b1 = blob(uv, float2(0.10, 0.05) + o1, 0.16) * reach;
  float b2 = blob(uv, float2(0.95, 0.22) + o2, 0.20) * reach;
  float b3 = blob(uv, float2(0.55, 0.02) + o3, 0.07) * reach;
  float3 c = base;
  if (dark > 0.5) {
    c = mixTo(c, float3(0.12, 0.40, 0.80), 0.30 * b1);
    c = mixTo(c, float3(0.16, 0.72, 0.85), 0.22 * b2);
    c = mixTo(c, float3(0.06, 0.30, 0.62), 0.24 * b3);
  } else {
    c = mixTo(c, float3(0.80, 0.88, 1.00), 0.34 * b1);
    c = mixTo(c, float3(0.80, 0.96, 0.98), 0.32 * b2);
    c = mixTo(c, float3(0.86, 0.91, 1.00), 0.24 * b3);
  }
  return half4(half3(c), 1.0);
}
`;

/**
 * The same light as curtains (UI-104): three ribbons that wave slowly, each with a bright edge and rays hanging down
 * from it that fade out, in blue, teal and violet, over the two soft glows. For a screen whose lit part holds no body
 * text (the new tab page's top); the plain light above stays for screens with text all over (setup).
 */
export const AURORA_CURTAINS_SKSL = `
uniform float2 size;
uniform float3 base;
uniform float dark;
uniform float fade;
uniform float t;
uniform float motion;

float3 mixTo(float3 c, float3 k, float w) { return c + (k - c) * w; }
float blob(float2 uv, float2 c, float r) { float2 d = uv - c; return exp(-dot(d, d) / r); }
float hash(float2 p) { return fract(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); }
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), f.x), mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), f.x), f.y);
}
// One curtain of light: a bright edge along a slowly waving line, and rays hanging down from it that fade out.
float curtain(float2 q, float y0, float amp, float freq, float phase, float len, float a) {
  float line = y0 + amp * sin(q.x * freq + phase + motion * a) + 0.4 * amp * sin(q.x * freq * 2.3 - phase * 1.7 - motion * 2.0 * a);
  float d = q.y - line;
  float edge = exp(-(d * d) / 0.0016);
  // The rays: fine vertical folds that drift along the curtain, strongest at the edge.
  float drift = motion * 0.8;
  float rays = 0.30 + 0.70 * noise(float2(q.x * 26.0 + phase * 5.0 + drift * cos(a), phase + drift * sin(a)));
  float wide = 0.55 + 0.45 * noise(float2(q.x * 4.0 - phase * 2.0 + drift * sin(a), 7.0 + drift * cos(a)));
  float fall = d > 0.0 ? exp(-d / len) * rays : 0.0;
  float rise = d <= 0.0 ? exp(-(d * d) / 0.0030) * 0.6 : 0.0;
  return clamp((0.75 * edge + fall + rise) * wide, 0.0, 1.0);
}

half4 main(float2 p) {
  float2 uv = p / max(size.x, 1.0);
  float y = p.y / max(size.y, 1.0);
  float reach = 1.0 - smoothstep(fade * 0.55, fade, y);
  // One loop per t 0→1, seamless (whole multiples of a); motion 0 keeps the still picture.
  float a = t * 6.2831853;
  // The lit part of the screen as 0→1 from its top, so the curtains sit the same on a phone and in a wide window.
  float2 q = float2(uv.x, y / max(fade, 0.01));
  float c1 = curtain(q, 0.24, 0.110, 4.2, 0.0, 0.30, a) * reach;
  float c2 = curtain(q, 0.44, 0.130, 2.9, 2.1, 0.34, -a) * reach;
  float c3 = curtain(q, 0.10, 0.060, 6.4, 4.0, 0.20, 2.0 * a) * reach;
  float2 o1 = motion * float2(0.10 * sin(a), 0.05 * sin(2.0 * a));
  float2 o2 = motion * float2(-0.10 * sin(a + 1.3) + 0.10 * sin(1.3), 0.06 * (sin(a + 0.7) - sin(0.7)));
  float b1 = blob(uv, float2(0.10, 0.05) + o1, 0.16) * reach;
  float b2 = blob(uv, float2(0.95, 0.22) + o2, 0.20) * reach;
  float3 c = base;
  if (dark > 0.5) {
    c = mixTo(c, float3(0.12, 0.40, 0.80), 0.18 * b1);
    c = mixTo(c, float3(0.16, 0.72, 0.85), 0.14 * b2);
    c = mixTo(c, float3(0.16, 0.48, 0.98), 0.34 * c1);
    c = mixTo(c, float3(0.10, 0.82, 0.80), 0.26 * c2);
    c = mixTo(c, float3(0.52, 0.38, 0.98), 0.24 * c3);
  } else {
    c = mixTo(c, float3(0.80, 0.88, 1.00), 0.22 * b1);
    c = mixTo(c, float3(0.80, 0.96, 0.98), 0.20 * b2);
    c = mixTo(c, float3(0.66, 0.80, 1.00), 0.46 * c1);
    c = mixTo(c, float3(0.62, 0.93, 0.92), 0.40 * c2);
    c = mixTo(c, float3(0.82, 0.76, 1.00), 0.36 * c3);
  }
  return half4(half3(c), 1.0);
}
`;

const SOURCE = Skia.RuntimeEffect.Make(AURORA_SKSL)!;
// Should the curtains ever fail to compile on some device, the plain light is drawn instead of nothing.
const CURTAINS = Skia.RuntimeEffect.Make(AURORA_CURTAINS_SKSL) ?? SOURCE;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

type Props = {
  /** The screen's own background colour (#rrggbb), which the light fades into. */
  base: string;
  dark: boolean;
  /** How far down the light reaches, as a share of the height (1 = everywhere). */
  fade?: number;
  /** The light drifts slowly (only while true, and never with Reduce Motion). */
  animate?: boolean;
  /** Drawn as curtains of light (UI-104) instead of the plain soft light. */
  curtains?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** One full drift of the light: slow enough to read as ambient, not as movement to follow. */
const LOOP_MS = 24000;

export function Aurora({ base, dark, fade = 1, animate = false, curtains = false, style }: Props) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const reduceMotion = useReducedMotion();
  const moving = animate && !reduceMotion;
  const t = useSharedValue(0);
  useEffect(() => {
    if (!moving) {
      cancelAnimation(t);
      return;
    }
    // Continue from where it stopped, so coming back to the page doesn't jump; the shader repeats every 1.
    const from = t.value % 1;
    t.value = from;
    t.value = withRepeat(withTiming(from + 1, { duration: LOOP_MS, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(t);
  }, [moving, t]);
  const width = size?.width ?? 1;
  // The light is laid out against the tallest the view has been at this width (UI-107): when the keyboard opens the
  // view gets shorter, and laid out against that the light jumped up. A new width (turning the phone, resizing the
  // window) starts over.
  const [tallest, setTallest] = useState<{ width: number; height: number } | null>(null);
  if (size && (!tallest || tallest.width !== size.width || size.height > tallest.height)) {
    setTallest({ width: size.width, height: size.height });
  }
  const height = tallest && size && tallest.width === size.width ? tallest.height : (size?.height ?? 1);
  const baseRgb = rgb(base);
  const uniforms = useDerivedValue(() => ({
    size: [width, height],
    base: baseRgb,
    dark: dark ? 1 : 0,
    fade,
    t: t.value,
    motion: animate ? 1 : 0,
  }));
  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: base }, style]}
      pointerEvents="none"
      onLayout={(e) => setSize(e.nativeEvent.layout)}
    >
      {size && (
        <Canvas style={StyleSheet.absoluteFill}>
          <Fill>
            <Shader source={curtains ? CURTAINS : SOURCE} uniforms={uniforms} />
          </Fill>
        </Canvas>
      )}
    </View>
  );
}
