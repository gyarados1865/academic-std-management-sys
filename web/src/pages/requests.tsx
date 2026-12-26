import { useState } from "react";
import { Link } from "react-router";

import { ago } from "@shared/format";
import type { JoinRequest, Options } from "@shared/types";
import { PersonLine } from "../components/avatar";
import { Button, Card, Checkbox, Empty, Failed, Loading, Notice, PageHeader, Segmented, StatusDot, buttonClass, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useOptions, useRequests, useSubmit } from "../lib/hooks";

const Match = ({ request: { match, registrationNumber } }: { request: JoinRequest }) => {
  const student = match.student && (
    <Link to={`/students/${match.student.id}`} className="rounded text-text underline decoration-muted/50 underline-offset-4 hover:decoration-text">
      {match.student.name}
    </Link>
  );
  if (match.kind === "email") return <>Already in your records as {student}</>;
  if (match.kind === "link") return <>{registrationNumber} is {student} in your records. Accepting saves this email address there, which shows them that record</>;
  if (match.kind === "clash") return <span className="text-danger-text">{registrationNumber} is {student} in your records, with another email address. Change the address there first if it's the same person</span>;
  return <>New to your records. Accepting adds them as {registrationNumber}</>;
};

const RequestRow = ({ request }: { request: JoinRequest }) => {
  const toast = useToast();
  const { user, subject, createdAt, status, match, id } = request;
  const { submit, busy, message } = useSubmit(async (answer: "accept" | "decline") => {
    await api(`/requests/${id}/${answer}`, { method: "POST" });
    await queryClient.invalidateQueries();
    toast(answer === "accept" ? `${user.name} is now in ${subject.name}` : "Request declined", { saved: answer === "accept" });
  });

  return (
    <li className="border-b border-rule px-5 py-4 last:border-0 max-sm:px-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="min-w-0 flex-1 basis-64">
          <PersonLine person={{ id, name: user.name }} size={40}>
            <span className="block truncate font-medium">{user.name}</span>
            <span className="block truncate text-[13px] leading-5 text-muted">{user.email}</span>
          </PersonLine>
        </span>
        <span className="flex gap-2">
          {status === "PENDING" ? (
            <Button variant="secondary" busy={busy} onClick={() => submit("decline")}>
              Decline
            </Button>
          ) : (
            <span className="mr-2 flex items-center">
              <StatusDot tone="red">Declined</StatusDot>
            </span>
          )}
          <Button busy={busy} disabled={match.kind === "clash"} onClick={() => submit("accept")}>
            {status === "PENDING" ? "Accept" : "Accept after all"}
          </Button>
        </span>
      </div>
      <p className="mt-2 pl-13 text-sm text-text-2 max-sm:pl-0">
        <span className="text-text">
          <span className="font-mono text-[12px] text-muted">{subject.code}</span> {subject.name}
        </span>
        , {ago(createdAt)}
      </p>
      <p className="mt-0.5 pl-13 text-sm text-text-2 max-sm:pl-0">
        <Match request={request} />
      </p>
      {message && (
        <div className="mt-3 pl-13 max-sm:pl-0">
          <Notice>{message}</Notice>
        </div>
      )}
    </li>
  );
};

/** Which classes students can find and ask to join. Every class starts closed. */
const OpenClasses = ({ options }: { options: Options }) => {
  const { subjects } = options;
  const { submit, busy, message } = useSubmit(async (subjectIds: string[], open: boolean) => {
    const ids = new Set(subjectIds);
    const show = (value: boolean) =>
      queryClient.setQueryData<Options>(["options"], (now) => now && { ...now, subjects: now.subjects.map((row) => (ids.has(row.id) ? { ...row, openToRequests: value } : row)) });
    show(open);
    try {
      await api("/requests/open", { method: "PUT", body: { subjectIds, open } });
    } catch (error) {
      show(!open);
      throw error;
    }
  });
  const allOpen = subjects.every(({ openToRequests }) => openToRequests);

  return (
    <Card>
      <div className="mb-1 flex min-h-9 items-center gap-3">
        <h2 className="mr-auto font-medium">Classes taking requests</h2>
        {subjects.length > 1 && (
          <Button
            variant="quiet"
            busy={busy}
            onClick={() => submit(subjects.filter(({ openToRequests }) => openToRequests === allOpen).map(({ id }) => id), !allOpen)}
          >
            {allOpen ? "Close all" : "Open all"}
          </Button>
        )}
      </div>
      <p className="mb-3 text-sm text-text-2">Any student account can find an open class by its name, its code or the teacher's name.</p>
      {subjects.length === 0 ? (
        <Link to="/subjects" className={buttonClass("secondary")}>
          Add a subject first
        </Link>
      ) : (
        <ul className="max-h-120 overflow-y-auto">
          {subjects.map(({ id, code, name, openToRequests }) => (
            <li key={id} className="border-b border-rule py-1.5 last:border-0">
              <Checkbox
                checked={openToRequests}
                onChange={(event) => submit([id], event.target.checked)}
                label={
                  <span className="min-w-0 truncate">
                    <span className="mr-2 font-mono text-[12px] text-muted">{code}</span>
                    {name}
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
  const [status, setStatus] = useState<JoinRequest["status"]>("PENDING");
  if (requests.isPending || options.isPending) return <Loading rows={8} />;
  if (requests.error) return <Failed error={requests.error} retry={requests.refetch} />;
  if (options.error) return <Failed error={options.error} retry={options.refetch} />;

  const shown = requests.data.filter((request) => request.status === status);
  const anyOpen = options.data.subjects.some(({ openToRequests }) => openToRequests);

  return (
    <>
      <PageHeader title="Requests" note="Students asking to join your classes">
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
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <Card className="overflow-hidden p-0!">
          {shown.length === 0 ? (
            <Empty drawing="graduate" title={status === "PENDING" ? "No requests waiting" : "Nothing declined"}>
              {status === "PENDING" && (anyOpen ? "When a student asks to join an open class, you decide here." : "Your classes are closed. Open one, and students can ask to join it.")}
            </Empty>
          ) : (
            <ul>
              {shown.map((request) => (
                <RequestRow key={request.id} request={request} />
              ))}
            </ul>
          )}
        </Card>
        <OpenClasses options={options.data} />
      </div>
    </>
  );
};
