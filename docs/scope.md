# Scope

**Goal:** tell a student what to study today, and keep that answer right when life gets in the way.

## Milestone 1: adaptive planner (built)
- Create a plan from exam date, availability and topics
- Complete study sessions, and rate recall on reviews
- Automatic rescheduling, and a warning when the syllabus does not fit

## Milestone 2: accounts (built)
- Email and password sign-up, with server-side sessions
- Guest sessions: try everything first, keep the plans when signing up
- Plans are private to their owner

**Before a public launch:** password reset and email verification (both need an email provider), and account deletion.

## Milestone 3: quizzes and Portuguese (built)
- A question bank per topic, filled by pasting plain text from Gemini Notebook or any AI assistant
- Reviews can be a quiz graded on the server, and the score feeds the review rating
- Practice quizzes outside reviews
- The whole app in English and Portuguese

Generating questions on the server with the Gemini API was dropped: its terms require adult users and exclude apps likely used by minors.

## Milestone 4: Gemini Notebook
- Connect a Google account, create a notebook per subject and upload its sources
- Keep it behind a `NotebookProvider` interface: the API is an early preview
- The API cannot yet ask questions or read results back, so the planner must work without it
- First step: a script that creates a notebook and uploads one PDF

## Out of scope for now
Shared plans, mobile apps, calendar sync.
