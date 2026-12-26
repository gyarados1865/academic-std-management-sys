import { NavLink, useLocation } from "react-router";

import { useGlide } from "./motion";
import { switchClass, switchItemClass, switchMarkClass } from "./ui";

/** Two views of the same thing, such as the register and the list of records behind it. */
export const Tabs = ({ items }: { items: [to: string, label: string][] }) => {
  const { box, mark } = useGlide<HTMLElement>(useLocation().pathname);
  return (
    <nav ref={box} aria-label="Views" className={switchClass}>
      <span ref={mark} className={switchMarkClass} aria-hidden />
      {items.map(([to, label]) => (
        <NavLink key={to} to={to} end className={({ isActive }) => switchItemClass(isActive)}>
          {label}
        </NavLink>
      ))}
    </nav>
  );
};
export const attendanceTabs: [string, string][] = [
  ["/attendance", "Register"],
  ["/attendance/records", "Records"],
];
export const resultTabs: [string, string][] = [
  ["/results", "Marksheet"],
  ["/results/records", "Records"],
];
