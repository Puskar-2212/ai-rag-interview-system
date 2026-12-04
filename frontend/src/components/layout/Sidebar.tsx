import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { BookOpenText, CalendarDays, Menu, MessageSquareText } from "lucide-react";

import { PRODUCT_NAME } from "../../config";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "../ui/dialog";
import { TooltipProvider } from "../ui/tooltip";
import { ConnectionIndicator } from "./ConnectionIndicator";
import { ThemeToggle } from "./ThemeToggle";
import { ToastProvider } from "../ui/toast";

const links = [
  { to: "/", label: "Chat", icon: MessageSquareText },
  { to: "/documents", label: "Documents", icon: BookOpenText },
  { to: "/bookings", label: "Bookings", icon: CalendarDays },
] as const;

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main navigation" className="grid gap-1">
      {links.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          onClick={onNavigate}
          aria-label={label}
          className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}
          title={label}
        >
          <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
          <span className="sidebar-label">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function Footer() {
  return (
    <div className="mt-auto grid gap-4 border-t border-border pt-4">
      <ConnectionIndicator />
      <div className="flex items-center justify-between gap-2">
        <span className="sidebar-label text-small text-text-muted">Theme</span>
        <ThemeToggle />
      </div>
    </div>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <aside className="sidebar-desktop fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r border-border bg-bg px-4 py-5">
        <div className="mb-8 truncate px-2 text-body font-semibold">{PRODUCT_NAME}</div>
        <Navigation />
        <Footer />
      </aside>
      <header className="mobile-header">
        <span className="truncate text-body font-semibold">{PRODUCT_NAME}</span>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="compact" aria-label="Open navigation"><Menu size={20} strokeWidth={1.5} /></Button>
          </DialogTrigger>
          <DialogContent className="mobile-menu">
            <DialogTitle className="mb-6 text-body font-semibold">{PRODUCT_NAME}</DialogTitle>
            <DialogDescription className="sr-only">Navigate between app views.</DialogDescription>
            <Navigation onNavigate={() => { setOpen(false); }} />
            <div className="mt-8"><Footer /></div>
          </DialogContent>
        </Dialog>
      </header>
    </>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider delayDuration={300}>
      <ToastProvider>
        <div className="min-h-screen bg-bg text-text">
          <Sidebar />
          <main id="main-content" className="app-main min-h-screen px-6 py-8 md:px-8">
            <div className="mx-auto w-full max-w-[var(--content-width,1040px)]">{children}</div>
          </main>
        </div>
      </ToastProvider>
    </TooltipProvider>
  );
}
