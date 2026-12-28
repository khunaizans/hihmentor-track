<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

# Architecture
- Use TanStack Start file routes with shared operational views; route loaders hydrate React Query for consistent initial data.
- Store mentoring operations in Lovable Cloud; a team's room, chosen mentors and status live on its participants row, and mentor state is derived from them (the old session tables and update_mentoring RPC are retired history, kept but unused). Each mentor's assigned teams and follow-up checkmarks are rows in mentor_assignments (one per mentor and slot), so one checkbox saves without rewriting the mentor.
- Operational tables are closed to the public key: pages read and write only through validated server functions (src/lib/state.functions.ts), which are public by the owner's decision (no code, no accounts); never add anon policies or grants back, so the tables cannot be edited around that validation. Keep account roles and organizer identity private, without a profile table.
- Deleting a mentor or team sets `deleted_at` and every read filters it out, because editing is public and a mistaken or hostile delete must be recoverable; never hard-delete them.
- Use ExcelJS for XLSX import/export and react-zoom-pan-pinch for the original floor plan, retaining normalized room coordinates.
- Room locations are catalogued in `room_locations` and stored on participants as `room_key`; keep floor + room_number for numeric compatibility and history, and use the distinct key for named rooms, because numbers repeat across floors and Open Hall has none; per-mentor progress with a team lives in team_mentors (started, done), independent of the team's status.

- Use src/lib/store.ts for optimistic writes and shared live synchronization on the existing React Query caches; keep pending edits layered and cancel stale reads so polling cannot overwrite them. Live updates come from a data-free database doorbell broadcast (topic `mentoring-state`), not table subscriptions, because browsers cannot read the tables.
