import { Stack } from "expo-router";

import { MarksheetScreen } from "@/components/marksheet-screen";

/** The marks of the whole department, for its head to read. */
export default function Marksheets() {
  return <MarksheetScreen header={(options) => <Stack.Screen options={options} />} />;
}
