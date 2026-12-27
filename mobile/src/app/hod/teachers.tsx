import { Tabs } from "expo-router/js-tabs";

import { Records } from "@/components/records";

export default function Teachers() {
  return <Records name="teachers" header={(options) => <Tabs.Screen options={options} />} />;
}
