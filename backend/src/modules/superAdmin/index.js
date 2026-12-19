import { requireAuth, requireCsrf, requireRole } from '../../core/middleware.js';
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
import { handleGetUserDetail, handleListUsers } from './superAdmin.users.js';
import {
  handleBulkAdvanceRounds,
  handleCreateJudgeReference,
  handleDeleteJudgeReference,
  handleGetPptScores,
  handleListJudgeReferences,
  handleUpdateJudgeReference,
  handleUpdateTeamStage,
} from './superAdmin.judging.js';
import {
  handleListAuditLogs,
  handleListSections,
  handleUpdateSections,
} from './superAdmin.platform.js';
import {
  handleGetMaintenance,
  handleUpdateMaintenance,
} from './superAdmin.maintenance.js';
import {
  handleDownloadLeaderboardTemplate,
  handleGetRoundProgression,
  handleImportLeaderboardCsv,
  handleUpdateRoundProgression,
} from './superAdmin.rounds.js';

const sa = requireRole('SUPER_ADMIN');

export function registerSuperAdminModule(router) {
  // Upload signing (payment_qr, judge_reference)
  router.post('/api/v1/superadmin/uploads/sign', requireAuth, requireCsrf, sa, handleSuperAdminUploadSign);

  // 1. Staff & Role Management
  router.get('/api/v1/superadmin/staff', requireAuth, sa, handleListStaff);
  router.post('/api/v1/superadmin/staff', requireAuth, requireCsrf, sa, handleCreateStaff);
  router.put('/api/v1/superadmin/staff/:id/permissions', requireAuth, requireCsrf, sa, handleUpdateStaffPermissions);
  router.patch('/api/v1/superadmin/staff/:id/status', requireAuth, requireCsrf, sa, handleUpdateStaffStatus);
  router.post('/api/v1/superadmin/staff/:id/reset-password', requireAuth, requireCsrf, sa, handleResetStaffPassword);
  router.post('/api/v1/superadmin/staff/:id/reset-2fa', requireAuth, requireCsrf, sa, handleResetStaff2fa);
  router.delete('/api/v1/superadmin/staff/:id', requireAuth, requireCsrf, sa, handleDeleteStaff);

  // 2. Payment Settings & Track×Size PNG QRs
  router.get('/api/v1/superadmin/payment-settings', requireAuth, sa, handleGetPaymentSettings);
  router.put('/api/v1/superadmin/payment-settings', requireAuth, requireCsrf, sa, handleUpdatePaymentSettings);
  router.get('/api/v1/superadmin/payment-qrs', requireAuth, sa, handleListPaymentQrs);
  router.post('/api/v1/superadmin/payment-qrs', requireAuth, requireCsrf, sa, handleCreatePaymentQr);
  router.put('/api/v1/superadmin/payment-qrs/:id', requireAuth, requireCsrf, sa, handleUpdatePaymentQr);
  router.delete('/api/v1/superadmin/payment-qrs/:id', requireAuth, requireCsrf, sa, handleDeletePaymentQr);

  // 3. User Profiles & Payment Details
  router.get('/api/v1/superadmin/users', requireAuth, sa, handleListUsers);
  router.get('/api/v1/superadmin/users/:id', requireAuth, sa, handleGetUserDetail);

  // 4. Judge References, Aggregated Scores & Round Control
  router.get('/api/v1/superadmin/judge-references', requireAuth, sa, handleListJudgeReferences);
  router.post('/api/v1/superadmin/judge-references', requireAuth, requireCsrf, sa, handleCreateJudgeReference);
  router.put('/api/v1/superadmin/judge-references/:id', requireAuth, requireCsrf, sa, handleUpdateJudgeReference);
  router.delete('/api/v1/superadmin/judge-references/:id', requireAuth, requireCsrf, sa, handleDeleteJudgeReference);
  router.get('/api/v1/superadmin/ppt-scores', requireAuth, sa, handleGetPptScores);
  router.patch('/api/v1/superadmin/teams/:teamId/stage', requireAuth, requireCsrf, sa, handleUpdateTeamStage);
  router.post('/api/v1/superadmin/rounds/advance', requireAuth, requireCsrf, sa, handleBulkAdvanceRounds);

  // 5. Platform Control & Audit Logs
  router.get('/api/v1/superadmin/sections', requireAuth, sa, handleListSections);
  router.put('/api/v1/superadmin/sections', requireAuth, requireCsrf, sa, handleUpdateSections);
  router.get('/api/v1/superadmin/audit-logs', requireAuth, sa, handleListAuditLogs);
  router.get('/api/v1/superadmin/maintenance', requireAuth, sa, handleGetMaintenance);
  router.put('/api/v1/superadmin/maintenance', requireAuth, requireCsrf, sa, handleUpdateMaintenance);

  // 6. Round Progression Content (Steps 4-6) & Final Leaderboard CSV Import/Export
  router.get('/api/v1/superadmin/round-progression', requireAuth, sa, handleGetRoundProgression);
  router.put('/api/v1/superadmin/round-progression', requireAuth, requireCsrf, sa, handleUpdateRoundProgression);
  router.get('/api/v1/superadmin/leaderboard/template', requireAuth, sa, handleDownloadLeaderboardTemplate);
  router.post('/api/v1/superadmin/leaderboard/import', requireAuth, requireCsrf, sa, handleImportLeaderboardCsv);
}
