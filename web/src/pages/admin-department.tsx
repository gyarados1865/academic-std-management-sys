import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";

import { ago, plural } from "@shared/format";
import type { AdminDepartmentDetail } from "@shared/types";
import { Back, Place, To } from "../components/about";
import { Avatar } from "../components/avatar";
import { CardHead, Line } from "../components/board";
import { Compare } from "../components/compare";
import { BelowMinimum, Stat } from "../components/stats";
import { SemesterBlock } from "../components/structure";
import { Card, Failed, Loading, PageHeader, buttonClass } from "../components/ui";
import { api } from "../lib/api";
import { useFigures } from "../lib/hooks";

const Found = ({ department }: { department: AdminDepartmentDetail }) => {
  const { id, name, code, head, totals, courses, teachers, requests, minimumAttendance } = department;
  const figures = useFigures({ departmentId: id }).data;
  const waiting = requests.filter(({ status }) => status === "PENDING");
  return (
    <>
      <PageHeader title={name} note={department.description ? `${code}. ${department.description}` : code}>
        <Link to={`/analytics?department=${id}`} className={buttonClass("secondary")}>
          Analytics
        </Link>
      </PageHeader>
      <Place
        facts={[
          ["Head of department", head && <Link to={`/admin/users?user=${head.id}`} className="rounded underline decoration-muted/50 underline-offset-4 hover:decoration-text">{head.name}</Link>, head?.suspendedAt ? <span className="text-danger-text">Suspended</span> : head?.email],
          ["Students", <To to={`/students?departmentId=${id}`}>{plural(totals.students, "student")}</To>, `in ${plural(totals.courses, "course")}`],
          ["Teachers", <To to={`/teachers?departmentId=${id}`}>{plural(totals.teachers, "teacher")}</To>, `for ${plural(totals.subjects, "subject")}`],
          ["Minimum attendance", `${minimumAttendance}%`, waiting.length > 0 ? `${plural(waiting.length, "request")} waiting` : "No requests waiting"],
        ]}
      />
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <Stat label="Attendance" value={figures?.attendance.rate ?? null} unit="%">
          Last 12 months
        </Stat>
        <Stat label="Average result" value={figures?.results.average ?? null} unit="%">
          {Boolean(figures?.results.total) && plural(figures!.results.total, "result")}
        </Stat>
        <Stat label="Passed" value={figures?.results.passRate ?? null} unit="%" />
        <Stat label="Below the minimum" value={figures?.attendance.belowMinimum.total ?? null}>
          {figures && "Students, last 12 months"}
        </Stat>
      </div>

      <div className="mt-3.5 grid items-start gap-3.5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="space-y-3.5">
          {courses.length === 0 ? (
            <Card>
              <CardHead title="Courses" />
              <p className="py-8 text-center text-sm text-muted">No courses yet</p>
            </Card>
          ) : (
            courses.map((course) => (
              <Card key={course.id}>
                <CardHead title={course.name} note={course.code} to={`/courses/${course.id}`} link="Open course" />
                {course.semesters.length === 0 ? (
                  <p className="py-4 text-sm text-muted">No semesters yet</p>
                ) : (
                  <div className="space-y-4">
                    {course.semesters.map((semester) => (
                      <SemesterBlock key={semester.id} semester={semester} />
                    ))}
                  </div>
                )}
              </Card>
            ))
          )}
          {figures && <Compare data={figures} only={["courses", "subjects", "teachers"]} />}
        </div>
        <div className="space-y-3.5">
          <Card>
            <CardHead title="Teachers" to={`/teachers?departmentId=${id}`} />
            {teachers.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No teachers yet</p>
            ) : (
              <ul>
                {teachers.map((teacher) => (
                  <Line
                    key={teacher.id}
                    to={`/teachers/${teacher.id}`}
                    lead={<Avatar person={{ id: teacher.id, name: teacher.name, photoId: teacher.photoId, from: "teachers" }} size={42} />}
                    title={teacher.name}
                    note={teacher.designation ?? teacher.employeeId}
                    value={teacher._count.subjects}
                    valueNote={teacher._count.subjects === 1 ? "subject" : "subjects"}
                  />
                ))}
              </ul>
            )}
          </Card>
          {waiting.length > 0 && (
            <Card>
              <CardHead title="Requests waiting" note="The head of department answers these" />
              <ul>
                {waiting.map(({ id: key, kind, user, semester, createdAt }) => (
                  <Line key={key} title={user.name} note={kind === "teacher" ? "Wants to teach here" : semester ? `${semester.course.name}, ${semester.name}` : user.email} valueNote={ago(createdAt)} />
                ))}
              </ul>
            </Card>
          )}
          {figures && <BelowMinimum data={figures} limit={5} more={`/analytics?department=${id}`} />}
        </div>
      </div>
    </>
  );
};

/** One department as an admin sees it, from its head down to each subject. */
export const AdminDepartment = () => {
  const { id = "" } = useParams();
  const query = useQuery({ queryKey: ["admin", "department", id], queryFn: () => api<{ data: AdminDepartmentDetail }>(`/admin/departments/${encodeURIComponent(id)}`).then(({ data }) => data) });
  if (query.isPending) return <Loading rows={8} />;
  return (
    <>
      <Back to="/admin/departments">Departments</Back>
      {query.error ? <Failed error={query.error} retry={query.refetch} /> : <Found department={query.data} />}
    </>
  );
};
