# `CLAUDE.md` - Webhook Testing Tool

## Project Context

Webhook Testing Took (WTT) is a self-hosted app for testing and debugging HTTP requests. It includes a generic HTTP server that responds to any request, as well as a React-based admin dashboard for viewing past requests and responses.

## Critical Architecture Decisions

### Zod Schemas

Zod schemas are preferred for validation and parsing because they are declarative and strongly typed. Zod should be used to parse data received from user input, database queries, or any other external data source.

### Bun Server

The admin dashboard is served with `Bun.serve` because it has a clean API and automatically bundles/compiles `.html` documents.

The dashboard uses `HashRouter` (`src/dashboard/app.tsx`), so client-side routes live after the `#` (e.g. `/#/requests/<id>`) and need no server route. The browser never sends the hash to the server, so opening or refreshing any dashboard page requests `/`. `src/dashboard/server.ts` only serves `/` plus the API, auth, OAuth, `/.well-known` and MCP endpoints; any other path (including hash-less paths like `/requests/<id>`) returns 404 by design. Link with the react-router `Link`/`NavLink` components, which render `#/...` hrefs, and never build hash-less dashboard paths by hand.

### Express Server

The webhook server uses Express because it allows you to write code after the response is sent by overwriting the `res.end` function.

### Frontend conventions

- The UI is built from the design system in `src/design-system/` ("Ledger": React Aria Components for behavior and accessibility, styled with Tailwind). Pages and feature components import UI only from `@/design-system`.
- Only files in `src/design-system/` may import `react-aria-components`, `@monaco-editor/react` or `react-syntax-highlighter`; `src/design-system/framework-imports.spec.ts` enforces this.
- Do not style pages with bespoke Tailwind classes. If a page needs something the design system lacks, add a component (one per file) to `src/design-system/` and export it from its `index.ts`.
- Colors, type scale and the focus ring are defined once in `src/design-system/styles.css`; shared class recipes are in `src/design-system/tokens.ts`.
- Show toasts with `toast` from `@/design-system`.
- Every icon-only control needs an accessible name: `IconButton` requires `label`.
- **Use the Link or NavLink components from react-router, or design-system components with a `to` prop, for client-side navigation.**

### Client-Server Architecture

WTT uses a single codebase (the `src/` directory) for both the client (React frontend) and server (Bun backend).

- The main Typescript entrypoint for the client is `src/dashboard/client.tsx`.
- The main Typescript entrypoint for the server is `src/server.ts`.

Some files are "server-only", indicated by `import "@/server-only";` being present in the file. These files must never be imported from the frontend.

## Code Style and Patterns

### Organize your project by feature areas

Organize your project into subdirectories based on the features or your application or common themes to the code in those directories.

Avoid creating subdirectories based on the type of code that lives in those directories. For example, avoid creating directories like components, directives, and services.

Avoid putting so many files into one directory that it becomes hard to read or navigate. As the number files in a directory grows, consider splitting further into additional sub-directories.

### One concept per file

Prefer focusing source files on a single concept. When in doubt, go with the approach that leads to smaller files.

### Util directory

If a helper function would be useful across multiple feature areas, put it in an appropriate file in the `./src/util` directory.

### Writing tests

When writing tests:

- Avoid performing expensive tasks in `beforeEach`. Note that DB state is already reset between each test automatically.
- When generating UUIDs for testing, use the randomUUID function from the @/util/uuid module to brand them with the correct type.
- When generating base64 strings for testing, use parseBase64 function from @/util/base64 function to brand them with the correct type.

## Development Best Practices

- NEVER use the `any` type to fix TypeScript errors.
- Use `bun` for all package management commands. DO NOT use `npm`.
- Commit messages should tersely explain what changed without excessive prose.
- Prefix all commit messages with "claude: "
- Use `bun run format` to format code changes.
- Use `bun run compile` to compile code changes. DO NOT use `bunx tsc`.

## Pull requests

- Do not merge a PR you opened, and do not post a review whose first line is `<!-- claude-agent:approved -->`, even when every check is green and there are no review comments. The PR shepherd (`.claude/skills/pr-shepherd`) may still be reviewing; it owns review, fixes and merge. The release skill is the only other exception, for its own release PRs.

## Documentation

Remember to update the in-app documentation in the `src/docs` folder if applicable after any changes.