# Scope

**Goal:** tell a student what to study today, and keep that answer right when life gets in the way.

## Milestone 1: adaptive planner (built)
- Create a plan from exam date, availability and topics
- Complete study sessions, and rate recall on reviews
- Automatic rescheduling, and a warning when the syllabus does not fit

## Milestone 2: accounts and quizzes
- Sign-in, with plans owned by users. **Required before any public deployment:** the API currently has no authentication.
- Upload study material per topic
- Quizzes generated from that material with the Gemini API, with citations
- Quiz scores feed the review rating

## Milestone 3: Gemini Notebook
- Connect a Google account, create a notebook per subject and upload its sources
- Keep it behind a `NotebookProvider` interface: the API is an early preview
- The API cannot yet ask questions or read results back, so the planner must work without it
- First step: a script that creates a notebook and uploads one PDF

## Out of scope for now
Shared plans, mobile apps, calendar sync.
