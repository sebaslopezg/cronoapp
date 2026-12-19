# AGENTS.md — CronoApp Project Context & Rules

## 1. Project Overview

**CronoApp** is a mobile-first church activity scheduling web application designed to be deployed on **Vercel**.

### Core Domain
- **Multi-Calendar System**: Manages schedules across multiple organizational levels. Initial seeded calendars are:
  - `Unión` (Union)
  - `Asociación` (Association)
  - `Distrito` (District)
  - `Iglesia` (Church)
  - **Extensible**: Administrators must be able to create, edit, color-code, and manage additional calendars dynamically.
- **Events**: Each calendar event supports:
  - Title and optional description/location
  - One or more people in charge (`assignees` / encargados)
  - Start date/time and end date/time, **or** an all-day flag (`isAllDay` / todo el día)
- **Recursive Sub-Events (Key Differentiator)**:
  - Any event can contain an ordered list of sub-events (minute-by-minute or timed program schedule).
  - Sub-events can recursively contain nested sub-events (tree structure of arbitrary depth).
  - Each sub-event includes:
    - Time or minute mark (e.g., start time `09:15`, relative minute `15`, or duration)
    - Person(s) in charge
    - Comments / notes

## 2. Tech Stack

- **Frontend**: React + Vite + Tailwind CSS (mobile-first design)
- **Backend**: Node.js + Fastify
- **Database**: PostgreSQL
- **Hosting / Deployment**: Vercel

## 3. Mandatory Language Rules

1. **English for all code, structure, and engineering artifacts**:
   - All variable names, constants, functions, classes, components, hooks, types/interfaces, database tables/columns, API routes/payload keys, folder names, file names, code comments, and Git commit messages **MUST be written in English**.
   - Example: `CalendarEvent`, `subEvents`, `isAllDay`, `GET /api/calendars`, `src/components/EventTimeline.tsx`.
2. **Spanish for all user-facing frontend text**:
   - Every visible label, button, heading, navigation item, tooltip, empty state, confirmation modal, validation error, toast notification, and date/time formatting (`es` locale) seen by the user in the frontend **MUST be written in Spanish**.
   - **No placeholders**: Never add `placeholder` text to `<input>` or `<textarea>` elements; always rely on clear, descriptive Spanish `<label>` elements.
   - Example: `"Agregar sub-evento"`, `"Todo el día"`, `"Encargado"`, `"Guardar cambios"`.

## 4. Minimal Dependencies Policy

- Install the **smallest possible number of dependencies**.
- Prefer native Node.js, PostgreSQL, Web/DOM APIs, Fastify's built-in features (such as built-in JSON Schema validation via Ajv), and Tailwind CSS utilities over third-party libraries.
- **Authorization required**: Before installing any new external dependency (`npm install` / adding to `package.json`), propose it clearly with a brief justification and wait for user approval.

## 5. Architecture & UX Principles

- **Mobile-First UI**:
  - Design for 360px–430px viewports first, scaling cleanly to tablet and desktop.
  - Maintain accessible touch targets (minimum `44x44px`), clear visual hierarchy for nested sub-events, collapsible tree/timeline views, and lightweight bundle size for mobile networks.
- **Database & API**:
  - Model recursive sub-events cleanly in PostgreSQL using a self-referencing `parent_sub_event_id` with `sort_order` and query trees efficiently via recursive CTEs (`WITH RECURSIVE`).
  - Always use parameterized SQL queries; never interpolate user input into SQL strings.
  - Validate all request params, query strings, and bodies using Fastify JSON Schemas.
- **Security**:
  - Apply least-privilege defaults, strict input validation, safe CORS configuration, security headers, and environment-variable-based secret management (never commit `.env` files or credentials).
- **Git & Collaboration**:
  - Use Conventional Commits in English (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`).
  - Keep commits atomic, focused, and reviewed against these rules before merging.

## 6. Specialized Project Agents

This repository defines five specialized agents under `.agents/plugins/cronoapp-agents/agents/`:
- `backend-nodejs-expert`: Node.js, Fastify, PostgreSQL, recursive queries, and Vercel serverless API design.
- `frontend-react-tailwind-expert`: Mobile-first React, Vite, and Tailwind CSS UI/UX with Spanish copy.
- `git-github-expert`: Git branching, Conventional Commits, PR workflows, and GitHub/Vercel CI setup.
- `security-expert`: Application security audits, OWASP checks, SQL/XSS/CORS hardening, and secret hygiene.
- `code-reviewer`: Code quality, architecture consistency, minimal-dependency enforcement, and `AGENTS.md` compliance.
