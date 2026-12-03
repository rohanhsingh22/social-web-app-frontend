# HiRotoli frontend

- Start with `src/features/<feature>/` for UI behavior, `src/rtk/<feature>/` for API calls, or `src/router.tsx` for routes. Use the affected files and their callers to verify current behavior. Search or read the relevant section of `docs/engineering/` or `docs/frontend/` as needed.
- Keep route wrappers in `src/pages/`, server state in RTK Query, and shared response normalization in `src/lib/normalizers.ts`. Preserve auth gating, private-field handling, semantic theme tokens, and accessible loading, error, and empty states.
- For focused changes, use `npm.cmd test -- <test-file>` and/or `npm.cmd exec -- eslint <changed-files>` as appropriate. Use `npm.cmd run typecheck` for TypeScript changes that affect shared types or contracts. `npm.cmd run build` already runs the typecheck before Vite.
- Treat `agent.md` as a historical reference and confirm any details you use against current source. Keep diffs, logs, and verification output scoped to the task.
