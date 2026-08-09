import type { Metadata } from 'next';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/features/marketing/components/page-header';
import { getOpenApiSpec } from '@/features/marketing/data/openapi-spec';

export const metadata: Metadata = {
  title: 'API Reference',
  description: 'REST API reference for integrating with the platform.',
};

const METHOD_COLORS: Record<string, string> = {
  get: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  post: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
};

export default function ApiDocsPage() {
  const spec = getOpenApiSpec();
  const endpoints = Object.entries(spec.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, operation]) => ({ path, method, operation })),
  );

  return (
    <>
      <PageHeader
        title="API Reference"
        description="Every request needs an Authorization: Bearer <key> header — generate a key from Admin → API Keys."
      />
      <div className="mx-auto max-w-4xl px-6 pb-24">
        <div className="mb-8 flex items-center justify-between rounded-lg border p-4">
          <div>
            <p className="text-sm font-medium">Machine-readable spec</p>
            <p className="text-muted-foreground text-sm">
              OpenAPI 3.0 JSON — import it into Postman, Insomnia, or any codegen tool.
            </p>
          </div>
          <a
            href="/api/openapi.json"
            className="text-primary text-sm font-medium hover:underline"
            target="_blank"
            rel="noreferrer"
          >
            Download openapi.json
          </a>
        </div>

        <div className="grid gap-6">
          {endpoints.map(({ path, method, operation }) => (
            <Card key={`${method}-${path}`}>
              <CardHeader>
                <CardTitle className="flex items-center gap-3 font-mono text-base">
                  <Badge className={METHOD_COLORS[method]} variant="outline">
                    {method.toUpperCase()}
                  </Badge>
                  {path}
                </CardTitle>
                <p className="text-muted-foreground pt-1 font-sans text-sm">{operation.summary}</p>
              </CardHeader>
              <CardContent className="grid gap-3 text-sm">
                <p className="text-muted-foreground">{operation.description}</p>
                <div className="bg-muted overflow-x-auto rounded-md p-3 font-mono text-xs">
                  curl {method !== 'get' ? `-X ${method.toUpperCase()} ` : ''}
                  -H &quot;Authorization: Bearer hrms_live_...&quot;{' '}
                  {method === 'post' ? '-H "Content-Type: application/json" -d \'{...}\' ' : ''}
                  {spec.servers[0].url}
                  {path}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </>
  );
}
