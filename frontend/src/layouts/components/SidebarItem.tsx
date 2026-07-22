import type {
  LucideIcon,
} from "lucide-react";

import {
  NavLink,
} from "react-router-dom";


interface Props {
  to: string;
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
}

export default function SidebarItem({
  to,
  icon: Icon,
  label,
  onClick,
}: Props) {
  return (
    <NavLink
      to={to}
      end={to === "/"}
      onClick={onClick}
      className={({
        isActive,
      }) =>
        [
          "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
          isActive
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground",
        ].join(" ")
      }
    >
      <Icon
        size={18}
        className="shrink-0"
      />

      <span className="truncate">
        {label}
      </span>
    </NavLink>
  );
}