# Screen and state coverage

Updated 21 October 2026. Companion to [REQUIREMENTS.md](REQUIREMENTS.md) and [IMPLEMENTATION-PROGRESS.json](IMPLEMENTATION-PROGRESS.json).

**131 named Figma frames plus the original logo asset; 105 prototype boards.** These inventories overlap and must not be added as unique screens. Each exact source name and stable ID is preserved.

**Implementation and visual acceptance are separate.** The prior missing-module labels are replaced with current functional evidence. A module receipt covers only the listed states/viewports; it does not automatically approve each Figma variant. Default/empty/loading/invalid/denied/error/retry/success/read-only states, desktop/phone/short-screen behaviour and keyboard/focus require specific evidence. The owner’s archive-label and globe overrides remain binding.

Current individual verdict: **114 accepted with documented exceptions, 1 intentional override, 16 open**. The four enquiry frames have additional scoped evidence but stay open for their real challenge/provider states.
Full evidence filenames and remaining conditions are retained per row in [screen-coverage.json](screen-coverage.json). Whole-platform browser/performance/staging gates remain open.

## Figma frames

| ID | Exact source frame | Functional packages | Implementation | Individual visual acceptance |
|---|---|---|---|---|
| F-cca5b023 | Admin · /admin/applications/APP-001 · Application review | I05 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-6437b64d | Admin · /admin/users · All users | I04, I03 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-9c370070 | Admin · analytics-Acquisition · Analytics — Acquisition | M05 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-687b8e1f | Admin · analytics-Audience · Analytics — Audience | M05 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-c06a7b81 | Admin · analytics-Content · Analytics — Content | M05 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-03b1eaa3 | Admin · analytics-Contributors · Analytics — Contributors | M05 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-aa51ed7b | Admin · analytics-Engagement · Analytics — Engagement | M05 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-d6445ef5 | Admin · analytics-Geography · Analytics — Geography | M05 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-df3f5fa7 | Admin · overview · Overview | M11 | Implemented locally; scoped source/export/metric/table checks plus admin-action-card-layout-verification.json | Accepted locally with documented data/accessibility exceptions |
| F-4ebc39fd | Admin · visitor-log · Visitors log | M05 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-2b69300d | Auth · /forgot-password · Reset your password | I06 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-2de114c9 | Auth · /forgot-password · confirmation | I06 | Implemented locally; module evidence | Open |
| F-a840053d | Auth · /join · Write for PSF | I01, I05 | Implemented locally; module evidence | Accepted locally with documented typography/accessibility exceptions |
| F-fafc28a9 | Auth · /join/article · account · article | I01, I05 | Implemented locally; module evidence | Open |
| F-02669eaf | Auth · /join/article · validation · article | I01, I05 | Implemented locally; module evidence | Open |
| F-cc40de5d | Auth · /join/article/about · About you · article | I01, I05 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-cad347d8 | Auth · /join/research · account · research | I01, I05 | Implemented locally; module evidence | Open |
| F-e5e23019 | Auth · /join/research/about · enrolled · research | I01, I05 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-64c72d63 | Auth · /join/research/about · graduated · research | I01, I05 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-8489ec3e | Auth · /join/research/about · professional · research | I01, I05 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-e732f843 | Auth · /join/submitted · Application submitted! | I01, I05 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-6e6c99d3 | Auth · /join/verify · default | I01, I05 | Implemented locally; module evidence | Open |
| F-6deba035 | Auth · /join/verify · error | I01, I05 | Implemented locally; module evidence | Open |
| F-4726ca9c | Auth · /join/verify · expired | I01, I05 | Implemented locally; module evidence | Open |
| F-93b89c66 | Auth · /join/verify · resend | I01, I05 | Implemented locally; module evidence | Open |
| F-1df87659 | Auth · /reset-password?token= · default | I06 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-7ba13452 | Auth · /reset-password?token= · expired | I06 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-19348e6e | Auth · /reset-password?token= · success | I06 | Implemented locally; module evidence | Open |
| F-ca143c59 | Auth · /set-password?token= · Set your password | I02 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-04e89f3b | Auth · /set-password?token= · backup | I02 | Implemented locally; module evidence | Open |
| F-1a2bb81e | Auth · /set-password?token= · expired | I02 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-a21fb405 | Auth · /set-password?token= · qr | I02 | Implemented locally; module evidence | Open |
| F-09b9bc0c | Auth · /set-password?token= · verify | I02 | Implemented locally; module evidence | Open |
| F-2082544b | Auth · /sign-in · deactivated | I06 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-3e649a52 | Auth · /sign-in · default | I06 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-bbde61e8 | Auth · /sign-in · failed | I06 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-b45334b8 | Auth · /sign-in · invited | I06 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-6527a5e8 | Auth · /sign-in · lockout | I06 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-e631d354 | Auth · /sign-in · unavailable | I06 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-05f07c65 | Auth · /two-factor · Enter your code | I06 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-b9a81086 | Auth · /two-factor · backup | I06 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-877a6edf | Overlay · Add ad placement · booked · Step 2 | M03 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-cfdaf1c2 | PSF · Route and state coverage index | M11, M07 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-b679b208 | PSF · Shared shells and component states | M11, M07 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-cc3fb953 | Portal · /portal/articles/new · article | E01, E03, E09, E10 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-b8f0f1ce | Portal · /portal/research/new · details | R01, R02, E12, E01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-d1f86af0 | Portal · /portal/reviews/assignment · paper | R03, R04 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-b86eda10 | Portal · account · Account | I06 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-6c832796 | Portal · application-pending · Application status | I05, I01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-96a43496 | Portal · application-returned · Application status | I05, I01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-1dd68ac5 | Portal · apply-article · Apply for another role | I05, I01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-4928aef0 | Portal · apply-research · Apply for another role | I05, I01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-7f147d20 | Portal · article-changes · Article editor | E01, E03, E09, E10 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-30021f35 | Portal · article-view · Article view | E01, E03, E09, E10 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-49626ee1 | Portal · my-articles · My Articles | E10 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-a7fd2f7f | Portal · my-articles-empty · My Articles | E10 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-c4dd2131 | Portal · my-reports · My Reports | E10 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-7ca0c3d6 | Portal · my-reports-empty · My Reports | E10 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-48744fce | Portal · my-research · My Research | R01, R02, E12, E01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-c5053423 | Portal · my-research-empty · My Research | R01, R02, E12, E01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-8a2119b6 | Portal · notification-preferences · Notification preferences | M06 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-d7fc0215 | Portal · notifications · Notifications | M06 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-23606152 | Portal · overview-approver · Approver overview | M11, R01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-acf9fd4e | Portal · overview-first-login · Overview | M11, R01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-5d934d66 | Portal · overview-research · Research Writer overview | M11, R01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-7f586771 | Portal · overview-writer · Article Writer overview | M11, R01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-26b8adcd | Portal · profile · Profile | I01, P03 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-36249aff | Portal · profile-preview · Public profile preview | I01, P03 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-69955e1d | Portal · report-editor · Report editor | E01, E03, E11, E10 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-7acce7b3 | Portal · report-view · Report view | E01, E03, E11, E10 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-1eb71b8a | Portal · research-editor-files · Submit research | R01, R02, E12, E01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-d7f9cf29 | Portal · research-editor-manuscript · Submit research | R01, R02, E12, E01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-0a7b02b0 | Portal · research-editor-revision · Submit research | R01, R02, E12, E01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-accae92a | Portal · research-status · Research status | R01, R02, E12, E01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-777fc434 | Portal · review-files · Review workspace — Files | R03, R04 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-206a6333 | Portal · review-pdf · Review workspace — PDF | R03, R04 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-296a471a | Portal · review-previous · Review workspace — Previous round | R03, R04 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-43c0d593 | Portal · reviews · Reviews | R03, R04 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-204a2d33 | Portal · submitted-article · Submission received | E01, E03, E09, E10 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-8df53abf | Portal · submitted-report · Submission received | E01, E03, E11, E10 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-7e25bb37 | Portal · submitted-research · Submission received | R01, R02, E12, E01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-2392535c | Public · / · Home | P01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-4b4293cb | Public · /404 · 404 | P02, M01 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-916b7a28 | Public · /410 · 410 | P02, M01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-5db3d639 | Public · /500 · 500 | P02, M01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-f852fb3f | Public · /about · About PSF | P02, M01 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-9d5f363b | Public · /advertise · Advertise With Us | M02, P02, M01 | Implemented locally; document-intake-ui-verification.json adds source comparison, responsive details, validation, draft protection and safe URL checks | Open |
| F-3c8b414c | Public · /articles/maritime-domain-awareness · Understanding maritime domain awareness | P04, E08 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-9f034a34 | Public · /authors/amina-farooq · Amina Farooq | P03 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-49d67c3a | Public · /contact · Contact PSF | M02, P02, M01 | Implemented locally; document-intake-ui-verification.json adds source comparison, responsive details, validation, draft protection and safe URL checks | Open |
| F-50d9c587 | Public · /contributor-agreement · Contributor Agreement | P02, M01 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-0ac581ba | Public · /cookies · Cookie Policy | P02, M01 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-28be1d22 | Public · /copyright · Copyright and Takedown | M02, P02, M01 | Implemented locally; document-intake-ui-verification.json adds source comparison, responsive details, validation, draft protection and safe URL checks | Open |
| F-bb9be7c2 | Public · /corrections · Corrections | M02, P02, M01 | Implemented locally; document-intake-ui-verification.json adds source comparison, responsive details, validation, draft protection and safe URL checks | Open |
| F-60d9644b | Public · /disclaimer · Disclaimer | P02, M01 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-8b04dc00 | Public · /editorial-policy · Editorial Policy | P02, M01 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-46bd18ac | Public · /global-watch · Global Watch | K6 | Implemented locally; module evidence | Accepted locally with documented globe/data/accessibility exceptions |
| F-b044178b | Public · /maintenance · Maintenance | M09, M01 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-0c6aa9c8 | Public · /newsroom · Newsroom | K6 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-2a4c0a8d | Public · /newsroom/001-evidence · How to assess open-source evidence | K6 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-b0980429 | Public · /privacy · Privacy Policy | P02, M01 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-0d436a68 | Public · /publish-with-us · Publish with PSF | P02, M01 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-ce112c56 | Public · /reports · report | E11 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-a21ea7f2 | Public · /reports/category/strategic-assessments · report | E11 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-8aea75d3 | Public · /reports/maritime-domain-awareness · Report detail | E11 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-d644fb04 | Public · /research · PSF Research | E12, R05, R06 | Implemented locally; source desktop and native tablet/phone checks | Accepted locally with documented content/accessibility exceptions |
| F-2ec72860 | Public · /research/category/research-papers · Research Papers | E12, R05, R06 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-54de841d | Public · /research/comparative-security-analysis · Research paper detail | E12, R05, R06 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-e2de96e4 | Public · /research/papers · research | E12, R05, R06 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-ac6f3231 | Public · /research/peer-review · How peer review works | P02, R04 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-fb1babef | Public · /research/submit · Submit a paper | P02, R04 | Implemented locally; module evidence | Accepted locally with documented content exceptions |
| F-581347b4 | Public · /search?q=security · Search results | P05 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-0c7722e9 | Public · /search?q=unmatched · No search results | P05 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-8016e3b8 | Public · /terms · Terms of Use | P02, M01 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-ae56e929 | Public · /topics · Topics | P05 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-ea043ede | Public · /topics/defence · topic | P05 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-66a2e8ad | Public · /topics/defence/sea · subtopic | P05 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-fe2f0d30 | Public · /verify/[token] · active | M04 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-9c75c014 | Public · /verify/[token] · active · Responsive | M04 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-83f744f8 | Public · /verify/[token] · inactive | M04 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-c15782d2 | Public · /verify/[token] · inactive · Responsive | M04 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-9965165b | Public · /verify/[token] · unknown | M04 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-a7fb0af0 | Public · /verify/[token] · unknown · Responsive | M04 | Implemented locally; module evidence | Accepted locally with documented content/accessibility exceptions |
| F-05c940ae | Public · /videos · Video player lightbox | M08 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-ab21da6c | Public · /videos · Videos | M08 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-799c0eab | Public · /where-we-are · Where we are | M08 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-bc9c6ff4 | Public · article-archive · From the archive | P04, E08 | Intentional owner override | Intentional override |
| F-9ce6edba | Public · article-correction · Corrected article | P04, E08 | Implemented locally; module evidence | Accepted locally with documented data/accessibility exceptions |
| F-f2d69781 | Public · global-empty · No coverage in period | K6 | Implemented locally; module evidence | Accepted locally with documented globe/data/accessibility exceptions |
| F-48aaf800 | Public · global-list · Accessible coverage list | K6 | Implemented locally; module evidence | Accepted locally with documented globe/data/accessibility exceptions |
| F-e2bcf676 | Public · global-location · Islamabad selected | K6 | Implemented locally; module evidence | Accepted locally with documented globe/data/accessibility exceptions |

## Prototype boards

| ID | Board | Functional packages | Individual visual acceptance |
|---|---|---|---|
| P-About | About.html | P02 | Open |
| P-AdminAccount | AdminAccount.html | I06 | Open |
| P-AdminActivityLogs | AdminActivityLogs.html | M10 | Open |
| P-AdminAnalytics | AdminAnalytics.html | M05 | Open |
| P-AdminApplications | AdminApplications.html | I05 | Open |
| P-AdminArticleReview | AdminArticleReview.html | E09 | Open |
| P-AdminArticles | AdminArticles.html | E09 | Open |
| P-AdminCampaignAnalytics | AdminCampaignAnalytics.html | M03 | Open |
| P-AdminCampaignForm | AdminCampaignForm.html | M03 | Open |
| P-AdminCampaigns | AdminCampaigns.html | M03 | Open |
| P-AdminCmsEditor | AdminCmsEditor.html | M01 | Open |
| P-AdminCmsPages | AdminCmsPages.html | M01 | Open |
| P-AdminCmsSettings | AdminCmsSettings.html | M01 | Open |
| P-AdminCreateUser | AdminCreateUser.html | I02 | Open |
| P-AdminFeatured | AdminFeatured.html | Shared / original module receipts | Open |
| P-AdminGlobalWatch | AdminGlobalWatch.html | Shared / original module receipts | Open |
| P-AdminIdCards | AdminIdCards.html | M04 | Open |
| P-AdminInbox | AdminInbox.html | M02 | Open |
| P-AdminNewsroom | AdminNewsroom.html | Shared / original module receipts | Open |
| P-AdminOverview | AdminOverview.html | M11 | Open |
| P-AdminResearch | AdminResearch.html | R01 | Open |
| P-AdminResearchItem | AdminResearchItem.html | R01 | Open |
| P-AdminRoleEditor | AdminRoleEditor.html | I03 | Open |
| P-AdminRoles | AdminRoles.html | I03 | Open |
| P-AdminSettings | AdminSettings.html | M09 | Open |
| P-AdminSidebar | AdminSidebar.html | M11 | Open |
| P-AdminSlotCalendar | AdminSlotCalendar.html | M03 | Open |
| P-AdminSlotTimeline | AdminSlotTimeline.html | M03 | Open |
| P-AdminTags | AdminTags.html | Shared / original module receipts | Open |
| P-AdminTaxonomy | AdminTaxonomy.html | Shared / original module receipts | Open |
| P-AdminTopbar | AdminTopbar.html | M11 | Open |
| P-AdminUserDetail | AdminUserDetail.html | I04 | Open |
| P-AdminUsers | AdminUsers.html | I04 | Open |
| P-Advertise | Advertise.html | M03 | Open |
| P-ApplicationReview | ApplicationReview.html | I05 | Open |
| P-ApplicationStatus | ApplicationStatus.html | I05 | Open |
| P-ApplicationSubmitted | ApplicationSubmitted.html | I05 | Open |
| P-ApplyRole | ApplyRole.html | I05 | Open |
| P-Article | Article.html | P04 | Open |
| P-ArticleEditor | ArticleEditor.html | E01 | Open |
| P-ArticleView | ArticleView.html | E03 | Open |
| P-Author | Author.html | P03 | Open |
| P-Contact | Contact.html | M02 | Open |
| P-CookieBanner | CookieBanner.html | M07 | Open |
| P-Cookies | Cookies.html | M07 | Open |
| P-Corrections | Corrections.html | M02 | Open |
| P-ErrorPage | ErrorPage.html | P02 | Open |
| P-ForgotPassword | ForgotPassword.html | I06 | Open |
| P-GlobalWatch | GlobalWatch.html | Shared / original module receipts | Open |
| P-Join | Join.html | I06 | Open |
| P-Main | Main.html | P01 | Open |
| P-MegaMenu | MegaMenu.html | Shared / original module receipts | Open |
| P-ModalsAdminContent | ModalsAdminContent.html | E09 | Open |
| P-ModalsAdminUsers | ModalsAdminUsers.html | I03 | Open |
| P-ModalsConfirm | ModalsConfirm.html | Shared / original module receipts | Open |
| P-ModalsDrawers | ModalsDrawers.html | Shared / original module receipts | Open |
| P-ModalsPortal | ModalsPortal.html | E03 | Open |
| P-MyArticles | MyArticles.html | E10 | Open |
| P-MyReports | MyReports.html | E10 | Open |
| P-MyResearch | MyResearch.html | E10 | Open |
| P-Newsroom | Newsroom.html | Shared / original module receipts | Open |
| P-NewsroomPost | NewsroomPost.html | Shared / original module receipts | Open |
| P-PolicyPage | PolicyPage.html | P02 | Open |
| P-PortalAccount | PortalAccount.html | I06 | Open |
| P-PortalNotifications | PortalNotifications.html | M06 | Open |
| P-PortalOverview | PortalOverview.html | M11 | Open |
| P-PortalProfile | PortalProfile.html | I01 | Open |
| P-PortalSidebar | PortalSidebar.html | M11 | Open |
| P-PortalTopbar | PortalTopbar.html | M11 | Open |
| P-PublicFooter | PublicFooter.html | Shared / original module receipts | Open |
| P-PublicHeader | PublicHeader.html | Shared / original module receipts | Open |
| P-PublishWithUs | PublishWithUs.html | P02 | Open |
| P-Report | Report.html | E11 | Open |
| P-ReportCategory | ReportCategory.html | E11 | Open |
| P-ReportEditor | ReportEditor.html | E01 | Open |
| P-ReportView | ReportView.html | E03 | Open |
| P-ReportsHub | ReportsHub.html | E11 | Open |
| P-ResearchHub | ResearchHub.html | E12 | Open |
| P-ResearchListing | ResearchListing.html | E12 | Open |
| P-ResearchPaper | ResearchPaper.html | E12 | Open |
| P-ResearchStep1 | ResearchStep1.html | E01 | Open |
| P-ResearchStep2 | ResearchStep2.html | E01 | Open |
| P-ResearchStep3 | ResearchStep3.html | E01 | Open |
| P-ResearchView | ResearchView.html | R01 | Open |
| P-ResetPassword | ResetPassword.html | I06 | Open |
| P-ReviewWorkspace | ReviewWorkspace.html | R03 | Open |
| P-ReviewsQueue | ReviewsQueue.html | R03 | Open |
| P-Search | Search.html | P05 | Open |
| P-SearchOverlay | SearchOverlay.html | P05 | Open |
| P-SetPassword | SetPassword.html | I02 | Open |
| P-SignIn | SignIn.html | I06 | Open |
| P-SignupStep1 | SignupStep1.html | I01 | Open |
| P-SignupStep2Article | SignupStep2Article.html | I01 | Open |
| P-SignupStep2Research | SignupStep2Research.html | I01 | Open |
| P-SubmissionSuccess | SubmissionSuccess.html | R01 | Open |
| P-SubmitPaper | SubmitPaper.html | P02 | Open |
| P-Subtopic | Subtopic.html | P05 | Open |
| P-Tokens | Tokens.html | Shared / original module receipts | Open |
| P-Topic | Topic.html | P05 | Open |
| P-TopicsHub | TopicsHub.html | P05 | Open |
| P-TwoFactor | TwoFactor.html | I06 | Open |
| P-Verify | Verify.html | M04 | Open |
| P-VerifyEmail | VerifyEmail.html | I06 | Open |
| P-Videos | Videos.html | M08 | Open |
| P-WhereWeAre | WhereWeAre.html | M08 | Open |
