import { portals } from "@shared/portals";
import { ownCard } from "@shared/card";
import type { Portal } from "@shared/types";
import {
  Activity,
  BookOpen,
  Building2,
  CalendarRange,
  ChartLine,
  ChevronDown,
  LibraryBig,
  GraduationCap,
  IdCard,
  LayoutGrid,
  LogOut,
  Menu as MenuIcon,
  NotebookPen,
  Presentation,
  School,
  Settings,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { type ReactNode, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from "react-router";

import { type SessionUser, signOut, useSession } from "../lib/auth";
import { useDepartment, useOwnRecords } from "../lib/hooks";
import { canOpen } from "../lib/portal";
import { Waiting } from "../pages/waiting";
import { Avatar } from "./avatar";
import { Brand } from "./logo";
import { Presence, useClosing, useGlide } from "./motion";
import { NotificationBell, useNews } from "./notifications";
import { Panel, usePopover } from "./popover";
import { ThemeSwitch } from "./theme-switch";
import { Failed, IconButton, Loading } from "./ui";

type Item = readonly [to: string, label: string, icon: LucideIcon];
type Group = { title?: string; items: readonly Item[] };

/** The first group is always in view. On computers the others are behind "More". */
const teacherNav: Group[] = [
  {
    items: [
      ["/overview", "Overview", LayoutGrid],
      ["/attendance", "Attendance", UserCheck],
      ["/results", "Results", NotebookPen],
      ["/students", "Students", GraduationCap],
      ["/analytics", "Analytics", ChartLine],
      ["/department", "Department", Building2],
    ],
  },
];
const headNav: Group[] = [
  {
    items: [
      ["/overview", "Overview", LayoutGrid],
      ["/requests", "Requests", UserPlus],
      ["/students", "Students", GraduationCap],
      ["/teachers", "Teachers", Presentation],
      ["/analytics", "Analytics", ChartLine],
    ],
  },
  {
    title: "Structure",
    items: [
      ["/courses", "Courses", BookOpen],
      ["/semesters", "Semesters", CalendarRange],
      ["/subjects", "Subjects", LibraryBig],
      ["/department", "Department", Building2],
    ],
  },
  {
    title: "Records",
    items: [
      ["/attendance", "Attendance", UserCheck],
      ["/results", "Results", NotebookPen],
      ["/enrollments", "Enrollments", Users],
      ["/cards", "Cards", IdCard],
    ],
  },
];
const studentNav: Group[] = [
  {
    items: [
      ["/student", "Overview", LayoutGrid],
      ["/student/attendance", "Attendance", UserCheck],
      ["/student/results", "Results", NotebookPen],
      ["/student/enroll", "Enroll", School],
      ["/student/card", "Your card", IdCard],
    ],
  },
];
const adminNav: Group[] = [
  {
    items: [
      ["/admin", "Overview", LayoutGrid],
      ["/admin/users", "Users", ShieldCheck],
      ["/admin/departments", "Departments", Building2],
      ["/students", "Students", GraduationCap],
      ["/teachers", "Teachers", Presentation],
      ["/analytics", "Analytics", ChartLine],
    ],
  },
  {
    title: "Structure",
    items: [
      ["/courses", "Courses", BookOpen],
      ["/semesters", "Semesters", CalendarRange],
      ["/subjects", "Subjects", LibraryBig],
      ["/enrollments", "Enrollments", Users],
    ],
  },
  {
    title: "Records",
    items: [
      ["/attendance", "Attendance", UserCheck],
      ["/results", "Results", NotebookPen],
      ["/cards", "Cards", IdCard],
      ["/admin/activity", "Activity", Activity],
    ],
  },
];
const nav: Record<Portal, Group[]> = { student: studentNav, teacher: teacherNav, hod: headNav, admin: adminNav };

/** The pages at the bottom of the screen on phones. */
const quick: Record<Portal, readonly Item[]> = {
  student: studentNav[0]!.items,
  teacher: teacherNav[0]!.items.slice(0, 4),
  hod: headNav[0]!.items.slice(0, 4),
  admin: adminNav[0]!.items.slice(0, 4),
};
/** The front page of a portal would otherwise count as open on every page under it. */
const exact = (to: string) => to === portals.student.home || to === portals.admin.home;

/** How many requests are waiting, beside the link that leads to them. */
const PendingRequests = () => {
  const count = useDepartment().data?._count.joinRequests;
  if (!count) return null;
  return <span className="tnum ml-auto rounded-full bg-hot px-2 text-[12px] leading-5 font-medium text-white">{count}</span>;
};

const WaitingDot = () => (useDepartment().data?._count.joinRequests ? <i className="size-2 rounded-full bg-hot" role="img" aria-label="Requests waiting" /> : null);

/** Pages one under the other, for the menus. */
const MenuLinks = ({ groups }: { groups: Group[] }) => (
  <>
    {groups.map(({ title, items }, index) => (
      <div key={index} className="min-w-0">
        {title && <p className="mb-1 px-3 text-[13px] leading-5 text-muted">{title}</p>}
        <ul>
          {items.map(([to, label, Icon]) => (
            <li key={to}>
              <NavLink
                to={to}
                end={exact(to)}
                className={({ isActive }) =>
                  `flex h-11 items-center gap-3 rounded-full px-3 text-[15px] transition-colors duration-150 ${isActive ? "bg-pill font-medium text-on-pill" : "hover:bg-raised"}`
                }
              >
                <Icon size={18} strokeWidth={1.6} aria-hidden />
                {label}
                {to === "/requests" && <PendingRequests />}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </>
);

const topClass = (chosen: boolean) =>
  `relative flex h-9 items-center gap-1.5 rounded-full px-4 text-sm transition-colors duration-150 max-xl:px-3.5 ${chosen ? "font-medium text-on-pill" : "text-text-2 hover:text-text"}`;

/** The pages of a portal in one pill, on computers. */
const TopNav = ({ portal }: { portal: Portal }) => {
  const { pathname } = useLocation();
  const { box, mark } = useGlide<HTMLElement>(pathname);
  const { open, toggle, close, button, id } = usePopover<HTMLButtonElement>();
  const [first, ...more] = nav[portal];
  const current = more.flatMap(({ items }) => items).find(([to]) => pathname === to || pathname.startsWith(`${to}/`));
  return (
    <nav ref={box} aria-label="Main" className="relative mx-auto flex rounded-full bg-raised p-1 max-lg:hidden">
      <span ref={mark} className="glide rounded-full bg-pill" aria-hidden />
      {first!.items.map(([to, label]) => (
        <NavLink key={to} to={to} end={exact(to)} className={({ isActive }) => topClass(isActive)}>
          {label}
          {to === "/requests" && <PendingRequests />}
        </NavLink>
      ))}
      {more.length > 0 && (
        <>
          <button ref={button} type="button" data-chosen={current ? "" : undefined} aria-expanded={open} aria-controls={open ? id : undefined} onClick={toggle} className={topClass(Boolean(current))}>
            {current?.[1] ?? "More"}
            <ChevronDown size={14} strokeWidth={1.75} aria-hidden className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
          </button>
          <Presence>
            {open && (
              <Panel id={id} label="More pages" button={button} onClose={close} className="absolute top-full right-0 mt-4 grid w-110 grid-cols-2 gap-x-2 p-4">
                <MenuLinks groups={more} />
              </Panel>
            )}
          </Presence>
        </>
      )}
    </nav>
  );
};

const useLeave = () => {
  const navigate = useNavigate();
  return async () => {
    await signOut();
    navigate("/sign-in");
  };
};

/** Whoever is signed in: their picture, name and address. */
const Self = ({ user, size, children }: { user: SessionUser; size: number; children?: ReactNode }) => {
  const records = useOwnRecords(user.role as Portal);
  return (
    <>
      <Avatar person={ownCard(user, records).person} size={size} />
      {children}
    </>
  );
};
/** Which of the four sides of the product this is, always in view. */
export const RoleTag = ({ role, className = "" }: { role: Portal; className?: string }) => (
  <span className={`rounded-full bg-raised px-2.5 text-[13px] leading-6 font-medium text-text-2 ${className}`}>
    <span className="sr-only">Signed in as </span>
    {portals[role].label}
  </span>
);
const NameAndEmail = ({ user: { name, email } }: { user: SessionUser }) => (
  <span className="min-w-0 leading-5">
    <span className="block truncate font-medium">{name}</span>
    <span className="block truncate text-[13px] text-muted">{email}</span>
  </span>
);

const rowClass = "flex h-11 w-full items-center gap-3 rounded-full px-3 text-[15px] transition-colors duration-150 hover:bg-raised";

/** Staff find their own card here. Students have it among their pages, and admins have none. */
const CardLink = ({ role }: { role: Portal }) =>
  role === "teacher" || role === "hod" ? (
    <Link to="/card" className={rowClass}>
      <IdCard size={18} strokeWidth={1.6} aria-hidden />
      Your card
    </Link>
  ) : null;

/** The menu behind the picture in the corner, which also says who is signed in and as what. */
const AccountMenu = ({ user }: { user: SessionUser }) => {
  const { open, toggle, close, button, id } = usePopover<HTMLButtonElement>();
  const leave = useLeave();
  return (
    <div className="relative max-lg:hidden">
      <button ref={button} type="button" aria-label={`Your account, ${user.name}, signed in as ${portals[user.role as Portal].label}`} aria-expanded={open} aria-controls={open ? id : undefined} onClick={toggle} className="flex items-center gap-2.5 rounded-full bg-control pr-4 text-left transition-colors duration-150 hover:bg-bar">
        <Self user={user} size={42}>
          <span className="leading-[17px]">
            <span className="block max-w-36 truncate text-sm font-medium max-xl:hidden">{user.name}</span>
            <span className="block text-[13px] text-text-2 max-xl:text-sm max-xl:font-medium max-xl:text-text">{portals[user.role as Portal].label}</span>
          </span>
        </Self>
      </button>
      <Presence>
        {open && (
          <Panel id={id} label="Your account" button={button} onClose={close} className="absolute top-full right-0 mt-4 w-72 p-3">
            <div className="flex items-center gap-3 px-3 pt-2 pb-4">
              <NameAndEmail user={user} />
            </div>
            <Link to="/account" className={rowClass}>
              <Settings size={18} strokeWidth={1.6} aria-hidden />
              Account
            </Link>
            <CardLink role={user.role as Portal} />
            <button type="button" onClick={leave} className={rowClass}>
              <LogOut size={18} strokeWidth={1.6} aria-hidden />
              Sign out
            </button>
          </Panel>
        )}
      </Presence>
    </div>
  );
};

/** Everything in one list, for the menu on phones. */
const Menu = ({ portal, user }: { portal: Portal; user: SessionUser }) => {
  const leave = useLeave();
  return (
    <div className="flex h-full flex-col p-3">
      <Link to="/account" className="mr-12 flex min-w-0 items-center gap-3 rounded-full p-2 pr-4 transition-colors duration-150 hover:bg-raised">
        <Self user={user} size={44}>
          <NameAndEmail user={user} />
        </Self>
      </Link>
      <nav aria-label="All pages" className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto pb-4">
        <MenuLinks groups={nav[portal]} />
      </nav>
      <CardLink role={portal} />
      <button type="button" onClick={leave} className={rowClass}>
        <LogOut size={18} strokeWidth={1.6} aria-hidden />
        Sign out
      </button>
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
      className={`drawer surface m-0 ml-auto h-dvh max-h-none w-[min(320px,88vw)] rounded-l-[28px] p-0 shadow-float ${closing ? "closing" : ""}`}
    >
      {children}
      <IconButton label="Close menu" onClick={onClose} className="absolute! top-4.5 right-3 size-11!">
        <X size={20} strokeWidth={1.5} />
      </IconButton>
    </dialog>
  );
};

/** The round buttons in the header. */
const round = "size-10.5! bg-control text-text! hover:bg-bar!";

/** Says what is new while someone is working. Drawn once, however many bells there are. */
const News = () => {
  useNews();
  return null;
};

/** The floating pill at the bottom of a phone. The page that is open has its name beside its icon. */
const QuickLinks = ({ portal }: { portal: Portal }) => {
  const { box, mark } = useGlide<HTMLElement>(useLocation().pathname);
  return (
    <nav
      ref={box}
      aria-label="Quick links"
      className="fixed inset-x-3.5 bottom-[calc(12px+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-110 rounded-full bg-raised p-1.5 shadow-float lg:hidden"
    >
      <span ref={mark} className="glide rounded-full bg-pill" aria-hidden />
      {quick[portal].map(([to, label, Icon]) => (
        <NavLink
          key={to}
          to={to}
          end={exact(to)}
          title={label}
          className={({ isActive }) =>
            `group relative flex h-12 items-center justify-center gap-2 rounded-full text-[13px] transition-colors duration-150 ${isActive ? "flex-[1.9] font-medium text-on-pill" : "flex-1 text-text-2"}`
          }
        >
          <Icon size={20} strokeWidth={1.6} aria-hidden />
          <span className="group-not-aria-[current=page]:sr-only">{label}</span>
          {to === "/requests" && <WaitingDot />}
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

  if (session.user.approval !== "APPROVED") return <Waiting user={session.user} />;

  const portal = session.user.role as Portal;
  if (!canOpen(portal, pathname)) return <Navigate to={portals[portal].home} replace />;

  return (
    <>
      <News />
      <a href="#content" className="sr-only z-50 rounded-full bg-pill px-5 py-2.5 text-on-pill focus:not-sr-only focus:fixed focus:top-4 focus:left-4">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 bg-canvas px-4 lg:px-3 lg:pt-3 lg:pb-3.5">
        <div className="mx-auto flex h-17 max-w-[1440px] items-center gap-2 lg:surface lg:h-18 lg:rounded-[28px] lg:pr-3.5 lg:pl-4">
          <Link to={portals[portal].home} aria-label="SMS, overview" className="rounded-full">
            <Brand />
          </Link>
          <RoleTag role={portal} className="mr-auto lg:hidden" />
          <TopNav key={portal} portal={portal} />
          <ThemeSwitch className={round} />
          <NotificationBell className={round} />
          <AccountMenu user={session.user} />
          <IconButton label="Open menu" onClick={() => setMenuOpen(true)} className={`${round} lg:hidden`}>
            <MenuIcon size={19} strokeWidth={1.6} />
          </IconButton>
        </div>
      </header>
      <Presence>
        {menuOpen && (
          <Drawer onClose={() => setMenuOpen(false)}>
            <Menu portal={portal} user={session.user} />
          </Drawer>
        )}
      </Presence>

      <main id="content" tabIndex={-1} className="px-4 pb-30 outline-none lg:px-3 lg:pb-10">
        <div key={pathname} className="rise mx-auto max-w-[1440px]">
          <Suspense fallback={<Loading />}>
            <Outlet context={session.user} />
          </Suspense>
        </div>
      </main>

      <QuickLinks key={portal} portal={portal} />
    </>
  );
};
