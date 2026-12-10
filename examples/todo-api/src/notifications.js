export async function notifyTaskCreated({ taskId, ownerId }) {
  await fetch(process.env.WEBHOOK_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'task.created', taskId, ownerId }),
  });
}
