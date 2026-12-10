import * as repo from './tasks.repository.js';
import { events } from '../events.js';

const MAX_OPEN_TASKS = 100;

export async function createTask(user, input) {
  const list = await repo.findList(input.listId);
  if (!list || list.ownerId !== user.id) {
    throw Object.assign(new Error('Lista no encontrada'), { status: 404 });
  }

  const open = await repo.countOpenTasks(user.id);
  if (open >= MAX_OPEN_TASKS) {
    throw Object.assign(new Error('Demasiadas tareas abiertas'), { status: 409 });
  }

  const task = await repo.insertTask({
    title: input.title,
    dueDate: input.dueDate ?? null,
    listId: list.id,
    ownerId: user.id,
  });

  events.emit('task.created', { taskId: task.id, ownerId: user.id });
  return task;
}

export async function listTasks(user) {
  return repo.findTasksByOwner(user.id);
}
