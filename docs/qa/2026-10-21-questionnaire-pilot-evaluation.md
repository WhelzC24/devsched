# DevSched questionnaire pilot evaluation

Date: 2026-10-21, Asia/Manila.

Core student and instructor workflows passed this rehearsal. The application is not yet fully verified for data gathering: the administrator schedule list misrepresents offline data, some accessible names and landmarks are defective, the first task synchronization was unusually slow, and several questionnaire statements need a matching test activity or revised wording.

This is one AI tester exercising three roles, not three human participants. The answered forms are pilot artifacts and must not enter thesis respondent totals, weighted means, or reliability calculations. Ratings express the tester's bounded judgment; a blank means unassessed, not Neutral or a passing result.

## Environment and evidence boundaries

- Live target: https://devsched.dcsbisu.com, using existing Student, Instructor, and Administrator visual demo accounts in separate Chromium contexts.
- Browser operations used Playwright MCP. No authentication responses, grades, submissions, or database reads were mocked for the workflow claims below.
- Local checkout: `master`, revision `ef51032bfde49a63cdc18b5311c7ea1e69d59efe`. Passing this checkout's gate does not identify the deployed frontend revision.
- Screen widths: 360, 390, 768, and 1440 px. These are browser viewport checks on Windows, not physical phone or multi-engine tests.
- Temporary coursework and project data were restricted to one demo instructor and one demo student. No institutional broadcasts, reset emails, campus-wide CSV imports, or real-account edits were performed.
- Original blank questionnaires remain unchanged. Separate answered copies contain 45 statements each; the five-question-per-part structure is preserved.

## Role results

| Role | Rated statements | Unassessed statements | Result |
| --- | ---: | ---: | --- |
| Student | 30 | 15 | Personal task creation/persistence/deletion, calendar, matrix, submission, project work and offline comment recovery worked. First cloud synchronization was slow. |
| Instructor | 29 | 16 | Assignment publication, submission review, grading, feedback, material links and project oversight worked. |
| Administrator | 22 | 23 | Official course creation, instructor assignment, demo enrollment and course updates worked. Offline schedule data presentation failed. Other high-impact administrative writes need an isolated environment. |

The accompanying item-evidence CSV records all 135 statements, including each rating and the reason for every blank. No overall participant-style score is calculated.

## Verified workflows

| Action | Observation |
| --- | --- |
| Sign in and onboarding | All three demo accounts authenticated and reached the correct role workspace after the first-use welcome. Instructor/admin sign-in plus welcome navigation took approximately 2.6 seconds each. Student login succeeded; its initial scripted dashboard wait omitted the welcome route, so no comparable student timing is claimed. |
| Admin official course | Created a clearly labeled temporary official section, assigned the demo instructor, and enrolled the demo student. A year-level update returned HTTP 204 and remained after reload. |
| Student personal task | Created a high-priority task with a due date. The optimistic card appeared after about 260 ms. Later a fresh isolated context loaded the task from the server. Deletion through its confirmation UI was verified in the database. |
| Priority Matrix and calendar | The personal task appeared in the matrix. Selecting October 7 opened a day agenda showing an existing institutional event. Personal/project deadlines appeared in the calendar. |
| Instructor publication | Assignment and course post appeared in the already-open student course workspace. Assignment publication-to-recipient visibility took about 5.6 seconds in this session. |
| Student submission | The student's text answer appeared in the instructor workspace without refresh and was attributed to the demo student. |
| Grading and feedback | Grade 95 and feedback appeared in the student workspace without refresh; the values survived reopening. |
| Materials | A course material web link appeared in the student workspace. This establishes link sharing, not direct course-file upload. |
| Project permissions | The student leader could create and assign project tasks. The instructor could monitor and comment and had no student Add Task control. |
| Project synchronization | Initial task synchronization was delayed while the online UI said changes were syncing. It eventually persisted and reached the instructor. Two later creations reached the instructor in 2.008 and 2.576 seconds. An online project comment arrived in about 2.490 seconds. |
| Task movement | Keyboard drag moved the student's project task from Backlog to Doing; the activity feed recorded the move. |
| Offline recovery | Cached student/instructor project workspaces reopened offline. A student comment survived offline reload and appeared in the instructor workspace within the 15-second observation window after reconnect. |
| Private Resources | A small CSV uploaded to the student's private Resources library in about 1.4 seconds. Its downloaded bytes matched the upload by SHA-256. The file was removed through the UI. This was not a course-file upload. |
| Admin CSV template | The template downloaded and contained the documented seven columns. Actual campus-wide import was not performed. |
| Role guards | Student and instructor attempts to reach the admin dashboard were redirected. After sign-out, each role's protected dashboard returned to auth. This is not a complete server authorization audit. |
| Responsive layouts | No page-wide horizontal overflow was measured at the four widths on the student Task Board, instructor demo course workspace, and administrator schedule page. Loaded screenshots were inspected. |

## Findings to address

### F1 Medium Offline schedule list reports a false empty state

The desktop admin schedule view showed seven recent institutional events online. After a full offline reload, it showed zero recent events and the message "No institutional events yet. Upload a CSV to publish them to every calendar." Repeated offline reload reproduced the misleading message. The offline upload controls were correctly disabled.

Expected: show an account-scoped saved event list with a saved/offline label, or say the list is unavailable if no saved data exists. A failed or unavailable read must not establish that the database is empty.

Source corroboration: `src/pages/AdminDashboard.tsx`, `loadEvents`, ignores the query error and replaces data with `data || []`; its state starts as an empty array. `src/pages/admin/ScheduleTab.tsx` treats every empty array as a confirmed empty list. The sidebar also derives its recent-event count from that list.

### F2 Medium Intermittent synchronization delay needs diagnosis and clearer feedback

The first personal/project changes remained locally saved and syncing while the browser was online. The initial project task was absent from the instructor view beyond the first 10-second wait and was still pending at a subsequent observation. It eventually synchronized; no data loss was established. Later task creations and a comment took approximately 2-3 seconds.

This is a confirmed slow observation, not a reproduced permanent sync failure or an identified root cause. The plan must distinguish transport latency, queue/lease waiting, and UI feedback before changing synchronization logic. The 260 ms local task-card appearance is not a cloud-persistence measurement.

Review points: `src/hooks/useOfflineSync.ts`, `src/features/tasks/offlineTaskCommands.ts`, `src/features/projects/offlineProjectCommands.ts`, and `src/components/OfflineSyncPanel.tsx`.

### F3 Low Admin reset buttons expose literal template text

In the user directory filtered to the demo students, the accessible button name was `Send password reset email to ${user.full_name || user.email}`. It did not identify which user the action targets. No reset button was activated and no reset email was sent.

Source: `src/pages/admin/UsersTab.tsx`, the action cell's `aria-label` interpolates a string containing template syntax instead of the actual name/email.

### F4 Low Project workspace nests a second main landmark

The signed-in project page exposes both the shell's `main#main-content` and another inner `main`. This was visible in the accessibility tree and corroborated by `src/features/projects/ProjectWorkspaceScreen.tsx:843` and `src/features/app-shell/AppShell.tsx:526`. Use one page-level main landmark while retaining the board's headings and skip target.

### F5 Low Global offline banner understates supported work

The global banner says "Offline - personal task edits save locally" on project and administrator pages. Project tasks and comments also support offline saving, as the local project explanation and the successful offline test demonstrate. The banner should describe availability accurately without implying that every admin action saves offline.

Source: `src/components/OfflineIndicator.tsx`.

### F6 Evaluation instrument has activities that need correction or preparation

Student item 5 and Instructor item 5 ask about uploading course/class files. The tested course workspace exposed material-link entry and text/link assignment submission, not a direct file-upload control. Private Resources upload is a different workflow and must not be counted as evidence of course-file upload.

Student/Instructor item 27 needs an actual downloadable course material prepared for the session. Instructor item 28 needs a supported role-specific file workflow or different wording about sharing links. Clipboard items need an explicit paste exercise. All installation, removal, cross-device sign-in, and update items need the actual procedures before rating. Keeping five statements in each part must not lead to invented features or invented evidence.

### F7 Measurement follow-up Public auth performance varies

Lighthouse MCP ran against `/auth` with its default throttling. Mobile scored Performance 89, Accessibility 100, Best Practices 100, SEO 82. Desktop scored 52, 100, 100, 82. Mobile LCP was about 3.0 seconds and desktop LCP about 3.1 seconds; desktop TBT was 320 ms versus mobile 20 ms.

These are single runs in different device modes, not stable speed comparisons or role-dashboard audits. Obtain repeated cold-run medians and audit details before choosing a performance change. Do not make private workspaces indexable to chase SEO scores. The public accessibility score does not cover the authenticated defects above.

## Local validation

`npm run gate` passed on the unchanged application checkout:

- TypeScript and ESLint.
- 73 test files, 424 tests.
- Six database regression suites: task movement/authority, comment concurrency, activity idempotency, broadcast cleanup, and calendar authorization.
- Production build, design-token checks, PWA artifact checks, and light/dark contrast checks.

Three existing non-failing design-token warnings concern `primary-light`, `border`, and `border-strong`. Two test workers emitted Node experimental localStorage warnings. The build emitted plugin timing advice. These were not test failures.

No browser page errors or HTTP 4xx/5xx were recorded during the ordinary workflow checks. A project read returned HTTP 406 while cleanup deleted the project that the instructor still had open; that cleanup-induced missing-record response is separate from normal workflow failures. Deliberate offline request failures are expected in the offline tests.

## Test limits and remaining acceptance work

- No native PWA installation, installed-app reopening/removal, real version update, physical phone, alternate browser engine, or physical push-delivery test.
- A second isolated Chromium context confirmed server persistence; it does not establish native installation or fresh password sign-in on another physical device.
- No campus-wide event publication, schedule import, announcement broadcast, password reset, or account modification in the shared live backend. These require demo-only recipients and an isolated backend/captured inbox as appropriate.
- No full Google consent, signup/email confirmation/recovery-email round trip, screen-reader session, or comprehensive server authorization audit.
- No actual OS clipboard paste exercise or explicit coexistence test with another OS application.
- The separate researcher maintainability checklist was not marked complete; user update ratings do not assess code modularity or testability.
- Application code, configuration, schema, and production deployment were not changed by this evaluation. Planning is the requested stopping point.

## Cleanup

The temporary course was `341dd693-6df6-4734-9fa8-cd56ddbfc7f6`; the project was `2d49a450-3921-4213-baa4-a428ad3c80cb`. Both were named with the `QA Questionnaire 20261021` prefix. Cleanup removed the five fixture tasks, demo enrollment, post, material, submission, project comments/activity and five attributable notifications. The personal task and private resource file were removed through their UI confirmations; remaining coursework cleanup used Supabase after checking fixture identity.

A final database query returned zero matching courses, projects, tasks, course posts/materials/enrollments, project comments, and the five recorded notification IDs. Existing academic records, accounts, campus announcements and normal sign-in audit records were preserved. All three test roles signed out afterward.

Screenshots and rendered questionnaire QA images are local evidence rather than repository assets. No credentials, session storage, or academic respondent data were saved in this repository.

## Next step

Follow [the prioritized fix plan](../superpowers/plans/2026-10-21-questionnaire-pilot-fixes.md). The plan remains unimplemented.
