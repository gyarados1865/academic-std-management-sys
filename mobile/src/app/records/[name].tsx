import { type ResourceName, resources } from "@shared/resources";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";

import { Records } from "@/components/records";

export default function RecordsScreen() {
  const { name, ...start } = useLocalSearchParams<{ name: string; [filter: string]: string }>();
  if (!Object.hasOwn(resources, name)) return <Redirect href="/" />;
  return <Records key={name} name={name as ResourceName} start={start} header={(options) => <Stack.Screen options={options} />} />;
}
