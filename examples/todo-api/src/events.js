import { EventEmitter } from 'node:events';
import { notifyTaskCreated } from './notifications.js';

export const events = new EventEmitter();

events.on('task.created', (payload) => {
  // Asíncrono: un fallo al notificar no afecta a la respuesta HTTP.
  notifyTaskCreated(payload).catch((err) => console.error('notify failed', err));
});
