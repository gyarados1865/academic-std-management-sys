import { longDay, number, plural, today } from "@shared/format";
import { isNewDepartment, setupSteps } from "@shared/setup";
import type { Analytics, Options, OwnDepartment } from "@shared/types";
import { useRouter } from "expo-router";
import CalendarCheck from "lucide-react-native/icons/calendar-check";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import ChartLine from "lucide-react-native/icons/chart-line";
import Check from "lucide-react-native/icons/check";
import GraduationCap from "lucide-react-native/icons/graduation-cap";
import LibraryBig from "lucide-react-native/icons/library-big";
import Presentation from "lucide-react-native/icons/presentation";
import UserPlus from "lucide-react-native/icons/user-plus";
import { View } from "react-native";

import { CardHead } from "@/components/board";
import { Drawing } from "@/components/drawing";
import { Classes, Figures, useTerm } from "@/components/figures";
import { Text } from "@/components/text";
import { Tile, Tiles, WideTile } from "@/components/tile";
import { useToast } from "@/components/toast";
import { Button, Card, Failed, Loading, Notice, Page, Row } from "@/components/ui";
import { api, queryClient } from "@/lib/api";
import { useDepartment, useOptions, useSubmit } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

const Setup = ({ department }: { department: OwnDepartment }) => {
  const router = useRouter();
  const colors = useColors();
  const toast = useToast();
  const { submit, busy, message } = useSubmit(async () => {
    await api("/department/sample-data", { method: "POST" });
    await queryClient.invalidateQueries();
    toast("Sample data added. Clear it any time under Department");
  });
  const steps = setupSteps(department);
  const current = steps.findIndex((step) => !step.done);

  return (
    <>
      <View style={{ alignItems: "center", paddingTop: 4 }}>
        <Drawing name="school" width={210} />
      </View>
      <View style={{ paddingHorizontal: 4 }}>
        <Text medium size="xl" accessibilityRole="header">
          {department.name}
        </Text>
        <Text tone="text2" style={{ marginTop: 4 }}>
          Five short steps, and your teachers can start marking
        </Text>
      </View>
      <Card flush>
        {steps.map(({ to, label, note, done }, index) => (
          <Row key={to} last={index === steps.length - 1} accessibilityLabel={`${label}${done ? ", done" : ""}`} onPress={() => router.navigate(to === "requests" || to === "teachers" ? `/hod/${to}` : `/records/${to}`)} style={{ minHeight: 70 }}>
            <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.raised }}>
              {done ? (
                <Check size={18} strokeWidth={2} color={colors.present} />
              ) : (
                <Text medium tnum>
                  {index + 1}
                </Text>
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text tone={done ? "muted" : "text"}>{label}</Text>
              <Text size="sm" tone="muted">
                {note}
              </Text>
            </View>
            {index === current && (
              <Text medium tone="accentText">
                Start
              </Text>
            )}
          </Row>
        ))}
      </Card>
      {!department._count.courses && !department._count.teachers && (
        <>
          <Text size="sm" tone="text2" style={{ marginTop: 8, marginLeft: 4 }}>
            Just looking around? Fill the department with an example term.
          </Text>
          <Button variant="secondary" busy={busy} onPress={() => submit()}>
            {busy ? "Adding" : "Add sample data"}
          </Button>
          {message ? <Notice>{message}</Notice> : null}
        </>
      )}
    </>
  );
};

/** Who is waiting, and what still needs a teacher. */
const Desk = ({ data, department, options }: { data: Analytics; department: OwnDepartment; options: Options }) => {
  const requests = department._count.joinRequests;
  const open = options.subjects.filter(({ teacherId, semesterId }) => !teacherId && options.semesters.find(({ id }) => id === semesterId)?.status !== "COMPLETED").length;
  const { classes, markedToday } = data.counts;
  const done = markedToday === classes;
  return (
    <Card>
      <CardHead title="Your desk" note={longDay(today())} />
      <Tiles>
        <Tile to="/hod/requests" tone="violet" icon={UserPlus} title={requests ? `${number(requests)} waiting` : "No requests"}>
          {requests ? "Asking to be let in" : "Nobody is waiting"}
        </Tile>
        <Tile to="/records/subjects" tone="peach" icon={Presentation} title={open ? `${number(open)} without a teacher` : "All taught"}>
          {open ? `${open === 1 ? "Subject needs" : "Subjects need"} someone` : "Every subject has a teacher"}
        </Tile>
      </Tiles>
      <View style={{ marginTop: 10 }}>
        <WideTile to="/registers" tone="lime" icon={done ? CalendarCheck : CalendarDays} title={`${number(markedToday)} of ${plural(classes, "register")} marked`}>
          {done ? "Every teacher is done for today" : "So far today"}
        </WideTile>
      </View>
    </Card>
  );
};

export default function HeadOverview() {
  const analytics = useTerm();
  const options = useOptions();
  const department = useDepartment();
  const refresh = () => Promise.all([analytics.refetch(), options.refetch(), department.refetch()]);
  const failed = [analytics, options, department].find(({ data, error }) => !data && error)?.error;
  const { data } = analytics;

  return (
    <Page refresh={refresh} refreshing={analytics.isRefetching}>
      {failed ? (
        <Failed error={failed} retry={refresh} />
      ) : !data || !options.data || !department.data ? (
        <Loading rows={8} />
      ) : isNewDepartment(data) ? (
        <Setup department={department.data} />
      ) : (
        <Figures
          data={data}
          links={[
            { to: "/hod/requests", label: "Requests", icon: UserPlus, count: department.data._count.joinRequests },
            { to: "/hod/students", label: "Students", icon: GraduationCap },
            { to: "/records/subjects", label: "Subjects", icon: LibraryBig },
            { to: "/analytics", label: "Analytics", icon: ChartLine },
          ]}
        >
          <Desk data={data} department={department.data} options={options.data} />
          <Classes data={data} note={`${plural(department.data._count.students, "student")} and ${plural(department.data._count.teachers, "teacher")} in ${department.data.name}`} />
        </Figures>
      )}
    </Page>
  );
}
