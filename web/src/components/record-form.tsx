import { type FormEvent, useState } from "react";

import { api, queryClient } from "../lib/api";
import { useDebounced, useList, useOptions, useSubmit } from "../lib/hooks";
import type { FormField, ResourceConfig } from "../lib/resources";
import type { Options, Row } from "../lib/types";
import { Button, Checkbox, Dialog, DialogActions, DialogBody, Input, Loading, Notice, Select, Textarea, useToast } from "./ui";

/** A dropdown's choices, from the field itself or from the workspace. */
export const choicesFor = ({ choices, from }: { choices?: [string, string][]; from?: string }, options?: Options): [string, string][] => {
  if (choices) return choices;
  if (!options || !from) return [];
  if (from === "semesters") return options.semesters.map(({ id, name, course }) => [id, `${course.code}, ${name}`]);
  if (from === "subjects") return options.subjects.map(({ id, name, code }) => [id, `${code} ${name}`]);
  if (from === "teachers" || from === "departments" || from === "courses") return options[from].map(({ id, name }) => [id, name]);
  return [];
};

type Values = Record<string, string | boolean>;

const startingValue = (field: FormField, row: Row | null) => {
  const value = row ? row[field.name] : field.initial;
  if (field.type === "checkbox") return value !== false;
  if (value === null || value === undefined) return "";
  return field.type === "date" ? String(value).slice(0, 10) : String(value);
};

export const RecordForm = ({ config, row, onClose }: { config: ResourceConfig; row: Row | null; onClose: () => void }) => {
  const { data: options } = useOptions();
  const toast = useToast();
  const [values, setValues] = useState<Values>(() => Object.fromEntries(config.fields.map((field) => [field.name, startingValue(field, row)])));

  const { submit, busy, fields: errors, message } = useSubmit(async () => {
    const body = Object.fromEntries(config.fields.map(({ name, type }) => [name, type === "number" ? Number(values[name]) : values[name]]));
    await api(row ? `/${config.path}/${row.id}` : `/${config.path}`, { method: row ? "PATCH" : "POST", body });
    await queryClient.invalidateQueries();
    toast(row ? "Changes saved" : `${config.one.charAt(0).toUpperCase()}${config.one.slice(1)} added`);
    onClose();
  });
  const shown = config.fields.some(({ name }) => errors[name]);

  return (
    <Dialog wide={config.fields.length > 3} title={row ? `Edit ${config.one}` : `Add ${config.one}`} note={row && config.fields.length < 4 ? config.describe(row) : undefined} onClose={onClose}>
      <form
        className="contents"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void submit();
        }}
      >
        <DialogBody>
          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
            {config.fields.map((field, index) => {
              const { name, label, type = "text", optional, hint, min, max, wide } = field;
              const set = (value: string | boolean) => setValues((all) => ({ ...all, [name]: value }));
              const shared = { label, optional, hint, error: errors[name], required: !optional, autoFocus: index === 0 };
              return (
                <div key={name} className={wide ? "sm:col-span-2" : ""}>
                  {type === "checkbox" ? (
                    <Checkbox label={label} checked={Boolean(values[name])} onChange={(event) => set(event.target.checked)} />
                  ) : field.choices || field.from ? (
                    <Select {...shared} value={String(values[name])} onChange={(event) => set(event.target.value)}>
                      <option value="" disabled={!optional}>
                        {optional ? "None" : "Choose"}
                      </option>
                      {choicesFor(field, options).map(([value, text]) => (
                        <option key={value} value={value}>
                          {text}
                        </option>
                      ))}
                    </Select>
                  ) : type === "textarea" ? (
                    <Textarea {...shared} value={String(values[name])} onChange={(event) => set(event.target.value)} />
                  ) : (
                    <Input {...shared} type={type} min={min} max={max} step={type === "number" ? "any" : undefined} value={String(values[name])} onChange={(event) => set(event.target.value)} />
                  )}
                </div>
              );
            })}
          </div>
          {message && !shown && (
            <div className="mt-5">
              <Notice>{message}</Notice>
            </div>
          )}
        </DialogBody>
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" busy={busy}>
            {row ? "Save changes" : `Add ${config.one}`}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};

/** Choose a subject, tick the students. */
export const EnrollForm = ({ subject = "", onClose }: { subject?: string; onClose: () => void }) => {
  const { data: options } = useOptions();
  const toast = useToast();
  const [subjectId, setSubjectId] = useState(subject);
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const students = useList("students", { search: useDebounced(search.trim()), departmentId, isActive: "true", limit: 100, sortBy: "name", sortOrder: "asc" });

  const rows = students.data?.data ?? [];
  const total = students.data?.pagination.total ?? 0;
  const allChosen = rows.length > 0 && rows.every(({ id }) => chosen.includes(id));
  const toggleAll = () => setChosen(allChosen ? chosen.filter((id) => !rows.some((row) => row.id === id)) : [...new Set([...chosen, ...rows.map(({ id }) => id)])]);

  const { submit, busy, message } = useSubmit(async () => {
    const { data } = await api<{ data: { count: number } }>("/enrollments/bulk", { method: "POST", body: { subjectId, studentIds: chosen } });
    await queryClient.invalidateQueries();
    const already = chosen.length - data.count;
    toast(`${data.count} enrolled${already ? `, ${already} already in this subject` : ""}`);
    onClose();
  });

  return (
    <Dialog wide title="Enroll students" onClose={onClose}>
      <DialogBody>
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          <Select label="Subject" value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
            <option value="" disabled>
              Choose
            </option>
            {choicesFor({ from: "subjects" }, options).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </Select>
          <Select label="Department" value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
            <option value="">All departments</option>
            {choicesFor({ from: "departments" }, options).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </Select>
        </div>
        <div className="mt-5">
          <Input label="Students" type="search" placeholder="Name or registration number" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="mt-3 h-72 overflow-y-auto rounded-[9px] ring-1 ring-line">
          {students.isPending ? (
            <div className="px-3">
              <Loading rows={5} />
            </div>
          ) : rows.length === 0 ? (
            <p className="py-24 text-center text-sm text-muted">{search || departmentId ? "No students match" : "Add students first"}</p>
          ) : (
            <ul>
              <li className="sticky top-0 border-b border-line bg-raised px-3">
                <Checkbox label={`All ${rows.length} shown`} checked={allChosen} onChange={toggleAll} />
              </li>
              {rows.map(({ id, name, registrationNumber }) => (
                <li key={id} className="border-b border-line px-3 py-0.5 last:border-0">
                  <Checkbox
                    label={
                      <span className="flex min-w-0 flex-1 items-baseline gap-3">
                        <span className="truncate">{name}</span>
                        <span className="font-mono text-[13px] whitespace-nowrap text-muted">{registrationNumber}</span>
                      </span>
                    }
                    checked={chosen.includes(id)}
                    onChange={(event) => setChosen(event.target.checked ? [...chosen, id] : chosen.filter((other) => other !== id))}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
        {total > rows.length && <p className="mt-2 text-[13px] text-muted">Showing the first {rows.length} of {total}. Search to find the others</p>}
        {message && (
          <div className="mt-4">
            <Notice>{message}</Notice>
          </div>
        )}
      </DialogBody>
      <DialogActions>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button busy={busy} disabled={!subjectId || !chosen.length} onClick={() => submit()}>
          {chosen.length ? `Enroll ${chosen.length}` : "Enroll"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};
