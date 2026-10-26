# Task backlog status audit

The user noticed unchecked older items before the approved collaboration plan.
This audit reconciles recorded evidence only; it does not execute hosted changes,
new auth workflows, respondent tests or production broadcasts.

## Stale or partially superseded entries

- Email sender/provider/canary: complete through the later Gmail rollout. The
  [Gmail QA](2026-10-23-gmail-notification-sender.md) records the approved Inbox
  confirmation and separately authorized normal opt-in activation. Older
  unconfigured/disabled wording in TASKS.md is superseded.
- Worker recovery publication: [PR #56](https://github.com/WhelzC24/devsched/pull/56)
  merged as `93109b2abedc285fd1729e9742942d3c9fb12937`. GitHub CLI verification
  on 2026-10-25 found successful [CI](https://github.com/WhelzC24/devsched/actions/runs/39945442126)
  and [FTP deployment](https://github.com/WhelzC24/devsched/actions/runs/39945442085)
  for that exact commit. The deliberately expired deployed-client scenario is
  still unverified by this audit; split publication from that acceptance.
- Auth captured inbox: now available. [Admission QA](instructor-registration.md)
  records confirmation/reset and valid six-digit student setup. The
  [questionnaire follow-up](2026-10-21-questionnaire-remaining-fixes.md) records
  actual new-password/old-password/reused-link results. Full earlier
  signup-to-Student-ID persistence/reload evidence remains to be reconciled.
- Hostinger policy change: the user chose to retain the challenge and use the
  recovery approach. Do not present panel access as a new implementation blocker,
  or claim that recovery changes upstream CDN policy.

## Still genuinely outstanding or evidence-limited

- Authorized publication/hosted prerequisites for the new coursework attachments,
  revision-safe submissions and gradesheet, including the private-file cleanup
  schedule. Local verification is complete; hosted activation was not authorized.
- Deliberately expired deployed-client CDN recovery acceptance.
- Full earlier signup/Student-ID persistence evidence as described above.
- Repeated 20-run/sustained performance and availability measurements; human
  questionnaire/learnability/satisfaction responses; complete installed-PWA role
  mutations/offline workflows. Recent physical coursework tests are narrower and
  do not complete this whole checklist.
- Hosted recovery email template and production expiry/redirect/SMTP/push
  acceptance where not explicitly established by later evidence.
- The earlier audience-wide admin broadcast acceptance and exact production
  revision acceptance remain unchecked; existing narrower audience/read-state
  records do not justify certifying the whole older workflow here. Use isolated
  recipients for future tests.
- A local login-audit insert 401 observed during coursework QA is separately
  recorded in [coursework evidence](2026-10-25-coursework-feedback.md); it is not
  fixed or hidden by checking off unrelated work.

The newly approved navigation/chat/submission implementation remains current.
No genuine follow-up was marked complete merely because another test passed.
Historical QA reports retain their original scope and dates.
