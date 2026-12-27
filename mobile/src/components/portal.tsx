import { strokes } from "@shared/marks";
import { portals } from "@shared/portals";
import type { Portal } from "@shared/types";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { useColors } from "@/lib/theme";
import { Pen } from "./marks";
import { Photo, type PhotoName } from "./photo";
import { Text } from "./text";
import { Card } from "./ui";

/** Every portal has one photograph, used wherever it is offered or opened. */
export const portalPhoto: Record<Portal, PhotoName> = { student: "archway", teacher: "lecturer", hod: "columns", admin: "library" };

/** Choosing a portal by its photograph. */
export const PortalPicker = ({ options, value, onChange }: { options: Portal[]; value: Portal; onChange: (portal: Portal) => void }) => {
  const colors = useColors();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Portal" style={{ flexDirection: "row", gap: 10 }}>
      {options.map((portal) => {
        const checked = portal === value;
        return (
          <Pressable
            key={portal}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            accessibilityLabel={portals[portal].label}
            onPress={() => onChange(portal)}
            style={{ flex: 1, padding: 2, borderRadius: 22, borderWidth: 2, borderColor: checked ? colors.text : "transparent" }}
          >
            <View style={{ borderRadius: 18, overflow: "hidden", backgroundColor: colors.raised }}>
              <Photo name={portalPhoto[portal]} style={{ height: 72, opacity: checked ? 1 : 0.8 }} />
              {checked && (
                <View style={{ position: "absolute", top: 6, right: 6, width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.card }}>
                  <Pen strokes={strokes.PRESENT} color={colors.present} size={18} />
                </View>
              )}
              <Text size="sm" medium={checked} tone={checked ? "text" : "text2"} style={{ textAlign: "center", paddingVertical: 8 }}>
                {portals[portal].label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
};

/** The photograph of a portal with a title. The title lies on the photograph, or below it when there is something to press. */
export const Banner = ({ portal, title, note, lead, children }: { portal: Portal; title: string; note?: string; lead?: ReactNode; children?: ReactNode }) => {
  const words = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      {lead}
      <View style={{ flex: 1 }}>
        <Text medium size="lg" accessibilityRole="header">
          {title}
        </Text>
        {note && (
          <Text size="sm" tone="text2" style={{ marginTop: 2 }}>
            {note}
          </Text>
        )}
      </View>
    </View>
  );
  if (children)
    return (
      <Card flush>
        <Photo name={portalPhoto[portal]} style={{ height: 150 }} />
        <View style={{ padding: 18, gap: 16 }}>
          {words}
          {children}
        </View>
      </Card>
    );
  return (
    <Photo name={portalPhoto[portal]} style={{ minHeight: 208, borderRadius: 24, justifyContent: "flex-end", padding: 10 }}>
      <Card style={{ borderRadius: 18, padding: 14 }}>{words}</Card>
    </Photo>
  );
};
