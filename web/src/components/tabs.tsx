import { NavLink } from "react-router";

/** Two views of the same thing, such as the register and the list of records behind it. */
export const Tabs = ({ items }: { items: [to: string, label: string][] }) => (
  <nav aria-label="Views" className="inline-flex h-9 items-center gap-0.5 rounded-[9px] bg-raised p-0.5">
    {items.map(([to, label]) => (
      <NavLink
        key={to}
        to={to}
        end
        className={({ isActive }) => `flex h-8 items-center rounded-[7px] px-3 text-sm transition-colors duration-150 ${isActive ? "bg-card text-text ring-1 ring-line" : "text-text-2 hover:text-text"}`}
      >
        {label}
      </NavLink>
    ))}
  </nav>
);
export const attendanceTabs: [string, string][] = [["/attendance", "Register"], ["/attendance/records", "Records"]];
export const resultTabs: [string, string][] = [["/results", "Marksheet"], ["/results/records", "Records"]];
