import { Link } from "react-router";

import { portals } from "@shared/portals";
import type { RecordAccount } from "@shared/types";
import { AccountStatus } from "./approval";

/** Whether the person can sign in, and as what. Only admins are told, so for others there is nothing here. */
export const AccountLine = ({ account }: { account?: RecordAccount }) => {
  if (account === undefined) return null;
  if (!account) return <span className="text-muted">No account with this address</span>;
  return (
    <Link to={`/admin/users?user=${account.id}`} className="flex flex-wrap items-center gap-x-3 rounded underline decoration-transparent underline-offset-4 hover:decoration-muted">
      {portals[account.role].label}
      <AccountStatus user={account} />
    </Link>
  );
};
