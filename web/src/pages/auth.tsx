import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router";

import { PUBLIC_PORTALS, isPortal, portals, wrongPortal } from "@shared/portals";
import type { Portal } from "@shared/types";
import { AdminDoor } from "../components/admin-door";
import { Brand } from "../components/logo";
import { PortalPicker, PortalScene } from "../components/portal";
import { ThemeSwitch } from "../components/theme-switch";
import { Button, Input, Notice, useTitle, useToast } from "../components/ui";
import { queryClient } from "../lib/api";
import { AuthFailure, authClient, must, useSession } from "../lib/auth";
import { useSubmit } from "../lib/hooks";
import { canOpen, lastPortal, rememberPortal } from "../lib/portal";

const linkClass = "rounded font-medium text-accent-text decoration-accent-text/40 underline-offset-4 hover:underline";

// The session is checked again whenever the tab comes back to the front. Only the first check hides
// the form: someone returning from their inbox with a code shouldn't find it gone.
let sessionChecked = false;

/** The portal in the address, then the one used last. It stays in the address, so a link can lead to one. */
const usePortal = () => {
  const [params, setParams] = useSearchParams();
  const asked = params.get("portal") ?? lastPortal();
  const portal = isPortal(asked) ? asked : PUBLIC_PORTALS[0]!;
  const choose = (next: Portal) => setParams({ portal: next }, { replace: true, preventScrollReset: true, state: history.state?.usr });
  return [portal, choose] as const;
};

/** Signed in: on to the page they came for, or the front page of their portal. */
const Arrive = ({ role, wanted }: { role: Portal; wanted: Portal | null }) => {
  const { state } = useLocation();
  const toast = useToast();
  useEffect(() => {
    if (wanted && wanted !== role) toast(wrongPortal(role));
    rememberPortal(role);
  }, [role, wanted, toast]);
  const from = (state as { from?: string } | null)?.from;
  return <Navigate to={from && canOpen(role, from) ? from : portals[role].home} replace />;
};

/** A form, and the photograph of the portal it leads to: beside it, or above it on a phone. */
const AuthLayout = ({ title, note, portal, children, footer }: { title: string; note?: ReactNode; portal: Portal | null; children: ReactNode; footer?: ReactNode }) => {
  const { data: session, isPending } = useSession();
  useTitle(title);
  if (!isPending) sessionChecked = true;

  if (session) return <Arrive role={session.user.role as Portal} wanted={portal} />;

  return (
    <div className="grid min-h-dvh max-sm:grid-rows-[auto_1fr] sm:grid-cols-2 sm:p-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <main className="surface relative flex flex-col px-6 py-6 max-sm:-mt-7 max-sm:rounded-t-[28px] max-sm:px-5 max-sm:pt-4 sm:rounded-[28px] lg:px-10">
        <div className="flex h-11 items-center gap-2">
          <Link to="/" className="mr-auto rounded-lg">
            <Brand />
          </Link>
          <AdminDoor open={portal === "admin"} />
          <ThemeSwitch className="size-11! bg-control text-text! hover:bg-bar!" />
        </div>
        <div className="mx-auto flex w-full max-w-92 flex-1 flex-col justify-center py-10 max-sm:max-w-none max-sm:justify-start max-sm:py-6">
          <h1 className="text-[32px] leading-10 font-medium tracking-[-0.03em]">{title}</h1>
          {note && <p className="mt-2 text-text-2">{note}</p>}
          <div className={`mt-6 ${sessionChecked ? "" : "invisible"}`}>{children}</div>
          {footer && <p className="mt-8 text-sm text-text-2">{footer}</p>}
        </div>
      </main>
      <aside aria-hidden className="max-sm:order-first sm:pl-3">
        <div className="relative overflow-hidden bg-raised max-sm:h-52 sm:sticky sm:top-3 sm:h-[calc(100dvh-24px)] sm:rounded-[28px]">
          <PortalScene portal={portal} />
        </div>
      </aside>
    </div>
  );
};

/** Another account may have used this browser, so nothing it loaded is kept. */
const useSignedIn = () => {
  const { refetch } = useSession();
  return async () => {
    queryClient.clear();
    await refetch();
  };
};

const onSubmit = (run: () => unknown) => (event: FormEvent) => {
  event.preventDefault();
  void run();
};

const CodeInput = ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
  <Input
    label="Code"
    value={value}
    onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
    inputMode="numeric"
    autoComplete="one-time-code"
    pattern="\d{6}"
    title="The 6 digits from the email"
    required
    autoFocus
    className="tnum text-lg! tracking-[0.3em]"
  />
);

/** Sending again is held back for half a minute, so nobody uses up their codes by accident. */
const ResendCode = ({ send }: { send: () => Promise<unknown> }) => {
  const [wait, setWait] = useState(30);
  const { submit, busy, message } = useSubmit(send);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  return (
    <div className="space-y-3 text-sm text-text-2">
      {message && <Notice>{message}</Notice>}
      {wait ? (
        <p className="tnum">You can ask for another code in {wait} seconds. Check your spam folder too.</p>
      ) : (
        <button type="button" disabled={busy} className={linkClass} onClick={async () => (await submit()) && setWait(30)}>
          Send another code
        </button>
      )}
    </div>
  );
};

const ConfirmEmail = ({ email, portal, back }: { email: string; portal: Portal; back: () => void }) => {
  const [otp, setOtp] = useState("");
  const signedIn = useSignedIn();
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.emailOtp.verifyEmail({ email, otp }));
    await signedIn();
  });

  return (
    <AuthLayout
      title="Confirm your email address"
      portal={portal}
      note={<>If {email} is new here, we've sent it a 6-digit code. It works for 10 minutes.</>}
      footer={
        <button type="button" onClick={back} className={linkClass}>
          Use a different address
        </button>
      }
    >
      <form onSubmit={onSubmit(submit)} className="space-y-5">
        <CodeInput value={otp} onChange={setOtp} />
        {message && <Notice>{message}</Notice>}
        <Button type="submit" large busy={busy} className="w-full">
          Confirm and continue
        </Button>
        <ResendCode send={() => must(authClient.emailOtp.sendVerificationOtp({ email, type: "email-verification" }))} />
      </form>
    </AuthLayout>
  );
};

export const SignUp = () => {
  const [asked, choose] = usePortal();
  // There is no signing up as an admin.
  const portal = asked === "admin" ? PUBLIC_PORTALS[0]! : asked;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirming, setConfirming] = useState(false);
  const { submit, busy, message } = useSubmit(async () => {
    // The server reads the portal itself, and accepts nothing beyond these three.
    const details = { name, email, password, portal };
    await must(authClient.signUp.email(details));
    setConfirming(true);
  });

  if (confirming) return <ConfirmEmail email={email} portal={portal} back={() => setConfirming(false)} />;

  return (
    <AuthLayout
      title="Create your account"
      portal={portal}
      note="What do you do at your school?"
      footer={
        <>
          Already have an account?{" "}
          <Link to={`/sign-in?portal=${portal}`} className={linkClass}>
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit(submit)} className="space-y-5">
        <PortalPicker options={PUBLIC_PORTALS} value={portal} onChange={choose} />
        <p className="text-sm text-text-2" aria-live="polite">
          {portals[portal].signUpNote}
        </p>
        <Input label="Name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" minLength={2} maxLength={80} required />
        <Input label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
        <Input
          label="Password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          minLength={10}
          maxLength={128}
          required
          hint="At least 10 characters. A few unrelated words work well."
        />
        {message && <Notice>{message}</Notice>}
        <Button type="submit" large busy={busy} className="w-full">
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
};

export const SignIn = () => {
  const [portal, choose] = usePortal();
  const isAdmin = portal === "admin";
  const [mode, setMode] = useState<"password" | "code" | "enter-code" | "confirm">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const signedIn = useSignedIn();
  const sendCode = () => must(authClient.emailOtp.sendVerificationOtp({ email, type: "sign-in" }));

  const { submit, busy, message } = useSubmit(async () => {
    if (mode === "code") {
      await sendCode();
      setOtp("");
      return setMode("enter-code");
    }
    try {
      await must(mode === "password" ? authClient.signIn.email({ email, password }) : authClient.signIn.emailOtp({ email, otp }));
    } catch (error) {
      // The address was never confirmed. A new code is already on its way.
      if (error instanceof AuthFailure && error.code === "EMAIL_NOT_VERIFIED") return setMode("confirm");
      throw error;
    }
    await signedIn();
  });

  if (mode === "confirm") return <ConfirmEmail email={email} portal={portal} back={() => setMode("password")} />;

  if (mode === "enter-code") {
    return (
      <AuthLayout
        title="Check your email"
        portal={portal}
        note={<>If {email} has an account, we've sent it a 6-digit code. It works for 10 minutes.</>}
        footer={
          <button type="button" onClick={() => setMode("password")} className={linkClass}>
            Use a password instead
          </button>
        }
      >
        <form onSubmit={onSubmit(submit)} className="space-y-5">
          <CodeInput value={otp} onChange={setOtp} />
          {message && <Notice>{message}</Notice>}
          <Button type="submit" large busy={busy} className="w-full">
            Sign in
          </Button>
          <ResendCode send={sendCode} />
        </form>
      </AuthLayout>
    );
  }

  const withPassword = mode === "password";
  return (
    <AuthLayout
      title={isAdmin ? "Admin sign-in" : "Sign in"}
      portal={portal}
      note={isAdmin ? "Admin accounts are given out by another admin" : portals[portal].does}
      footer={
        isAdmin ? (
          <>
            Not an admin?{" "}
            <Link to={`/sign-in?portal=${PUBLIC_PORTALS[0]}`} replace className={linkClass}>
              Student, teacher and HOD sign-in
            </Link>
          </>
        ) : (
          <>
            New here?{" "}
            <Link to={`/sign-up?portal=${portal}`} className={linkClass}>
              Create an account
            </Link>
          </>
        )
      }
    >
      <form onSubmit={onSubmit(submit)} className="space-y-5">
        {!isAdmin && <PortalPicker options={PUBLIC_PORTALS} value={portal} onChange={choose} />}
        <Input label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required hint={withPassword ? undefined : "We'll email you a code, so you don't need your password"} />
        {withPassword && (
          <div>
            <Input label="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
            <Link to="/reset-password" className={`${linkClass} mt-2 inline-block text-sm`}>
              Forgot your password?
            </Link>
          </div>
        )}
        {message && <Notice>{message}</Notice>}
        <Button type="submit" large busy={busy} className="w-full">
          {withPassword ? "Sign in" : "Email me a code"}
        </Button>
        <Button variant="secondary" large className="w-full" onClick={() => setMode(withPassword ? "code" : "password")}>
          {withPassword ? "Email me a code instead" : "Use a password instead"}
        </Button>
      </form>
    </AuthLayout>
  );
};

export const ResetPassword = () => {
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const signedIn = useSignedIn();
  const sendCode = () => must(authClient.emailOtp.requestPasswordReset({ email }));

  const { submit, busy, message } = useSubmit(async () => {
    if (!sent) {
      await sendCode();
      return setSent(true);
    }
    await must(authClient.emailOtp.resetPassword({ email, otp, password }));
    await must(authClient.signIn.email({ email, password }));
    await signedIn();
  });

  return (
    <AuthLayout
      title={sent ? "Choose a new password" : "Reset your password"}
      portal={null}
      note={sent ? <>If {email} has an account, we've sent it a 6-digit code. It works for 10 minutes.</> : "Enter your email address and we'll send you a code."}
      footer={
        <Link to="/sign-in" className={linkClass}>
          Back to sign in
        </Link>
      }
    >
      <form onSubmit={onSubmit(submit)} className="space-y-5">
        {sent ? (
          <>
            <CodeInput value={otp} onChange={setOtp} />
            <Input
              label="New password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              minLength={10}
              maxLength={128}
              required
              hint="At least 10 characters. You'll be signed out on your other devices."
            />
          </>
        ) : (
          <Input label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required autoFocus />
        )}
        {message && <Notice>{message}</Notice>}
        <Button type="submit" large busy={busy} className="w-full">
          {sent ? "Save and sign in" : "Email me a code"}
        </Button>
        {sent && <ResendCode send={sendCode} />}
      </form>
    </AuthLayout>
  );
};
