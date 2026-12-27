import { ago } from "@shared/format";
import type { Notification } from "@shared/types";
import { Stack, useRouter } from "expo-router";
import type { LucideIcon } from "lucide-react-native";
import Bell from "lucide-react-native/icons/bell";
import CalendarX from "lucide-react-native/icons/calendar-x";
import ClipboardCheck from "lucide-react-native/icons/clipboard-check";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import PartyPopper from "lucide-react-native/icons/party-popper";
import TriangleAlert from "lucide-react-native/icons/triangle-alert";
import UserPlus from "lucide-react-native/icons/user-plus";
import UserX from "lucide-react-native/icons/user-x";
import Users from "lucide-react-native/icons/users";
import { View } from "react-native";

import { Text } from "@/components/text";
import { Button, Card, Empty, Failed, HeaderButton, Loading, Notice, Page, Row } from "@/components/ui";
import { useSubmit, useUser } from "@/lib/hooks";
import { clearNotifications, markRead, useNotifications } from "@/lib/notifications";
import { screenOf } from "@/lib/portal";
import { useColors } from "@/lib/theme";

const icons: Record<string, LucideIcon> = {
  account: UserPlus,
  attendance: CalendarX,
  class: ClipboardCheck,
  declined: UserX,
  request: Users,
  result: NotebookPen,
  warning: TriangleAlert,
  welcome: PartyPopper,
};

const Item = ({ item, last }: { item: Notification; last: boolean }) => {
  const router = useRouter();
  const colors = useColors();
  const { role } = useUser();
  const Icon = icons[item.kind] ?? Bell;
  const warning = item.kind === "warning";
  return (
    <Row
      last={last}
      accessibilityLabel={`${item.readAt ? "" : "New. "}${item.title}. ${item.body ?? ""}`}
      onPress={() => {
        if (!item.readAt) void markRead([item.id]);
        router.dismissTo(screenOf(item.link, role));
      }}
      style={{ alignItems: "flex-start", paddingVertical: 14 }}
    >
      <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: warning ? colors.absentSoft : colors.raised }}>
        <Icon size={18} color={warning ? colors.danger : colors.text} strokeWidth={1.6} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text medium={!item.readAt} tone={item.readAt ? "text2" : "text"}>
          {item.title}
        </Text>
        {item.body && (
          <Text size="sm" tone="text2">
            {item.body}
          </Text>
        )}
        <Text size="sm" tone="muted">
          {ago(item.createdAt)}
        </Text>
      </View>
      {!item.readAt && <View style={{ width: 9, height: 9, borderRadius: 5, marginTop: 7, backgroundColor: colors.hot }} />}
    </Row>
  );
};

export default function NotificationsScreen() {
  const query = useNotifications();
  const { submit, busy, message } = useSubmit(clearNotifications);
  const data = query.data;
  return (
    <Page refresh={query.refetch} refreshing={query.isRefetching}>
      <Stack.Screen options={{ headerRight: data?.unread ? () => <HeaderButton onPress={() => void markRead()}>Mark all as read</HeaderButton> : undefined }} />
      {!data ? (
        query.error ? (
          <Failed error={query.error} retry={query.refetch} />
        ) : (
          <Loading rows={6} />
        )
      ) : data.items.length === 0 ? (
        <Card>
          <Empty drawing="plane" title="Nothing new">
            News about your account and your classes appears here.
          </Empty>
        </Card>
      ) : (
        <>
          <Card flush>
            {data.items.map((item, index) => (
              <Item key={item.id} item={item} last={index === data.items.length - 1} />
            ))}
          </Card>
          {message ? <Notice>{message}</Notice> : null}
          <Button variant="secondary" busy={busy} onPress={() => submit()}>
            Clear all
          </Button>
        </>
      )}
    </Page>
  );
}
