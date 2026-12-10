import { db } from '../db.js';

export function findList(id) {
  return db.query('SELECT id, owner_id AS "ownerId" FROM lists WHERE id = $1', [id]).then((r) => r.rows[0]);
}

export function countOpenTasks(ownerId) {
  return db
    .query('SELECT count(*)::int AS n FROM tasks WHERE owner_id = $1 AND done = false', [ownerId])
    .then((r) => r.rows[0].n);
}

export function insertTask(task) {
  return db
    .query(
      `INSERT INTO tasks (title, due_date, list_id, owner_id)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [task.title, task.dueDate, task.listId, task.ownerId],
    )
    .then((r) => r.rows[0]);
}

export function findTasksByOwner(ownerId) {
  return db.query('SELECT * FROM tasks WHERE owner_id = $1 ORDER BY created_at DESC', [ownerId]).then((r) => r.rows);
}
