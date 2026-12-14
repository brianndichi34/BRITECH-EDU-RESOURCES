# BRITECH EDU RESOURCES — Phase 2 delivery register

This register records the site-wide teacher-workspace, curriculum, administration and privacy improvements committed during the December 2026 upgrade.

## Delivered features

1. Multi-select curriculum strands.
2. Multi-select curriculum topics and sub-strands.
3. A teacher-defined final topic / coverage endpoint for schemes.
4. Ordered topic progression in the built-in offline scheme generator.
5. A dedicated Teacher Remarks column in schemes.
6. A separate Teacher Reflection column and end-of-term review.
7. Lesson-by-lesson scheme allocation using the teacher's stated lessons per week.
8. Expanded scheme planning requirements for outcomes, inquiry questions, learning experiences, competencies, PCIs, values, resources and assessment evidence.
9. A scheme completeness checklist before purchase.
10. Restore the original generated document after editing.
11. Multi-select across the 30 document/resource types.
12. Sequential batch generation of selected resource types.
13. Confirmation before a multi-document generation run.
14. Visible batch progress and partial-completion reporting.
15. Separate saved previews for each generated batch item.
16. Cloud sync of batch previews for signed-in teachers.
17. Protected account-owned cloud draft saving.
18. Cloud draft listing and retrieval.
19. Owner-checked cloud draft deletion.
20. Cloud drafts removed from the active workspace after sign-out.
21. Expanded autosave of curriculum and document configuration.
22. Expanded teacher preference saving.
23. Full preference restoration, including topics and calendar details.
24. Official curriculum and assessment resource dashboard.
25. Direct KICD regular curriculum design links.
26. Direct KICD Special Needs Education curriculum links.
27. KICD approved and complementary material links.
28. Kenya Education Cloud digital resource links.
29. KNEC assessment information links.
30. Ministry of Education and TSC links.
31. Updated Primary School learning-area choices for lower and upper primary, including religious education and language options.
32. Admin payment-history search.
33. Admin payment-status filtering.
34. Filtered payment-history CSV export with spreadsheet-formula neutralisation.
35. Admin controls to pause or enable new purchases by resource category.
36. Existing document prices remain configurable independently of purchase availability.
37. Payment status requires both purchase ID and the unpredictable Daraja checkout reference.
38. Public payment-status response no longer returns payer phone, draft ID or checkout reference.
39. Mobile-friendly multi-select and official resource layouts.
40. Cloud/local draft deduplication and account-visibility safeguards.

## Verification status and limitations

- GitHub changes are committed to the main branch.
- Vercel deployment must be checked against the latest commit before treating this phase as live.
- The Vercel production build runs Vite and esbuild; this does not by itself guarantee a full TypeScript no-emit check.
- Live Safaricom payments must not be simulated as successful. Payment completion is verified only by the backend callback.
- Cloud draft endpoints require a valid signed-in account and the configured PostgreSQL database.
- Curriculum links are authoritative references; BRITECH-generated lesson content is not itself KICD-approved. Teachers must verify current grade-specific outcomes and assessment guidance.
- Manual browser testing is still required for registration/login, mobile layouts, multi-resource generation, cloud draft ownership, and payment callback/download journeys.
