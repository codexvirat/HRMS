import { requireOrganizationId } from '../context/tenant-context';

type WhereInput = Record<string, unknown>;

interface TenantScopedDelegate<TWhere extends WhereInput, TEntity> {
  findMany: (args?: { where?: TWhere } & Record<string, unknown>) => Promise<TEntity[]>;
  findFirst: (args?: { where?: TWhere } & Record<string, unknown>) => Promise<TEntity | null>;
  create: (args: { data: Record<string, unknown> } & Record<string, unknown>) => Promise<TEntity>;
  update: (args: { where: TWhere } & Record<string, unknown>) => Promise<TEntity>;
  updateMany: (args: { where?: TWhere } & Record<string, unknown>) => Promise<{ count: number }>;
  delete: (args: { where: TWhere } & Record<string, unknown>) => Promise<TEntity>;
  deleteMany: (args?: { where?: TWhere }) => Promise<{ count: number }>;
  count: (args?: { where?: TWhere }) => Promise<number>;
}

/**
 * Base repository enforcing row-level multi-tenancy: every query issued through
 * a subclass is automatically scoped to the organizationId in the current
 * tenant context (see tenant-context.ts), so feature repositories can never
 * accidentally leak data across organizations.
 */
export abstract class BaseRepository<
  TWhere extends WhereInput,
  TEntity,
  TDelegate extends TenantScopedDelegate<TWhere, TEntity> = TenantScopedDelegate<TWhere, TEntity>,
> {
  protected abstract get delegate(): TDelegate;

  private scopedWhere(where?: TWhere): TWhere {
    return { ...(where ?? {}), organizationId: requireOrganizationId() } as unknown as TWhere;
  }

  findMany(args: { where?: TWhere } & Record<string, unknown> = {}): Promise<TEntity[]> {
    return this.delegate.findMany({ ...args, where: this.scopedWhere(args.where) });
  }

  findFirst(args: { where?: TWhere } & Record<string, unknown> = {}): Promise<TEntity | null> {
    return this.delegate.findFirst({ ...args, where: this.scopedWhere(args.where) });
  }

  create(args: { data: Record<string, unknown> } & Record<string, unknown>): Promise<TEntity> {
    return this.delegate.create({
      ...args,
      data: { ...args.data, organizationId: requireOrganizationId() },
    });
  }

  update(args: { where: TWhere } & Record<string, unknown>): Promise<TEntity> {
    return this.delegate.update({ ...args, where: this.scopedWhere(args.where) });
  }

  updateMany(args: { where?: TWhere } & Record<string, unknown> = {}): Promise<{ count: number }> {
    return this.delegate.updateMany({ ...args, where: this.scopedWhere(args.where) });
  }

  delete(args: { where: TWhere } & Record<string, unknown>): Promise<TEntity> {
    return this.delegate.delete({ ...args, where: this.scopedWhere(args.where) });
  }

  deleteMany(args: { where?: TWhere } = {}): Promise<{ count: number }> {
    return this.delegate.deleteMany({ where: this.scopedWhere(args.where) });
  }

  count(args: { where?: TWhere } = {}): Promise<number> {
    return this.delegate.count({ where: this.scopedWhere(args.where) });
  }
}
