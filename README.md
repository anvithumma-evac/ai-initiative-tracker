# AI Initiative Tracker (website)

The Evidence Action AI team's tracker. People send AI project requests through a form; the AI team reviews requests and browses current projects.

## Features

**Request page (`/`), open to anyone, no sign-in**
- A request form with dropdowns for team (with a typed "Other"), region, country, time saved, people reached and personal data.
- Only requests from an evidenceaction.org email are accepted. The email is typed, not verified, so the AI team replies by email.
- One optional example file per request: PDF or .docx, up to 4 MB, checked by its contents.
- Limits: 10 requests per email and 60 in total per hour.

**Team page (`/team`), for the AI team only**
- **Overview:** what needs attention and counts by stage.
- **Initiatives:** a board by stage, with search and region, idea family and country filters.
- **Connections:** teams linked by the idea families they share. Pick a team to see which other teams built similar things, their projects and who to ask.
- **Landscape:** idea families by region, with a filter for families running in more than one region.
- **Review:** "Add a request" to log one that came in by Slack, email or a meeting, on behalf of the requester. Requests newest first, with days waiting, similar existing work, example file download, and approve (needs an owner and effort), reject, hold and undo.
- **Digest:** a plain-text summary to copy, and a CSV download of the board.
- **Details panel:** description, team, owner, country, scoping level, sources, similar work and the rest of the idea family. Stage, impact and effort can be changed, and clicking the selected option again goes back to the AI Team Brain's value. Title, description and owner can be edited; leaving one empty goes back to the original.
- **Favorites:** a heart on each initiative, saved in that person's browser.

**Sign-in and roles**
- Only the team page needs sign-in. Google sign-in limited to evidenceaction.org accounts; until its keys exist, a temporary team password (`DEMO_LOGIN`, `TEAM_PASSWORD`). Decisions and edits record the person's email.
- The AI team is a list of emails (`TEAM_EMAILS`). Anyone else who signs in is sent to the request page.

**Data**
- Current projects come from the AI Team Brain Google Sheet (cached for 10 minutes), including its Sources and Categories tabs. If the sheet can't be read, the site uses a saved copy (`data/brain.json`, 221 initiatives as of December 7, 2026).
- Requests, decisions, edits and example files are stored in Postgres. Without a database the site is read only.

## Tests

```bash
npm test
```

Needs Node 22.18 or newer.

## How it's built

- `app/page.tsx` and `components/RequestPage.tsx`: the request page.
- `app/team/page.tsx` and `components/Tracker.tsx`: the AI team page.
- `lib/data.ts`: loads the Brain (live or saved copy), requests, decisions and edits.
- `lib/sheets.ts`: reads Google Sheets with a service account, using only Node's crypto.
- `lib/parse.ts`: parsers for the Brain, Sources and Categories tabs.
- `lib/store.ts`: Postgres access, plus the local file store for development.
- `lib/auth.ts`, `lib/roles.ts`, `lib/guard.ts`: sign-in, the team list and checks on write requests.
- `lib/requestForm.ts`, `lib/upload.ts`: request validation and file checks.
- `app/api/requests`, `app/api/decisions`, `app/api/edits`: write endpoints. They accept same-origin requests from signed-in users only. Decisions and edits are for the AI team only.
- `app/api/requests/[id]/file`: example file download for the AI team and the sender.
- `app/api/auth/*`: Google sign-in and sign-out.
