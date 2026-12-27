import BookOpen from "lucide-react-native/icons/book-open";
import Building2 from "lucide-react-native/icons/building-2";
import CalendarRange from "lucide-react-native/icons/calendar-range";
import ChartLine from "lucide-react-native/icons/chart-line";
import IdCard from "lucide-react-native/icons/id-card";
import LibraryBig from "lucide-react-native/icons/library-big";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import UserCheck from "lucide-react-native/icons/user-check";
import Users from "lucide-react-native/icons/users";

import { type MenuGroup, MoreScreen } from "@/components/more";

const groups: MenuGroup[] = [
  { items: [["/analytics", "Analytics", ChartLine], ["/cards", "Cards", IdCard], ["/card", "Your card", IdCard]] },
  { title: "Structure", items: [["/records/courses", "Courses", BookOpen], ["/records/semesters", "Semesters", CalendarRange], ["/records/subjects", "Subjects", LibraryBig], ["/department", "Department", Building2]] },
  { title: "Records", items: [["/registers", "Attendance", UserCheck], ["/marksheets", "Results", NotebookPen], ["/records/enrollments", "Enrollments", Users]] },
];

export default function More() {
  return <MoreScreen groups={groups} />;
}
