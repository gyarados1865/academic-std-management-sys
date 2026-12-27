import { Tabs } from "expo-router/js-tabs";

import { RegisterScreen } from "@/components/register-screen";

export default function Attendance() {
  return <RegisterScreen header={(options) => <Tabs.Screen options={options} />} />;
}
