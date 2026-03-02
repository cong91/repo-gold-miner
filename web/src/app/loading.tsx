import { AppShell } from "@/components/app-shell";
import { SkeletonBlock } from "@/components/skeleton-block";

export default function Loading() {
  return (
    <AppShell>
      <div className="space-y-4">
        <SkeletonBlock className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBlock key={i} className="h-28" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <SkeletonBlock className="h-80" />
          <SkeletonBlock className="h-80" />
        </div>
      </div>
    </AppShell>
  );
}
