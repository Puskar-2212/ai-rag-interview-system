import { Moon, Sun } from "lucide-react";

import { useTheme } from "../../hooks/useTheme";
import { IconButton } from "../ui/icon-button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
  return (
    <IconButton
      label={`Switch to ${nextTheme} theme`}
      icon={resolvedTheme === "dark" ? <Sun size={16} strokeWidth={1.5} /> : <Moon size={16} strokeWidth={1.5} />}
      onClick={() => { setTheme(nextTheme); }}
    />
  );
}
