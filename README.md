# Ninetn

Ninetn (pronounced "Nineteen") is an LLM-powered memo application built with SvelteKit and TypeScript. It provides a comprehensive platform for organizing thoughts, managing knowledge, and interacting with AI assistants.

## Features

- **Memo Management**: Create, edit, and organize memos with Markdown support
- **Channel & Folder Organization**: Hierarchical structure for content organization
- **LLM Integration**: Multi-provider AI assistant support (OpenAI, Anthropic, Google GenAI)
- **Search & Discovery**: Full-text search across all memos
- **Attachment Support**: Web content, PDFs, and file attachments

## Development

### Prerequisites

- Node.js
- npm

### Setup

```bash
# Clone the repository
git clone https://github.com/your-username/ninetn.git
cd ninetn

# Install dependencies
npm install

# Set up the database
npx prisma migrate dev
npx prisma generate

# Start development server
npm run dev
```

### Available Commands

```bash
# Development
npm run dev                # Start development server
npm run build              # Build for production
npm run preview            # Preview production build

# Database
npx prisma migrate dev     # Apply database migrations
npx prisma generate        # Generate Prisma client
npx prisma studio          # Open database browser

# Code Quality
npm run check              # TypeScript type checking
npm run lint               # ESLint
npm run format             # Prettier formatting
npm run test               # Run tests

# Electron
npm run electron           # Run as Electron app
npm run electron:build     # Build Electron app
```

## Technology Stack

- **Frontend**: SvelteKit (Svelte 5), TypeScript, Tailwind CSS
- **Backend**: Node.js, SQLite, Prisma ORM
- **Desktop**: Electron
- **AI Integration**: LangChain.js

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
