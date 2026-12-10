import { z } from 'zod';

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio').max(120),
  dueDate: z.coerce.date().optional(),
  listId: z.string().uuid(),
});
