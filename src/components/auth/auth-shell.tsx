import type { ReactNode } from "react";

import { ThemeSwitcher } from "@/components/theme-switcher";

export function AuthShell({
  headerAction,
  aside,
  children,
}: {
  headerAction?: ReactNode;
  aside: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-1">
      <main className="flex min-h-screen flex-[1_1_440px] flex-col px-6 py-8 sm:px-10">
        <header className="flex items-center gap-2.5">
          <Logo />
          <span className="text-[15px] font-semibold tracking-[-0.01em]">
            FarmSolution
          </span>
          <span className="flex-1" />
          <ThemeSwitcher />
          {headerAction}
        </header>

        <div className="flex flex-1 items-center justify-center py-10">
          {children}
        </div>

        <footer className="flex flex-wrap gap-4 text-xs text-ink-subtle">
          <span>© FarmSolution</span>
        </footer>
      </main>

      <aside className="relative hidden min-h-screen flex-[999_1_560px] overflow-hidden border-l border-line lg:block">
        {aside}
      </aside>
    </div>
  );
}

function Logo() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="text-accent"
    >
      <path d="M3 20 9.5 4h5L21 20" />
      <path d="M6.2 12h11.6" />
      <path d="M12 4v16" />
    </svg>
  );
}
