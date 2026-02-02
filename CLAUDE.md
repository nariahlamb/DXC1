# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- **Install Dependencies**: `npm install`
- **Start Development Server**: `npm run dev`
- **Build for Production**: `npm run build`
- **Preview Production Build**: `npm run preview`
- **Type Check**: `npx tsc --noEmit`

## Architecture

This project is a React-based interactive text adventure game set in the "DanMachi" (Is It Wrong to Try to Pick Up Girls in a Dungeon?) universe. It features a "DanMachi: Familia Myth" visual style.

### Core Concepts
- **Narrative/Command Separation**: The game strictly separates narrative text (`logs`) from game state updates (`tavern_commands`).
- **AI-Driven**: Uses Google Gemini (`@google/genai`) to generate narrative, world events, and handle player actions.
- **Modular Prompts**: Prompt engineering is central, with modules defined in `prompts/` and managed in `utils/ai.ts`.
- **Task Management**: Integrated with Task Master AI workflow (see `.taskmaster/`).

### Directory Structure
- **`components/`**: UI components.
  - `game/`: Main game interface components (Combat, Map, Inventory, etc.).
  - `game/modals/`: Modal dialogs for various game systems.
- **`hooks/`**: Custom React hooks.
  - `useGameLogic.ts`: Central state management for the entire game application.
- **`prompts/`**: TypeScript files containing prompt strings and schemas for the AI.
- **`types/`**: TypeScript type definitions (`GameState`, `LogEntry`, etc.).
- **`utils/`**: Utility functions.
  - `ai.ts`: AI service integration, prompt assembly, and response parsing.
  - `dataMapper.ts`: Data transformation helpers.
  - `map*.ts`: Map generation and rendering logic.

### Key Technologies
- **Frontend**: React, Vite, TypeScript
- **Styling**: Tailwind CSS (with custom "Hestia Blue" theme and glassmorphism effects)
- **AI**: Google GenAI SDK
- **Icons**: Lucide React

### Development Guidelines
- **UI Updates**: When modifying UI, adhere to the "Ref" project style (DanMachi: Familia Myth) as described in `project.vision.md`.
- **State Logic**: Core game logic resides in `hooks/useGameLogic.ts`. Avoid mixing UI rendering logic with complex state manipulations.
- **Prompts**: Modifications to game behavior often require changes in `prompts/` rather than just TypeScript code.
- **Environment**: Requires `GEMINI_API_KEY` in `.env.local` for AI features to work.
