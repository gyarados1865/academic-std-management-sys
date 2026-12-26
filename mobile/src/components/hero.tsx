import { curve } from "@shared/chart";
import type { Point } from "@shared/trend";
import { type Href, useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import ArrowDownRight from "lucide-react-native/icons/arrow-down-right";
import ArrowUpRight from "lucide-react-native/icons/arrow-up-right";
import { type ReactNode, useEffect, useState } from "react";
import { type GestureResponderEvent, Pressable, View } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

import { Glow } from "./glow";
import { glide } from "./motion";
import { BigNumber } from "./stats";
import { Text } from "./text";

const HEIGHT = 92;
const WHITE = "#ffffff";
/** What lies on the card: chips and round buttons. */
const CONTROL = "rgba(70, 6, 0, 0.44)";
const PRESSED = "rgba(70, 6, 0, 0.62)";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const Line = ({ points, name, active, onActive }: { points: Point[]; name: string; active: number; onActive: (index: number | null) => void }) => {
  const [width, setWidth] = useState(0);
  const last = points.length - 1;
  const values = points.map(({ value }) => value);
  const low = Math.min(...values);
  const range = Math.max(...values) - low || 1;
  const x = (index: number) => 2 + (index / Math.max(1, last)) * (width - 10);
  const y = (value: number) => 10 + (1 - (value - low) / range) * (HEIGHT - 44);
  const spots = values.map((value, index): [number, number] => [x(index), y(value)]);
  const line = curve(spots);
  // Longer than the curve, so a dash this size covers it.
  const length = Math.ceil(spots.reduce((sum, [px, py], index) => sum + (index ? Math.abs(px - spots[index - 1]![0]) + Math.abs(py - spots[index - 1]![1]) : 4), 0));

  const left = useSharedValue(1);
  useEffect(() => {
    left.value = 1;
    left.value = withDelay(150, withTiming(0, glide(900)));
  }, [left, line]);
  const drawn = useAnimatedProps(() => ({ strokeDashoffset: left.value * length }));
  const [dotX, dotY] = spots[active]!;
  const dot = useAnimatedStyle(() => ({ transform: [{ translateX: withTiming(dotX - 5.5, glide(200)) }, { translateY: withTiming(dotY - 5.5, glide(200)) }] }), [dotX, dotY]);

  const move = ({ nativeEvent }: GestureResponderEvent) => onActive(Math.min(last, Math.max(0, Math.round((nativeEvent.locationX / width) * last))));
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${name}, from ${values[0]} to ${values[last]}`}
      onLayout={({ nativeEvent }) => setWidth(Math.round(nativeEvent.layout.width))}
      onStartShouldSetResponder={() => true}
      onResponderGrant={move}
      onResponderMove={move}
      onResponderRelease={() => onActive(null)}
      onResponderTerminate={() => onActive(null)}
      style={{ height: HEIGHT }}
    >
      {width > 0 && (
        <>
          <Svg width={width} height={HEIGHT} pointerEvents="none">
            <Defs>
              <LinearGradient id="heroShade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={WHITE} stopOpacity={0.3} />
                <Stop offset="1" stopColor={WHITE} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Path d={`${line}L${x(last)} ${HEIGHT}L${x(0)} ${HEIGHT}Z`} fill="url(#heroShade)" />
            <AnimatedPath d={line} fill="none" stroke={WHITE} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[length, length]} animatedProps={drawn} />
          </Svg>
          <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, left: 0, width: 11, height: 11, borderRadius: 5.5, backgroundColor: WHITE }, dot]} />
        </>
      )}
    </View>
  );
};

/** What the number is compared with, on a white pill. An arrow says which way it went. */
export const HeroPill = ({ good, arrow, children }: { good: boolean; arrow?: boolean; children: string }) => {
  const ink = good ? "#12733f" : "#b3261e";
  const Arrow = good ? ArrowUpRight : ArrowDownRight;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: WHITE }}>
      {arrow && <Arrow size={14} color={ink} strokeWidth={2} />}
      <Text medium size="sm" style={{ color: ink }}>
        {children}
      </Text>
    </View>
  );
};

export type HeroLink = { to: Href; label: string; icon: LucideIcon; count?: number };
type HeroProps = {
  label: string;
  period: string;
  value: number | null;
  unit?: string;
  pill?: ReactNode;
  compare: string;
  points: Point[];
  pointUnit?: string;
  name: string;
  links: HeroLink[];
};

/** The number a portal is about, how it got there, and the four places people go from here. */
export const Hero = ({ label, period, value, unit = "", pill, compare, points, pointUnit = "", name, links }: HeroProps) => {
  const router = useRouter();
  const [active, setActive] = useState<number | null>(null);
  const shown = active === null ? null : points[active];
  return (
    <View style={{ borderRadius: 26, overflow: "hidden", padding: 20 }}>
      <Glow
        stops={["#d1440f", "#c93313", "#b51c0c"]}
        lights={[
          { x: 100, y: 0, reachX: 58, reachY: 52, color: "#ff9a58" },
          { x: 50, y: 108, reachX: 66, reachY: 44, color: "#f24a20" },
        ]}
      />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text medium accessibilityRole="header" style={{ flex: 1, color: WHITE }}>
          {label}
        </Text>
        <View style={{ borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: CONTROL }}>
          <Text size="sm" style={{ color: WHITE }}>
            {period}
          </Text>
        </View>
      </View>
      <View style={{ alignItems: "center", marginTop: 18 }}>
        <BigNumber size="hero" value={value} unit={unit} color={WHITE} quiet="rgba(255, 255, 255, 0.76)" />
        <View style={{ minHeight: 26, marginTop: 6, flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: 8, rowGap: 4 }}>
          {!shown && pill}
          <Text style={{ color: WHITE, fontSize: 14 }}>{shown ? `${shown.title}: ${shown.value}${pointUnit}` : compare}</Text>
        </View>
      </View>
      <View style={{ marginTop: 10, minHeight: 22 }}>{points.length > 1 && <Line points={points} name={name} active={Math.min(active ?? points.length - 1, points.length - 1)} onActive={setActive} />}</View>
      <View style={{ marginTop: 10, flexDirection: "row" }}>
        {links.map(({ to, label: text, icon: Icon, count }) => (
          <Pressable key={text} accessibilityRole="button" accessibilityLabel={count ? `${text}, ${count} waiting` : text} onPress={() => router.navigate(to)} style={{ flex: 1, alignItems: "center", gap: 8 }}>
            {({ pressed }) => (
              <>
                <View style={{ width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", backgroundColor: pressed ? PRESSED : CONTROL }}>
                  <Icon size={20} color={WHITE} strokeWidth={1.6} />
                  {count ? (
                    <View style={{ position: "absolute", top: -2, right: -2, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: "center", justifyContent: "center", backgroundColor: WHITE }}>
                      <Text medium size="xs" allowFontScaling={false} style={{ color: "#b3261e" }}>
                        {count}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text size="sm" numberOfLines={1} style={{ color: WHITE }}>
                  {text}
                </Text>
              </>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
};
