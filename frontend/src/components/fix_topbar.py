with open('TopBar.tsx', 'r') as f:
    c = f.read()

old = '''          {settingsOpen ? (
            <div
              role="dialog"
              aria-label="Settings"
              className="absolute right-0 top-[38px] z-40 w-[248px] max-w-[calc(100vw-16px)] rounded-xl border border-[var(--hairline-strong)] bg-[var(--panel-solid)] p-3 shadow-[0_18px_38px_-16px_rgba(0,0,0,0.45)]"
            >
              <div className="overflow-hidden rounded-lg border border-[var(--hairline)]">
                <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                  <span className="flex items-center gap-2 text-[11.5px] text-[var(--ink-2)]">
                    <span className="live-dot" data-state={syncState} />
                    Sync
                  </span>
                  <span className="text-[11px] font-medium text-[var(--ink)]">
                    {syncStatus.pending > 0
                      ? `${syncStatus.pending} pending`
                      : "Synced"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-[var(--hairline)] px-2.5 py-1.5">
                  <span className="flex min-w-0 items-center gap-2 text-[11.5px] text-[var(--ink-2)]">
                    <span
                      className="h-[7px] w-[7px] shrink-0 rounded-full"
                      style={{
                        background: health.reachable
                          ? "var(--accent)"
                          : "var(--warning)",
                        boxShadow: health.reachable
                          ? "0 0 0 2px var(--accent-glow)"
                          : "0 0 0 2px rgba(255, 159, 10, 0.16)",
                      }}
                    />
                    API
                  </span>
                  <span className="flex min-w-0 items-center gap-1">
                    <span className="truncate text-[11px] font-medium text-[var(--ink)]">
                      {health.statusText}
                    </span>
                    <button
                      type="button"
                      onClick={onRefreshHealth}
                      title="Re-check backend API health"
                      aria-label="Re-check backend API health"
                      className="icon-btn !h-6 !w-6"
                    >
                      <motion.span
                        animate={{ rotate: health.reachable ? 0 : 360 }}
                        transition={{
                          duration: 0.6,
                          repeat: health.reachable ? 0 : Infinity,
                          ease: "linear",
                        }}
                        className="flex text-[var(--ink-3)]"
                      >
                        <RefreshCw className="h-3 w-3" />
                      </motion.span>
                    </button>
                  </span>
                </div>
              </div>
            </div>
          ) : null}'''

new = '''          {settingsOpen ? (
            <div
              role="dialog"
              aria-label="Settings"
              className="absolute right-0 top-[38px] z-40 w-[248px] max-w-[calc(100vw-16px)] rounded-xl border border-[var(--hairline-strong)] bg-[var(--panel-solid)] p-3 shadow-[0_18px_38px_-16px_rgba(0,0,0,0.45)]"
            >
              <div className="space-y-3">
                {/* Appearance */}
                <div>
                  <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[var(--ink-3)]">
                    Appearance
                  </p>
                  <div className="segmented mt-1.5 w-full">
                    <button
                      type="button"
                      onClick={() => {
                        onSetTheme("light");
                      }}
                      aria-pressed={!isDarkMode && themeMode !== "system"}
                      aria-label="Switch to light mode"
                      data-active={!isDarkMode && themeMode !== "system"}
                      className="segmented-item relative flex-1 justify-center"
                    >
                      {!isDarkMode && themeMode !== "system" ? (
                        <span className="segmented-pill" aria-hidden="true" />
                      ) : null}
                      <span className="relative z-10 flex items-center gap-1.5">
                        <Sun className="h-3.5 w-3.5" />
                        Light
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetTheme("dark");
                      }}
                      aria-pressed={isDarkMode && themeMode !== "system"}
                      aria-label="Switch to dark mode"
                      data-active={isDarkMode && themeMode !== "system"}
                      className="segmented-item relative flex-1 justify-center"
                    >
                      {isDarkMode && themeMode !== "system" ? (
                        <span className="segmented-pill" aria-hidden="true" />
                      ) : null}
                      <span className="relative z-10 flex items-center gap-1.5">
                        <Moon className="h-3.5 w-3.5" />
                        Dark
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetTheme("system");
                      }}
                      aria-pressed={themeMode === "system"}
                      aria-label="Follow system theme"
                      data-active={themeMode === "system"}
                      className="segmented-item relative flex-1 justify-center"
                    >
                      {themeMode === "system" ? (
                        <span className="segmented-pill" aria-hidden="true" />
                      ) : null}
                      <span className="relative z-10 flex items-center gap-1.5">
                        <Monitor className="h-3.5 w-3.5" />
                        System
                      </span>
                    </button>
                  </div>
                </div>

                {/* Sync & API status */}
                <div className="overflow-hidden rounded-lg border border-[var(--hairline)]">
                  <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                    <span className="flex items-center gap-2 text-[11.5px] text-[var(--ink-2)]">
                      <span className="live-dot" data-state={syncState} />
                      Sync
                    </span>
                    <span className="text-[11px] font-medium text-[var(--ink)]">
                      {syncStatus.pending > 0
                        ? `${syncStatus.pending} pending`
                        : "Synced"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--hairline)] px-2.5 py-1.5">
                    <span className="flex min-w-0 items-center gap-2 text-[11.5px] text-[var(--ink-2)]">
                      <span
                        className="h-[7px] w-[7px] shrink-0 rounded-full"
                        style={{
                          background: health.reachable
                            ? "var(--accent)"
                            : "var(--warning)",
                          boxShadow: health.reachable
                            ? "0 0 0 2px var(--accent-glow)"
                            : "0 0 0 2px rgba(255, 159, 10, 0.16)",
                        }}
                      />
                      API
                    </span>
                    <span className="flex min-w-0 items-center gap-1">
                      <span className="truncate text-[11px] font-medium text-[var(--ink)]">
                        {health.statusText}
                      </span>
                      <button
                        type="button"
                        onClick={onRefreshHealth}
                        title="Re-check backend API health"
                        aria-label="Re-check backend API health"
                        className="icon-btn !h-6 !w-6"
                      >
                        <motion.span
                          animate={{ rotate: health.reachable ? 0 : 360 }}
                          transition={{
                            duration: 0.6,
                            repeat: health.reachable ? 0 : Infinity,
                            ease: "linear",
                          }}
                          className="flex text-[var(--ink-3)]"
                        >
                          <RefreshCw className="h-3 w-3" />
                        </motion.span>
                      </button>
                    </span>
                  </div>
                </div>

                {/* Account / Sign in */}
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className="flex w-full items-center gap-2 rounded-lg border border-[var(--hairline)] bg-[var(--field)] px-2.5 py-2 text-[11.5px] font-medium text-[var(--ink)] hover:bg-[var(--hover)] transition-colors"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {session.mode === "guest" ? "Sign in" : "Account"}
                </button>
              </div>
            </div>
          ) : null}'''

assert old in c, 'old not found'
c = c.replace(old, new, 1)
with open('TopBar.tsx', 'w') as f:
    f.write(c)
print('done')