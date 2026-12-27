import { Tabs } from "expo-router/js-tabs";

import { MarksheetScreen } from "@/components/marksheet-screen";

export default function Results() {
  return <MarksheetScreen header={(options) => <Tabs.Screen options={options} />} />;
}
