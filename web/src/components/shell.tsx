import {
  Activity,
  BookOpen,
  Building2,
  CalendarRange,
  ChartLine,
  LibraryBig,
  GraduationCap,
  LayoutGrid,
  LogOut,
  Menu,
  NotebookPen,
  Presentation,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { type ReactNode, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router";

import { queryClient } from "../lib/api";
import { authClient, useSession } from "../lib/auth";
import { Avatar } from "./avatar";
import { Brand } from "./logo";
import { Presence, useClosing, useGlide } from "./motion";
import { ThemeSwitch } from "./theme-switch";
import { Failed, IconButton, Loading } from "./ui";

const groups = [
  {
    items: [
      ["/overview", "Overview", LayoutGrid],
      ["/attendance", "Attendance", UserCheck],
      ["/results", "Results", NotebookPen],
      ["/analytics", "Analytics", ChartLine],
    ],
  },
  {
    title: "People",
    items: [
      ["/students", "Students", GraduationCap],
      ["/teachers", "Teachers", Presentation],
      ["/enrollments", "Enrollments", Users],
    ],
  },
  {
    title: "Structure",
    items: [
      ["/departments", "Departments", Building2],
      ["/courses", "Courses", BookOpen],
      ["/semesters", "Semesters", CalendarRange],
      ["/subjects", "Subjects", LibraryBig],
    ],
  },
] as const;
const adminGroup = {
  title: "Admin",
  items: [
    ["/admin/users", "Users", ShieldCheck],
    ["/admin/activity", "Activity", Activity],
  ],
} as const;

const navClass = ({ isActive }: { isActive: boolean }) =>
  `relative flex h-9 items-center gap-3 rounded-[10px] px-3 text-sm transition-colors duration-150 max-lg:h-11 ${
    isActive ? "font-medium text-accent-text" : "text-text-2 hover:bg-bar/60 hover:text-text [&_svg]:text-muted"
  }`;

export const signOut = async () => {
  await authClient.signOut();
  queryClient.clear();
};

const Sidebar = ({ admin, id, name, email }: { admin: boolean; id: string; name: string; email: string }) => {
  const navigate = useNavigate();
  const { box, mark } = useGlide<HTMLElement>(useLocation().pathname);
  return (
    <div className="flex h-full flex-col">
      <NavLink
        to="/account"
        className={({ isActive }) => `mx-3 mt-3 flex items-center gap-3 rounded-xl p-2 transition-colors duration-150 max-lg:mr-14 ${isActive ? "bg-soft" : "hover:bg-bar/60"}`}
      >
        <Avatar person={{ id, name }} size={40} />
        <span className="min-w-0 leading-5">
          <span className="block truncate font-medium">{name}</span>
          <span className="block truncate text-[13px] text-muted">{admin ? "Admin" : email}</span>
        </span>
      </NavLink>
      <nav ref={box} aria-label="Main" className="relative mt-3 min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        <span ref={mark} className="glide rounded-[10px] bg-soft" aria-hidden />
        {[...groups, ...(admin ? [adminGroup] : [])].map((group, index) => (
          <div key={index} className={index ? "mt-5" : ""}>
            {"title" in group && <p className="mb-1.5 px-3 text-[13px] leading-4 text-muted">{group.title}</p>}
            <ul className="space-y-0.5">
              {group.items.map(([to, label, Icon]) => (
                <li key={to}>
                  <NavLink to={to} className={navClass}>
                    <Icon size={18} strokeWidth={1.5} aria-hidden />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex h-16 shrink-0 items-center gap-1 border-t border-line pr-3 pl-4">
        <Link to="/overview" className="mr-auto rounded-lg">
          <Brand />
        </Link>
        <ThemeSwitch />
        <IconButton
          label="Sign out"
          onClick={async () => {
            await signOut();
            navigate("/sign-in");
          }}
        >
          <LogOut size={18} strokeWidth={1.5} />
        </IconButton>
      </div>
    </div>
  );
};

/** The menu on phones, which slides in from the right and back out again. */
const Drawer = ({ onClose, children }: { onClose: () => void; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const closing = useClosing();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label="Menu"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onMouseDown={(event) => event.target === ref.current && onClose()}
      className={`drawer m-0 ml-auto h-dvh max-h-none w-[min(320px,88vw)] rounded-l-[20px] bg-deep p-0 shadow-float ${closing ? "closing" : ""}`}
    >
      {children}
      <IconButton label="Close menu" onClick={onClose} className="absolute! top-4 right-3 size-11!">
        <X size={20} strokeWidth={1.5} />
      </IconButton>
    </dialog>
  );
};

const quick = [groups[0].items[0], groups[0].items[1], groups[0].items[2], groups[1].items[0]] as const;

const QuickLinks = () => {
  const { box, mark } = useGlide<HTMLElement>(useLocation().pathname);
  return (
    <nav ref={box} aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-page pb-[env(safe-area-inset-bottom)] lg:hidden">
      <span ref={mark} className="glide" aria-hidden>
        <i className="mx-auto mt-1.5 block h-7 w-14 rounded-full bg-soft" />
      </span>
      {quick.map(([to, label, Icon]) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `relative flex h-15 flex-col items-center gap-1.5 pt-2.5 text-[12px] leading-4 transition-colors duration-150 ${isActive ? "font-medium text-accent-text" : "text-text-2"}`
          }
        >
          <Icon size={20} strokeWidth={1.5} aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  );
};

export const Shell = () => {
  const { data: session, isPending, error, refetch } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    // The API says the session is over: ask again, which leads to the sign-in page.
    const recheck = () => void refetch();
    window.addEventListener("signed-out", recheck);
    return () => window.removeEventListener("signed-out", recheck);
  }, [refetch]);

  useEffect(() => setMenuOpen(false), [pathname]);

  if (isPending) return null;
  // A server that can't be reached is not the same as being signed out.
  if (!session && error) return <Failed error={new Error("Can't reach the server. Check your connection and try again.")} retry={() => void refetch()} />;
  if (!session) return <Navigate to="/sign-in" state={{ from: pathname }} replace />;

  const { id, name, email, role } = session.user;
  const sidebar = <Sidebar admin={role === "admin"} id={id} name={name} email={email} />;

  return (
    <div className="lg:p-3">
      <a href="#content" className="sr-only z-50 rounded-lg bg-card px-4 py-2 ring-1 ring-line focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <header className="sticky top-0 z-20 flex h-14 items-center bg-canvas pr-2 pl-4 lg:hidden">
        <Link to="/overview" className="mr-auto rounded-lg">
          <Brand />
        </Link>
        <ThemeSwitch className="size-11! text-text-2!" />
        <IconButton label="Open menu" onClick={() => setMenuOpen(true)} className="size-11! text-text-2!">
          <Menu size={20} strokeWidth={1.5} />
        </IconButton>
      </header>
      <Presence>{menuOpen && <Drawer onClose={() => setMenuOpen(false)}>{sidebar}</Drawer>}</Presence>

      <div className="overflow-clip rounded-t-[20px] bg-page lg:grid lg:min-h-[calc(100dvh-24px)] lg:grid-cols-[248px_minmax(0,1fr)] lg:rounded-[20px]">
        <aside className="border-r border-line bg-deep max-lg:hidden">
          <div className="sticky top-0 h-[calc(100dvh-24px)] max-h-dvh">{sidebar}</div>
        </aside>
        <main id="content" tabIndex={-1} className="min-h-[calc(100dvh-56px)] min-w-0 px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-8 lg:pt-8 lg:pb-12">
          <div key={pathname} className="rise mx-auto max-w-[1240px]">
            <Suspense fallback={<Loading />}>
              <Outlet context={session.user} />
            </Suspense>
          </div>
        </main>
      </div>

      <QuickLinks />
    </div>
  );
};
