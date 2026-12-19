import { Router } from 'express';
import {
  createService,
  deleteService,
  getService,
  listServices,
  updateService,
} from '../controllers/serviceController.js';
import { requireAuth } from '../middleware/auth.js';
import {
  validateBody,
  validateObjectIdParam,
  validateQuery,
} from '../middleware/validate.js';
import {
  createServiceSchema,
  listServicesQuerySchema,
  updateServiceSchema,
} from '../validators/serviceValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/', validateQuery(listServicesQuerySchema), listServices);
router.get('/:id', validateObjectIdParam('id'), getService);
router.post('/', validateBody(createServiceSchema), createService);
router.patch(
  '/:id',
  validateObjectIdParam('id'),
  validateBody(updateServiceSchema),
  updateService
);
router.delete('/:id', validateObjectIdParam('id'), deleteService);

export default router;
