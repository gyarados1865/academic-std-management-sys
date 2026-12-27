import { Stack } from "expo-router";

import { RegisterScreen } from "@/components/register-screen";

/** The registers of the whole department, for its head to read. */
export default function Registers() {
  return <RegisterScreen header={(options) => <Stack.Screen options={options} />} />;
}
