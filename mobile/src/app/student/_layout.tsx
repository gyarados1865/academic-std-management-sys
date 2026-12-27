import LayoutGrid from "lucide-react-native/icons/layout-grid";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import School from "lucide-react-native/icons/school";
import UserCheck from "lucide-react-native/icons/user-check";

import { PortalTabs } from "@/components/tabs";

export default function StudentTabs() {
  return (
    <PortalTabs
      tabs={[
        { name: "index", title: "Overview", icon: LayoutGrid },
        { name: "attendance", title: "Attendance", icon: UserCheck },
        { name: "results", title: "Results", icon: NotebookPen },
        { name: "enroll", title: "Enroll", icon: School },
      ]}
    />
  );
}
