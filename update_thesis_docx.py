"""Update THESIS-2-SYSTEM-COMPLETION.docx with concise system status."""
from docx import Document

doc = Document(r'c:\Users\WHLZCY\reactjs_projects\devsched\THESIS-2-SYSTEM-COMPLETION.docx')

# Table 0 (Page 1)
t0 = doc.tables[0]

t0.cell(1, 1).text = "Broadcast notifications invisible to students & instructors (RLS restricts non-admin reads \u2014 migration ready, not pushed)"
t0.cell(1, 2).text = "ISO/IEC 25010 technical performance evaluation"

t0.cell(2, 1).text = "Instructor accounts show zero notifications (migration seeds 3 demo notifications \u2014 not applied)"
t0.cell(2, 2).text = "User acceptance testing with BISU students & instructors"

t0.cell(3, 1).text = "Eisenhower Matrix \u2014 static display only; 40/35/25 weighted formula not implemented"
t0.cell(3, 2).text = "Automated test suite (unit & integration tests)"

t0.cell(4, 1).text = "Offline PWA not tested \u2014 service worker configured but unverified"
t0.cell(4, 2).text = "Email notification delivery for deadline alerts"

t0.cell(5, 1).text = "Instructor bottleneck detection UI exists; reschedule not wired, no drilldown"
t0.cell(5, 2).text = "Responsive layout testing for tablet & mobile"

t0.cell(6, 1).text = "Responsive layout \u2014 Kanban horizontal scroll on mobile; calendar overflow; unverified across viewports"
t0.cell(6, 2).text = "CI/CD deployment pipeline"

t0.cell(7, 1).text = "87 no-explicit-any lint errors \u2014 missing Supabase generated types"
t0.cell(7, 2).text = "npm dependency audit (13 vulnerabilities, 1 high)"

# Table 1 (Page 2)
t1 = doc.tables[1]

remarks = [
    "Migration 20260708_001 ready. Allows NULL-user_id broadcasts visible to all. Needs db push.",
    "Same migration seeds 3 instructor notifications. Idempotent (ON CONFLICT DO NOTHING).",
    "classifyTask() uses only days<=3 & priority>='high'. 40/35/25 formula claimed but not coded. Drag-to-reclassify also missing.",
    "Workbox precaches 34 assets. NetworkFirst for Supabase. Needs: offline load test, write queue validation.",
    "Heatmap renders; DashboardTab flags dense dates. Gaps: reschedule save not wired, cells not clickable, no aggregate overlay.",
    "Tailwind breakpoints applied. Issues: Kanban scrolls vs stacks, calendar overflows, audit log truncates. Test at 375/768/1024/1440px.",
    "Root cause: Supabase queries return any. Fix: supabase gen types \u2192 replace any in hooks/services/pages.",
    "Realtime push works. Email absent. Options: Edge Function + Resend, or Supabase webhooks. Thesis scope says push+email.",
    "1 high (undici), 11 moderate. Fix: npm ls undici \u2192 npm audit fix \u2192 npm prune \u2192 re-audit.",
]

for i, remark in enumerate(remarks):
    t1.cell(i + 1, 1).text = remark

doc.save(r'c:\Users\WHLZCY\reactjs_projects\devsched\THESIS-2-SYSTEM-COMPLETION-UPDATED.docx')
print("Done.")
