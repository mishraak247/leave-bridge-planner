# Launch drafts — for Harsh's approval, never auto-post

## X / LinkedIn
Most leave planners list long weekends and let you guess. I built one that proves the best plan: give it your holidays + leave budget, it computes the mathematically optimal bridge days (exact DP, checked against brute force). 5 leave + 2 restricted holidays = 34 days off in 2027. Free, offline, EN/Hindi/Marathi. https://mishraak247.github.io/leave-bridge-planner/

## Reddit (r/coolgithubprojects, r/SideProject, r/opensource — spaced, sub-specific)
Title: I built a leave planner that proves the optimal bridge days instead of listing long weekends
Body: Greedy "longest break first" is wrong: with 1 leave day in India 2027, Fri 16 Apr makes a 5-day break but nets only +2 counted days; Mon 25 Jan nets +4. So I wrote an exact DP optimiser (leave + restricted-holiday budgets, holiday-anchored breaks, any holiday list/weekend), verified against brute force on 200 random calendars. MIT, offline, calendar export. Feedback welcome, especially holiday presets with official sources.

## dev.to / Hashnode
Title: "Longest break first" is a greedy trap: exact DP for bridge-leave planning
Outline: the April-vs-January example; state design (run length + holiday anchor + two budgets); retroactive credit when a run becomes a break; brute-force oracle testing; restricted holidays as a second knapsack dimension.

## Product Hunt
Tagline: The exact best long weekends your leave can buy — proved, not guessed.
Gallery: demo screenshot, April-vs-January comparison, ICS export, EN/HI/MR toggle.

## Show HN (briefing only — Harsh hand-writes the text)
Points: exact DP vs greedy listicles; restricted-holiday second budget; brute-force-verified; offline/no-upload; India 2027 preset, any list paste-able.

## Awesome-list targets (check contributing rules, Harsh approves)
awesome-india, awesome-productivity, awesome-javascript (library section).
