import { requireAuth, requireCsrf, requireSection } from '../../core/middleware.js';
import {
  handleGetHowToReach,
  handleGetSiteSettings,
  handleGetTerms,
  handleUpdateHowToReach,
  handleUpdateSiteSettings,
  handleGetChapterLogos,
  handleUpdateChapterLogos,
  handleUpdateTerms,
} from './adminCms.singletons.js';
import {
  faqCategoriesHandlers,
  faqsHandlers,
  galleryHandlers,
  handleUpdatePrizeMode,
  noticesHandlers,
  organisersHandlers,
  prizesHandlers,
  sponsorsHandlers,
  themesHandlers,
  timelineHandlers,
} from './adminCms.collections.js';
import {
  handleAdminUploadSign,
  handleExportRegistrationsCsv,
  handleGetRegistrationDetail,
  handleListInquiries,
  handleListRegistrations,
  handleResendRegistrationEmail,
  handleUpdateInquiry,
  handleVerifyRegistration,
} from './adminCms.operations.js';

function registerCrud(router, basePath, sectionKey, handlers) {
  const sec = requireSection(sectionKey);
  router.get(basePath, requireAuth, sec, handlers.list);
  router.post(basePath, requireAuth, requireCsrf, sec, handlers.create);
  router.put(`${basePath}/:id`, requireAuth, requireCsrf, sec, handlers.update);
  router.delete(`${basePath}/:id`, requireAuth, requireCsrf, sec, handlers.remove);
  if (handlers.reorder) {
    router.patch(`${basePath}/reorder`, requireAuth, requireCsrf, sec, handlers.reorder);
  }
}

export function registerAdminCmsModule(router) {
  // Media upload signing (checks matching section permission internally)
  router.post('/api/v1/admin/uploads/sign', requireAuth, requireCsrf, handleAdminUploadSign);

  // Singletons
  router.get('/api/v1/admin/site-settings', requireAuth, requireSection('site_settings'), handleGetSiteSettings);
  router.put('/api/v1/admin/site-settings', requireAuth, requireCsrf, requireSection('site_settings'), handleUpdateSiteSettings);

  router.get('/api/v1/admin/how-to-reach', requireAuth, requireSection('how_to_reach'), handleGetHowToReach);
  router.put('/api/v1/admin/how-to-reach', requireAuth, requireCsrf, requireSection('how_to_reach'), handleUpdateHowToReach);

  router.get('/api/v1/admin/terms', requireAuth, requireSection('terms'), handleGetTerms);
  router.put('/api/v1/admin/terms', requireAuth, requireCsrf, requireSection('terms'), handleUpdateTerms);

  // Collections
  router.get('/api/v1/admin/organisers/chapter-logos', requireAuth, requireSection('organisers'), handleGetChapterLogos);
  router.put('/api/v1/admin/organisers/chapter-logos', requireAuth, requireCsrf, requireSection('organisers'), handleUpdateChapterLogos);
  registerCrud(router, '/api/v1/admin/organisers', 'organisers', organisersHandlers);
  registerCrud(router, '/api/v1/admin/notices', 'notices', noticesHandlers);
  registerCrud(router, '/api/v1/admin/themes', 'themes', themesHandlers);
  router.patch('/api/v1/admin/prizes/mode', requireAuth, requireCsrf, requireSection('prizes'), handleUpdatePrizeMode);
  registerCrud(router, '/api/v1/admin/prizes', 'prizes', prizesHandlers);
  registerCrud(router, '/api/v1/admin/timeline', 'timeline', timelineHandlers);
  registerCrud(router, '/api/v1/admin/gallery', 'gallery', galleryHandlers);
  registerCrud(router, '/api/v1/admin/sponsors', 'sponsors', sponsorsHandlers);
  router.patch('/api/v1/admin/sponsors/:id', requireAuth, requireCsrf, requireSection('sponsors'), sponsorsHandlers.update);
  registerCrud(router, '/api/v1/admin/faq-categories', 'faqs', faqCategoriesHandlers);
  registerCrud(router, '/api/v1/admin/faqs', 'faqs', faqsHandlers);

  // Contact Inquiries
  router.get('/api/v1/admin/inquiries', requireAuth, requireSection('inquiries'), handleListInquiries);
  router.patch('/api/v1/admin/inquiries/:id', requireAuth, requireCsrf, requireSection('inquiries'), handleUpdateInquiry);

  // Registrations & Payment Verification
  router.get('/api/v1/admin/registrations/export', requireAuth, requireSection('registrations'), handleExportRegistrationsCsv);
  router.get('/api/v1/admin/registrations', requireAuth, requireSection('registrations'), handleListRegistrations);
  router.get('/api/v1/admin/registrations/:teamId', requireAuth, requireSection('registrations'), handleGetRegistrationDetail);
  router.patch('/api/v1/admin/registrations/:teamId/verify', requireAuth, requireCsrf, requireSection('registrations'), handleVerifyRegistration);
  router.post('/api/v1/admin/registrations/:teamId/resend-email', requireAuth, requireCsrf, requireSection('registrations'), handleResendRegistrationEmail);
}