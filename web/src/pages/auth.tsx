import { type FormEvent, type ReactNode, useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router";

import type { DrawingName } from "@shared/drawings";
import { Drawing } from "../components/drawing";
import { Brand } from "../components/logo";
import { Photo } from "../components/photo";
import { ThemeSwitch } from "../components/theme-switch";
import { Button, Input, Notice, useTitle } from "../components/ui";
import { queryClient } from "../lib/api";
import { AuthFailure, authClient, must, useSession } from "../lib/auth";
import { useSubmit } from "../lib/hooks";
import type { PhotoName } from "../photos";

const linkClass = "rounded text-accent-text underline decoration-accent-text/35 underline-offset-4 transition-colors duration-150 hover:decoration-accent-text";

// The session is checked again whenever the tab comes back to the front. Only the first check hides
// the form: someone returning from their inbox with a code shouldn't find it gone.
let sessionChecked = false;

/** A form on one side, a photograph or a drawing on the other. */
const AuthLayout = ({
  title,
  note,
  drawing,
  photo,
  children,
  footer,
}: {
  title: string;
  note?: ReactNode;
  drawing: DrawingName;
  photo?: PhotoName;
  children: ReactNode;
  footer?: ReactNode;
}) => {
  const { data: session, isPending } = useSession();
  const { state } = useLocation();
  useTitle(title);
  if (!isPending) sessionChecked = true;

  if (session) return <Navigate to={(state as { from?: string } | null)?.from ?? "/overview"} replace />;

  return (
    <div className="grid min-h-dvh lg:grid-cols-2 lg:p-3">
      <main className="flex flex-col bg-page px-6 py-6 sm:px-10 lg:rounded-[20px]">
        <div className="flex h-11 items-center">
          <Link to="/" className="mr-auto rounded-lg">
            <Brand />
          </Link>
          <ThemeSwitch className="-mr-2 max-md:size-11!" />
        </div>
        <div className="mx-auto flex w-full max-w-92 flex-1 flex-col justify-center py-12">
          <Drawing name={drawing} className="mb-8 w-40 lg:hidden" />
          <h1 className="text-[28px] leading-[34px] font-medium tracking-[-0.01em]">{title}</h1>
          {note && <p className="mt-2 text-text-2">{note}</p>}
          <div className={`mt-8 ${sessionChecked ? "" : "invisible"}`}>{children}</div>
          {footer && <p className="mt-8 text-sm text-text-2">{footer}</p>}
        </div>
      </main>
      <aside aria-hidden className={`grid max-lg:hidden ${photo ? "pl-3" : "place-items-center p-12"}`}>
        {photo ? (
          <Photo first name={photo} alt="" sizes="50vw" position={photo === "group" ? "46% 50%" : undefined} className="rise h-full rounded-[20px]" />
        ) : (
          <Drawing key={drawing} name={drawing} className="rise w-full max-w-120" delay={350} />
        )}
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
    className="font-mono text-lg! tracking-[0.3em]"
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

const ConfirmEmail = ({ email, back }: { email: string; back: () => void }) => {
  const [otp, setOtp] = useState("");
  const signedIn = useSignedIn();
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.emailOtp.verifyEmail({ email, otp }));
    await signedIn();
  });

  return (
    <AuthLayout
      title="Confirm your email address"
      drawing="plane"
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
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirming, setConfirming] = useState(false);
  const { submit, busy, message } = useSubmit(async () => {
    await must(authClient.signUp.email({ name, email, password }));
    setConfirming(true);
  });

  if (confirming) return <ConfirmEmail email={email} back={() => setConfirming(false)} />;

  return (
    <AuthLayout
      title="Create your account"
      photo="group"
      drawing="graduate"
      note="You get a private workspace for your own classes, ready as soon as you confirm your email address."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/sign-in" className={linkClass}>
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit(submit)} className="space-y-5">
        <Input label="Name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" minLength={2} maxLength={80} required autoFocus />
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

  if (mode === "confirm") return <ConfirmEmail email={email} back={() => setMode("password")} />;

  if (mode === "enter-code") {
    return (
      <AuthLayout
        title="Check your email"
        drawing="plane"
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
      title="Sign in"
      photo="campus"
      drawing="register"
      note={withPassword ? undefined : "We'll email you a code, so you don't need your password."}
      footer={
        <>
          New here?{" "}
          <Link to="/sign-up" className={linkClass}>
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit(submit)} className="space-y-5">
        <Input label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" required autoFocus />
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
      drawing={sent ? "plane" : "school"}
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
