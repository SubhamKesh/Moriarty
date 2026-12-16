import { registerAuthModule } from './auth/index.js';

import { registerPublicCmsRoutes } from './publicCms/index.js';

/**
 * Central module registration hub.
 * Keep Sourat's and Subham's module registrations in separate blocks to avoid merge conflicts.
 *
 * @param {ReturnType<import('../router.js').createRouter>} router
 */
export function registerModules(router) {
  // --- SOURAT MODULES ---
  registerAuthModule(router);
  // Phase 3: registerUserPortalModule(router);
  // Phase 3: registerJudgePortalModule(router);

  // --- SUBHAM MODULES ---
  registerPublicCmsRoutes(router);
  // Phase 3: registerAdminCmsModule(router);
  // Phase 3: registerSuperAdminModule(router);
}
