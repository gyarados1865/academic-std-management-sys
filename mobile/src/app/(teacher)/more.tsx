import Building2 from "lucide-react-native/icons/building-2";
import ChartLine from "lucide-react-native/icons/chart-line";
import IdCard from "lucide-react-native/icons/id-card";

import { type MenuGroup, MoreScreen } from "@/components/more";

const groups: MenuGroup[] = [{ items: [["/analytics", "Analytics", ChartLine], ["/department", "Department", Building2], ["/card", "Your card", IdCard]] }];

export default function More() {
  return <MoreScreen groups={groups} />;
}
