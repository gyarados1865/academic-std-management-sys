import GraduationCap from "lucide-react-native/icons/graduation-cap";
import LayoutGrid from "lucide-react-native/icons/layout-grid";
import Menu from "lucide-react-native/icons/menu";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import UserCheck from "lucide-react-native/icons/user-check";

import { PortalTabs } from "@/components/tabs";
import { useRequests } from "@/lib/hooks";

export default function TeacherTabs() {
  const waiting = useRequests().data?.filter(({ status }) => status === "PENDING").length;
  return (
    <PortalTabs
      tabs={[
        { name: "index", title: "Overview", icon: LayoutGrid },
        { name: "attendance", title: "Attendance", icon: UserCheck },
        { name: "results", title: "Results", icon: NotebookPen },
        { name: "students", title: "Students", icon: GraduationCap },
        { name: "more", title: "More", icon: Menu, count: waiting },
      ]}
    />
  );
}
