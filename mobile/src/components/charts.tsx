import { type Reference, lineScale, referenceLabel } from "@shared/chart";
import { number } from "@shared/format";
import type { Point } from "@shared/trend";
import { type ReactNode, useEffect, useState } from "react";
import { type GestureResponderEvent, Pressable, View } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";

import { useColors } from "@/lib/theme";
import { Glow, hotFill } from "./glow";
import { GrowAcross, GrowUp, Meter, glide } from "./motion";
import { Text, fonts } from "./text";
import { Card, Segmented } from "./ui";

type Column = { label: string; numeric?: boolean };

/** Every chart can be read as a table instead. */
export const ChartCard = ({ title, note, columns, rows, empty, children }: { title: string; note?: string; columns: Column[]; rows: (string | number)[][]; empty: string; children: ReactNode }) => {
  const colors = useColors();
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <Card>
      <View style={{ minHeight: 38, flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 }}>
        <View style={{ flex: 1 }}>
          <Text medium accessibilityRole="header" style={{ fontSize: 16 }}>
            {title}
          </Text>
          {note && (
            <Text size="sm" tone="muted">
              {note}
            </Text>
          )}
        </View>
        {rows.length > 0 && <Segmented label={`Show ${title} as`} value={view} onChange={setView} options={[["chart", "Chart"], ["table", "Table"]]} />}
      </View>
      {rows.length === 0 ? (
        <Text size="sm" tone="muted" style={{ textAlign: "center", paddingVertical: 48 }}>
          {empty}
        </Text>
      ) : view === "chart" ? (
        children
      ) : (
        [columns.map(({ label }) => label), ...rows].map((row, index) => (
          <View key={index} style={{ flexDirection: "row", gap: 12, paddingVertical: 8, borderTopWidth: index ? 1 : 0, borderColor: colors.line }}>
            {row.map((cell, column) => {
              const numeric = columns[column]?.numeric;
              return (
                <Text key={column} size="sm" tone={index ? "text" : "muted"} tnum={numeric && index > 0} style={numeric ? { width: 84, textAlign: "right" } : { flex: 1 }}>
                  {cell}
                </Text>
              );
            })}
          </View>
        ))
      )}
    </Card>
  );
};

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The line, drawn from left to right when it appears. */
const DrawnLine = ({ d, length, color }: { d: string; length: number; color: string }) => {
  const left = useSharedValue(length);
  useEffect(() => {
    left.value = length;
    left.value = withDelay(120, withTiming(0, glide(900)));
  }, [left, length]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: left.value }));
  return <AnimatedPath d={d} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={[length, length]} animatedProps={animatedProps} />;
};

const HEIGHT = 240;
const PAD = { top: 16, right: 46, bottom: 26, left: 40 };

/** One measure over time, with an optional line it should stay above. Slide a finger across it to read each point. */
export const LineChart = ({ points, reference, unit = "", zero, name }: { points: Point[]; reference?: Reference; unit?: string; zero?: boolean; name: string }) => {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  const { top, bottom, ticks } = lineScale(points, { reference, unit, zero });
  const label = referenceLabel(points, reference);
  const last = points.length - 1;
  const inner = Math.max(0, width - PAD.left - PAD.right);
  const x = (index: number) => PAD.left + (last === 0 ? inner / 2 : (index / last) * inner);
  const y = (value: number) => PAD.top + (1 - (value - bottom) / (top - bottom)) * (HEIGHT - PAD.top - PAD.bottom);
  const line = points.map((point, index) => `${index ? "L" : "M"}${x(index)} ${y(point.value)}`).join("");
  const length = Math.ceil(points.reduce((sum, { value }, index) => sum + (index ? Math.hypot(x(index) - x(index - 1), y(value) - y(points[index - 1]!.value)) : 1), 0));
  const every = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(inner / 72))));
  const shown = active === null ? null : points[active];

  const move = ({ nativeEvent }: GestureResponderEvent) => {
    const position = last === 0 ? 0 : Math.round(((nativeEvent.locationX - PAD.left) / inner) * last);
    setActive(Math.min(last, Math.max(0, position)));
  };
  const axis = { fill: colors.muted, fontSize: 11, fontFamily: fonts.sans };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${name}. Latest: ${points[last]!.title}, ${points[last]!.value}${unit}. The table view lists every value.`}
      onLayout={({ nativeEvent }) => setWidth(Math.round(nativeEvent.layout.width))}
      onStartShouldSetResponder={() => true}
      onResponderGrant={move}
      onResponderMove={move}
      onResponderRelease={() => setActive(null)}
      onResponderTerminate={() => setActive(null)}
      style={{ height: HEIGHT }}
    >
      {width > 0 && (
        <Svg width={width} height={HEIGHT} pointerEvents="none">
          {ticks.map((tick) => (
            <G key={tick}>
              <Line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke={colors.line} />
              <SvgText {...axis} x={PAD.left - 8} y={y(tick) + 4} textAnchor="end">
                {`${tick}${unit}`}
              </SvgText>
            </G>
          ))}
          {points.map((point, index) =>
            (last - index) % every === 0 ? (
              <SvgText key={index} {...axis} x={x(index)} y={HEIGHT - 6} textAnchor="middle">
                {point.label}
              </SvgText>
            ) : null
          )}
          {last > 0 && <Path d={`${line}L${x(last)} ${y(bottom)}L${x(0)} ${y(bottom)}Z`} fill={colors.accentSoft} />}
          {reference && (
            <>
              <Line x1={PAD.left} x2={width - PAD.right} y1={y(reference.value)} y2={y(reference.value)} stroke={colors.text2} strokeWidth={1.5} strokeDasharray={[6, 4]} />
              <SvgText fill={colors.text2} fontSize={12} fontFamily={fonts.sans} x={label.atRight ? width - PAD.right - 6 : PAD.left + 6} y={y(reference.value) + (label.below ? 17 : -8)} textAnchor={label.atRight ? "end" : "start"}>
                {reference.label}
              </SvgText>
            </>
          )}
          <DrawnLine key={line} d={line} length={length} color={colors.accent} />
          {active !== null && <Line x1={x(active)} x2={x(active)} y1={PAD.top} y2={y(bottom)} stroke={colors.muted} />}
          <Circle cx={x(active ?? last)} cy={y(points[active ?? last]!.value)} r={5} fill={colors.accent} stroke={colors.card} strokeWidth={2} />
          {active === null && (
            <SvgText {...axis} fill={colors.text} x={x(last) + 9} y={y(points[last]!.value) + 4}>
              {`${points[last]!.value}${unit}`}
            </SvgText>
          )}
        </Svg>
      )}
      {shown && active !== null && (
        <View
          pointerEvents="none"
          style={[{ position: "absolute", top: 0, borderRadius: 16, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 14, paddingVertical: 10 }, x(active) > width / 2 ? { right: width - x(active) + 12 } : { left: x(active) + 12 }]}
        >
          <Text size="xs" tone="muted">
            {shown.title}
          </Text>
          <Text medium size="sm">{`${shown.value}${unit}`}</Text>
          {shown.detail && (
            <Text size="xs" tone="text2">
              {shown.detail}
            </Text>
          )}
        </View>
      )}
    </View>
  );
};

const COLUMNS = 180;
const FLAG_ROOM = 32;

/** One column for each week or day. Pressing one selects it. The dashed line is the minimum they should reach. */
export const Columns = ({ points, selected, onSelect, minimum, name }: { points: Point[]; selected: number; onSelect: (index: number) => void; minimum?: number | null; name: string }) => {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const last = points.length - 1;
  const every = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(width / 54))));
  const chosen = points[selected]!;
  const centre = ((selected + 0.5) / points.length) * width;
  const level = ((100 - chosen.value) / 100) * COLUMNS + 4;

  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const [placed, setPlaced] = useState(false);
  useEffect(() => {
    if (!width) return;
    x.value = placed ? withTiming(centre, glide()) : centre;
    y.value = placed ? withTiming(level, glide()) : level;
    setPlaced(true);
  }, [x, y, width, centre, level, placed]);
  const flag = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - 32 }, { translateY: y.value }] }));

  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ width: 34, height: COLUMNS, marginTop: FLAG_ROOM }}>
        {[100, 50, 0].map((tick) => (
          <Text key={tick} size="xs" tnum tone="muted" allowFontScaling={false} style={{ position: "absolute", right: 0, top: ((100 - tick) / 100) * COLUMNS - 8 }}>
            {tick}%
          </Text>
        ))}
      </View>
      <View style={{ flex: 1, paddingTop: FLAG_ROOM }} onLayout={({ nativeEvent }) => setWidth(Math.round(nativeEvent.layout.width))}>
        <View accessibilityRole="radiogroup" accessibilityLabel={name} style={{ height: COLUMNS, flexDirection: "row" }}>
          {points.map(({ title, value, detail }, index) => (
            <Pressable
              key={title}
              accessibilityRole="radio"
              accessibilityState={{ checked: index === selected }}
              accessibilityLabel={`${title}: ${value}%${detail ? `, ${detail}` : ""}`}
              onPress={() => onSelect(index)}
              style={{ flex: 1, height: "100%", alignItems: "center", justifyContent: "flex-end" }}
            >
              <GrowUp value={value} delay={index * 35} style={{ width: "80%", maxWidth: 48, borderRadius: 8, overflow: "hidden", backgroundColor: colors.raised }}>
                {index === selected && <Glow stops={hotFill} />}
              </GrowUp>
            </Pressable>
          ))}
          {width > 0 && minimum != null && (
            <Svg pointerEvents="none" width={width} height={2} style={{ position: "absolute", left: 0, top: ((100 - minimum) / 100) * COLUMNS - 1 }}>
              <Line x1={0} x2={width} y1={1} y2={1} stroke={colors.text2} strokeWidth={1.5} strokeDasharray={[6, 4]} />
            </Svg>
          )}
        </View>
        {width > 0 && (
          <Animated.View pointerEvents="none" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[{ position: "absolute", top: 0, left: 0, width: 64, alignItems: "center" }, flag]}>
            <Text medium size="sm" tnum allowFontScaling={false} style={{ lineHeight: 24 }}>
              {chosen.value}%
            </Text>
          </Animated.View>
        )}
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: "row", paddingTop: 8 }}>
          {points.map(({ title, label }, index) => (
            <View key={title} style={{ flex: 1, height: 16, alignItems: "center" }}>
              {(last - index) % every === 0 && (
                <View style={{ position: "absolute", width: 60 }}>
                  <Text size="xs" tnum tone={index === selected ? "text" : "muted"} allowFontScaling={false} numberOfLines={1} style={{ textAlign: "center" }}>
                    {label}
                  </Text>
                </View>
              )}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
};

const TICK = 7;
const RULER = 30;

/** The ruler above a share: a tall first mark, then a tick every seven pixels. The part that is reached is dark. */
const Ruler = ({ share, color }: { share: number; color: string }) => {
  const [width, setWidth] = useState(0);
  const ticks = Math.floor((width + TICK - 2) / TICK);
  return (
    <View onLayout={({ nativeEvent }) => setWidth(Math.round(nativeEvent.layout.width))} style={{ height: RULER, marginTop: 8 }}>
      {width > 0 && (
        <Svg width={width} height={RULER} pointerEvents="none">
          {Array.from({ length: ticks }, (_, index) => (
            <Rect key={index} x={index * TICK} y={index ? RULER * 0.48 : 0} width={2} height={index ? RULER * 0.52 : RULER} fill={color} opacity={index * TICK < (share / 100) * width ? 1 : 0.3} />
          ))}
        </Svg>
      )}
    </View>
  );
};

/** What a whole is made of: every part with its number, a ruler, and its share. */
export const Shares = ({ parts, name }: { parts: { label: string; value: number; tone: "accent" | "present" | "late" | "absent" }[]; name: string }) => {
  const colors = useColors();
  const total = parts.reduce((sum, { value }) => sum + value, 0);
  const share = (value: number) => (total ? Math.round((value / total) * 1000) / 10 : 0);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${name}: ${parts.map(({ label, value }) => `${label} ${number(value)}, ${share(value)}%`).join(", ")}`}
      style={{ flexDirection: "row", gap: 12, borderRadius: 18, borderWidth: 1, borderColor: colors.line, padding: 14 }}
    >
      {parts.map(({ label, value, tone }, index) => (
        <View key={label} style={{ flex: 1 }}>
          <Text size="sm" tone="muted" numberOfLines={1}>
            {label}
          </Text>
          <Text medium tnum style={{ fontSize: 18, lineHeight: 28 }}>
            {number(value)}
          </Text>
          <Ruler share={Math.max(value ? 3 : 0, share(value))} color={colors[tone]} />
          <View style={{ height: 8, marginTop: 5, borderRadius: 4, overflow: "hidden", backgroundColor: colors.raised }}>
            <GrowAcross value={Math.max(value ? 6 : 0, share(value))} delay={index * 90} style={{ height: 8, borderRadius: 4, backgroundColor: colors[tone] }} />
          </View>
          <Text size="sm" tnum tone="text2" style={{ marginTop: 6 }}>
            {share(value)}%
          </Text>
        </View>
      ))}
    </View>
  );
};

/** Counts per category, such as how many students got each grade. */
export const ColumnChart = ({ bars, name }: { bars: { label: string; value: number }[]; name: string }) => {
  const colors = useColors();
  const highest = Math.max(1, ...bars.map(({ value }) => value));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${name}: ${bars.map(({ label, value }) => `${label} ${value}`).join(", ")}`} style={{ height: 200, flexDirection: "row", gap: 4 }}>
      {bars.map(({ label, value }, index) => (
        <View key={label} style={{ flex: 1, alignItems: "center" }}>
          <View style={{ flex: 1, alignSelf: "stretch", alignItems: "center", justifyContent: "flex-end", paddingTop: 24 }}>
            <GrowUp value={value ? Math.max(2, (value / highest) * 100) : 0} delay={index * 35} style={{ width: "80%", maxWidth: 40, borderRadius: 8, backgroundColor: colors.accent }}>
              <Text size="xs" tnum allowFontScaling={false} tone={value ? "text" : "muted"} style={{ position: "absolute", top: -20, left: -10, right: -10, textAlign: "center" }}>
                {value}
              </Text>
            </GrowUp>
          </View>
          <View style={{ alignSelf: "stretch", paddingTop: 6 }}>
            <Text size="xs" tnum tone="muted" style={{ textAlign: "center" }}>
              {label}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
};

/** A ranked list with a thin bar for each percentage. `minimum` marks the ones that fall short. */
export const BarList = ({ items, minimum }: { items: { id: string; code: string; name: string; value: number; detail: string }[]; minimum?: number }) => {
  const colors = useColors();
  return (
    <View style={{ gap: 16 }}>
      {items.map(({ id, code, name, value, detail }, index) => {
        const short = minimum !== undefined && value < minimum;
        return (
          <View key={id} accessible accessibilityLabel={`${detail}${short ? ". Below minimum" : ""}`}>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
              <Text size="xs" tnum tone="muted">
                {code}
              </Text>
              <Text size="sm" numberOfLines={1} style={{ flex: 1 }}>
                {name}
              </Text>
              <Text size="sm" tnum tone={short ? "danger" : "text"}>
                {value}%
              </Text>
            </View>
            <Meter value={value} color={short ? colors.absent : colors.accent} delay={index * 40} style={{ marginTop: 6 }} />
          </View>
        );
      })}
    </View>
  );
};
