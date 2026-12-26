import { type DrawingName, type Ink, type Layer, type Stroke, drawings } from "@shared/drawings";
import { useEffect, useState } from "react";
import { type GestureResponderEvent, Pressable } from "react-native";
import Animated, { type SharedValue, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Path, type PathProps } from "react-native-svg";

import { useColors } from "@/lib/theme";
import { glide } from "./motion";

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** Longer than any pen stroke in the drawings, so a dash this size covers all of them. */
const LENGTH = 160;

const Pen = ({ delay, ...props }: PathProps & { delay: number }) => {
  const left = useSharedValue(LENGTH);
  useEffect(() => {
    left.value = withDelay(delay, withTiming(0, glide(700)));
  }, [left, delay]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: left.value }));
  return <AnimatedPath {...props} strokeDasharray={[LENGTH, LENGTH]} animatedProps={animatedProps} />;
};

const LayerView = ({ depth, x, y, children }: { depth: number; x: SharedValue<number>; y: SharedValue<number>; children: React.ReactNode }) => {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * depth }, { translateY: y.value * depth }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }, style]}>
      <Svg viewBox="0 0 240 180" width="100%" height="100%" fill="none">
        {children}
      </Svg>
    </Animated.View>
  );
};

/** A line drawing that leans towards a finger on it. Tapping it draws its pen marks again. */
export const Drawing = ({ name, width = 200, delay = 250 }: { name: DrawingName; width?: number; delay?: number }) => {
  const colors = useColors();
  const calm = useReducedMotion();
  const [round, setRound] = useState(0);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const height = width * 0.75;
  const layers: Layer[] = drawings[name];
  const inks: Record<Ink, string> = { text: colors.text, accent: colors.accent, present: colors.present, late: colors.late, absent: colors.absent };
  const fills: Record<NonNullable<Stroke["fill"]>, string> = { soft: colors.accentSoft, paper: colors.card, accent: colors.accentFill };

  const lean = ({ nativeEvent }: GestureResponderEvent) => {
    if (calm) return;
    const limit = (value: number) => Math.max(-1, Math.min(1, value));
    x.value = withTiming(limit((nativeEvent.locationX / width) * 2 - 1), glide(200));
    y.value = withTiming(limit((nativeEvent.locationY / height) * 2 - 1), glide(200));
  };
  const rest = () => {
    x.value = withTiming(0, glide(500));
    y.value = withTiming(0, glide(500));
  };

  let penStrokes = 0;
  return (
    <Pressable
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onPress={() => setRound(round + 1)}
      onTouchStart={lean}
      onTouchMove={lean}
      onTouchEnd={rest}
      onTouchCancel={rest}
      style={{ width, height }}
    >
      {layers.map(({ depth, strokes }, layer) => (
        <LayerView key={layer} depth={(depth * width) / 240} x={x} y={y}>
          {strokes.map(({ d, ink = "text", fill, width: strokeWidth = 2, pen }, index) => {
            const look = { d, stroke: inks[ink], strokeWidth, fill: fill ? fills[fill] : "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
            return pen ? <Pen key={`${index} ${round}`} {...look} delay={(round ? 0 : delay) + penStrokes++ * 70} /> : <Path key={index} {...look} />;
          })}
        </LayerView>
      ))}
    </Pressable>
  );
};
