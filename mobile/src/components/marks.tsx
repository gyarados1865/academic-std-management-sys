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

/** One pen mark: a tick, a cross, or an L. With `drawn` it appears stroke by stroke. */
export const Mark = ({ status, drawn, size = 22 }: { status: AttendanceStatus; drawn?: boolean; size?: number }) => {
  const color = useInk(status);
  return (
    <Svg viewBox="0 0 22 22" width={size} height={size} fill="none">
      {strokes[status].map((d, index) =>
        drawn ? <DrawnPath key={d} d={d} color={color} delay={index * 120} /> : <Path key={d} d={d} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      )}
    </Svg>
  );
};

/** The last twelve classes at a glance, oldest first. */
export const Strip = ({ recent }: { recent: AttendanceStatus[] }) => {
  const colors = useColors();
  const count = (status: AttendanceStatus) => recent.filter((entry) => entry === status).length;
  const inks = { PRESENT: colors.present, ABSENT: colors.absent, LATE: colors.late };
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Last ${recent.length} classes: ${count("PRESENT")} present, ${count("LATE")} late, ${count("ABSENT")} absent`}
      style={{ height: 16, flexDirection: "row", alignItems: "flex-end", gap: 3 }}
    >
      {[...recent].reverse().map((status, index) => (
        <View key={index} style={{ width: 4, height: status === "LATE" ? 10 : 16, borderRadius: 1.5, backgroundColor: inks[status] }} />
      ))}
    </View>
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

export const Brand = ({ size = 24 }: { size?: number }) => {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel="Academic" style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <Svg viewBox="0 0 22 22" width={size} height={size} fill="none">
        <Path d="M6 2v18" stroke={colors.absent} strokeWidth={1.5} strokeLinecap="round" />
        <Path d="M10 12l3.5 4L20 6" stroke={colors.present} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
      <Text medium size="lg">
        Academic
      </Text>
    </View>
  );
};
