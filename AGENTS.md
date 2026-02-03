# Repository Guidelines

## Project Structure & Module Organization
- `index.tsx` and `App.tsx` are the React entry points.
- UI lives in `components/` with feature areas like `components/game`, `components/combat`, `components/home`, `components/ui`, and `components/mobile`.
- Game logic helpers live in `hooks/`, `utils/`, and `adapters/`.
- Prompt rules and narrative modules are in `prompts/`.
- Shared types are in `types/` and `types.ts`.
- Spec workflow artifacts live in `openspec/` and `.spec-workflow/`.
- Build output is in `dist/` (do not edit by hand).
- `docs/` contains mockups and scripts; `tests/` is currently empty.

## Build, Test, and Development Commands
- `npm install` installs dependencies.
- `npm run dev` starts the Vite dev server.
- `npm run build` creates a production build in `dist/`.
- `npm run preview` serves the production build locally.
- There is no test script yet; add one if you introduce tests.

## Coding Style & Naming Conventions
- TypeScript + React functional components; keep UI files as `PascalCase.tsx`.
- Utilities use `camelCase.ts` (see `utils/` and `hooks/`).
- Match local formatting in the file you touch; indentation is typically 2 spaces.
- Tailwind classes are used directly in JSX; keep class lists readable and grouped.

## AI & Configuration
- AI endpoints are configured in-app: Settings -> AI Services (see `components/game/modals/settings`).
- Provide provider, base URL (can be a local port like `http://localhost:8000`), API key, and model ID.
- Defaults reference Gemini, but providers include `gemini`, `openai`, `deepseek`, and `custom` (see `types/ai.ts`).
- `.env.local` with `GEMINI_API_KEY` is defined in Vite config for legacy compatibility but is not required for normal UI-driven configuration. Do not commit secrets.

## Testing Guidelines
- No testing framework is configured and `tests/` is empty.
- If you add tests, prefer `tests/*.test.ts` or `tests/*.test.tsx` and add a `npm test` script.

## Commit & Pull Request Guidelines
- Git history shows short, descriptive messages in both Chinese and English; follow that style and keep messages brief.
- Suggested format: `Fix <area>: <summary>` or a short Chinese summary when appropriate.
- PRs should include a clear summary, testing notes, and screenshots for UI changes. Link related issues when available.
