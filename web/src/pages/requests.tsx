import { useState } from "react";
import { Link } from "react-router";

import { cardWords } from "@shared/card";
import { ago } from "@shared/format";
import { requestPlace } from "@shared/student";
import type { Id, JoinRequest, Options, OwnDepartment } from "@shared/types";
import { PersonLine } from "../components/avatar";
import { form } from "../components/section";
import { Button, Card, Checkbox, Empty, Failed, Input, Loading, Notice, PageHeader, Segmented, StatusDot, buttonClass, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useDepartment, useOptions, useRequests, useSubmit } from "../lib/hooks";

const RequestRow = ({ request, department }: { request: JoinRequest; department: OwnDepartment }) => {
  const toast = useToast();
  const { id, kind, user, semester, record, createdAt, status, suggestedNumber } = request;
  const [number, setNumber] = useState(suggestedNumber ?? "");
  const place = requestPlace({ semester, department });
  const { submit, busy, fields, message } = useSubmit(async (answer: "accept" | "decline") => {
    await api(`/department/requests/${id}/${answer}`, { method: "POST", body: answer === "accept" && !record ? { number } : {} });
    await queryClient.invalidateQueries();
    toast(answer === "accept" ? `${user.name} is now in ${place}` : "Request declined", { saved: answer === "accept" });
  });

  return (
    <li className="border-b border-rule px-5 py-4 last:border-0 max-sm:px-4">
      <form {...form(() => submit("accept"))}>
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <PersonLine person={{ id, name: user.name }} size={42}>
            <span className="block truncate font-medium">{user.name}</span>
            <span className="block truncate text-[13px] leading-5 text-muted">{user.email}</span>
          </PersonLine>
          <span className="flex items-center justify-end gap-2 max-sm:order-last max-sm:*:flex-1">
            {status === "PENDING" ? (
              <Button variant="secondary" disabled={busy} onClick={() => submit("decline")}>
                Decline
              </Button>
            ) : (
              <span className="mr-2">
                <StatusDot tone="red">Declined</StatusDot>
              </span>
            )}
            <Button type="submit" busy={busy}>
              {status === "PENDING" ? "Accept" : "Accept after all"}
            </Button>
          </span>
          <p className="text-sm text-text-2 sm:pl-14">
            <span className="text-text">{kind === "student" ? place : "Wants to join as a teacher"}</span>, {ago(createdAt)}
            <br />
            {record ? (
              <>
                Already here as{" "}
                {kind === "student" ? (
                  <Link to={`/students/${record.id}`} className="rounded text-text underline decoration-muted/50 underline-offset-4 hover:decoration-text">
                    {record.name}
                  </Link>
                ) : (
                  <span className="text-text">{record.name}</span>
                )}
                , <span className="tnum">{record.number}</span>
                {record.semester && `, now in ${record.semester}`}
              </>
            ) : kind === "student" ? (
              "New here. Accepting enrolls them in every subject of the semester"
            ) : (
              "New here. Once accepted, choose which subjects they teach"
            )}
          </p>
          {!record && (
            <div className="sm:w-52">
              <Input label={cardWords[kind].field} value={number} onChange={(event) => setNumber(event.target.value)} error={fields.number} maxLength={40} required className="tnum" />
            </div>
          )}
        </div>
        {message && !fields.number && (
          <div className="mt-3 pl-14 max-sm:pl-0">
            <Notice>{message}</Notice>
          </div>
        )}
      </form>
    </li>
  );
};

/** Which semesters students can find and ask for. */
const OpenSemesters = ({ options }: { options: Options }) => {
  const semesters = options.semesters.filter(({ status }) => status !== "COMPLETED");
  const { submit, busy, message } = useSubmit(async (id: Id, openToRequests: boolean) => {
    const show = (value: boolean) =>
      queryClient.setQueryData<Options>(["options"], (now) => now && { ...now, semesters: now.semesters.map((row) => (row.id === id ? { ...row, openToRequests: value } : row)) });
    show(openToRequests);
    try {
      await api(`/semesters/${id}`, { method: "PATCH", body: { openToRequests } });
    } catch (error) {
      show(!openToRequests);
      throw error;
    }
  });

  return (
    <Card>
      <h2 className="font-medium">Open for enrollment</h2>
      <p className="mt-1 mb-3 text-sm text-text-2">Students can only ask for the semesters you leave open.</p>
      {semesters.length === 0 ? (
        <Link to="/semesters" className={buttonClass("secondary")}>
          Add a semester first
        </Link>
      ) : (
        <ul className="max-h-120 overflow-y-auto">
          {semesters.map(({ id, name, course, status, openToRequests }) => (
            <li key={id} className="border-b border-rule py-1.5 last:border-0">
              <Checkbox
                checked={openToRequests}
                disabled={busy}
                onChange={(event) => submit(id, event.target.checked)}
                label={
                  <span className="flex min-w-0 flex-1 items-baseline gap-2">
                    <span className="truncate">{name}</span>
                    <span className="mr-auto text-muted">{course.code}</span>
                    {status === "UPCOMING" && <span className="text-[13px] text-muted">Upcoming</span>}
                  </span>
                }
              />
            </li>
          ))}
        </ul>
      )}
      {message && (
        <div className="mt-3">
          <Notice>{message}</Notice>
        </div>
      )}
    </Card>
  );
};

export const Requests = () => {
  const requests = useRequests();
  const options = useOptions();
  const department = useDepartment();
  const [status, setStatus] = useState<JoinRequest["status"]>("PENDING");
  const failed = [requests, options, department].find(({ error }) => error);
  if (failed?.error) return <Failed error={failed.error} retry={failed.refetch} />;
  if (!requests.data || !options.data || !department.data) return <Loading rows={8} />;

  const shown = requests.data.filter((request) => request.status === status);

  return (
    <>
      <PageHeader title="Requests" note="Students asking for a semester, and teachers asking to join">
        <Segmented
          label="Show"
          value={status}
          onChange={setStatus}
          options={[
            ["PENDING", "Waiting"],
            ["DECLINED", "Declined"],
          ]}
        />
      </PageHeader>
      <div className="grid grid-cols-1 items-start gap-3.5 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <Card className="overflow-hidden p-0!">
          {shown.length === 0 ? (
            <Empty drawing="graduate" title={status === "PENDING" ? "No requests waiting" : "Nothing declined"}>
              {status === "PENDING" && "When a student chooses one of your semesters, or a teacher wants to join, you decide here."}
            </Empty>
          ) : (
            <ul>
              {shown.map((request) => (
                <RequestRow key={request.id} request={request} department={department.data!} />
              ))}
            </ul>
          )}
        </Card>
        <OpenSemesters options={options.data} />
      </div>
    </>
  );
};
