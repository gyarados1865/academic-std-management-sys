import GraduationCap from "lucide-react-native/icons/graduation-cap";
import LayoutGrid from "lucide-react-native/icons/layout-grid";
import Menu from "lucide-react-native/icons/menu";
import Presentation from "lucide-react-native/icons/presentation";
import UserPlus from "lucide-react-native/icons/user-plus";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { NewDepartment } from "@/components/department-form";
import { HeaderActions, PortalTabs } from "@/components/tabs";
import { Brand } from "@/components/logo";
import { Failed, Loading, Page } from "@/components/ui";
import { useDepartment } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

export default function HeadTabs() {
  const colors = useColors();
  const { top } = useSafeAreaInsets();
  const { data: department, error, refetch } = useDepartment();

  // Without a department there is nothing to show a head yet, except their own account.
  if (!department)
    return (
      <View style={{ flex: 1, paddingTop: top, backgroundColor: colors.page }}>
        <View style={{ height: 60, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 18 }}>
          <Brand size={42} />
          <HeaderActions />
        </View>
        {department === null ? <NewDepartment /> : <Page>{error ? <Failed error={error} retry={refetch} /> : <Loading rows={8} />}</Page>}
      </View>
    );

  return (
    <PortalTabs
      tabs={[
        { name: "index", title: "Overview", icon: LayoutGrid },
        { name: "requests", title: "Requests", icon: UserPlus, count: department._count.joinRequests },
        { name: "students", title: "Students", icon: GraduationCap },
        { name: "teachers", title: "Teachers", icon: Presentation },
        { name: "more", title: "More", icon: Menu },
      ]}
    />
  );
}
