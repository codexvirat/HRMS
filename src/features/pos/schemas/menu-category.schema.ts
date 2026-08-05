import { z } from 'zod';

export const menuCategorySchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
});

export type MenuCategoryInput = z.infer<typeof menuCategorySchema>;
