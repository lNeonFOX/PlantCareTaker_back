import { Router } from 'express';
import * as controller from '../controllers/plants.controller.js';
import { validatePlantBody } from '../middleware/validatePlant.js';
import { validatePlantQuery } from '../middleware/validateQuery.js';
import { methodNotAllowed } from '../middleware/methodNotAllowed.js';

const router = Router();

// "/stats" must be declared before "/:id", otherwise "stats" would be treated as an id.
router.route('/stats')
  .get(controller.stats)
  .all(methodNotAllowed('GET'));

router.route('/')
  .get(validatePlantQuery, controller.list)
  .post(validatePlantBody(), controller.create)
  .all(methodNotAllowed('GET, POST'));

router.route('/:id')
  .get(controller.getOne)
  .put(validatePlantBody(), controller.replace)
  .patch(validatePlantBody({ partial: true }), controller.patch)
  .delete(controller.remove)
  .all(methodNotAllowed('GET, PUT, PATCH, DELETE'));

export default router;
