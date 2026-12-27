import type { FormEvent, ReactNode } from "react";

import { Card } from "./ui";

/** One subject of a settings page: what it is on the left, the controls on the right. */
export const Section = ({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) => (
  <Card className="grid gap-x-10 gap-y-5 p-7! lg:grid-cols-[minmax(0,240px)_minmax(0,1fr)] max-sm:p-5!">
    <div>
      <h2 className="font-medium">{title}</h2>
      {note && <p className="mt-1 text-sm text-text-2">{note}</p>}
    </div>
    <div className="max-w-120 min-w-0">{children}</div>
  </Card>
);

/** What a form needs to send itself without loading a new page. */
export const form = (run: () => unknown) => ({
  onSubmit: (event: FormEvent) => {
    event.preventDefault();
    void run();
  },
});
