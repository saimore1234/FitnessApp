export default function Offline() {
  return (
    <main className="grid min-h-dvh place-items-center p-8 text-center">
      <div>
        <h1 className="text-xl font-bold">You are offline</h1>
        <p className="text-muted mt-2">FitDay needs a connection to load your plan. Reconnect and try again.</p>
        {/* Plain link so it works without any script. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="bg-accent text-accent-ink mt-5 inline-block rounded-xl px-5 py-3 font-medium">
          Retry
        </a>
      </div>
    </main>
  );
}
