import { HealthWidget } from '@/components/shared/health-widget';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { siteConfig } from '@/config/site';

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <div className="flex w-full max-w-md items-center justify-between">
        <h1 className="text-xl font-semibold">{siteConfig.name}</h1>
        <ThemeToggle />
      </div>
      <p className="text-muted-foreground max-w-md text-center text-sm">
        Foundation phase scaffold — no product features yet.
      </p>
      <div className="w-full max-w-md">
        <HealthWidget />
      </div>
    </div>
  );
}
