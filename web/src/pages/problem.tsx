import { Link, useRouteError } from "react-router";

import { Drawing } from "../components/drawing";
import { Brand } from "../components/logo";
import { Button, buttonClass, useTitle } from "../components/ui";

export const NotFound = () => {
  useTitle("Page not found");
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-120 flex-col justify-center gap-6 px-6 py-10">
      <Brand />
      <Drawing name="plane" className="w-64" />
      <div>
        <h1 className="text-[30px] leading-9 font-medium tracking-[-0.025em]">This page isn't in the register</h1>
        <p className="mt-2 text-text-2">The address may be mistyped, or the page may have moved.</p>
      </div>
      <Link to="/overview" className={`${buttonClass()} self-start`}>
        Go to overview
      </Link>
    </main>
  );
};

export const Crashed = () => {
  console.error(useRouteError());
  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-120 flex-col justify-center gap-6 px-6 py-10">
      <div>
        <h1 className="text-[30px] leading-9 font-medium tracking-[-0.025em]">This page stopped working</h1>
        <p className="mt-2 text-text-2">Your saved records are safe. Reloading usually fixes it.</p>
      </div>
      <Button className="self-start" onClick={() => location.reload()}>
        Reload
      </Button>
    </main>
  );
};
