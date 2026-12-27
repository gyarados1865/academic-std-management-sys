import { ShieldCheck } from "lucide-react";
import { Link } from "react-router";

/** The admins' own way in, kept apart from the three portals. */
export const AdminDoor = ({ open, className = "" }: { open?: boolean; className?: string }) => (
  <Link
    to="/sign-in?portal=admin"
    replace={open}
    aria-label="Admin sign-in"
    title="Admin sign-in"
    aria-current={open ? "page" : undefined}
    className={`grid size-11 shrink-0 place-items-center rounded-full transition-colors duration-150 ${open ? "bg-pill text-on-pill" : "bg-control text-text hover:bg-bar"} ${className}`}
  >
    <ShieldCheck size={18} strokeWidth={1.5} aria-hidden />
  </Link>
);
