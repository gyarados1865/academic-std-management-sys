import Building2 from "lucide-react-native/icons/building-2";
import GraduationCap from "lucide-react-native/icons/graduation-cap";
import LayoutGrid from "lucide-react-native/icons/layout-grid";
import Menu from "lucide-react-native/icons/menu";
import ShieldCheck from "lucide-react-native/icons/shield-check";

import { PortalTabs } from "@/components/tabs";
import { useAdminOverview } from "@/lib/hooks";

export default function AdminTabs() {
  const waiting = useAdminOverview().data?.totals.waiting;
  return (
    <PortalTabs
      tabs={[
        { name: "index", title: "Overview", icon: LayoutGrid },
        { name: "users", title: "Users", icon: ShieldCheck, count: waiting },
        { name: "departments", title: "Departments", icon: Building2 },
        { name: "students", title: "Students", icon: GraduationCap },
        { name: "more", title: "More", icon: Menu },
      ]}
    />
  );
}
