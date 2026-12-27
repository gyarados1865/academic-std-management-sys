import { type Measure, defaultKind, groupKinds, groupLabels, groupPage, groupSize, measures, sortGroups } from "@shared/insights";
import type { Analytics, GroupKind } from "@shared/types";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { useColors } from "@/lib/theme";
import { useOpen } from "./about";
import { CardHead, Quiet } from "./board";
import { Filter } from "./fields";
import { Meter } from "./motion";
import { Text } from "./text";
import { Button, Card } from "./ui";

const SHORT = 6;
const orders = (Object.keys(measures) as Measure[]).flatMap((key): [string, string][] => [
  [`${key} down`, `${measures[key].label}, highest first`],
  [`${key} up`, `${measures[key].label}, lowest first`],
]);

/** Departments, courses, subjects or teachers side by side, by attendance or by results. */
export const Compare = ({ data, only }: { data: Analytics; only?: GroupKind[] }) => {
  const colors = useColors();
  const open = useOpen();
  const kinds = groupKinds(data).filter((kind) => !only || only.includes(kind));
  const [picked, setPicked] = useState<GroupKind | null>(null);
  const [order, setOrder] = useState("rate down");
  const [all, setAll] = useState(false);
  const kind = picked && kinds.includes(picked) ? picked : kinds.includes(defaultKind(data)) ? defaultKind(data) : (kinds[0] ?? "subjects");
  const [by, way] = order.split(" ") as [Measure, "up" | "down"];
  const rows = sortGroups(data.compare[kind] ?? [], by, way === "down");

  return (
    <Card>
      <CardHead title="Compare" note={measures[by].about} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18, flexGrow: 0, marginBottom: 6 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>
        {kinds.length > 1 && <Filter label="Compare" all={null} value={kind} choices={kinds.map((key) => [key, groupLabels[key].many])} onChange={(next) => setPicked(next as GroupKind)} />}
        <Filter label="Sort by" all={null} value={order} choices={orders} onChange={setOrder} />
      </ScrollView>
      {rows.length === 0 && <Quiet>Nothing to compare yet</Quiet>}
      {rows.slice(0, all ? undefined : SHORT).map((group, index) => {
        const value = group[by];
        const short = by === "rate" && value !== null && data.minimumAttendance !== null && value < data.minimumAttendance;
        const onPress = open(groupPage(kind, group.id));
        return (
          <Pressable
            key={group.id}
            accessibilityRole={onPress ? "button" : undefined}
            accessibilityLabel={`${group.name}: ${value === null ? "no figure yet" : `${value}%`}${short ? ", below minimum" : ""}`}
            disabled={!onPress}
            onPress={onPress}
            style={({ pressed }) => ({ marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 10, borderRadius: 16, backgroundColor: pressed ? colors.raised : "transparent" })}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1}>{group.name}</Text>
                <Text size="sm" tone="muted" numberOfLines={1}>
                  {[group.code, groupSize(kind, group)].filter(Boolean).join(", ")}
                </Text>
              </View>
              <Text medium tnum tone={value === null ? "muted" : short ? "danger" : "text"}>
                {value === null ? "–" : `${value}%`}
              </Text>
            </View>
            {value !== null && <Meter value={value} color={short ? colors.absent : colors.accent} minimum={by === "rate" ? (data.minimumAttendance ?? undefined) : undefined} delay={index * 40} style={{ marginTop: 8 }} />}
          </Pressable>
        );
      })}
      {rows.length > SHORT && (
        <Button variant="secondary" style={{ marginTop: 8 }} onPress={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </Button>
      )}
    </Card>
  );
};
