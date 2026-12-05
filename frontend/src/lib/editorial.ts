import type { Submission, SubmissionDetails } from "./submissions";
export type EditorialAction = {action:string;label:string;description:string;requiresNote:boolean;requiresDate?:boolean;disabledReason?:string};
export type EditorialReview = {slot?:"academic"|"psf"|null;round?:number;declineReason?:string|null;suggestedReviewer?:string|null;acceptedAt?:string|null;lastReminderAt?:string|null;commentsDoc?:import("@psf/editor").JSONContent|null;passageComments?:import("@/components/workspace/ReviewFeedback").PassageComment[];id?:string;reviewerId?:string;reviewerName?:string;reviewerEmail?:string;reassignmentReason?:string|null;label?:string;status:string;version:number;dueAt?:string;createdAt?:string;submittedAt:string|null;recommendation:string|null;commentsToAuthor:string|null;commentsToEditor?:string|null;scores?:Record<string,number>|null;annotatedFileId?:string|null};
export type EditorialSubmission = Omit<Submission,"reviews"|"events"> & {
  deletion:import("@/components/workspace/ContentRecovery").ContentRecoveryState|null;
  author:{id:string;name:string;email:string}|null;
  editor:{name:string}|null;editorId:string|null;isAuthor:boolean;canAssign:boolean;canEdit:boolean;
  actions:EditorialAction[];reviews:EditorialReview[];
  events:{kind:string;note:string|null;at:string;actor?:string|null;visibleToAuthor?:boolean}[];
  published:{reads:number;id:string;scheduledAt:string|null;slug:string;status:string;publishedAt:string|null}|null;
};
export type ManagedContentRow = {stageEnteredAt:string;reviewRound:number;reviewOverdue:boolean;family:'articles'|'reports'|'research';source:string;featured:boolean;image:import('@psf/contracts').Image|null;authors:{id:string;name:string;photoUrl:string|null;roles:{key:string;name:string;color:string}[]}[];locations:{id:string;name:string;countryCode:string|null;countryName:string|null;region:string}[];reads:number;pendingUpdates:number;id:string;kind:"publication"|"submission";slug:string|null;submissionId:string|null;type:string;title:string;summary:string;code:string;author:string|null;editorName:string|null;status:string;areaTopic:string;areaSub:string|null;updatedAt:string;submittedAt:string|null;publishedAt:string|null;scheduledAt:string|null;currentVersion:number|null;version:number;reviews:{total:number;done:number;reassignmentNeeded:number}};
export type ManagedContentList = {reviewDueDays?:number;overdueReviews?:number;filterOptions:{authors:{id:string;name:string}[];roles:{key:string;name:string}[];countries:{code:string;name:string;region:string}[];editors:{id:string;name:string}[]};items:ManagedContentRow[];total:number;page:number;pageCount:number;counts:{status:string;count:number}[];sort:string;direction:string};
export type ManagedPublication = {
  availability:import("../../../shared/publication-availability").PublicationAvailability;
  canEdit:boolean;
  deletion:import("@/components/workspace/ContentRecovery").ContentRecoveryState;
  reads:number;
  retraction?:import("@psf/contracts").RetractionNotice|null;
  id:string;family:"articles"|"reports"|"research";slug:string;title:string;summary:string;type:string;status:string;version:number;
  topic:string;subtopic:string|null;tags:string[];byline:string|null;publication:import("@psf/contracts").PublicationRecord|null;blocks:import("@psf/contracts").Block[];
  submittedAt:string|null;publishedAt:string|null;scheduledAt:string|null;updatedAt:string;corrections:import("@psf/contracts").CorrectionNote[];
  submission:{id:string;code:string}|null;unpublishedChanges:boolean;identitiesRestricted:boolean;
  revisions:{id:string;version:number;reason:string;title:string;createdAt:string}[];
  actions:{action:"publish"|"unpublish"|"schedule"|"cancel_schedule"|"correct"|"retract";label:string;description:string}[];
};
export const detailLabels:Partial<Record<keyof SubmissionDetails,string>>={basedOnThesis:"Based on a thesis or dissertation",humanParticipants:"Human participants",paperType:"Paper type",runningTitle:"Running title",funding:"Funding",conflicts:"Conflicts of interest",ethics:"Ethics",dataAvailability:"Data availability",previouslyPresented:"Previously presented",excludedReviewers:"Reviewers to exclude",researchCategory:"Research category",reportCategory:"Report category",seoTitle:"SEO title",seoDescription:"SEO description",slug:"Requested web address"};
