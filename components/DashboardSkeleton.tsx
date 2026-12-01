/** Prerendered placeholder shown while the data-dependent part streams in. */
export function DashboardSkeleton() {
  return (
    <>
      <header className="top">
        <div className="top-inner">
          <div className="brand">
            <span className="logo" aria-hidden="true">
              <svg viewBox="0 0 32 32">
                <path d="M6 18h5l3-8 4 13 3-7h5" />
              </svg>
            </span>
            <div>
              <h1>Service health</h1>
              <p className="sub">Loading…</p>
            </div>
          </div>
        </div>
      </header>
      <main className="page" aria-busy="true">
        <div className="skeleton" style={{ minHeight: 88 }} />
        <div className="skeleton" />
        <div className="tiles">
          <div className="skeleton" style={{ minHeight: 200 }} />
          <div className="skeleton" style={{ minHeight: 200 }} />
          <div className="skeleton" style={{ minHeight: 200 }} />
        </div>
      </main>
    </>
  );
}
