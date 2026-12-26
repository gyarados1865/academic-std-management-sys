import { type ReactNode, useEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, type StyleProp, View, type ViewStyle } from "react-native";
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from "react-native-reanimated";

import { useColors } from "@/lib/theme";

export const easeOut = Easing.bezier(0.22, 1, 0.36, 1);
/** One way of moving for the whole app. It does nothing on phones set to reduce motion. */
export const glide = (duration = 240) => ({ duration, easing: easeOut, reduceMotion: ReduceMotion.System });

/** Where each choice lies, and a style that slides from the last chosen one to the next. */
export const useGlide = <T extends string>(value: T) => {
  const [spots, setSpots] = useState<Partial<Record<T, { x: number; width: number }>>>({});
  const spot = spots[value];
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const [placed, setPlaced] = useState(false);
  useEffect(() => {
    if (!spot) return;
    x.value = placed ? withTiming(spot.x, glide()) : spot.x;
    width.value = placed ? withTiming(spot.width, glide()) : spot.width;
    if (!placed) setPlaced(true);
  }, [spot, placed, x, width]);
  const highlight = useAnimatedStyle(() => ({ width: width.value, transform: [{ translateX: x.value }] }));
  const measure = (key: T) => ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    setSpots((all) => (all[key]?.x === layout.x && all[key].width === layout.width ? all : { ...all, [key]: { x: layout.x, width: layout.width } }));
  return { highlight, measure };
};

const WAY = 700;

/** A number that counts from what it was to what it is. */
export const useCount = (value: number, decimals = 0) => {
  const calm = useReducedMotion();
  const [shown, setShown] = useState(calm ? value : 0);
  const from = useRef(shown);
  useEffect(() => {
    const start = from.current;
    const set = (next: number) => {
      from.current = next;
      setShown(next);
    };
    if (calm || start === value) return set(value);
    const factor = 10 ** decimals;
    const began = Date.now();
    let frame = requestAnimationFrame(function step() {
      const part = Math.min(1, (Date.now() - began) / WAY);
      set(part === 1 ? value : Math.round((start + (value - start) * (1 - (1 - part) ** 4)) * factor) / factor);
      if (part < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value, decimals, calm]);
  return shown;
};

/** Follows a percentage, starting from nothing the first time. */
const useShare = (value: number, delay: number) => {
  const share = useSharedValue(0);
  useEffect(() => {
    share.value = withDelay(delay, withTiming(value, glide(600)), ReduceMotion.System);
  }, [share, value, delay]);
  return share;
};

/** Grows from the left to its share of the row. */
export const GrowAcross = ({ value, delay = 0, style, children }: { value: number; delay?: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) => {
  const share = useShare(value, delay);
  const width = useAnimatedStyle(() => ({ width: `${share.value}%` }));
  return <Animated.View style={[style, width]}>{children}</Animated.View>;
};

/** Grows upwards to its share of the height. */
export const GrowUp = ({ value, delay = 0, style, children }: { value: number; delay?: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) => {
  const share = useShare(value, delay);
  const height = useAnimatedStyle(() => ({ height: `${share.value}%` }));
  return <Animated.View style={[style, height]}>{children}</Animated.View>;
};

/** A thin bar for a percentage, with a notch where the minimum is. */
export const Meter = ({ value, color, minimum, delay, style }: { value: number; color: string; minimum?: number; delay?: number; style?: StyleProp<ViewStyle> }) => {
  const colors = useColors();
  return (
    <View style={[{ height: 6, borderRadius: 3, backgroundColor: colors.bar }, style]}>
      <GrowAcross value={Math.min(100, value)} delay={delay} style={{ height: 6, borderRadius: 3, backgroundColor: color }} />
      {minimum !== undefined && (
        <View style={{ position: "absolute", top: -4, bottom: -4, left: `${minimum}%`, width: 6, marginLeft: -3, borderRadius: 3, borderWidth: 2, borderColor: colors.card, backgroundColor: colors.text }} />
      )}
    </View>
  );
};
