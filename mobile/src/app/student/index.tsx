import { gradeLabel, longDay, shortDay, today, weekday } from "@shared/format";
import { ownPhotoPath } from "@shared/people";
import { allowanceLine, classToWatch, countParts, isCurrent, scoreOf, summaryOf } from "@shared/student";
import { weeklyPoints } from "@shared/trend";
import type { StudentHome } from "@shared/types";
import BookOpen from "lucide-react-native/icons/book-open";
import CalendarCheck from "lucide-react-native/icons/calendar-check";
import CircleUser from "lucide-react-native/icons/circle-user";
import NotebookPen from "lucide-react-native/icons/notebook-pen";
import Search from "lucide-react-native/icons/search";
import TriangleAlert from "lucide-react-native/icons/triangle-alert";
import UserCheck from "lucide-react-native/icons/user-check";
import { View } from "react-native";

import { Avatar } from "@/components/avatar";
import { CardHead, Line, Quiet } from "@/components/board";
import { Shares } from "@/components/charts";
import { ClassRow, NoRecords, StudentPage } from "@/components/student";
import { Hero, HeroPill } from "@/components/hero";
import { Mark } from "@/components/marks";
import { Banner } from "@/components/portal";
import { Text } from "@/components/text";
import { Tile, Tiles, WideTile } from "@/components/tile";
import { Card } from "@/components/ui";
import { useUser } from "@/lib/hooks";
import { useColors } from "@/lib/theme";

const Overview = ({ home }: { home: StudentHome }) => {
  const { name } = useUser();
  const colors = useColors();
  const { records, classes, days } = home;
  const [record] = records;
  const { counts, total, rate, average, results, current, below } = summaryOf(home);
  const now = classes.filter(isCurrent);
  const marked = classes.filter(({ result }) => result).sort((a, b) => b.result!.updatedAt.localeCompare(a.result!.updatedAt));
  const watch = classToWatch(now);

  const banner = (
    <Banner
      portal="student"
      lead={record && <Avatar person={record} path={ownPhotoPath(record)} size={48} />}
      title={record?.name ?? name}
      note={record ? `${record.registrationNumber}, ${record.department}` : longDay(today())}
    />
  );
  if (!record)
    return (
      <>
        {banner}
        <NoRecords />
      </>
    );

  return (
    <>
      <Hero
        label="Your attendance"
        period="All classes"
        value={rate}
        unit="%"
        pill={total ? <HeroPill good={!below.length}>{below.length ? `Below in ${below.length === 1 ? below[0]!.code : `${below.length} classes`}` : "Above the minimum"}</HeroPill> : null}
        compare={total ? `${total} ${total === 1 ? "class" : "classes"}` : "Nothing marked yet"}
        points={weeklyPoints(days)}
        pointUnit="%"
        name="Your attendance by week"
        links={[
          { to: "/student/attendance", label: "Attendance", icon: UserCheck },
          { to: "/student/results", label: "Results", icon: NotebookPen },
          { to: "/student/classes", label: "Classes", icon: Search },
          { to: "/account", label: "Account", icon: CircleUser },
        ]}
      />
      <Card>
        <CardHead title="This term" note={longDay(today())} />
        <Tiles>
          <Tile to="/student/results" tone="violet" icon={NotebookPen} title={average === null ? "Results" : `${average}% average`}>
            {results ? `${results} ${results === 1 ? "subject" : "subjects"} marked` : "Nothing marked yet"}
          </Tile>
          <Tile to="/student/classes" tone="peach" icon={BookOpen} title={`${current} ${current === 1 ? "class" : "classes"} now`}>
            Find another one
          </Tile>
        </Tiles>
        {watch && (
          <View style={{ marginTop: 10 }}>
            <WideTile to={`/student/attendance?class=${watch.row.id}`} tone={watch.below ? "peach" : "lime"} icon={watch.below ? TriangleAlert : CalendarCheck} title={watch.row.name}>
              {allowanceLine(watch.row.attendance, watch.row.minimumAttendance)}
            </WideTile>
          </View>
        )}
      </Card>
      {banner}
      <Card>
        <CardHead title="Your classes" to="/student/classes" link="Find a class" />
        {now.length ? now.map((row, index) => <ClassRow key={row.id} row={row} home={home} index={index} />) : <Quiet>You aren't enrolled in a class at the moment</Quiet>}
      </Card>
      {total > 0 && (
        <Card>
          <CardHead title="Your marks" note="Late still counts as attended" />
          <Shares name="Your marks" parts={countParts(counts)} />
        </Card>
      )}
      <Card>
        <CardHead title="Latest results" to="/student/results" />
        {marked.slice(0, 4).map(({ id, code, name: subject, result }) => (
          <Line key={id} icon={NotebookPen} title={subject} note={code} value={gradeLabel(result!.grade)} valueNote={`${scoreOf(result!)}%`} bad={result!.grade === "F"} />
        ))}
        {!marked.length && <Quiet>No results yet</Quiet>}
      </Card>
      <Card>
        <CardHead title="Last classes" to="/student/attendance" />
        {days.slice(0, 6).map(({ id, date, status, subject }, index) => (
          <View key={id} style={{ height: 48, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: index ? 1 : 0, borderColor: colors.rule }}>
            <Text size="sm" tnum tone="muted" style={{ width: 78 }}>
              {weekday(date)} {shortDay(date)}
            </Text>
            <Text numberOfLines={1} style={{ flex: 1 }}>
              {subject}
            </Text>
            <Mark status={status} drawn delay={200 + index * 60} />
          </View>
        ))}
        {!days.length && <Quiet>Nothing marked yet</Quiet>}
      </Card>
    </>
  );
};

export default function StudentOverview() {
  return <StudentPage>{(home) => <Overview home={home} />}</StudentPage>;
}
