# Feature modules

Each feature module (auth, pms, pos, inventory, finance, crm, ...) gets its own folder here:

```
features/<module>/
  actions/     # 'use server' mutations, the default for UI-originated writes
  schemas/     # Zod schemas for this module's inputs
  components/  # feature-specific UI, not shared across modules
```

Cross-feature use cases and domain logic live in `src/core`, not here — this folder is
composition/UI glue per module, not business logic.
