import { requireAuth, requireCsrf, requireRole } from '../../core/middleware.js';
import {
  invalidateAdminPermsCache,
  invalidateLeaderboardCache,
  invalidatePublicCmsCache,
  invalidateSettingsCache,
} from '../../core/cache.js';
import { handleGetSuperAdminOverview } from './superAdmin.overview.js';
import {
  handleCreateStaff,
  handleDeleteStaff,
  handleListStaff,
  handleResetStaff2fa,
  handleResetStaffPassword,
  handleUpdateStaffPermissions,
  handleUpdateStaffStatus,
} from './superAdmin.staff.js';
import {
  handleCreatePaymentQr,
  handleDeletePaymentQr,
  handleGetPaymentSettings,
  handleListPaymentQrs,
  handleSuperAdminUploadSign,
  handleUpdatePaymentQr,
  handleUpdatePaymentSettings,
} from './superAdmin.payments.js';
import {
  handleApproveGcettbUser,
  handleDeleteRegistration,
  handleDeleteUser,
  handleGetUserDetail,
  handleListUsers,
} from './superAdmin.users.js';
import {
  handleBulkAdvanceRounds,
  handleCreateJudgeReference,
  handleDeleteJudgeReference,
  handleDeletePptSubmission,
  handleGetPptScores,
  handleListJudgeReferences,
  handleUpdateJudgeReference,
  handleUpdateTeamStage,
} from './superAdmin.judging.js';
import {
  handleClearAuditLogs,
  handleDeleteAuditLog,
  handleListAuditLogs,
  handleListSections,
  handleUpdateSections,
} from './superAdmin.platform.js';
import {
  handleGetMaintenance,
  handleUpdateMaintenance,
} from './superAdmin.maintenance.js';
import {
  handleCreateCollaborator,
  handleCreateSwag,
  handleDeleteCollaborator,
  handleDeleteSwag,
  handleListCollaborators,
  handleListSwags,
  handleUpdateCollaborator,
  handleUpdateSwag,
} from './superAdmin.showcase.js';
import {
  handleClearLeaderboard,
  handleDeleteLeaderboardEntry,
  handleDownloadLeaderboardTemplate,
  handleGetRoundProgression,
  handleImportLeaderboardCsv,
  handleUpdateRoundProgression,
} from './superAdmin.rounds.js';

import {
  handleGetReferralSettings,
  handleGetSuperAdminReferrals,
  handleModerateReferral,
  handleToggleReferrerBan,
  handleUpdateReferralSettings,
} from './superAdmin.referrals.js';
import {
  handleGetContactDirectory,
  handleGetContactLogs,
  handleSendContactEmail,
} from './superAdmin.contact.js';
import {
  handleCreateSponsorTier,
  handleDeleteSponsorTier,
  handleListSponsorTiers,
} from './superAdmin.sponsorTiers.js';

const sa = requireRole('SUPER_ADMIN');

function withInvalidation(handler, invalidateFn) {
  return async (req, res) => {
    const result = await handler(req, res);
    invalidateFn(req);
    return result;
  };
}

export function registerSuperAdminModule(router) {
  // 0. General Dashboard Overview (Aggregated Metrics)
  router.get('/api/v1/superadmin/overview', requireAuth, sa, handleGetSuperAdminOverview);

  // Upload signing (payment_qr, judge_reference)
  router.post('/api/v1/superadmin/uploads/sign', requireAuth, requireCsrf, sa, handleSuperAdminUploadSign);

  // 1. Staff & Role Management
  router.get('/api/v1/superadmin/staff', requireAuth, sa, handleListStaff);
  router.post('/api/v1/superadmin/staff', requireAuth, requireCsrf, sa, handleCreateStaff);
  router.put('/api/v1/superadmin/staff/:id/permissions', requireAuth, requireCsrf, sa, withInvalidation(handleUpdateStaffPermissions, (req) => invalidateAdminPermsCache(req.params.id)));
  router.patch('/api/v1/superadmin/staff/:id/status', requireAuth, requireCsrf, sa, withInvalidation(handleUpdateStaffStatus, (req) => invalidateAdminPermsCache(req.params.id)));
  router.post('/api/v1/superadmin/staff/:id/reset-password', requireAuth, requireCsrf, sa, handleResetStaffPassword);
  router.post('/api/v1/superadmin/staff/:id/reset-2fa', requireAuth, requireCsrf, sa, handleResetStaff2fa);
  router.delete('/api/v1/superadmin/staff/:id', requireAuth, requireCsrf, sa, withInvalidation(handleDeleteStaff, (req) => invalidateAdminPermsCache(req.params.id)));

  // 2. Payment Settings & Track×Size PNG QRs
  router.get('/api/v1/superadmin/payment-settings', requireAuth, sa, handleGetPaymentSettings);
  router.put('/api/v1/superadmin/payment-settings', requireAuth, requireCsrf, sa, withInvalidation(handleUpdatePaymentSettings, () => invalidateSettingsCache('payment')));
  router.get('/api/v1/superadmin/payment-qrs', requireAuth, sa, handleListPaymentQrs);
  router.post('/api/v1/superadmin/payment-qrs', requireAuth, requireCsrf, sa, handleCreatePaymentQr);
  router.put('/api/v1/superadmin/payment-qrs/:id', requireAuth, requireCsrf, sa, handleUpdatePaymentQr);
  router.delete('/api/v1/superadmin/payment-qrs/:id', requireAuth, requireCsrf, sa, handleDeletePaymentQr);

  // 3. User Profiles & Payment Details
  router.get('/api/v1/superadmin/users', requireAuth, sa, handleListUsers);
  router.get('/api/v1/superadmin/users/:id', requireAuth, sa, handleGetUserDetail);
  router.delete('/api/v1/superadmin/users/:id', requireAuth, requireCsrf, sa, withInvalidation(handleDeleteUser, invalidateLeaderboardCache));
  router.post('/api/v1/superadmin/users/:id/gcettb-approve', requireAuth, requireCsrf, sa, withInvalidation(handleApproveGcettbUser, invalidateLeaderboardCache));
  router.delete('/api/v1/superadmin/registrations/:teamId', requireAuth, requireCsrf, sa, withInvalidation(handleDeleteRegistration, invalidateLeaderboardCache));

  // 4. Judge References, Aggregated Scores & Round Control
  router.get('/api/v1/superadmin/judge-references', requireAuth, sa, handleListJudgeReferences);
  router.post('/api/v1/superadmin/judge-references', requireAuth, requireCsrf, sa, handleCreateJudgeReference);
  router.put('/api/v1/superadmin/judge-references/:id', requireAuth, requireCsrf, sa, handleUpdateJudgeReference);
  router.delete('/api/v1/superadmin/judge-references/:id', requireAuth, requireCsrf, sa, handleDeleteJudgeReference);
  router.get('/api/v1/superadmin/ppt-scores', requireAuth, sa, handleGetPptScores);
  router.delete('/api/v1/superadmin/ppt-submissions/:teamId', requireAuth, requireCsrf, sa, handleDeletePptSubmission);
  router.patch('/api/v1/superadmin/teams/:teamId/stage', requireAuth, requireCsrf, sa, handleUpdateTeamStage);
  router.post('/api/v1/superadmin/rounds/advance', requireAuth, requireCsrf, sa, handleBulkAdvanceRounds);

  // 5. Platform Control & Audit Logs
  router.get('/api/v1/superadmin/sections', requireAuth, sa, handleListSections);
  router.put('/api/v1/superadmin/sections', requireAuth, requireCsrf, sa, withInvalidation(handleUpdateSections, invalidatePublicCmsCache));
  router.get('/api/v1/superadmin/audit-logs', requireAuth, sa, handleListAuditLogs);
  router.delete('/api/v1/superadmin/audit-logs/:id', requireAuth, requireCsrf, sa, handleDeleteAuditLog);
  router.delete('/api/v1/superadmin/audit-logs', requireAuth, requireCsrf, sa, handleClearAuditLogs);
  router.get('/api/v1/superadmin/maintenance', requireAuth, sa, handleGetMaintenance);
  router.put('/api/v1/superadmin/maintenance', requireAuth, requireCsrf, sa, withInvalidation(handleUpdateMaintenance, invalidatePublicCmsCache));

  // 6. Round Progression Content (Steps 4-6) & Final Leaderboard CSV Import/Export
  router.get('/api/v1/superadmin/round-progression', requireAuth, sa, handleGetRoundProgression);
  router.put('/api/v1/superadmin/round-progression', requireAuth, requireCsrf, sa, withInvalidation(handleUpdateRoundProgression, () => invalidateSettingsCache('round_progression')));
  router.get('/api/v1/superadmin/leaderboard/template', requireAuth, sa, handleDownloadLeaderboardTemplate);
  router.post('/api/v1/superadmin/leaderboard/import', requireAuth, requireCsrf, sa, withInvalidation(handleImportLeaderboardCsv, invalidateLeaderboardCache));
  router.delete('/api/v1/superadmin/leaderboard/:teamId', requireAuth, requireCsrf, sa, withInvalidation(handleDeleteLeaderboardEntry, invalidateLeaderboardCache));
  router.delete('/api/v1/superadmin/leaderboard', requireAuth, requireCsrf, sa, withInvalidation(handleClearLeaderboard, invalidateLeaderboardCache));

  // 7. Modular Swags & Collaborators Showcase
  router.get('/api/v1/superadmin/swags', requireAuth, sa, handleListSwags);
  router.post('/api/v1/superadmin/swags', requireAuth, requireCsrf, sa, withInvalidation(handleCreateSwag, invalidatePublicCmsCache));
  router.put('/api/v1/superadmin/swags/:id', requireAuth, requireCsrf, sa, withInvalidation(handleUpdateSwag, invalidatePublicCmsCache));
  router.delete('/api/v1/superadmin/swags/:id', requireAuth, requireCsrf, sa, withInvalidation(handleDeleteSwag, invalidatePublicCmsCache));

  router.get('/api/v1/superadmin/collaborators', requireAuth, sa, handleListCollaborators);
  router.post('/api/v1/superadmin/collaborators', requireAuth, requireCsrf, sa, withInvalidation(handleCreateCollaborator, invalidatePublicCmsCache));
  router.put('/api/v1/superadmin/collaborators/:id', requireAuth, requireCsrf, sa, withInvalidation(handleUpdateCollaborator, invalidatePublicCmsCache));
  router.delete('/api/v1/superadmin/collaborators/:id', requireAuth, requireCsrf, sa, withInvalidation(handleDeleteCollaborator, invalidatePublicCmsCache));

  // Modular Referral Dashboard & Anti-Abuse Moderation
  router.get('/api/v1/superadmin/referrals', requireAuth, sa, handleGetSuperAdminReferrals);
  router.get('/api/v1/superadmin/referrals/settings', requireAuth, sa, handleGetReferralSettings);
  router.put('/api/v1/superadmin/referrals/settings', requireAuth, requireCsrf, sa, handleUpdateReferralSettings);
  router.post('/api/v1/superadmin/referrals/:id/status', requireAuth, requireCsrf, sa, handleModerateReferral);
  router.post('/api/v1/superadmin/referrals/users/:userId/ban', requireAuth, requireCsrf, sa, handleToggleReferrerBan);

  // 8. Super Admin Contact Panel (Direct & Bulk SMTP)
  router.get('/api/v1/superadmin/contact/directory', requireAuth, sa, handleGetContactDirectory);
  router.get('/api/v1/superadmin/contact/logs', requireAuth, sa, handleGetContactLogs);
  router.post('/api/v1/superadmin/contact/send', requireAuth, requireCsrf, sa, handleSendContactEmail);

  // 9. Modular Sponsor Sections (Tiers)
  router.get('/api/v1/superadmin/sponsor-tiers', requireAuth, sa, handleListSponsorTiers);
  router.post('/api/v1/superadmin/sponsor-tiers', requireAuth, requireCsrf, sa, withInvalidation(handleCreateSponsorTier, invalidatePublicCmsCache));
  router.delete('/api/v1/superadmin/sponsor-tiers/:key', requireAuth, requireCsrf, sa, withInvalidation(handleDeleteSponsorTier, invalidatePublicCmsCache));
}
