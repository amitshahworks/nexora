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
      className={({ isActive }) =>
        [
          "group relative flex items-center gap-3",
          "rounded-xl px-3.5 py-3",
          "text-sm font-medium",
          "transition-all duration-200",

          isActive
            ? [
                "bg-primary/10",
                "text-primary",
                "shadow-sm",
                "before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:rounded-r-full before:bg-primary",
              ].join(" ")
            : [
                "text-muted-foreground",
                "hover:bg-accent",
                "hover:text-foreground",
              ].join(" "),
        ].join(" ")
      }
    >
      <Icon
        size={18}
        className="shrink-0 transition-transform duration-200 group-hover:scale-110"
      />

      <span className="truncate">
        {label}
      </span>
    </NavLink>
  );
}