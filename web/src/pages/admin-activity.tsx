import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { activityLabel, activityTotalLabel, ago, number, shortDay } from "@shared/format";
import type { AdminActivity as Activity } from "@shared/types";
import { ChartCard, LineChart } from "../components/charts";
import { Stat } from "../components/stats";
import { Card, Failed, Loading, PageHeader, Segmented } from "../components/ui";
import { api } from "../lib/api";
import { useUrlState, useUser } from "../lib/hooks";
import { NotFound } from "./problem";

export const AdminActivity = () => {
  const { role } = useUser();
  return role === "admin" ? <Overview /> : <NotFound />;
};

const Overview = () => {
  const url = useUrlState();
  const days = url.get("days") || "30";
  const query = useQuery({
    queryKey: ["admin", "activity", days],
    queryFn: () => api<{ data: Activity }>("/admin/activity", { query: { days } }).then(({ data }) => data),
    placeholderData: keepPreviousData,
  });
  const data = query.data;

  return (
    <>
      <PageHeader title="Activity" note="How the whole site is being used. Days are in UTC.">
        <Segmented
          label="Period"
          value={days}
          onChange={(value) => url.set({ days: value })}
          options={[
            ["7", "7 days"],
            ["30", "30 days"],
            ["90", "90 days"],
          ]}
        />
      </PageHeader>
      {query.error && !data ? (
        <Failed error={query.error} retry={query.refetch} />
      ) : !data ? (
        <Loading rows={8} />
      ) : (
        <div className={`space-y-4 transition-opacity duration-150 ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Stat label="Accounts" value={data.totals.users} />
            <Stat label="New accounts" value={data.totals.newUsers}>
              in the last {data.days} days
            </Stat>
            <Stat label="People active" value={data.totals.activeUsers}>
              in the last {data.days} days
            </Stat>
            <Stat label="Suspended" value={data.totals.suspended} />
          </div>
          <ChartCard
            title="People active each day"
            empty="No activity yet"
            columns={[{ label: "Day" }, { label: "Active", numeric: true }, { label: "New accounts", numeric: true }]}
            rows={data.daily.map(({ date, active, signUps }) => [shortDay(date), number(active), number(signUps)])}
          >
            <LineChart
              zero
              name="People active each day"
              points={data.daily.map(({ date, active, signUps }) => ({
                label: shortDay(date),
                title: shortDay(date),
                value: active,
                detail: `${number(signUps)} new ${signUps === 1 ? "account" : "accounts"}`,
              }))}
            />
          </ChartCard>
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <Card>
              <h2 className="mb-2 font-medium">What people did</h2>
              {data.actions.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">Nothing in this period</p>
              ) : (
                <ul>
                  {data.actions.map((action) => (
                    <li key={`${action.action} ${action.resource}`} className="flex gap-4 border-b border-line py-2 text-sm last:border-0">
                      <span className="mr-auto">{activityTotalLabel(action)}</span>
                      <span className="tnum font-mono text-[13px]">{number(action.count)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <h2 className="mb-2 font-medium">Latest</h2>
              {data.recent.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">Nothing yet</p>
              ) : (
                <ul>
                  {data.recent.map((event) => (
                    <li key={event.id} className="flex gap-4 border-b border-line py-2 text-sm last:border-0">
                      <span className="mr-auto min-w-0">
                        {activityLabel(event)}
                        <span className="block truncate text-[13px] text-muted">{event.user?.email ?? "Deleted account"}</span>
                      </span>
                      <span className="whitespace-nowrap text-muted">{ago(event.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      )}
    </>
  );
};
