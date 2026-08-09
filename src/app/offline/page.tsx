import { WifiOff } from 'lucide-react';

// Public, unauthenticated, and does no data fetching — the service worker
// (public/sw.js) precaches this at install time and serves it whenever a
// navigation fails with no cached copy of the requested page, so it must
// render the same way with zero network access.
export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <WifiOff className="text-muted-foreground size-10" />
      <h1 className="text-xl font-semibold">You&apos;re offline</h1>
      <p className="text-muted-foreground max-w-sm text-sm">
        This page hasn&apos;t been loaded before, so it isn&apos;t available offline. Reconnect and
        try again — pages you&apos;ve already visited will still work without a connection.
      </p>
    </div>
  );
}
