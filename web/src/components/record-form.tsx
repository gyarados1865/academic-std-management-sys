import { type FormEvent, useState } from "react";

import type { Person } from "@shared/people";
import { type ResourceConfig, type Values, choicesFor, formBody, startingValue } from "@shared/resources";
import type { Row } from "@shared/types";
import { api, queryClient } from "../lib/api";
import { useDebounced, useList, useOptions, useSubmit } from "../lib/hooks";
import { uploadPhoto, deletePhoto } from "../lib/photo";
import { Avatar, PhotoButton } from "./avatar";
import { Button, Checkbox, Dialog, DialogActions, DialogBody, Input, Loading, Notice, Select, Textarea, useToast } from "./ui";

export const RecordForm = ({ config, row, onClose }: { config: ResourceConfig; row: Row | null; onClose: () => void }) => {
  const { data: options } = useOptions();
  const toast = useToast();
  const [values, setValues] = useState<Values>(() => Object.fromEntries(config.fields.map((field) => [field.name, startingValue(field, row)])));

  // Nothing chosen, a new picture to upload, or null to take the current one away.
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  // Once the person is saved, a second try after a failed upload must not add them twice.
  const [savedId, setSavedId] = useState(row?.id);

  const {
    submit,
    busy,
    fields: errors,
    message,
  } = useSubmit(async () => {
    const { data } = await api<{ data: Row }>(savedId ? `/${config.path}/${savedId}` : `/${config.path}`, { method: savedId ? "PATCH" : "POST", body: formBody(config, values) });
    setSavedId(data.id);
    if (photo) await uploadPhoto(`${config.path}/${data.id}`, photo);
    if (photo === null) await deletePhoto(`${config.path}/${data.id}`);
    await queryClient.invalidateQueries();
    toast(row ? "Changes saved" : `${config.one.charAt(0).toUpperCase()}${config.one.slice(1)} added`, { saved: true });
    onClose();
  });
  const shown = config.fields.some(({ name }) => errors[name]);
  const pictured = config.path === "students" || config.path === "teachers" ? config.path : null;
  const person: Person = { id: row?.id ?? "new", name: String(values.name || row?.name || ""), photoId: photo === null ? null : row?.photoId, from: pictured ?? undefined };

  return (
    <Dialog
      wide={config.fields.length > 3}
      title={row ? `Edit ${config.one}` : `Add ${config.one}`}
      note={row && config.fields.length < 4 ? config.describe(row) : undefined}
      onClose={onClose}
    >
      <form
        className="contents"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void submit();
        }}
      >
        <DialogBody>
          {pictured && (
            <div className="mb-6 flex items-center gap-5">
              <PhotoButton person={person} size={72} src={photo} onPick={setPhoto} />
              <div className="min-w-0 text-sm">
                <p className="text-text-2">Photo (optional)</p>
                {photo || person.photoId ? (
                  <button
                    type="button"
                    onClick={() => setPhoto(row?.photoId ? null : undefined)}
                    className="rounded font-medium text-accent-text decoration-accent-text/40 underline-offset-4 hover:underline"
                  >
                    Remove photo
                  </button>
                ) : (
                  <p className="text-muted">{pictured === "students" ? "You, their teachers, the admins and the student can see it" : "You, the admins and the teacher can see it"}</p>
                )}
              </div>
            </div>
          )}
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
                    <Input
                      {...shared}
                      type={type}
                      min={min}
                      max={max}
                      step={type === "number" ? "any" : undefined}
                      value={String(values[name])}
                      onChange={(event) => set(event.target.value)}
                    />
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
  const [semesterId, setSemesterId] = useState("");
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const students = useList("students", { search: useDebounced(search.trim()), semesterId, isActive: "true", limit: 100, sortBy: "name", sortOrder: "asc" });

  const rows = students.data?.data ?? [];
  const total = students.data?.pagination.total ?? 0;
  const allChosen = rows.length > 0 && rows.every(({ id }) => chosen.includes(id));
  const toggleAll = () => setChosen(allChosen ? chosen.filter((id) => !rows.some((row) => row.id === id)) : [...new Set([...chosen, ...rows.map(({ id }) => id)])]);

  const { submit, busy, message } = useSubmit(async () => {
    const { data } = await api<{ data: { count: number } }>("/department/enroll", { method: "POST", body: { subjectId, studentIds: chosen } });
    await queryClient.invalidateQueries();
    const already = chosen.length - data.count;
    toast(`${data.count} enrolled${already ? `, ${already} already in this subject` : ""}`, { saved: true });
    onClose();
  });

  return (
    <Dialog wide title="Enroll students" note="For a subject outside their semester, like one they take again" onClose={onClose}>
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
          <Select label="Students of" value={semesterId} onChange={(event) => setSemesterId(event.target.value)}>
            <option value="">All semesters</option>
            {choicesFor({ from: "semesters" }, options).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </Select>
        </div>
        <div className="mt-5">
          <Input label="Students" type="search" placeholder="Name or roll number" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="mt-3 h-72 overflow-y-auto rounded-2xl ring-1 ring-line">
          {students.isPending ? (
            <div className="px-3">
              <Loading rows={5} />
            </div>
          ) : rows.length === 0 ? (
            <p className="py-24 text-center text-sm text-muted">{search || semesterId ? "No students match" : "No students yet"}</p>
          ) : (
            <ul>
              <li className="sticky top-0 border-b border-line bg-raised px-3">
                <Checkbox label={`All ${rows.length} shown`} checked={allChosen} onChange={toggleAll} />
              </li>
              {rows.map(({ id, name, registrationNumber, photoId }) => (
                <li key={id} className="border-b border-line px-3 py-0.5 last:border-0">
                  <Checkbox
                    label={
                      <span className="flex min-w-0 flex-1 items-center gap-3 py-1">
                        <Avatar person={{ id, name, photoId }} size={28} />
                        <span className="truncate">{name}</span>
                        <span className="tnum whitespace-nowrap text-muted">{registrationNumber}</span>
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
        {total > rows.length && (
          <p className="mt-2 text-[13px] text-muted">
            Showing the first {rows.length} of {total}. Search to find the others
          </p>
        )}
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
