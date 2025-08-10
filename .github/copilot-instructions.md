# copilot-instructions.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
# Development server
npm run dev

# Build for production
npm run build

# Run tests
npm run test

# Type checking
npm run check

# Linting and formatting
npm run lint
npm run format

# Database operations
npx prisma migrate dev    # Apply migrations in development
npx prisma generate       # Generate Prisma client
npx prisma studio         # Open database browser
```

## Architecture Overview

Ninetn is an LLM-powered memo application built with SvelteKit and TypeScript. The architecture consists of:

**Frontend Stack:**

- SvelteKit (Svelte 5) with TypeScript
- Tailwind CSS for styling
- Three-column responsive layout (Navigation → Main → Context sidebars)

**Backend & Data:**

- SQLite database with Prisma ORM
- Node.js backend (designed for Electron main process)
- Repository pattern for data access (`src/lib/services/db/repository/`)

**Key Components:**

- **Layout System:** Three-column responsive design with collapsible sidebars
- **Channel Management:** Hierarchical organization using folders and channels
- **Memo System:** Markdown-based content with attachment support
- **LLM Integration:** Multi-provider LLM client with streaming support
- **Search:** Full-text search across memos and attachments

## Database Schema

The application uses a comprehensive schema with these core entities:

- **User:** User profiles with name and settings JSON
- **Folder:** Hierarchical folder structure with self-referencing parent/child relationships
- **Channel:** Content channels organized within folders, with archive/pin/secret flags
- **Memo:** Primary content entities with type classification, metadata, and ReMemo support
- **Attachment:** File/web content with type, source, metadata and processing status
- **MemoAttachment:** Many-to-many relationship linking memos to attachments
- **DraftMemo:** Pending memos awaiting approval, similar structure to Memo
- **PromptTemplate/PromptSnippet:** Reusable prompt components with categories
- **LLM:** Model configurations with provider settings and token limits
- **AssistantExecution:** Execution history tracking tokens, timing, and results
- **Tag:** Tagging system with color support
- **MemoTag:** Many-to-many relationship for memo tagging
- **Bookmark:** Simple bookmarking system for memos

Key relationships:

- Folders (hierarchical) → Channels → Memos ←→ Attachments (many-to-many)
- Memos → DraftMemos (original reference for ReMemo)
- Memos ↔ Memos (ReMemo self-referencing with originalId)
- LLM → AssistantExecutions (execution history tracking)
- Memos ↔ Tags (many-to-many tagging)
- Memos → Bookmarks (simple favorites)

## Svelte 5 Usage

This project uses Svelte 5 with the new runes API:

- Use `$state()` for reactive variables instead of `let`
- Use `$derived()` for computed values instead of `$:`
- Use `$effect()` for side effects instead of reactive statements
- Use `$props()` for component props instead of `export let`
- Use `onclick` instead of `on:click` for event handlers

## File Organization

```
src/lib/
├── components/           # Svelte components by feature
│   ├── layout/          # Layout components (sidebars, main content)
│   ├── memo/            # Memo-related components
│   ├── channel/         # Channel management
│   └── assistant/       # LLM assistant features
├── services/            # Business logic and data access
│   ├── db/              # Database repositories and transactions
│   └── assistant/       # LLM clients and tools
├── stores/              # Svelte stores (reactive state)
└── types/               # TypeScript type definitions
```

## Development Guidelines

- Follow the repository pattern for database operations
- Use TypeScript strictly - all new code should be properly typed
- Maintain the three-column layout responsive design
- Follow Svelte 5 conventions (runes, modern event handling)
- Keep LLM integration modular with client factory pattern
- Use single quotes for strings consistently
- Implement proper error handling in async operations

## LLM System

The assistant system supports multiple LLM providers through a factory pattern:

- Client abstraction in `services/assistant/llm/`
- Streaming support for real-time responses
- Token usage tracking and execution history
- MCP (Model Context Protocol) integration for tool usage

## Workflow

After completing development work, run the following quality check commands:

```bash
npm run check
npm run lint
npm run format
```

Ensure all commands complete successfully with no errors or warnings before proceeding.
