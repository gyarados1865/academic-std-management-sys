import { lazy } from "react";
import { Outlet, ScrollRestoration, createBrowserRouter } from "react-router";

import { Shell } from "./components/shell";
import { ResetPassword, SignIn, SignUp } from "./pages/auth";
import { Landing } from "./pages/landing";
import { Crashed, NotFound } from "./pages/problem";

/** Pages behind the sign-in load when they are first opened. */
const page = <Name extends string>(load: () => Promise<Record<Name, () => React.ReactNode>>, name: Name) =>
  lazy(() => load().then((module) => ({ default: module[name] })));

const Overview = page(() => import("./pages/overview"), "Overview");
const Attendance = page(() => import("./pages/attendance"), "Attendance");
const Results = page(() => import("./pages/results"), "Results");
const Analytics = page(() => import("./pages/analytics"), "Analytics");
const Student = page(() => import("./pages/student"), "Student");
const Teacher = page(() => import("./pages/teacher"), "Teacher");
const Subject = page(() => import("./pages/subject"), "Subject");
const Course = page(() => import("./pages/course"), "Course");
const AdminDepartment = page(() => import("./pages/admin-department"), "AdminDepartment");
const Account = page(() => import("./pages/account"), "Account");
const AdminUsers = page(() => import("./pages/admin-users"), "AdminUsers");
const AdminActivity = page(() => import("./pages/admin-activity"), "AdminActivity");
const AdminOverview = page(() => import("./pages/admin-overview"), "AdminOverview");
const Requests = page(() => import("./pages/requests"), "Requests");
const Cards = page(() => import("./pages/cards"), "Cards");
const OwnCard = page(() => import("./pages/cards"), "OwnCard");
const Department = page(() => import("./pages/department"), "Department");
const AdminDepartments = page(() => import("./pages/admin-departments"), "AdminDepartments");
const studentPages = () => import("./pages/student-portal");
const StudentOverview = page(studentPages, "StudentOverview");
const StudentAttendance = page(studentPages, "StudentAttendance");
const StudentResults = page(studentPages, "StudentResults");
const Enroll = page(() => import("./pages/enroll"), "Enroll");
const Records = lazy(() => import("./pages/records").then((module) => ({ default: module.Records })));

/** New pages open at the top, and going back returns to where you were. */
const Root = () => (
  <>
    <ScrollRestoration />
    <Outlet />
  </>
);

// Without a key, every fresh visit counts as the same page and opens where the last one was left.
if (!history.state?.key) history.replaceState({ ...history.state, key: Math.random().toString(36).slice(2) }, "");

export const router = createBrowserRouter([
  {
    element: <Root />,
    errorElement: <Crashed />,
    children: [
      { path: "/", element: <Landing /> },
      { path: "/sign-in", element: <SignIn /> },
      { path: "/sign-up", element: <SignUp /> },
      { path: "/reset-password", element: <ResetPassword /> },
      {
        element: <Shell />,
        children: [
          {
            errorElement: <Crashed />,
            children: [
              { path: "/overview", element: <Overview /> },
              { path: "/attendance", element: <Attendance /> },
              { path: "/attendance/records", element: <Records key="attendances" name="attendances" /> },
              { path: "/results", element: <Results /> },
              { path: "/results/records", element: <Records key="results" name="results" /> },
              { path: "/analytics", element: <Analytics /> },
              { path: "/students", element: <Records key="students" name="students" /> },
              { path: "/students/:id", element: <Student /> },
              { path: "/teachers", element: <Records key="teachers" name="teachers" /> },
              { path: "/teachers/:id", element: <Teacher /> },
              { path: "/enrollments", element: <Records key="enrollments" name="enrollments" /> },
              { path: "/courses", element: <Records key="courses" name="courses" /> },
              { path: "/courses/:id", element: <Course /> },
              { path: "/semesters", element: <Records key="semesters" name="semesters" /> },
              { path: "/subjects", element: <Records key="subjects" name="subjects" /> },
              { path: "/subjects/:id", element: <Subject /> },
              { path: "/requests", element: <Requests /> },
              { path: "/cards", element: <Cards /> },
              { path: "/card", element: <OwnCard /> },
              { path: "/department", element: <Department /> },
              { path: "/student", element: <StudentOverview /> },
              { path: "/student/attendance", element: <StudentAttendance /> },
              { path: "/student/results", element: <StudentResults /> },
              { path: "/student/enroll", element: <Enroll /> },
              { path: "/student/card", element: <OwnCard /> },
              { path: "/account", element: <Account /> },
              { path: "/admin", element: <AdminOverview /> },
              { path: "/admin/users", element: <AdminUsers /> },
              { path: "/admin/departments", element: <AdminDepartments /> },
              { path: "/admin/departments/:id", element: <AdminDepartment /> },
              { path: "/admin/activity", element: <AdminActivity /> },
            ],
          },
        ],
      },
      { path: "*", element: <NotFound /> },
    ],
  },
]);
