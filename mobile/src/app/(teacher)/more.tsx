import { type Href, useRouter } from "expo-router";
import BookOpen from "lucide-react-native/icons/book-open";
import Building2 from "lucide-react-native/icons/building-2";
import CalendarRange from "lucide-react-native/icons/calendar-range";
import ChartLine from "lucide-react-native/icons/chart-line";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import IdCard from "lucide-react-native/icons/id-card";
import LibraryBig from "lucide-react-native/icons/library-big";
import LogOut from "lucide-react-native/icons/log-out";
import Presentation from "lucide-react-native/icons/presentation";
import UserPlus from "lucide-react-native/icons/user-plus";
import Users from "lucide-react-native/icons/users";
import type { LucideIcon } from "lucide-react-native";
import { View } from "react-native";

import { Avatar } from "@/components/avatar";
import { Text } from "@/components/text";
import { Button, Card, Page, Row } from "@/components/ui";
import { signOut, useOwnCard, useRequests, useSubmit, useUser } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

type Item = [to: Href, label: string, icon: LucideIcon];
const groups: { title?: string; items: Item[] }[] = [
  { items: [["/analytics", "Analytics", ChartLine], ["/requests", "Requests", UserPlus]] },
  { title: "People", items: [["/records/teachers", "Teachers", Presentation], ["/records/enrollments", "Enrollments", Users], ["/cards", "Cards", IdCard]] },
  { title: "Structure", items: [["/records/departments", "Departments", Building2], ["/records/courses", "Courses", BookOpen], ["/records/semesters", "Semesters", CalendarRange], ["/records/subjects", "Subjects", LibraryBig]] },
];

export default function More() {
  const router = useRouter();
  const colors = useColors();
  const { name, email } = useUser();
  const { person } = useOwnCard();
  const waiting = useRequests().data?.filter(({ status }) => status === "PENDING").length;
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
                {to === "/requests" && Boolean(waiting) && (
                  <View style={{ minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 7, alignItems: "center", justifyContent: "center", backgroundColor: colors.hot }}>
                    <Text medium size="sm" style={{ color: "#ffffff" }}>
                      {waiting}
                    </Text>
                  </View>
                )}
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
}
