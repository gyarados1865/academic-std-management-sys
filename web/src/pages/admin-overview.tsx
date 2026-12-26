import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router";

import { ago, number } from "@shared/format";
import { portals } from "@shared/portals";
import type { AdminOverview as Overview } from "@shared/types";
import { ApprovalButtons, AccountStatus } from "../components/approval";
import { PersonLine } from "../components/avatar";
import { Drawing } from "../components/drawing";
import { Meter } from "../components/meter";
import { Banner } from "../components/portal";
import { Stat } from "../components/stats";
import { Card, Failed, Loading, buttonClass } from "../components/ui";
import { api } from "../lib/api";

const more = "inline-flex items-center gap-1 rounded text-sm text-accent-text transition-colors duration-150 hover:text-accent [&_svg]:transition-transform [&_svg]:duration-150 hover:[&_svg]:translate-x-0.5";

export const AdminOverview = () => {
  const query = useQuery({ queryKey: ["admin", "overview"], queryFn: () => api<{ data: Overview }>("/admin/overview").then(({ data }) => data) });
  if (query.isPending) return <Loading rows={8} />;
  if (query.error) return <Failed error={query.error} retry={query.refetch} />;

  const { people, totals, waiting, newest } = query.data;
  const all = people.student + people.teacher + people.admin;
  const kept: [string, number][] = [
    ["Classes", totals.classes],
    ["Attendance marks", totals.attendances],
    ["Results", totals.results],
  ];

  return (
    <>
      <Banner
        portal="admin"
        title={totals.waiting ? `${totals.waiting} ${totals.waiting === 1 ? "account is" : "accounts are"} waiting for you` : "Nobody is waiting"}
        note={totals.waiting ? "New students and teachers get in once you approve them" : "New accounts appear here for your approval"}
      >
        {totals.waiting > 0 && (
          <Link to="/admin/users?status=waiting" className={buttonClass()}>
            Look at all
          </Link>
        )}
      </Banner>

      <div className="grid grid-cols-2 gap-4 max-sm:gap-3 lg:grid-cols-4">
        <Stat label="Active accounts" value={all} />
        <Stat label="New this week" value={totals.newUsers} />
        <Stat label="Used this week" value={totals.activeUsers} />
        <Stat label="Suspended" value={totals.suspended} />
      </div>

      <div className="mt-4 grid grid-cols-1 items-start gap-4 max-sm:mt-3 max-sm:gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <div className="space-y-4 max-sm:space-y-3">
          <Card className="px-0! pb-0!">
            <h2 className="mb-3 px-5 font-medium">Waiting for approval</h2>
            {waiting.length === 0 ? (
              <div className="flex flex-col items-center px-6 pt-2 pb-9 text-center text-sm text-muted">
                <Drawing name="graduate" className="mb-4 w-40" />
                Everyone has an answer
              </div>
            ) : (
              <ul className="border-t border-rule">
                {waiting.map((user) => (
                  <li key={user.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-rule px-5 py-3.5 last:border-0">
                    <span className="min-w-0 flex-1 basis-64">
                      <PersonLine person={user} size={40}>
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
          <Card>
            <div className="mb-2 flex items-center">
              <h2 className="mr-auto font-medium">Newest accounts</h2>
              <Link to="/admin/users" className={more}>
                All users <ArrowRight size={16} strokeWidth={1.5} aria-hidden />
              </Link>
            </div>
            <ul>
              {newest.map((user) => (
                <li key={user.id} className="flex items-center gap-4 border-b border-rule py-2.5 last:border-0">
                  <span className="min-w-0 flex-1">
                    <PersonLine person={user} size={36}>
                      <span className="block truncate">{user.name}</span>
                      <span className="block truncate text-[13px] leading-5 text-muted">
                        {portals[user.role].label}, {ago(user.createdAt)}
                      </span>
                    </PersonLine>
                  </span>
                  <span className="text-sm">
                    <AccountStatus user={user} />
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="space-y-4 max-sm:space-y-3">
          <Card>
            <h2 className="mb-4 font-medium">People by portal</h2>
            <ul className="space-y-4">
              {(["student", "teacher", "admin"] as const).map((portal, index) => (
                <li key={portal}>
                  <Link to={`/admin/users?role=${portal}`} className="group block rounded">
                    <span className="flex items-baseline text-sm">
                      <span className="mr-auto decoration-muted/50 underline-offset-4 group-hover:underline">{portals[portal].label}s</span>
                      <span className="tnum font-mono text-[13px]">{number(people[portal])}</span>
                    </span>
                    <Meter value={all ? (people[portal] / all) * 100 : 0} delay={index * 80} className="mt-1.5" />
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <h2 className="mb-2 font-medium">Kept on the site</h2>
            <dl>
              {kept.map(([label, count]) => (
                <div key={label} className="flex border-b border-rule py-2.5 text-sm last:border-0 last:pb-0">
                  <dt className="mr-auto text-text-2">{label}</dt>
                  <dd className="tnum font-mono text-[13px]">{number(count)}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
};
