import { IdCard, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import { type CardInfo, studentCard, teacherCard } from "@shared/card";
import { drawingOf } from "@shared/drawings";
import { type ResourceConfig, type ResourceName, type TableColumn, canWrite, choicesFor, clearedBy, configFor, narrow, pageOf, resources } from "@shared/resources";
import type { Row } from "@shared/types";
import { PersonLine } from "../components/avatar";
import { CardDialog } from "../components/id-card";
import { Presence } from "../components/motion";
import { EnrollForm, RecordForm } from "../components/record-form";
import { type Column, DataTable, Pages, SearchBox } from "../components/table";
import { Tabs, attendanceTabs, resultTabs } from "../components/tabs";
import { Button, Card, Confirm, Empty, Failed, IconButton, Input, Loading, PageHeader, Select, StatusDot, buttonClass, useToast } from "../components/ui";
import { api, queryClient } from "../lib/api";
import { useList, useOptions, useUrlState, useUser } from "../lib/hooks";
import { canOpen } from "../lib/portal";

const cell = ({ value, note, tone, tnum }: TableColumn, row: Row, link?: string) => {
  const text = value(row);
  const second = note?.(row);
  const content = tone ? <StatusDot tone={tone(row)}>{text}</StatusDot> : text;
  return (
    <>
      <span className={`block ${tnum ? "tnum whitespace-nowrap" : "break-words"}`}>
        {link ? (
          <Link to={link} className="rounded underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:decoration-muted">
            {content}
          </Link>
        ) : (
          content
        )}
      </span>
      {second && <span className="line-clamp-1 text-[13px] leading-5 break-all text-muted">{second}</span>}
    </>
  );
};

/** Every list in the app: search, filters, sorting, pages, and forms to add and change records. */
export const Records = ({ name }: { name: ResourceName }) => {
  const { role } = useUser();
  const config: ResourceConfig = configFor(name, role);
  const url = useUrlState();
  const toast = useToast();
  const { data: options } = useOptions();
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);
  const [showing, setShowing] = useState<CardInfo | null>(null);
  const writes = canWrite(config, role);
  const cardFor = role === "teacher" ? null : name === "students" ? studentCard : name === "teachers" ? teacherCard : null;

  const sort = url.get("sort") || config.sort;
  const order = url.get("order") || (url.get("sort") ? "asc" : (config.order ?? "desc"));
  const filters = Object.fromEntries([...(config.filters ?? []).map((filter) => filter.name), ...(config.dates ? ["from", "to"] : [])].map((key) => [key, url.get(key)]));
  const filtered = Boolean(url.get("search")) || Object.values(filters).some(Boolean);

  const list = useList(config.path, { page: url.get("page") || 1, limit: 20, search: url.get("search"), sortBy: sort, sortOrder: order, ...filters });

  // Attendance and results share a page with the sheets they are entered on.
  const sheet = name === "attendances" || name === "results";
  const missing = writes && config.needs && options && options[config.needs.list].length === 0 ? config.needs : null;
  const addLabel = name === "enrollments" ? "Enroll students" : `Add ${config.one}`;
  const closeForm = () => setEditing(null);
  const add = writes && !config.addedOn && !missing && (
    <Button onClick={() => setEditing("new")}>
      <Plus size={16} strokeWidth={1.75} aria-hidden />
      {addLabel}
    </Button>
  );

  const columns: Column<Row>[] = config.columns.map((column, index) => ({
    label: column.label,
    sort: column.sort,
    numeric: column.numeric,
    wide: column.wide,
    render: (row) => {
      if (index > 0) return cell(column, row);
      const page = pageOf(name, row);
      const link = canOpen(role, page) ? page : undefined;
      const person = name === "students" || name === "teachers" ? row : row.student;
      if (!person) return cell(column, row, link);
      return (
        <PersonLine person={{ ...(person as Row & { name: string }), from: name === "teachers" ? "teachers" : "students" }} size={36}>
          {cell(column, row, link)}
        </PersonLine>
      );
    },
  }));

  const rows = list.data?.data ?? [];
  return (
    <>
      <PageHeader title={sheet ? (name === "attendances" ? "Attendance" : "Results") : config.title}>
        {sheet && <Tabs items={name === "attendances" ? attendanceTabs : resultTabs} />}
        {(rows.length > 0 || filtered) && add}
      </PageHeader>

      {(rows.length > 0 || filtered || list.isPending) && (
        <div className="mb-4 flex flex-wrap gap-3">
          <SearchBox url={url} placeholder={config.search} />
          {config.filters?.map((filter) => (
            <div key={filter.name} className="min-w-0 flex-1 basis-36 sm:max-w-52">
              <Select hideLabel label={filter.label} value={url.get(filter.name)} onChange={(event) => url.set({ [filter.name]: event.target.value, ...Object.fromEntries(clearedBy(filter.name).map((key) => [key, undefined])) })}>
                <option value="">{filter.label}: all</option>
                {choicesFor(filter, options && narrow(options, filters)).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </Select>
            </div>
          ))}
          {config.dates &&
            (["from", "to"] as const).map((key) => (
              <div key={key} className="min-w-0 flex-1 basis-36 sm:max-w-42">
                <Input
                  hideLabel
                  label={key === "from" ? "From date" : "To date"}
                  title={key === "from" ? "From date" : "To date"}
                  type="date"
                  value={url.get(key)}
                  onChange={(event) => url.set({ [key]: event.target.value })}
                />
              </div>
            ))}
        </div>
      )}

      <Card className="overflow-hidden p-0!">
        {list.isPending ? (
          <div className="px-5">
            <Loading rows={8} />
          </div>
        ) : list.error && !list.data ? (
          <Failed error={list.error} retry={list.refetch} />
        ) : rows.length === 0 ? (
          filtered ? (
            <Empty
              drawing="search"
              title="Nothing matches"
              action={
                <Button variant="secondary" onClick={() => url.set({ search: "", ...Object.fromEntries(Object.keys(filters).map((key) => [key, ""])) })}>
                  Clear filters
                </Button>
              }
            >
              Try a different search or fewer filters.
            </Empty>
          ) : (
            <Empty
              drawing={drawingOf[name]}
              title={missing ? `Add a ${missing.one} first` : `No ${config.title.toLowerCase()} yet`}
              action={
                missing ? (
                  <Link to={missing.to} className={buttonClass()}>
                    Go to {resources[missing.list].title.toLowerCase()}
                  </Link>
                ) : config.addedOn && writes ? (
                  <Link to={config.addedOn.to} className={buttonClass()}>
                    {config.addedOn.label}
                  </Link>
                ) : (
                  add
                )
              }
            >
              {name === "students" && role === "teacher" ? "Students appear here once they are enrolled in a subject you teach" : config.empty}
            </Empty>
          )
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={rows}
              url={url}
              sort={sort}
              order={order}
              stale={list.isPlaceholderData}
              actions={
                writes || cardFor
                  ? (row) => (
                      <>
                        {cardFor && (
                          <IconButton label={`Card of ${config.describe(row)}`} onClick={() => setShowing(cardFor(row))}>
                            <IdCard size={16} strokeWidth={1.5} />
                          </IconButton>
                        )}
                        {writes && (
                          <>
                            <IconButton label={`Edit ${config.describe(row)}`} onClick={() => setEditing(row)}>
                              <Pencil size={16} strokeWidth={1.5} />
                            </IconButton>
                            <IconButton label={`Delete ${config.describe(row)}`} onClick={() => setRemoving(row)}>
                              <Trash2 size={16} strokeWidth={1.5} />
                            </IconButton>
                          </>
                        )}
                      </>
                    )
                  : undefined
              }
            />
            <Pages pagination={list.data!.pagination} url={url} />
          </>
        )}
      </Card>

      <Presence>
        {editing === "new" && name === "enrollments" ? (
          <EnrollForm subject={url.get("subjectId")} onClose={closeForm} />
        ) : (
          editing && <RecordForm config={config} row={editing === "new" ? null : editing} onClose={closeForm} />
        )}
      </Presence>
      <Presence>{showing && <CardDialog card={showing} onClose={() => setShowing(null)} />}</Presence>
      <Presence>
        {removing && (
          <Confirm
            title={`Delete this ${config.one}?`}
            action="Delete"
            body={
              <>
                <span className="text-text">{config.describe(removing)}</span> will be deleted for good. {config.removes}
              </>
            }
            onClose={() => setRemoving(null)}
            onConfirm={async () => {
              await api(`/${config.path}/${removing.id}`, { method: "DELETE" });
              await queryClient.invalidateQueries();
              toast("Deleted");
            }}
          />
        )}
      </Presence>
    </>
  );
};
