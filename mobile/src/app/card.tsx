import { Stack } from "expo-router";

import { OwnCard } from "@/components/id-card";
import { Failed, Loading, Page } from "@/components/ui";
import { useOwnCard, useStudentHome } from "@/lib/hooks";

export default function YourCard() {
  const home = useStudentHome();
  const card = useOwnCard();
  return (
    <Page refresh={home.refetch} refreshing={home.isRefetching}>
      <Stack.Screen options={{ title: "Your card" }} />
      {home.isPending ? <Loading rows={5} /> : home.error ? <Failed error={home.error} retry={home.refetch} /> : <OwnCard card={card} />}
    </Page>
  );
}
