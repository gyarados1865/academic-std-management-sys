import GraduationCap from "lucide-react-native/icons/graduation-cap";
import LayoutGrid from "lucide-react-native/icons/layout-grid";
import Menu from "lucide-react-native/icons/menu";
import Presentation from "lucide-react-native/icons/presentation";
import UserPlus from "lucide-react-native/icons/user-plus";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandAndRole, HeaderActions, PortalTabs } from "@/components/tabs";
import { Failed, Loading, Page } from "@/components/ui";
import { useDepartment } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

export default function HeadTabs() {
  const colors = useColors();
  const { top } = useSafeAreaInsets();
  const { data: department, error, refetch } = useDepartment();

  if (!department)
    return (
      <View style={{ flex: 1, paddingTop: top, backgroundColor: colors.page }}>
        <View style={{ height: 60, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingLeft: 18 }}>
          <BrandAndRole />
          <HeaderActions />
        </View>
        <Page>{error ? <Failed error={error} retry={refetch} /> : <Loading rows={8} />}</Page>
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
