import { statusLabel } from "@shared/format";
import { STATUSES, strokes } from "@shared/marks";
import type { AttendanceStatus } from "@shared/types";
import { useEffect } from "react";
import { View } from "react-native";
import Animated, { Easing, ReduceMotion, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { useColors } from "@/lib/theme";
import { Text } from "./text";

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** A little longer than the longest stroke, so a dash this size covers any of them. */
const LENGTH = 26;

const useInk = (status: AttendanceStatus) => {
  const colors = useColors();
  return { PRESENT: colors.present, ABSENT: colors.absent, LATE: colors.late }[status];
};

const DrawnPath = ({ d, color, delay }: { d: string; color: string; delay: number }) => {
  const left = useSharedValue(LENGTH);
  useEffect(() => {
    left.value = withDelay(delay, withTiming(0, { duration: 220, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }));
  }, [left, delay]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: left.value }));
  return <AnimatedPath d={d} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[LENGTH, LENGTH]} animatedProps={animatedProps} />;
};

/** Strokes that appear one after another, as if written now. */
export const Pen = ({ strokes: lines, color, size, delay = 0 }: { strokes: string[]; color: string; size: number; delay?: number }) => (
  <Svg viewBox="0 0 22 22" width={size} height={size} fill="none">
    {lines.map((d, index) => (
      <DrawnPath key={d} d={d} color={color} delay={delay + index * 120} />
    ))}
  </Svg>
);

/** One pen mark: a tick, a cross, or an L. With `drawn` it appears stroke by stroke. */
export const Mark = ({ status, drawn, size = 22, delay }: { status: AttendanceStatus; drawn?: boolean; size?: number; delay?: number }) => {
  const color = useInk(status);
  if (drawn) return <Pen strokes={strokes[status]} color={color} size={size} delay={delay} />;
  return (
    <Svg viewBox="0 0 22 22" width={size} height={size} fill="none">
      {strokes[status].map((d) => (
        <Path key={d} d={d} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </Svg>
  );
};

export const MarkKey = () => (
  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
    {STATUSES.map((status) => (
      <View key={status} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
        <Mark status={status} size={16} />
        <Text size="sm" tone="text2">
          {statusLabel[status]}
        </Text>
      </View>
    ))}
  </View>
);
