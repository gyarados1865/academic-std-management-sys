import Activity from "lucide-react-native/icons/activity";
import BookOpen from "lucide-react-native/icons/book-open";
import CalendarRange from "lucide-react-native/icons/calendar-range";
import ChartLine from "lucide-react-native/icons/chart-line";
import IdCard from "lucide-react-native/icons/id-card";
import LibraryBig from "lucide-react-native/icons/library-big";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import Presentation from "lucide-react-native/icons/presentation";
import UserCheck from "lucide-react-native/icons/user-check";
import Users from "lucide-react-native/icons/users";

import { type MenuGroup, MoreScreen } from "@/components/more";

const groups: MenuGroup[] = [
  { items: [["/analytics", "Analytics", ChartLine], ["/records/teachers", "Teachers", Presentation], ["/cards", "Cards", IdCard]] },
  { title: "Structure", items: [["/records/courses", "Courses", BookOpen], ["/records/semesters", "Semesters", CalendarRange], ["/records/subjects", "Subjects", LibraryBig], ["/records/enrollments", "Enrollments", Users]] },
  { title: "Records", items: [["/registers", "Attendance", UserCheck], ["/marksheets", "Results", NotebookPen], ["/activity", "Activity", Activity]] },
];

export default function More() {
  return <MoreScreen groups={groups} />;
}
