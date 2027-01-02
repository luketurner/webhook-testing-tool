# Files

WTT has a small file system for handlers. Handlers can save files (an upload, a generated report) and serve them later (an image, a static site). Every HTTP and TCP handler shares the same files, and you manage them in the dashboard's **Files** section or through the [MCP server](./mcp.md).

Files are stored in the database, in the `files` table, so they survive restarts and are included in database exports. It's not a full file system: there are no permissions, links or file handles, just files and folders.

## Paths

Paths are absolute and use `/`, like `/public_html/index.html`.

- A missing leading `/` is added, and a trailing `/` is removed: `uploads/` means `/uploads`.
- Paths are case-sensitive.
- These are rejected with an error: `.` and `..` segments, empty segments (`//`), control characters, names longer than 255 characters, and paths longer than 1024 characters.
- `/` is the root folder. It always exists and can't be deleted, moved or written to.

Folders are stored too, so a folder can be empty. Writing a file creates any missing folders above it, and deleting a folder deletes everything in it.

## Limits

- Each file can be at most 1 MB (`WTT_MAX_FILE_SIZE`). Writing a larger file throws an error.
- Request bodies over 1 MB (`WTT_MAX_BODY_SIZE`) are rejected with a 413 before any handler runs, so that's also the largest upload a handler can receive. Multipart encoding adds a few hundred bytes to each file.
- There's no limit on the number of files or their total size. Deleting files frees space inside the database file, but the file itself only shrinks when SQLite vacuums it.

See [Configuration](./configuration.md) to change the limits.

## In the dashboard

Open **Files** in the header. The list on the left shows one folder at a time, with a path above it that links back to the folders above. Select a folder to open it, or a file to see it.

- **Upload files** or **Upload folder** (which keeps the folder's structure), or drop files and folders onto the folder page.
- **New folder** and **New text file** create them in the folder you're looking at. Type a name, or a path with `/` to create nested folders. A new text file whose name doesn't suggest a text type (like `Dockerfile` or `.env`) is created as `text/plain`, so you can edit it.
- Text files and empty files (other than images) open in the code editor. Edit them and select **Save**. Saving a file that doesn't have a text type, such as an empty `application/octet-stream` file, changes its type to `text/plain`.
- Images are shown on the page. HTML and SVG files are shown as source code, never rendered, so a stored file can't run scripts in the dashboard.
- **Download** always saves the file rather than opening it in the browser.
- The file menu has **Rename or move**, **Change content type** and **Delete**. Folders have **Rename or move** and **Delete** in their menu. Deleting a folder says how many entries it removes first.

The list updates by itself when a handler writes or deletes files.

## In handlers (`files`)

HTTP handlers and the TCP handler have a `files` global. Its methods are synchronous, so there's no `await`. Content goes in and out as base64, like `req.body` and `resp.body_raw`; use `readText` and `writeText` for text.

| Method | Returns | Notes |
| --- | --- | --- |
| `files.read(path)` | `string \| null` | The content, base64-encoded. `null` if there's no file at the path (including when it's a folder). |
| `files.readText(path)` | `string \| null` | The content decoded as UTF-8. |
| `files.write(path, base64, options?)` | `FileInfo` | Creates or replaces a file. Throws if the content isn't base64. |
| `files.writeText(path, text, options?)` | `FileInfo` | Creates or replaces a file with UTF-8 text. |
| `files.stat(path)` | `FileInfo \| null` | Metadata for a file or folder. `null` if nothing is there. |
| `files.list(folder?, { recursive? })` | `FileInfo[]` | The entries in a folder (default `/`), folders first, then by name. With `recursive: true`, everything under it, by path. A folder that doesn't exist is empty. |
| `files.exists(path)` | `boolean` | Whether a file or folder is at the path. |
| `files.createFolder(path)` | `FileInfo` | Creates a folder and any missing parents. Does nothing if it exists. |
| `files.delete(path)` | `boolean` | Deletes a file, or a folder and everything in it. `false` if nothing was there. |
| `files.move(from, to)` | `FileInfo` | Moves or renames a file or folder, creating missing folders above `to`. Throws if something is already at `to`. |
| `files.serve(path)` | `boolean` | HTTP handlers only. See below. |

`options` can set `contentType`. Without it, a new file gets a type guessed from its extension (for example `image/png` for `.png`, and `application/octet-stream` when the extension is unknown), and a replaced file keeps its type.

`FileInfo` is a plain object:

```javascript
{
  path: "/uploads/report.pdf",
  name: "report.pdf",
  kind: "file",               // or "folder"
  content_type: "application/pdf", // null for folders
  size: 48213,                // bytes, 0 for folders
  created_at: 1767225600000,  // milliseconds since the epoch
  updated_at: 1767225600000,
}
```

Writes replace the whole file, and the last write wins. Invalid paths, writing a file over a folder (or a folder over a file), and files over the size limit throw an `Error`. Catch it to handle it yourself; otherwise the handler fails like any other error, and the message is shown on the handler execution.

### Serving a file (`files.serve`)

`files.serve(path)` sends a stored file as the response: it sets `resp.body_raw` to the file's content and `Content-Type` to the file's content type. It first removes headers that described or cached the previous body (from an earlier handler or a `forward()` response), such as `Content-Type`, `Content-Encoding`, `Content-Length`, `Content-Disposition`, `Cache-Control` and `ETag`, so set any you want after calling it. It returns `false`, leaving `resp` unchanged, if there's no file at the path. It doesn't change `resp.status` and doesn't look for `index.html` or list folders; do that in your handler if you want it (see the examples).

### Parsing uploads (`parseMultipart`)

Browsers, `curl -F` and most HTTP clients upload files as `multipart/form-data`. `await parseMultipart()` parses the request body into its fields and files, ready for `files.write`. It resolves to `null` if the request isn't `multipart/form-data`, and throws if the body isn't valid multipart.

```javascript
const form = await parseMultipart(); // or parseMultipart(someRequest)
// {
//   fields: { title: "Q3 report" },   // text fields; a repeated field keeps its last value
//   files: [
//     { field: "file", filename: "report.pdf", contentType: "application/pdf",
//       size: 48213, content: "JVBERi0xLjcK..." } // content is base64
//   ]
// }
```

A file input left empty (no filename and no content) isn't included in `files`, and `filename` is `""` for a file part that has content but no name.

It parses the body as bytes, so binary files such as images and PDFs arrive intact. Only HTTP handlers have `parseMultipart`.

## Examples

### Serve an uploaded image

Upload `logo.png` to `/images` in the dashboard, then add a `GET` handler with the path `/logo.png`:

```javascript
if (!files.serve("/images/logo.png")) {
  throw new NotFoundError("Upload /images/logo.png first");
}
resp.headers.push(["Cache-Control", "max-age=60"]);
```

### Save a PDF upload

A `POST` handler with the path `/upload` that accepts a file sent with `curl -F file=@report.pdf http://localhost:3000/upload`:

```javascript
const form = await parseMultipart();
if (!form) throw new UnsupportedMediaTypeError("Send multipart/form-data");

const upload = form.files.find((f) => f.field === "file");
if (!upload?.filename) throw new BadRequestError("Missing the file field");
if (upload.contentType !== "application/pdf") {
  throw new UnsupportedMediaTypeError("Only PDF files are accepted");
}

// Keep the name safe: no slashes, and a timestamp so uploads don't collide
const name = `${Date.now()}-${upload.filename.replace(/[^\w.-]/g, "_")}`;
const saved = files.write(`/uploads/${name}`, upload.content, {
  contentType: upload.contentType,
});

resp.status = 201;
resp.body = { path: saved.path, size: saved.size };
```

The file then shows up in **Files** under `/uploads`, where you can download it.

### Serve a static site from `public_html`

Upload a folder named `public_html` with **Upload folder**, then add a handler with the method `*` and the path `/`:

```javascript
// req.url is the path without the query string, still URL-encoded
let path = "/public_html" + decodeURIComponent(req.url);

// Serve index.html for folders
if (files.stat(path)?.kind === "folder") {
  path = path.replace(/\/?$/, "/index.html");
}

if (!files.serve(path)) {
  resp.status = 404;
  resp.body = "Not found";
}
```

Invalid paths (such as `/../secret`) throw, so the client gets a 500 rather than a file outside `public_html`. To send a 404 instead, wrap the handler in `try`/`catch`.

### List uploads from another handler

One handler saves uploads (as in the PDF example), and a `GET` handler with the path `/uploads` lists them:

```javascript
resp.body = files
  .list("/uploads")
  .filter((entry) => entry.kind === "file")
  .map(({ name, size, content_type, updated_at }) => ({
    name,
    size,
    content_type,
    uploaded: new Date(updated_at).toISOString(),
    url: `/uploads/${encodeURIComponent(name)}`,
  }));
```

And a `GET` handler with the path `/uploads/:name` downloads one:

```javascript
if (!files.serve(`/uploads/${req.params.name}`)) {
  throw new NotFoundError("No such upload");
}
resp.headers.push(["Content-Disposition", "attachment"]);
```

### Count TCP messages in a file

The TCP handler has the same `files` global (without `serve`):

```javascript
files.writeText("/tcp/last-message.txt", data);
const log = files.readText("/tcp/log.txt") ?? "";
files.writeText("/tcp/log.txt", log + data);
send(`stored ${data.length} bytes\n`);
```

## Dashboard API

The dashboard uses these endpoints (signed in). Paths go in the `path` query parameter.

| Endpoint | Does |
| --- | --- |
| `GET /api/files?path=/folder&recursive=true` | Lists a folder. 404 if it doesn't exist. |
| `GET /api/files/stat?path=` | Metadata for a file or folder. |
| `GET /api/files/content?path=` | Downloads a file, always as an attachment with `X-Content-Type-Options: nosniff`. |
| `PUT /api/files/content?path=` | Creates or replaces a file with the raw request body. Its `Content-Type` header becomes the file's content type. |
| `POST /api/files/folders` | Creates a folder: `{ "path": "/a/b" }`. 409 if something is there. |
| `POST /api/files/move` | Moves or renames: `{ "from": "/a", "to": "/b" }`. |
| `PATCH /api/files` | Changes a file's content type: `{ "path": "/a.txt", "content_type": "text/plain" }`. |
| `DELETE /api/files?path=` | Deletes a file, or a folder and everything in it. |

Errors are JSON, `{ "error": "..." }`, with status 400 (invalid path or body), 404, 409 (already exists, or a file where a folder is needed) or 413 (over the size limit).
