import * as service from './tasks.service.js';

export async function create(req, res, next) {
  try {
    const task = await service.createTask(req.user, req.body);
    res.status(201).json(task);
  } catch (err) {
    next(err);
  }
}

export async function list(req, res, next) {
  try {
    res.json(await service.listTasks(req.user));
  } catch (err) {
    next(err);
  }
}
