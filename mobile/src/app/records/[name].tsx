import { type ResourceName, resources } from "@shared/resources";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";

import { Records } from "@/components/records";

export default function RecordsScreen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  if (!Object.hasOwn(resources, name)) return <Redirect href="/" />;
  return <Records key={name} name={name as ResourceName} header={(options) => <Stack.Screen options={options} />} />;
}
