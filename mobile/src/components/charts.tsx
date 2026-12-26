import { type Reference, lineScale, referenceLabel } from "@shared/chart";
import type { Point } from "@shared/trend";
import { type ReactNode, useState } from "react";
import { type GestureResponderEvent, View } from "react-native";
import Svg, { Circle, G, Line, Path, Text as SvgText } from "react-native-svg";

import { useColors } from "@/lib/theme";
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
          <Text medium accessibilityRole="header">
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
                <Text key={column} size="sm" tone={index ? "text" : "muted"} mono={numeric && index > 0} style={numeric ? { width: 84, textAlign: "right" } : { flex: 1 }}>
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
  const every = Math.max(1, Math.ceil(points.length / Math.max(1, Math.floor(inner / 72))));
  const shown = active === null ? null : points[active];

  const move = ({ nativeEvent }: GestureResponderEvent) => {
    const position = last === 0 ? 0 : Math.round(((nativeEvent.locationX - PAD.left) / inner) * last);
    setActive(Math.min(last, Math.max(0, position)));
  };
  const axis = { fill: colors.muted, fontSize: 11, fontFamily: fonts.mono };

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
          <Path d={line} stroke={colors.accent} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" />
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
          style={[{ position: "absolute", top: 0, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 10, paddingVertical: 7 }, x(active) > width / 2 ? { right: width - x(active) + 12 } : { left: x(active) + 12 }]}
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

/** Counts per category, such as how many students got each grade. */
export const ColumnChart = ({ bars, name }: { bars: { label: string; value: number }[]; name: string }) => {
  const colors = useColors();
  const highest = Math.max(1, ...bars.map(({ value }) => value));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${name}: ${bars.map(({ label, value }) => `${label} ${value}`).join(", ")}`} style={{ height: 200, flexDirection: "row", gap: 4 }}>
      {bars.map(({ label, value }) => (
        <View key={label} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end" }}>
          <Text size="xs" mono tone={value ? "text" : "muted"} style={{ marginBottom: 6 }}>
            {value}
          </Text>
          <View style={{ width: "70%", maxWidth: 24, height: value ? Math.max(3, (value / highest) * 145) : 0, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: colors.accent }} />
          <View style={{ alignSelf: "stretch", borderTopWidth: 1, borderColor: colors.line, paddingTop: 6 }}>
            <Text size="xs" mono tone="muted" style={{ textAlign: "center" }}>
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
      {items.map(({ id, code, name, value, detail }) => {
        const short = minimum !== undefined && value < minimum;
        return (
          <View key={id} accessible accessibilityLabel={`${detail}${short ? ". Below minimum" : ""}`}>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
              <Text size="xs" mono tone="muted">
                {code}
              </Text>
              <Text size="sm" numberOfLines={1} style={{ flex: 1 }}>
                {name}
              </Text>
              <Text size="sm" mono tone={short ? "danger" : "text"}>
                {value}%
              </Text>
            </View>
            <View style={{ marginTop: 6, height: 6, borderRadius: 3, backgroundColor: colors.raised }}>
              <View style={{ width: `${value}%`, height: 6, borderRadius: 3, backgroundColor: short ? colors.absent : colors.accent }} />
            </View>
          </View>
        );
      })}
    </View>
  );
};
