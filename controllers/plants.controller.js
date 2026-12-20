import * as service from '../services/plants.service.js';

export async function list(req, res) {
  res.status(200).json(await service.list(res.locals.query));
}

export async function stats(req, res) {
  res.status(200).json(await service.stats());
}

export async function getOne(req, res) {
  res.status(200).json(await service.getById(req.params.id));
}

export async function create(req, res) {
  const plant = await service.create(req.body);
  res.status(201).location(`/api/plants/${plant.id}`).json(plant);
}

export async function replace(req, res) {
  res.status(200).json(await service.replace(req.params.id, req.body));
}

export async function patch(req, res) {
  res.status(200).json(await service.patch(req.params.id, req.body));
}

export async function remove(req, res) {
  await service.remove(req.params.id);
  res.status(204).end();
}
