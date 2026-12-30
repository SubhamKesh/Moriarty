import { requireAuth, requireCsrf, requireSection } from '../../core/middleware.js';
import { invalidatePublicCmsCache, invalidateSettingsCache } from '../../core/cache.js';
import {
  handleGetHowToReach,
  handleGetSiteSettings,
  handleGetTerms,
  handleUpdateHowToReach,
  handleUpdateSiteSettings,
  handleGetChapterLogos,
  handleGetDevelopers,
  handleUpdateDevelopers,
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
  handleDeleteInquiry,
  handleGetInquiryNotificationEmails,
  handleUpdateInquiry,
  handleUpdateInquiryNotificationEmails,
  handleUnlockRegistrationPayment,
  handleUnlockTeamRoster,
  handleVerifyRegistration,
} from './adminCms.operations.js';

function withInvalidation(handler, invalidateFn) {
  return async (req, res) => {
    const result = await handler(req, res);
    invalidateFn(req);
    return result;
  };
}

function registerCrud(router, basePath, sectionKey, handlers) {
  const sec = requireSection(sectionKey);
  router.get(basePath, requireAuth, sec, handlers.list);
  router.post(basePath, requireAuth, requireCsrf, sec, withInvalidation(handlers.create, invalidatePublicCmsCache));
  router.put(`${basePath}/:id`, requireAuth, requireCsrf, sec, withInvalidation(handlers.update, invalidatePublicCmsCache));
  router.delete(`${basePath}/:id`, requireAuth, requireCsrf, sec, withInvalidation(handlers.remove, invalidatePublicCmsCache));
  if (handlers.reorder) {
    router.patch(`${basePath}/reorder`, requireAuth, requireCsrf, sec, withInvalidation(handlers.reorder, invalidatePublicCmsCache));
  }
}

export function registerAdminCmsModule(router) {
  // Media upload signing (checks matching section permission internally)
  router.post('/api/v1/admin/uploads/sign', requireAuth, requireCsrf, handleAdminUploadSign);

  // Singletons
  router.get('/api/v1/admin/site-settings', requireAuth, requireSection('site_settings'), handleGetSiteSettings);
  router.put('/api/v1/admin/site-settings', requireAuth, requireCsrf, requireSection('site_settings'), withInvalidation(handleUpdateSiteSettings, () => { invalidatePublicCmsCache(); invalidateSettingsCache('site_limits'); }));

  router.get('/api/v1/admin/how-to-reach', requireAuth, requireSection('how_to_reach'), handleGetHowToReach);
  router.put('/api/v1/admin/how-to-reach', requireAuth, requireCsrf, requireSection('how_to_reach'), withInvalidation(handleUpdateHowToReach, invalidatePublicCmsCache));

  router.get('/api/v1/admin/terms', requireAuth, requireSection('terms'), handleGetTerms);
  router.get('/api/v1/admin/developers', requireAuth, requireSection('developers'), handleGetDevelopers);
  router.put('/api/v1/admin/developers', requireAuth, requireCsrf, requireSection('developers'), withInvalidation(handleUpdateDevelopers, invalidatePublicCmsCache));

  router.put('/api/v1/admin/terms', requireAuth, requireCsrf, requireSection('terms'), withInvalidation(handleUpdateTerms, invalidatePublicCmsCache));

  // Collections
  router.get('/api/v1/admin/organisers/chapter-logos', requireAuth, requireSection('organisers'), handleGetChapterLogos);
  router.put('/api/v1/admin/organisers/chapter-logos', requireAuth, requireCsrf, requireSection('organisers'), withInvalidation(handleUpdateChapterLogos, invalidatePublicCmsCache));
  registerCrud(router, '/api/v1/admin/organisers', 'organisers', organisersHandlers);
  registerCrud(router, '/api/v1/admin/notices', 'notices', noticesHandlers);
  registerCrud(router, '/api/v1/admin/themes', 'themes', themesHandlers);
  router.patch('/api/v1/admin/prizes/mode', requireAuth, requireCsrf, requireSection('prizes'), withInvalidation(handleUpdatePrizeMode, invalidatePublicCmsCache));
  registerCrud(router, '/api/v1/admin/prizes', 'prizes', prizesHandlers);
  registerCrud(router, '/api/v1/admin/timeline', 'timeline', timelineHandlers);
  registerCrud(router, '/api/v1/admin/gallery', 'gallery', galleryHandlers);
  registerCrud(router, '/api/v1/admin/sponsors', 'sponsors', sponsorsHandlers);
  router.patch('/api/v1/admin/sponsors/:id', requireAuth, requireCsrf, requireSection('sponsors'), withInvalidation(sponsorsHandlers.update, invalidatePublicCmsCache));
  registerCrud(router, '/api/v1/admin/faq-categories', 'faqs', faqCategoriesHandlers);
  registerCrud(router, '/api/v1/admin/faqs', 'faqs', faqsHandlers);

  // Contact Inquiries
  router.get('/api/v1/admin/inquiries/notification-emails', requireAuth, requireSection('inquiries'), handleGetInquiryNotificationEmails);
  router.put('/api/v1/admin/inquiries/notification-emails', requireAuth, requireCsrf, requireSection('inquiries'), handleUpdateInquiryNotificationEmails);
  router.get('/api/v1/admin/inquiries', requireAuth, requireSection('inquiries'), handleListInquiries);
  router.patch('/api/v1/admin/inquiries/:id', requireAuth, requireCsrf, requireSection('inquiries'), handleUpdateInquiry);
  router.delete('/api/v1/admin/inquiries/:id', requireAuth, requireCsrf, requireSection('inquiries'), handleDeleteInquiry);

  // Registrations & Payment Verification
  router.get('/api/v1/admin/registrations/export', requireAuth, requireSection('registrations'), handleExportRegistrationsCsv);
  router.get('/api/v1/admin/registrations', requireAuth, requireSection('registrations'), handleListRegistrations);
  router.get('/api/v1/admin/registrations/:teamId', requireAuth, requireSection('registrations'), handleGetRegistrationDetail);
  router.patch('/api/v1/admin/registrations/:teamId/verify', requireAuth, requireCsrf, requireSection('registrations'), handleVerifyRegistration);
  router.post('/api/v1/admin/registrations/:teamId/unlock-payment', requireAuth, requireCsrf, requireSection('registrations'), handleUnlockRegistrationPayment);
  router.post('/api/v1/admin/registrations/:teamId/unlock-team', requireAuth, requireCsrf, requireSection('registrations'), handleUnlockTeamRoster);
  router.post('/api/v1/admin/registrations/:teamId/resend-email', requireAuth, requireCsrf, requireSection('registrations'), handleResendRegistrationEmail);
}