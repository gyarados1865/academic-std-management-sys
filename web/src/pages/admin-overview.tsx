import { useQuery } from "@tanstack/react-query";
import { Activity, Building2, ChartLine, UserCheck, UserPlus } from "lucide-react";
import { Link } from "react-router";

import { ago, number, shortDay } from "@shared/format";
import { portals } from "@shared/portals";
import type { AdminActivity, AdminOverview as Overview } from "@shared/types";
import { AccountStatus, ApprovalButtons } from "../components/approval";
import { Avatar, PersonLine } from "../components/avatar";
import { Board, CardHead, Line } from "../components/board";
import { Shares } from "../components/charts";
import { Drawing } from "../components/drawing";
import { Hero, HeroChange } from "../components/hero";
import { Banner } from "../components/portal";
import { Tile } from "../components/tile";
import { Card, Failed, Loading, buttonClass } from "../components/ui";
import { api } from "../lib/api";

export const AdminOverview = () => {
  const query = useQuery({ queryKey: ["admin", "overview"], queryFn: () => api<{ data: Overview }>("/admin/overview").then(({ data }) => data) });
  const week = useQuery({ queryKey: ["admin", "activity", "7"], queryFn: () => api<{ data: AdminActivity }>("/admin/activity", { query: { days: 7 } }).then(({ data }) => data) });
  if (query.isPending) return <Loading rows={8} />;
  if (query.error) return <Failed error={query.error} retry={query.refetch} />;

  const { people, totals, waiting, newest } = query.data;
  const all = Object.values(people).reduce((sum, count) => sum + count, 0);
  const kept: [string, number, string][] = [
    ["Departments", totals.departments, "/admin/departments"],
    ["Subjects", totals.classes, "/subjects"],
    ["Attendance marks", totals.attendances, "/attendance/records"],
    ["Results", totals.results, "/results/records"],
  ];

  return (
    <Board
      middleFirst
      lead={
        <Hero
          label="People active"
          period="Last 7 days"
          value={totals.activeUsers}
          compare={
            totals.newUsers ? (
              <>
                <HeroChange up>{totals.newUsers} new</HeroChange>
                {totals.newUsers === 1 ? "account" : "accounts"} this week
              </>
            ) : (
              "No new accounts this week"
            )
          }
          points={(week.data?.daily ?? []).map(({ date, active }) => ({ label: shortDay(date), title: shortDay(date), value: active }))}
          name="People active each day"
          links={[
            { to: "/admin/users?status=waiting", label: "Approve", icon: UserCheck, count: totals.waiting },
            { to: "/admin/departments", label: "Departments", icon: Building2, count: totals.headless },
            { to: "/analytics", label: "Analytics", icon: ChartLine },
            { to: "/admin/activity", label: "Activity", icon: Activity },
          ]}
        />
      }
      under={
        <Card>
          <CardHead title="People by portal" note={`${number(all)} active ${all === 1 ? "account" : "accounts"}`} />
          <Shares
            name="People by portal"
            parts={[
              { label: "Students", value: people.student, tone: "accent" },
              { label: "Teachers", value: people.teacher, tone: "accent" },
              { label: "HODs", value: people.hod, tone: "accent" },
              { label: "Admins", value: people.admin, tone: "accent" },
            ]}
          />
        </Card>
      }
      side={
        <>
          <Card>
            <CardHead title="This week" />
            <div className="grid grid-cols-2 gap-3">
              <Tile to="/admin/users" tone="violet" icon={UserPlus} title={`${number(totals.newUsers)} new`}>
                {totals.newUsers === 1 ? "Account" : "Accounts"} created
              </Tile>
              <Tile to="/admin/departments" tone="peach" icon={Building2} title={!totals.departments ? "No departments" : totals.headless ? `${number(totals.headless)} without a head` : "All led"}>
                {!totals.departments ? "Add the first one" : totals.headless ? `${totals.headless === 1 ? "Department needs" : "Departments need"} someone` : "Every department has a head"}
              </Tile>
            </div>
            <dl className="mt-4">
              {kept.map(([label, count, to]) => (
                <div key={label} className="flex border-b border-rule py-2.5 last:border-0 last:pb-0">
                  <dt className="mr-auto text-text-2">
                    <Link to={to} className="rounded underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:text-text hover:decoration-muted">
                      {label}
                    </Link>
                  </dt>
                  <dd className="tnum font-medium">{number(count)}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <Card>
            <CardHead title="Newest accounts" to="/admin/users" />
            <ul>
              {newest.map((user) => (
                <Line
                  key={user.id}
                  to={`/admin/users?user=${user.id}`}
                  lead={<Avatar person={{ ...user, from: "users" }} size={42} />}
                  title={user.name}
                  note={`${portals[user.role].label}, ${ago(user.createdAt)}`}
                  valueNote={
                    <span className="text-text">
                      <AccountStatus user={user} />
                    </span>
                  }
                />
              ))}
            </ul>
          </Card>
        </>
      }
    >
      <Banner
        portal="admin"
        title={totals.waiting ? `${totals.waiting} ${totals.waiting === 1 ? "account is" : "accounts are"} waiting for you` : "Nobody is waiting"}
        note={totals.waiting ? "They get in once you approve them" : "New accounts appear here for your approval"}
      >
        {totals.waiting > 0 && (
          <Link to="/admin/users?status=waiting" className={buttonClass()}>
            Look at all
          </Link>
        )}
      </Banner>
      <Card>
        <CardHead title="Waiting for approval" />
        {waiting.length === 0 ? (
          <div className="flex flex-col items-center px-6 pt-2 pb-6 text-center text-sm text-muted">
            <Drawing name="graduate" className="mb-4 w-40" />
            Everyone has an answer
          </div>
        ) : (
          <ul>
            {waiting.map((user) => (
              <li key={user.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-rule py-3.5 last:border-0 last:pb-0">
                <span className="min-w-0 flex-1 basis-56">
                  <PersonLine person={{ ...user, from: "users" }} size={42}>
                    <span className="block truncate">
                      <span className="font-medium">{user.name}</span>
                      <span className="ml-2 text-[13px] text-text-2">{portals[user.role].label}</span>
                    </span>
                    <span className="block truncate text-[13px] leading-5 text-muted">{user.email}</span>
                  </PersonLine>
                </span>
                <ApprovalButtons user={user} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Board>
  );
};
