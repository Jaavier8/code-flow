import express from 'express';
import { requireAuth } from './middleware/auth.js';
import { validate } from './middleware/validate.js';
import { createTaskSchema } from './schemas.js';
import * as tasks from './tasks/tasks.controller.js';

const app = express();
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));

app.post('/tasks', requireAuth, validate(createTaskSchema), tasks.create);
app.get('/tasks', requireAuth, tasks.list);

app.use((err, _req, res, _next) => {
  const status = err.status ?? 500;
  res.status(status).json({ error: err.message });
});

app.listen(process.env.PORT ?? 3000);
