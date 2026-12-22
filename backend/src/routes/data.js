// Read-only endpoints over the same seed data the frontend uses (../../../shared/data.js).
// This is the starting point for moving the prototype's data behind a real API.
import { Router } from 'express';
import * as D from '../../../shared/data.js';

const router = Router();

const COLLECTIONS = {
  suppliers: () => D.SUPPLIERS,
  'purchase-requisitions': () => D.PRS,
  'purchase-orders': () => D.POS,
  shipments: () => D.SHIPMENTS,
  'delivery-orders': () => D.DELIVERY_ORDERS,
  grns: () => D.GRNS,
  products: () => D.PRODUCTS,
  exceptions: () => D.EXCEPTIONS,
  'reconciliation-runs': () => D.RECONCILIATION_RUNS,
  replenishment: () => D.REPLENISHMENT,
  users: () => D.USERS,
  roles: () => D.ROLES,
  'approval-rules': () => D.APPROVAL_RULES,
  budgets: () => D.BUDGETS,
  'receiving-queue': () => D.receivingQueue(),
  'putaway-queue': () => D.putawayQueue(),
  'pipeline-overview': () => D.pipelineOverview(),
};

router.get('/', (req, res) => {
  res.json({ endpoints: Object.keys(COLLECTIONS).map(k => `/api/${k}`) });
});

router.get('/:collection', (req, res) => {
  const get = COLLECTIONS[req.params.collection];
  if (!get) return res.status(404).json({ error: `Unknown collection "${req.params.collection}"` });
  res.json(get());
});

export default router;
