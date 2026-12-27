import { OwnCard } from "@/components/id-card";
import { Failed, Loading, Page } from "@/components/ui";
import { useOwnCard, useStudentHome, useTeacherHome, useUser } from "@/lib/hooks";

export default function YourCard() {
  const { role } = useUser();
  const student = useStudentHome(role === "student");
  const teacher = useTeacherHome(role === "teacher");
  // Heads keep their own details, so there is nothing to wait for.
  const home = role === "student" ? student : role === "teacher" ? teacher : null;
  const card = useOwnCard();
  return (
    <Page refresh={home?.refetch} refreshing={home?.isRefetching}>
      {home?.isPending ? <Loading rows={5} /> : home?.error && !home.data ? <Failed error={home.error} retry={home.refetch} /> : <OwnCard card={card} />}
    </Page>
  );
}
