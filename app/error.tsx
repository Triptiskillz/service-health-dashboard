'use client';

import { useEffect } from 'react';

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="page">
      <div className="card all-clear" role="alert">
        <span className="pill critical">
          <span className="dot" />
          Error
        </span>
        <span>The dashboard could not be loaded.</span>
        <button type="button" className="btn small" onClick={() => retry()}>
          Try again
        </button>
      </div>
    </main>
  );
}
