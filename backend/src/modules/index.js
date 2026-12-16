import { registerAuthModule } from './auth/index.js';
import { registerJudgePortalModule } from './judgePortal/index.js';
import { registerPublicCmsRoutes } from './publicCms/index.js';
import { registerAdminCmsModule } from './adminCms/index.js';
import { registerSuperAdminModule } from './superAdmin/index.js';import { registerUserPortalModule } from './userPortal/index.js';

/**
 * Central module registration hub.
 * Keep Sourat's and Subham's module registrations in separate blocks to avoid merge conflicts.
 *
 * @param {ReturnType<import('../router.js').createRouter>} router
 */
export function registerModules(router) {
  // --- SOURAT MODULES ---
  registerAuthModule(router);
  registerUserPortalModule(router);
  registerJudgePortalModule(router);

  // --- SUBHAM MODULES ---
registerPublicCmsRoutes(router);
  registerAdminCmsModule(router);
  registerSuperAdminModule(router);
}
