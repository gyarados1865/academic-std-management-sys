import { useEffect } from "react";
import { useBlocker } from "react-router";

import { Presence } from "./motion";
import { Button, Dialog, DialogActions, DialogBody } from "./ui";

/** Asks before leaving a half-finished sheet, inside the app and when closing the tab. */
export const Unsaved = ({ when, what }: { when: boolean; what: string }) => {
  const blocker = useBlocker(when);

  useEffect(() => {
    if (!when) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [when]);

  return (
    <Presence>
      {blocker.state === "blocked" && (
        <Dialog title="Leave without saving?" onClose={() => blocker.reset()}>
          <DialogBody>
            <p className="text-text-2">{what}</p>
          </DialogBody>
          <DialogActions>
            <Button variant="secondary" onClick={() => blocker.reset()}>
              Keep editing
            </Button>
            <Button variant="danger" onClick={() => blocker.proceed()}>
              Leave
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Presence>
  );
};
