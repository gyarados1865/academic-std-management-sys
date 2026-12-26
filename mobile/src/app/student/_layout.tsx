import LayoutGrid from "lucide-react-native/icons/layout-grid";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import Search from "lucide-react-native/icons/search";
import UserCheck from "lucide-react-native/icons/user-check";

import { PortalTabs } from "@/components/tabs";

export default function StudentTabs() {
  return (
    <PortalTabs
      tabs={[
        { name: "index", title: "Overview", icon: LayoutGrid },
        { name: "attendance", title: "Attendance", icon: UserCheck },
        { name: "results", title: "Results", icon: NotebookPen },
        { name: "classes", title: "Find a class", icon: Search },
      ]}
    />
  );
}
