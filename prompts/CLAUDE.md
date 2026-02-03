[Root](../../CLAUDE.md) > **prompts**

# Prompts Module

## Responsibility
This directory contains the **Brain** of the DXC system. It defines the persona, rules, world knowledge, and output format for the AI Game Master. These files are concatenated to form the system prompt sent to Gemini.

## Key Files
- `index.ts`: Aggregator that exports all prompt modules.
- `system.ts`: Core system instructions, defining the JSON protocol (`logs` vs `tavern_commands`) and the "Dungeon Master" persona.
- `logic.ts` / `logic_multi.ts`: Rules for skill checks, combat calculations, and state transitions.
- `world.ts`: DanMachi universe lore (Orario, Dungeon levels, Gods).
- `familia.ts`: Rules for Familia management, ranking up, and recruitment.
- `schema.ts`: JSON schema definitions used to validate AI outputs.

## Usage
Imports are typically managed via `utils/ai.ts` which assembles the full context window.

```typescript
import { systemPrompt, worldPrompt } from './prompts';
// Assembled in ai.ts
const fullPrompt = `${systemPrompt}\n${worldPrompt}...`;
```

## Modification Guide
- **Adding Lore**: Edit `world.ts` or `glossary.ts`.
- **Changing Rules**: Edit `logic.ts` or `difficulty.ts`.
- **New Commands**: If adding a new game mechanic (e.g., Fishing), define the JSON command structure in `commands.ts` or `system.ts`.
