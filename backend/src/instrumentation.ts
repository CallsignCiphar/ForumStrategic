/** Durable, non-overlapping work. Business operations retain their own transaction/idempotency guards. */
export async function register(){
 if(process.env.NEXT_RUNTIME==='nodejs'){
 if(process.env.NEXT_PHASE==='phase-production-build')return;
 const {JOB_SPECS,jobEnabled}=await import('@/server/job-specs'),{runBackgroundJob}=await import('@/server/background-jobs'),{scheduleBackgroundJob}=await import('@/server/job-schedule');
 const tasks:Record<string,()=>Promise<unknown>>={
  public_search:async()=>(await import('@/server/public-search-index')).ensurePublicSearchIndex(),
  private_files:async()=>(await import('@/server/private-files')).processPrivateFiles(),
  gallery_publications:async()=>(await import('@/server/gallery-publisher')).processGalleryPublications(),
  gallery_files:async()=>(await import('@/server/gallery-publisher')).cleanGalleryFiles(),
  admin_exports:async()=>{const m=await import('@/server/admin-exports');await m.expireAdminExports();return m.processAdminExports();},
  account_exports:async()=>{const m=await import('@/server/account-exports');await m.expireAccountExports();return m.processAccountExports();},
  email_outbox:async()=>(await import('@/server/mail')).flushOutbox(),
  scheduled_publications:async()=>(await import('@/server/cms')).publishDue(),
  scheduled_newsroom:async()=>(await import('@/server/newsroom')).publishNewsroomDue(),
  featured:async()=>(await import('@/server/featured')).refreshFeatured(),
  security_audit:async()=>(await import('@/server/security-audit')).flushSecurityAudit(),
  mfa_setups:async()=>(await import('@/server/mfa-replacement')).expireMfaReplacements(),
  research_deadlines:async()=>(await import('@/server/review-reminders')).processResearchDeadlines(),
  campaign_notices:async()=>(await import('@/server/ad-reminders')).queueAdCampaignNotices(),
  notification_digests:async()=>(await import('@/server/notifications')).queueNotificationDigests(),
  monthly_read_summaries:async()=>(await import('@/server/notifications')).queueMonthlyReadSummaries(),
  editorial_reminders:async()=>(await import('@/server/notifications')).queueEditorialReminders(),
  videos:async()=>{const m=await import('@/server/videos');await m.expireVideoMetadata();return m.syncVideos();},
  card_scan_aggregation:async()=>(await import('@/server/id-cards')).auditCardScanDays(),
  retention:async()=>(await import('@/server/cleanup')).runRetention(),
 };
 for(const spec of JOB_SPECS){if(!jobEnabled(spec))continue;const run=()=>{void runBackgroundJob(spec,tasks[spec.key]);};scheduleBackgroundJob(spec,run);}
 }
}
