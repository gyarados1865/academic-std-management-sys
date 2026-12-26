import { Stack, useRouter } from "expo-router";

import { Button, Empty } from "@/components/ui";

export default function NotFound() {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: "Not found" }} />
      <Empty drawing="search" title="This page doesn't exist" action={<Button onPress={() => router.replace("/")}>Go to overview</Button>} />
    </>
  );
}
