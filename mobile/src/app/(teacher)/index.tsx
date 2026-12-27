import { longDay, percent, plural, today } from "@shared/format";
import { isNewDepartment } from "@shared/setup";
import type { Analytics } from "@shared/types";
import CalendarCheck from "lucide-react-native/icons/calendar-check";
import CalendarDays from "lucide-react-native/icons/calendar-days";
import ChartLine from "lucide-react-native/icons/chart-line";
import GraduationCap from "lucide-react-native/icons/graduation-cap";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import UserCheck from "lucide-react-native/icons/user-check";
import { View } from "react-native";

import { Avatar } from "@/components/avatar";
import { CardHead } from "@/components/board";
import { Classes, Figures, isMarked, useTerm } from "@/components/figures";
import { JoinDepartment } from "@/components/join-department";
import { Banner } from "@/components/portal";
import { Tile, Tiles, WideTile } from "@/components/tile";
import { Card, Empty, Failed, Loading, Page } from "@/components/ui";
import { useOptions, useOwnCard, useTeacherHome } from "@/lib/hooks";

/** The next thing to do today: a register, marks, or nothing at all. */
const Today = ({ data }: { data: Analytics }) => {
  const { classes, results } = data;
  const waiting = classes.filter((row) => !isMarked(row));
  const [next] = waiting;
  return (
    <Card>
      <CardHead title="Today" note={longDay(today())} />
      <Tiles>
        <Tile to="/attendance" tone="violet" icon={UserCheck} title="Mark a class">
          {waiting.length ? `${plural(waiting.length, "register")} left` : classes.length ? "All done today" : "Nobody to mark yet"}
        </Tile>
        <Tile to="/results" tone="peach" icon={NotebookPen} title="Enter marks">
          {results.total ? `${percent(results.average)} average` : "No results yet"}
        </Tile>
      </Tiles>
      <View style={{ marginTop: 10 }}>
        {next ? (
          <WideTile to={`/attendance?subject=${next.id}`} tone="lime" icon={CalendarDays} title={next.name}>
            {`${next.code}, ${next.marked ? `${next.marked} of ${next.students} marked` : `${plural(next.students, "student")} to mark`}`}
          </WideTile>
        ) : (
          <WideTile tone="lime" icon={CalendarCheck} title={classes.length ? "Every register is marked" : "No students yet"}>
            {classes.length ? "Nothing left for today" : "They come with the semester of your subjects"}
          </WideTile>
        )}
      </View>
    </Card>
  );
};

export default function TeacherOverview() {
  const { person, name } = useOwnCard();
  const home = useTeacherHome();
  const analytics = useTerm();
  const options = useOptions();
  const refresh = () => Promise.all([home.refetch(), analytics.refetch(), options.refetch()]);
  const failed = [home, analytics, options].find(({ data, error }) => !data && error)?.error;
  const { data } = analytics;

  if (failed || !home.data || !data || !options.data)
    return (
      <Page refresh={refresh} refreshing={analytics.isRefetching}>
        {failed ? <Failed error={failed} retry={refresh} /> : <Loading rows={8} />}
      </Page>
    );

  const places = home.data.records.filter(({ isActive }) => isActive);
  if (!options.data.subjects.length && isNewDepartment(data))
    return (
      <Page refresh={refresh} refreshing={home.isRefetching}>
        <Banner portal="teacher" lead={<Avatar person={person} size={48} />} title={name} note={places.length ? places.map(({ department }) => department.name).join(", ") : "Join your department to get your subjects"} />
        {places.length ? (
          <Card>
            <Empty drawing="register" title="You don't have a subject yet">
              {`${places[0]!.department.head ?? "The head of department"} chooses who teaches what. Your registers and marksheets appear here as soon as you get a subject.`}
            </Empty>
          </Card>
        ) : (
          <JoinDepartment home={home.data} />
        )}
      </Page>
    );

  return (
    <Page refresh={refresh} refreshing={analytics.isRefetching}>
      <Figures
        data={data}
        links={[
          { to: "/attendance", label: "Register", icon: UserCheck },
          { to: "/results", label: "Marks", icon: NotebookPen },
          { to: "/students", label: "Students", icon: GraduationCap },
          { to: "/analytics", label: "Analytics", icon: ChartLine },
        ]}
      >
        <Today data={data} />
        <Classes data={data} note={`${plural(data.counts.students, "student")} in ${places.map(({ department }) => department.name).join(" and ") || "your classes"}`} />
      </Figures>
    </Page>
  );
}
