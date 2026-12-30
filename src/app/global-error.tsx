'use client'

/**
 * The last resort: the whole page layout failed, so its styles and fonts may
 * be missing too. Everything it needs is written here.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#F3F6F8', color: '#17324D', fontFamily: 'system-ui, sans-serif' }}>
        <title>Something went wrong · Doorlink</title>
        <style>{'.gb:focus-visible{outline:2px solid #1769D2;outline-offset:2px}'}</style>
        <main role="alert" style={{ maxWidth: 440, padding: 24, textAlign: 'center', lineHeight: 1.5 }}>
          <p style={{ fontWeight: 700, fontSize: 18 }}>Doorlink</p>
          <h1 style={{ fontSize: 24, margin: '16px 0 8px' }}>Something went wrong</h1>
          <p style={{ margin: '0 0 24px' }}>Sorry, Doorlink couldn&apos;t open this page. Please try again in a minute.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
            <button
              type="button"
              className="gb"
              onClick={() => window.location.reload()}
              style={{ minHeight: 44, padding: '0 20px', border: 0, borderRadius: 6, background: '#1769D2', color: '#fff', font: 'inherit', fontWeight: 600, cursor: 'pointer' }}
            >
              Try again
            </button>
            {/* A full page load on purpose: the app itself has just failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="gb" style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 20px', border: '1px solid #8595A8', borderRadius: 6, background: '#fff', color: 'inherit', textDecoration: 'none' }}>
              Go to the home page
            </a>
          </div>
          {error.digest ? <p style={{ marginTop: 24, fontSize: 13 }}>If you ask us for help, mention code {error.digest}.</p> : null}
        </main>
      </body>
    </html>
  )
}
