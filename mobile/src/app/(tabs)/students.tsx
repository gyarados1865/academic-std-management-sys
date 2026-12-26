import { Tabs } from "expo-router/js-tabs";

import { Records } from "@/components/records";

export default function Students() {
  return <Records name="students" header={(options) => <Tabs.Screen options={options} />} />;
}
