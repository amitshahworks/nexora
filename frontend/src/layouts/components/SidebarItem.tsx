import type {LucideIcon, } from "lucide-react";

import {
  NavLink,
} from "react-router-dom";

interface Props {
  to: string;
  label: string;
  icon: LucideIcon;
}

export default function SidebarItem({
  to,
  label,
  icon: Icon,
}: Props) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `
        flex items-center gap-3
        rounded-xl
        px-4 py-3
        transition
        ${
          isActive
            ? "bg-primary text-primary-foreground"
            : "hover:bg-muted"
        }
      `
      }
    >
      <Icon size={20} />
      <span>{label}</span>
    </NavLink>
  );
}