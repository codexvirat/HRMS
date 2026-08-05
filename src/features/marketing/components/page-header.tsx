export function PageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mx-auto max-w-2xl px-6 pt-20 pb-12 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
      {description && <p className="text-muted-foreground mt-4">{description}</p>}
    </div>
  );
}
