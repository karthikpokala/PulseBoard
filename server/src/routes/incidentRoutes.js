import { Router } from 'express';
import {
  addIncidentUpdate,
  createIncident,
  deleteIncident,
  getIncident,
  listIncidents,
  updateIncident,
} from '../controllers/incidentController.js';
import { requireAuth } from '../middleware/auth.js';
import {
  validateBody,
  validateObjectIdParam,
  validateQuery,
} from '../middleware/validate.js';
import {
  addIncidentUpdateSchema,
  createIncidentSchema,
  listIncidentsQuerySchema,
  updateIncidentSchema,
} from '../validators/incidentValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/', validateQuery(listIncidentsQuerySchema), listIncidents);
router.get('/:id', validateObjectIdParam('id'), getIncident);
router.post('/', validateBody(createIncidentSchema), createIncident);
router.patch(
  '/:id',
  validateObjectIdParam('id'),
  validateBody(updateIncidentSchema),
  updateIncident
);
router.post(
  '/:id/updates',
  validateObjectIdParam('id'),
  validateBody(addIncidentUpdateSchema),
  addIncidentUpdate
);
router.delete('/:id', validateObjectIdParam('id'), deleteIncident);

export default router;
