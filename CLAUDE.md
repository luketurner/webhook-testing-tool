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

- The UI is built on Mantine 9 (`@mantine/core`, `@mantine/hooks`, `@mantine/notifications`), wrapped by the design system in `src/design-system/`.
- Only `src/design-system/` may import Mantine or the other presentation libraries (Monaco, react-syntax-highlighter, react-dnd, @tanstack/react-virtual, lucide-react). `src/design-system/framework-imports.spec.ts` enforces this. Everything else imports from `@/design-system`.
- Pages and feature components compose design-system components (`Page`, `Section`, `KeyValueList`, `DataTable`, `ResourceList`, `Dialog`, `Menu`, `Form` fields, ...). Don't add bespoke `className`/`style` outside the design system; if a page needs something new, add a design-system component (one component per file, exported from `src/design-system/index.ts`).
- Design tokens (colors, spacing, radius, type) live only in `src/design-system/tokens.ts` and `src/design-system/styles.css`.
- Icon-only controls use `IconButton`, which requires a `label` (its accessible name and tooltip). Clickable things are buttons or links, never bare spans.
- Show feedback with `toast` from `@/design-system`.
- Follow `.claude/skills/ui-design/SKILL.md`: color and badges (`StateTag`) only for non-default state, no cards around sections, literal copy.
- **Use the Link or NavLink components from react-router for client-side navigation.**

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