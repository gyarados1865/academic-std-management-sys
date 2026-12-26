import { type Href, useRouter } from "expo-router";
import Activity from "lucide-react-native/icons/activity";
import BookOpen from "lucide-react-native/icons/book-open";
import Building2 from "lucide-react-native/icons/building-2";
import CalendarRange from "lucide-react-native/icons/calendar-range";
import ChartLine from "lucide-react-native/icons/chart-line";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import LibraryBig from "lucide-react-native/icons/library-big";
import LogOut from "lucide-react-native/icons/log-out";
import Presentation from "lucide-react-native/icons/presentation";
import ShieldCheck from "lucide-react-native/icons/shield-check";
import Users from "lucide-react-native/icons/users";
import type { LucideIcon } from "lucide-react-native";
import { View } from "react-native";

import { Avatar } from "@/components/avatar";
import { Text } from "@/components/text";
import { Button, Card, Page, Row } from "@/components/ui";
import { signOut, useSubmit, useUser } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

type Item = [to: Href, label: string, icon: LucideIcon];
const groups: { title?: string; admin?: boolean; items: Item[] }[] = [
  { items: [["/analytics", "Analytics", ChartLine]] },
  { title: "People", items: [["/records/teachers", "Teachers", Presentation], ["/records/enrollments", "Enrollments", Users]] },
  { title: "Structure", items: [["/records/departments", "Departments", Building2], ["/records/courses", "Courses", BookOpen], ["/records/semesters", "Semesters", CalendarRange], ["/records/subjects", "Subjects", LibraryBig]] },
  { title: "Admin", admin: true, items: [["/admin/users", "Users", ShieldCheck], ["/admin/activity", "Activity", Activity]] },
];

export default function More() {
  const router = useRouter();
  const colors = useColors();
  const { id, name, email, role } = useUser();
  const { submit, busy } = useSubmit(signOut);

  return (
    <Page>
      <Card flush>
        <Row last onPress={() => router.push("/account")} accessibilityLabel={`Account, ${name}`} style={{ minHeight: 76 }}>
          <Avatar person={{ id, name }} size={44} />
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
      {groups
        .filter((group) => !group.admin || role === "admin")
        .map(({ title, items }, index) => (
          <View key={index}>
            {title && (
              <Text size="sm" tone="muted" accessibilityRole="header" style={{ marginTop: 8, marginBottom: 6, marginLeft: 16 }}>
                {title}
              </Text>
            )}
            <Card flush>
              {items.map(([to, label, Icon], position) => (
                <Row key={label} last={position === items.length - 1} onPress={() => router.push(to)}>
                  <Icon size={19} color={colors.muted} strokeWidth={1.5} />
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
}
