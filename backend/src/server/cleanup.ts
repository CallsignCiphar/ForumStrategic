import {purgeInboxContext} from './inbox-context';
import {purgeEmailFeedback} from './mail-feedback';
import {purgeDeviceCredentials} from './trusted-devices';
import {clearExpiredInvitationNonces} from './invitations';
import {purgeProfilePhotos} from './profile-photos';
import { and, eq, isNotNull, lt, or } from "drizzle-orm";
import {maintainReaderMeasurement} from './analytics-aggregate';
import {maintainAdMeasurement} from "./ad-measurement";
import {purgeUnusedAdCreatives} from "./ad-creatives";
import {purgeCardScans} from "./id-cards";
import {purgePublisherPdfCache} from "./publisher-pdf";
import {purgeUnusedNewsroomImages} from "./newsroom-media";
import { purgeUnusedPrivateFiles } from "./private-files";
import { db, schema } from "@/db/client";

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000);

/**
 * Daily retention job. The periods here are the ones promised in the privacy policy
 * (frontend/src/lib/policies.ts → "How long we keep data"); change both together.
 */
export async function runRetention() {
  const deviceCredentials=await purgeDeviceCredentials();
  const emailFeedback=await purgeEmailFeedback();
  await clearExpiredInvitationNonces();
  const profilePhotos=await purgeProfilePhotos();
  const readerMeasurement=await maintainReaderMeasurement();
  const adMeasurement=await maintainAdMeasurement();
  const adCreatives=await purgeUnusedAdCreatives();
  const inboxContext=await purgeInboxContext();
  const cardScans=await purgeCardScans();
  const s = schema;
  const notifications=await db.delete(s.notifications).where(lt(s.notifications.createdAt,daysAgo(90))).returning({id:s.notifications.id});
  const emailChanges = await db.delete(s.emailChanges).where(lt(s.emailChanges.expiresAt, new Date())).returning({ id: s.emailChanges.id });
  const signups = await db.delete(s.pendingSignups).where(lt(s.pendingSignups.expiresAt, new Date())).returning({ id: s.pendingSignups.id });
  const sessions = await db.delete(s.sessions).where(or(lt(s.sessions.expiresAt, daysAgo(30)), lt(s.sessions.idleExpiresAt, daysAgo(30)), and(isNotNull(s.sessions.revokedAt), lt(s.sessions.revokedAt, daysAgo(30))))).returning({ id: s.sessions.id });
  const tokens = await db.delete(s.authTokens).where(lt(s.authTokens.expiresAt, daysAgo(7))).returning({ id: s.authTokens.id });
  const limits = await db.delete(s.rateLimits).where(lt(s.rateLimits.resetAt, new Date())).returning({ key: s.rateLimits.key });
  const mail = await db.delete(s.emailOutbox).where(lt(s.emailOutbox.createdAt, daysAgo(90))).returning({ id: s.emailOutbox.id });
  const unconfirmed = await db.delete(s.newsletterSubscribers).where(and(eq(s.newsletterSubscribers.status, "pending"), lt(s.newsletterSubscribers.createdAt, daysAgo(30)))).returning({ id: s.newsletterSubscribers.id });
  const presence = await db.delete(s.postPresence).where(lt(s.postPresence.lastSeen, daysAgo(1))).returning({ postId: s.postPresence.postId });
  const privateFiles = await purgeUnusedPrivateFiles();
  const publisherPdfCaches=await purgePublisherPdfCache();
  const newsroomImages=await purgeUnusedNewsroomImages();
  return { deviceCredentials,emailFeedback, profilePhotos, readerMeasurement, adMeasurement, adCreatives, inboxContext, cardScans, publisherPdfCaches, notifications:notifications.length, newsroomImages, privateFiles, emailChanges: emailChanges.length, pendingSignups: signups.length, presence: presence.length, sessions: sessions.length, tokens: tokens.length, rateLimits: limits.length, emails: mail.length, unconfirmedSubscribers: unconfirmed.length };
}
