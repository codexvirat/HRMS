import { AsyncLocalStorage } from 'node:async_hooks';

export interface TenantStore {
  organizationId: string;
}

const tenantStorage = new AsyncLocalStorage<TenantStore>();

export function runWithTenant<T>(store: TenantStore, fn: () => T): T {
  return tenantStorage.run(store, fn);
}

export function getTenantStore(): TenantStore | undefined {
  return tenantStorage.getStore();
}

export function requireOrganizationId(): string {
  const store = tenantStorage.getStore();
  if (!store) {
    throw new Error('No tenant context found. Repository calls must run inside runWithTenant().');
  }
  return store.organizationId;
}
