import { useState } from "react";
import { Link } from "react-router";

import { type CardInfo, cardWords, ownCard, studentCard, teacherCard } from "@shared/card";
import { choicesFor, resources } from "@shared/resources";
import { CardDialog, DownloadButton, IdCard, PrintButton } from "../components/id-card";
import { Presence } from "../components/motion";
import { Pages, SearchBox } from "../components/table";
import { Button, Card, Empty, Failed, Loading, PageHeader, Segmented, Select, buttonClass } from "../components/ui";
import { useList, useOptions, useOwnRecords, useUrlState, useUser } from "../lib/hooks";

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

export const OwnCard = () => {
  const user = useUser();
  const records = useOwnRecords(user.role);
  // Heads keep their own details, so there is nothing to wait for.
  return (
    <>
      <PageHeader title="Your card" />
      {records || user.role === "hod" ? <Own card={ownCard(user, records)} /> : <Loading rows={6} />}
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
  const semesterId = of === "students" ? url.get("semesterId") : "";
  const list = useList(config.path, { page: url.get("page") || 1, limit: 24, search, ...(semesterId && { semesterId }), sortBy: "name", sortOrder: "asc" });
  const cards = (list.data?.data ?? []).map(kinds[of]);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox url={url} placeholder={config.search} />
        {of === "students" && (
          <div className="min-w-0 flex-1 basis-36 sm:max-w-60">
            <Select hideLabel label="Semester" value={semesterId} onChange={(event) => url.set({ semesterId: event.target.value })}>
              <option value="">Semester: all</option>
              {choicesFor({ from: "semesters" }, options).map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </Select>
          </div>
        )}
        <PrintButton cards={cards}>{cards.length === 1 ? "Print this card" : `Print these ${cards.length || ""} cards`.replace("  ", " ")}</PrintButton>
      </div>

      {list.isPending ? (
        <Loading rows={8} />
      ) : list.error && !list.data ? (
        <Failed error={list.error} retry={list.refetch} />
      ) : cards.length === 0 ? (
        <Card>
          {search || semesterId ? (
            <Empty
              drawing="search"
              title="Nothing matches"
              action={
                <Button variant="secondary" onClick={() => url.set({ search: "", semesterId: "" })}>
                  Clear filters
                </Button>
              }
            >
              Try a different search or another semester.
            </Empty>
          ) : (
            <Empty
              drawing="register"
              title={`No ${of} yet`}
              action={
                <Link to={of === "students" ? "/requests" : "/teachers"} className={buttonClass()}>
                  Go to {of === "students" ? "requests" : "teachers"}
                </Link>
              }
            >
              Everyone in the department gets a card with their photo, {of === "students" ? "roll number" : "employee ID"}, phone number and address.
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

/** The cards of everyone in the department. */
export const Cards = () => {
  const url = useUrlState();
  const of = url.get("of") === "teachers" ? "teachers" : "students";
  return (
    <>
      <PageHeader title="Cards">
        <Segmented<keyof typeof kinds>
          label="Whose cards"
          value={of}
          onChange={(next) => url.set({ of: next === "students" ? undefined : next, search: undefined, semesterId: undefined })}
          options={[
            ["students", "Students"],
            ["teachers", "Teachers"],
          ]}
        />
      </PageHeader>
      <People key={of} of={of} />
    </>
  );
};
