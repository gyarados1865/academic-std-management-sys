import { type Href, useRouter } from "expo-router";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import LogOut from "lucide-react-native/icons/log-out";
import type { LucideIcon } from "lucide-react-native";
import { View } from "react-native";

import { signOut, useOwnCard, useSubmit, useUser } from "@/lib/hooks";
import { useColors } from "@/lib/theme";
import { Avatar } from "./avatar";
import { Text } from "./text";
import { Button, Card, Page, Row } from "./ui";

export type MenuGroup = { title?: string; items: [to: Href, label: string, icon: LucideIcon][] };

/** The last tab: the account, and every screen that has no tab of its own. */
export const MoreScreen = ({ groups }: { groups: MenuGroup[] }) => {
  const router = useRouter();
  const colors = useColors();
  const { name, email } = useUser();
  const { person } = useOwnCard();
  const { submit, busy } = useSubmit(signOut);

  return (
    <Page>
      <Card flush>
        <Row last onPress={() => router.push("/account")} accessibilityLabel={`Account, ${name}`} style={{ minHeight: 76 }}>
          <Avatar person={person} size={44} />
          <View style={{ flex: 1 }}>
            <Text medium numberOfLines={1}>
              {name}
            </Text>
            <Text size="sm" tone="muted" numberOfLines={1}>
              {email}
            </Text>
          </View>
          <ChevronRight size={18} color={colors.muted} strokeWidth={1.5} />
        </Row>
      </Card>
      {groups.map(({ title, items }, index) => (
        <View key={index}>
          {title && (
            <Text size="sm" tone="muted" accessibilityRole="header" style={{ marginTop: 8, marginBottom: 6, marginLeft: 18 }}>
              {title}
            </Text>
          )}
          <Card flush>
            {items.map(([to, label, Icon], position) => (
              <Row key={label} last={position === items.length - 1} onPress={() => router.push(to)}>
                <Icon size={19} color={colors.text2} strokeWidth={1.6} />
                <Text style={{ flex: 1 }}>{label}</Text>
                <ChevronRight size={18} color={colors.muted} strokeWidth={1.5} />
              </Row>
            ))}
          </Card>
        </View>
      ))}
      <Button variant="secondary" icon={LogOut} busy={busy} onPress={() => submit()} style={{ marginTop: 8 }}>
        Sign out
      </Button>
    </Page>
  );
};
