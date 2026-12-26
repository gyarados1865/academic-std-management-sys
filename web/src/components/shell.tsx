import { Activity, BookOpen, Building2, CalendarRange, ChartLine, LibraryBig, GraduationCap, LayoutGrid, LogOut, Menu, NotebookPen, Presentation, Settings, ShieldCheck, UserCheck, Users, X } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router";

import { queryClient } from "../lib/api";
import { authClient, useSession } from "../lib/auth";
import { Brand } from "./marks";
import { ThemeSwitch } from "./theme-switch";
import { Failed, IconButton, Loading } from "./ui";

const groups = [
  { items: [["/overview", "Overview", LayoutGrid], ["/attendance", "Attendance", UserCheck], ["/results", "Results", NotebookPen], ["/analytics", "Analytics", ChartLine]] },
  { title: "People", items: [["/students", "Students", GraduationCap], ["/teachers", "Teachers", Presentation], ["/enrollments", "Enrollments", Users]] },
  { title: "Structure", items: [["/departments", "Departments", Building2], ["/courses", "Courses", BookOpen], ["/semesters", "Semesters", CalendarRange], ["/subjects", "Subjects", LibraryBig]] },
] as const;
const adminGroup = { title: "Admin", items: [["/admin/users", "Users", ShieldCheck], ["/admin/activity", "Activity", Activity]] } as const;

const navClass = ({ isActive }: { isActive: boolean }) =>
  `flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors duration-150 max-lg:h-11 ${
    isActive ? "bg-card text-text ring-1 ring-line [&_svg]:text-accent-text" : "text-text-2 hover:bg-raised hover:text-text [&_svg]:text-muted"
  }`;

export const signOut = async () => {
  await authClient.signOut();
  queryClient.clear();
};

const Sidebar = ({ admin, name, email }: { admin: boolean; name: string; email: string }) => {
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center pr-3 pl-5">
        <Link to="/overview" className="mr-auto rounded-lg">
          <Brand />
        </Link>
        <ThemeSwitch className="max-lg:hidden" />
      </div>
      <nav aria-label="Main" className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {[...groups, ...(admin ? [adminGroup] : [])].map((group, index) => (
          <div key={index} className={index ? "mt-6" : ""}>
            {"title" in group && <p className="mb-2 px-2.5 text-[13px] leading-4 text-muted">{group.title}</p>}
            <ul className="space-y-0.5">
              {group.items.map(([to, label, Icon]) => (
                <li key={to}>
                  <NavLink to={to} className={navClass}>
                    <Icon size={17} strokeWidth={1.5} aria-hidden />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-1 border-t border-line p-3">
        <NavLink to="/account" className={(state) => `${navClass(state)} h-12! min-w-0 flex-1`}>
          <Settings size={17} strokeWidth={1.5} className="shrink-0" aria-hidden />
          <span className="min-w-0 leading-[18px]">
            <span className="block truncate text-text">{name}</span>
            <span className="block truncate text-[12px] text-muted">{email}</span>
          </span>
        </NavLink>
        <IconButton
          label="Sign out"
          onClick={async () => {
            await signOut();
            navigate("/sign-in");
          }}
        >
          <LogOut size={17} strokeWidth={1.5} />
        </IconButton>
      </div>
    </div>
  );
};

const tabs = [groups[0].items[0], groups[0].items[1], groups[0].items[2], groups[1].items[0]] as const;

export const Shell = () => {
  const { data: session, isPending, error, refetch } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef<HTMLDialogElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    // The API says the session is over: ask again, which leads to the sign-in page.
    const recheck = () => void refetch();
    window.addEventListener("signed-out", recheck);
    return () => window.removeEventListener("signed-out", recheck);
  }, [refetch]);

  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (menuOpen) menu.current?.showModal();
    else menu.current?.close();
  }, [menuOpen]);

  if (isPending) return null;
  // A server that can't be reached is not the same as being signed out.
  if (!session && error) return <Failed error={new Error("Can't reach the server. Check your connection and try again.")} retry={() => void refetch()} />;
  if (!session) return <Navigate to="/sign-in" state={{ from: pathname }} replace />;

  const { name, email, role } = session.user;
  const sidebar = <Sidebar admin={role === "admin"} name={name} email={email} />;

  return (
    <div className="lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <a href="#content" className="sr-only z-50 rounded-lg bg-card px-4 py-2 ring-1 ring-line focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <aside className="sticky top-0 h-dvh border-r border-line bg-deep max-lg:hidden">{sidebar}</aside>

      <header className="sticky top-0 z-20 flex h-14 items-center border-b border-line bg-page px-4 lg:hidden">
        <Link to="/overview" className="mr-auto">
          <Brand />
        </Link>
        <ThemeSwitch className="size-11!" />
        <IconButton label="Open menu" onClick={() => setMenuOpen(true)} className="size-11!">
          <Menu size={20} strokeWidth={1.5} />
        </IconButton>
      </header>
      <dialog
        ref={menu}
        aria-label="Menu"
        onClose={() => setMenuOpen(false)}
        onMouseDown={(event) => event.target === menu.current && setMenuOpen(false)}
        className="m-0 ml-auto h-dvh max-h-none w-[min(320px,88vw)] bg-deep p-0 shadow-float"
      >
        <IconButton label="Close menu" onClick={() => setMenuOpen(false)} className="absolute top-2.5 right-3 size-11!">
          <X size={20} strokeWidth={1.5} />
        </IconButton>
        {menuOpen && sidebar}
      </dialog>

      <main id="content" tabIndex={-1} className="min-w-0 px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-8 lg:pt-8 lg:pb-16">
        <div key={pathname} className="rise mx-auto max-w-[1240px]">
          <Suspense fallback={<Loading />}>
            <Outlet context={session.user} />
          </Suspense>
        </div>
      </main>

      <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-page pb-[env(safe-area-inset-bottom)] lg:hidden">
        {tabs.map(([to, label, Icon]) => (
          <NavLink key={to} to={to} className={({ isActive }) => `flex h-14 flex-col items-center justify-center gap-1 text-[12px] leading-4 ${isActive ? "text-accent-text" : "text-text-2"}`}>
            <Icon size={20} strokeWidth={1.5} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
};
