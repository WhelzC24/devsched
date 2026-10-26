# Join Course alignment

The student Courses form aligned the button to the bottom of the Input wrapper,
which included helper text. In the built desktop page, the button's bottom was
27.5px below the field and its center28.75px below the field center.

Moved the label and helper text outside the shared control row. The input retains
its label and aria-describedby relationship. Row stretching matches the controls'
heights; a nonshrinking, nonwrapping button prevents a second-line label. No
global Input/Button style or enrollment logic changed.

## Verification

- Actual built student Courses page with one fictional confirmed account in the
  isolated Docker backend; outbound email disabled. Final bounds: field/button
  top and bottom differences both0px, heights36.5px at1440/1100/900/768/576px.
- At390/360px, input/button stack at full width without horizontal overflow.
  Helper remains associated and the button enables after entering a class code.
  Desktop/mobile screenshots inspected; no enrollment request was submitted.
- Mobile MCP used the existing Android15 emulator because no phone was connected.
  At412px, the actual form has no horizontal overflow. Native tap/type ABC123
  worked, the keyboard closed, the value remained and Join Course enabled.
  An emulator System UI not responding dialog appeared under host load; Wait
  recovered it. The browser's page itself remained available for inspection.
- Three Courses tests passed. Full gate passed741 tests/120 files plus TypeScript,
  ESLint, database suites, build, design, PWA and contrast. Vitest emitted fork
  termination warnings but exited0 with all tests passing; after emulator cleanup,
  Courses/ProtectedRoute13 focused tests passed without those warnings.
- Codex review found no actionable defects and independently passed build/lint.
- Lighthouse MCP desktop targeted local `/courses` but redirected to public
  `/auth` because the audit has no authenticated session:41/100/100/82,
  LCP4.3s. These scores do not assess the protected join form. Its evidence is
  the authenticated rendered geometry, screenshots and device workflow above.
- Removed the fictional account and credential file, cleared only local4177
  browser storage, closed owned tabs/contexts, removed owned ADB mappings and
  restored the emulator to its original stopped state. Preview stopped.

This is locally verified and pending publication with the introduction-routing
fix. Instructor/admin course creation forms were not modified.
