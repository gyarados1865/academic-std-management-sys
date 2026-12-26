import { useLocalSearchParams } from "expo-router";
import { Tabs } from "expo-router/js-tabs";

import { Records } from "@/components/records";

export default function Students() {
  const { add } = useLocalSearchParams<{ add?: string }>();
  return <Records name="students" adding={Boolean(add)} header={(options) => <Tabs.Screen options={options} />} />;
}
