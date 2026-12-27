// The versions of the house shown as tabs. "current" is locked: npm test fails if its shape or colours change.
// The new state is the current house with data/new/plan.js applied; its furniture, materials and light sit in data/new too.
import house from '../data/current/house.json' with { type: 'json' };
import * as finishes from '../data/current/finishes.js';
import { applyPlan } from '../data/new/plan.js';
export const states = {
  current: { label: 'Current state', house, finishes, removed: [] },
  next: { label: 'New state', house: applyPlan(house), removed: [], rich: true },
};
