import { rateLimit } from '../../core/middleware.js';
import {
  handleBootstrap,
  handleCreateInquiry,
  handleGetFaqs,
  handleGetGallery,
  handleGetMaintenance,
  handleGetNotices,
  handleGetTerms,
  handleTeamLookup,
} from './publicCms.controller.js';

const inquiryRateLimiter = rateLimit({
  key: 'public_inquiries',
  windowMs: 15 * 60 * 1000,
  max: 5,
});

export function registerPublicCmsRoutes(router) {
  router.get('/api/v1/public/bootstrap', handleBootstrap);
  router.get('/api/v1/public/maintenance', handleGetMaintenance);
  router.get('/api/v1/public/gallery', handleGetGallery);
  router.get('/api/v1/public/faqs', handleGetFaqs);
  router.get('/api/v1/public/terms', handleGetTerms);
  router.get('/api/v1/public/notices', handleGetNotices);
  router.post('/api/v1/public/inquiries', inquiryRateLimiter, handleCreateInquiry);
  router.get('/api/v1/public/teams/lookup', handleTeamLookup);
}