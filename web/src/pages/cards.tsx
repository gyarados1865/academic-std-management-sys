import { useState } from "react";
import { Link } from "react-router";

import { type CardInfo, cardWords, ownCard, studentCard, teacherCard } from "@shared/card";
import { choicesFor, resources } from "@shared/resources";
import { CardDialog, DownloadButton, IdCard, PrintButton } from "../components/id-card";
import { Presence } from "../components/motion";
import { Pages, SearchBox } from "../components/table";
import { Button, Card, Empty, Failed, Loading, PageHeader, Segmented, Select, buttonClass } from "../components/ui";
import { useList, useOptions, useStudentHome, useUrlState, useUser } from "../lib/hooks";

/** Someone's own card, large, with what can be done with it. */
const Own = ({ card }: { card: CardInfo }) => {
  const missing = [!card.photo && "your picture", !card.number && `your ${cardWords[card.of].field.toLowerCase()}`, !card.phone && "your phone number", !card.address && "your address"].filter(Boolean) as string[];
  return (
    <Card className="mx-auto max-w-190">
      <IdCard card={card} className="ring-1 ring-line" />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <p className="mr-auto min-w-0 basis-60 text-sm text-text-2 max-sm:basis-full">
          {missing.length ? `Still missing: ${missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}` : missing[0]}` : "Prints at the size of a bank card"}
        </p>
        <Link to="/account" className={buttonClass("secondary")}>
          {missing.length ? "Fill in" : "Change details"}
        </Link>
        <PrintButton cards={[card]}>Print</PrintButton>
        <DownloadButton card={card} />
      </div>
    </Card>
  );
};

export const StudentCard = () => {
  const user = useUser();
  const home = useStudentHome();
  return (
    <>
      <PageHeader title="Your card" />
      {home.isPending ? <Loading rows={6} /> : home.error ? <Failed error={home.error} retry={home.refetch} /> : <Own card={ownCard(user, home.data.records)} />}
    </>
  );
};

const kinds = { students: studentCard, teachers: teacherCard };

const People = ({ of }: { of: keyof typeof kinds }) => {
  const url = useUrlState();
  const { data: options } = useOptions();
  const [showing, setShowing] = useState<CardInfo | null>(null);
  const config = resources[of];
  const search = url.get("search");
  const departmentId = url.get("departmentId");
  const list = useList(config.path, { page: url.get("page") || 1, limit: 24, search, departmentId, sortBy: "name", sortOrder: "asc" });
  const cards = (list.data?.data ?? []).map(kinds[of]);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox url={url} placeholder={config.search} />
        <div className="min-w-0 flex-1 basis-36 sm:max-w-60">
          <Select hideLabel label="Department" value={departmentId} onChange={(event) => url.set({ departmentId: event.target.value })}>
            <option value="">Department: all</option>
            {choicesFor({ from: "departments" }, options).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </Select>
        </div>
        <PrintButton cards={cards}>{cards.length === 1 ? "Print this card" : `Print these ${cards.length || ""} cards`.replace("  ", " ")}</PrintButton>
      </div>

      {list.isPending ? (
        <Loading rows={8} />
      ) : list.error && !list.data ? (
        <Failed error={list.error} retry={list.refetch} />
      ) : cards.length === 0 ? (
        <Card>
          {search || departmentId ? (
            <Empty
              drawing="search"
              title="Nothing matches"
              action={
                <Button variant="secondary" onClick={() => url.set({ search: "", departmentId: "" })}>
                  Clear filters
                </Button>
              }
            >
              Try a different search or another department.
            </Empty>
          ) : (
            <Empty
              drawing="register"
              title={`No ${of} yet`}
              action={
                <Link to={`/${of}`} className={buttonClass()}>
                  Go to {of}
                </Link>
              }
            >
              Everyone you add gets a card with their photo, {of === "students" ? "roll number" : "staff number"}, phone number and address.
            </Empty>
          )}
        </Card>
      ) : (
        <>
          <ul className={`grid gap-4 transition-opacity duration-150 sm:grid-cols-2 2xl:grid-cols-3 ${list.isPlaceholderData ? "opacity-60" : ""}`}>
            {cards.map((card) => (
              <li key={card.person.id}>
                <button
                  type="button"
                  onClick={() => setShowing(card)}
                  className="block w-full rounded-[20px] transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
                >
                  <IdCard card={card} className="ring-1 ring-line" />
                </button>
              </li>
            ))}
          </ul>
          <Card className="mt-4 p-0!">
            <Pages pagination={list.data!.pagination} url={url} />
          </Card>
        </>
      )}
      <Presence>{showing && <CardDialog card={showing} onClose={() => setShowing(null)} />}</Presence>
    </>
  );
};

type Of = "students" | "teachers" | "yours";

/** The cards of everyone in a teacher's workspace, and their own. */
export const Cards = () => {
  const user = useUser();
  const url = useUrlState();
  const of = (["teachers", "yours"].includes(url.get("of")) ? url.get("of") : "students") as Of;
  return (
    <>
      <PageHeader title="Cards">
        <Segmented<Of>
          label="Whose cards"
          value={of}
          onChange={(next) => url.set({ of: next === "students" ? undefined : next, search: undefined, departmentId: undefined })}
          options={[
            ["students", "Students"],
            ["teachers", "Teachers"],
            ["yours", "Yours"],
          ]}
        />
      </PageHeader>
      {of === "yours" ? <Own card={ownCard(user)} /> : <People key={of} of={of} />}
    </>
  );
};
