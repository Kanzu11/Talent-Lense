import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import clsx from "clsx";
import { ChevronDown, LogOut, Menu, Moon, Plus, Settings, Sun, X } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useLogout, useSession } from "../lib/queries.js";
import { useTheme } from "../lib/theme.js";
import { Button } from "./Button.js";

function ApertureMark() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="2.5"
        y="2.5"
        width="19"
        height="19"
        rx="6"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <circle
        cx="12"
        cy="12"
        r="5"
        stroke="var(--accent)"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="12" r="1.6" fill="var(--accent)" />
    </svg>
  );
}

export function NavBar() {
  const { data: session } = useSession();
  const logout = useLogout();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Auto-close mobile sheet on route transition
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Close mobile sheet on outside click
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onPointerDown = (e: globalThis.MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [mobileMenuOpen]);

  function handlePointerMove(e: MouseEvent<HTMLElement>) {
    const el = navRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty("--pointer-x", `${x.toFixed(1)}%`);
    el.style.setProperty("--pointer-y", `${y.toFixed(1)}%`);
  }

  const navItems = [
    {
      label: "Roles",
      to: "/jobs",
      active:
        location.pathname === "/jobs" ||
        (location.pathname.startsWith("/jobs/") && location.pathname !== "/jobs/new"),
    },
    {
      label: "New Role",
      to: "/jobs/new",
      active: location.pathname === "/jobs/new",
    },
    {
      label: "Workspace",
      to: "/settings",
      active: location.pathname === "/settings",
    },
  ];

  return (
    <div
      ref={containerRef}
      className="fixed top-2.5 sm:top-3.5 inset-x-0 z-40 px-3 sm:px-6 pointer-events-none"
    >
      <header
        ref={navRef}
        data-scrolled={scrolled ? "true" : "false"}
        onMouseMove={handlePointerMove}
        className="liquid-glass-nav pointer-events-auto mx-auto max-w-[1140px] h-[50px] sm:h-[52px] rounded-full px-3 sm:px-4 flex items-center justify-between gap-2 sm:gap-3"
      >
        {/* Brand & Organization */}
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            to={session ? "/jobs" : "/"}
            className="inline-flex items-center gap-2 text-[var(--ink-primary)] hover:opacity-85 transition-opacity shrink-0"
          >
            <ApertureMark />
            <span className="font-semibold text-[15px] tracking-[-0.025em]">
              TalentLens
            </span>
          </Link>

          {session && (
            <>
              <span className="hidden lg:inline text-[var(--border-strong)] select-none">
                /
              </span>
              <span className="hidden lg:inline text-[13px] text-[var(--ink-secondary)] truncate max-w-[180px]">
                {session.organization.name}
              </span>
            </>
          )}
        </div>

        {/* Center Capsule Navigation (Desktop Authenticated) */}
        {session && (
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-0.5 p-1 rounded-full"
          >
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={clsx(
                  "px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-all duration-180",
                  item.active
                    ? "liquid-capsule-active text-[var(--ink-primary)]"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            className="h-9 w-9 sm:h-8 sm:w-8 rounded-full inline-flex items-center justify-center text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--glass-capsule-bg)] transition-colors cursor-pointer"
          >
            {theme === "light" ? (
              <Moon className="h-4 w-4" strokeWidth={1.65} />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={1.65} />
            )}
          </button>

          {session ? (
            <>
              {!session.user.emailVerified && (
                <Link
                  to="/verify-email"
                  className="hidden lg:inline-flex px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-[var(--band-mid-bg)] text-[var(--band-mid-fg)] border border-[var(--band-mid-border)] hover:opacity-90"
                >
                  Verify email
                </Link>
              )}

              <Link to="/jobs/new" className="hidden md:inline-flex">
                <Button
                  size="sm"
                  variant="primary"
                  className="rounded-full!"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  Create role
                </Button>
              </Link>

              {/* Desktop User Dropdown */}
              <div className="hidden md:block">
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button
                      type="button"
                      className="h-8 pl-2.5 pr-2 rounded-full inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--ink-primary)] hover:bg-[var(--glass-capsule-bg)] transition-colors cursor-pointer"
                    >
                      <span className="h-5 w-5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-[11px] font-semibold inline-flex items-center justify-center">
                        {session.user.name.charAt(0).toUpperCase()}
                      </span>
                      <span className="hidden lg:inline max-w-[110px] truncate">
                        {session.user.name.split(" ")[0]}
                      </span>
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--ink-tertiary)]" />
                    </button>
                  </DropdownMenu.Trigger>

                  <DropdownMenu.Portal>
                    <DropdownMenu.Content
                      align="end"
                      sideOffset={10}
                      className="liquid-glass glass-sheet-enter z-50 min-w-[210px] rounded-xl p-1.5 text-[13px]"
                    >
                      <div className="px-2.5 py-2 border-b border-[var(--border-hairline)]">
                        <p className="font-medium text-[var(--ink-primary)] truncate">
                          {session.user.name}
                        </p>
                        <p className="text-[11.5px] text-[var(--ink-tertiary)] truncate">
                          {session.user.email}
                        </p>
                      </div>

                      <DropdownMenu.Item
                        onSelect={() => navigate("/settings")}
                        className="mt-1 flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--ink-primary)] hover:bg-[var(--bg-surface-hover)] outline-none cursor-pointer"
                      >
                        <Settings className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                        <span>Workspace & team</span>
                      </DropdownMenu.Item>

                      <DropdownMenu.Item
                        onSelect={async () => {
                          await logout.mutateAsync();
                          navigate("/");
                        }}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[var(--band-low-fg)] hover:bg-[var(--band-low-bg)] outline-none cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Sign out</span>
                      </DropdownMenu.Item>
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              </div>

              {/* Mobile Quick Create + Menu Button */}
              <Link
                to="/jobs/new"
                aria-label="New role"
                className="md:hidden h-9 w-9 rounded-full inline-flex items-center justify-center bg-[var(--accent)] text-white shadow-sm"
              >
                <Plus className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
                className="md:hidden h-9 w-9 rounded-full inline-flex items-center justify-center text-[var(--ink-primary)] hover:bg-[var(--glass-capsule-bg)] transition-colors cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <X className="h-4.5 w-4.5" />
                ) : (
                  <Menu className="h-4.5 w-4.5" />
                )}
              </button>
            </>
          ) : (
            <>
              <div className="hidden sm:flex items-center gap-1.5">
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-full text-[13px] font-medium text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors"
                >
                  Sign in
                </Link>
                <Link to="/register">
                  <Button size="sm" className="rounded-full!">
                    Get started
                  </Button>
                </Link>
              </div>
              <Link to="/login" className="sm:hidden">
                <Button size="sm" variant="secondary" className="rounded-full! px-3">
                  Sign in
                </Button>
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                className="sm:hidden h-9 w-9 rounded-full inline-flex items-center justify-center text-[var(--ink-primary)] hover:bg-[var(--glass-capsule-bg)] transition-colors cursor-pointer"
              >
                {mobileMenuOpen ? (
                  <X className="h-4.5 w-4.5" />
                ) : (
                  <Menu className="h-4.5 w-4.5" />
                )}
              </button>
            </>
          )}
        </div>
      </header>

      {/* Mobile Liquid Glass Menu Sheet */}
      {mobileMenuOpen && (
        <div className="md:hidden pointer-events-auto mx-auto max-w-[1140px] mt-2 liquid-glass glass-sheet-enter rounded-2xl p-2.5 space-y-1.5">
          {session ? (
            <>
              <div className="px-3 py-2 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-[var(--ink-primary)] truncate">
                    {session.user.name}
                  </p>
                  <p className="text-[11.5px] text-[var(--ink-tertiary)] truncate">
                    {session.organization.name} · {session.user.email}
                  </p>
                </div>
                {!session.user.emailVerified && (
                  <Link
                    to="/verify-email"
                    className="px-2.5 py-1 rounded-full text-[11px] font-medium bg-[var(--band-mid-bg)] text-[var(--band-mid-fg)] border border-[var(--band-mid-border)] shrink-0"
                  >
                    Verify
                  </Link>
                )}
              </div>

              <nav aria-label="Mobile" className="space-y-1">
                {navItems.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={clsx(
                      "flex items-center justify-between px-3.5 py-2.5 rounded-xl text-[14px] font-medium transition-colors",
                      item.active
                        ? "liquid-capsule-active text-[var(--ink-primary)]"
                        : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--bg-surface-hover)]"
                    )}
                  >
                    <span>{item.label}</span>
                  </Link>
                ))}
              </nav>

              <div className="pt-1 border-t border-[var(--border-hairline)]">
                <button
                  type="button"
                  onClick={async () => {
                    setMobileMenuOpen(false);
                    await logout.mutateAsync();
                    navigate("/");
                  }}
                  className="w-full flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-[14px] font-medium text-[var(--band-low-fg)] hover:bg-[var(--band-low-bg)] transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign out</span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-1.5 p-1">
              <Link to="/login" className="block">
                <Button variant="secondary" size="lg" className="w-full">
                  Sign in
                </Button>
              </Link>
              <Link to="/register" className="block">
                <Button variant="primary" size="lg" className="w-full">
                  Create workspace
                </Button>
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
