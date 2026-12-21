# DropLab (Project Name)

The all-in-one AI-assisted design and entrepreneurship platform for kids.

## Project Vision
DropLab empowers the next generation of creators by providing AI-powered tools to design brands, stories, and characters, and turn them into real-world products for sale on global marketplaces.

### Key Features
- **AI Design Studio:** Create logos, brand identities, and character art with AI assistance.
- **Product Creator:** Customize print-on-demand merchandise (t-shirts, mugs, books, etc.).
- **Parental Guardrails:** A dual-dashboard system where parents manage financial accounts, approvals, and safety, while kids focus on creativity and listing.
- **Marketplace Integration:** Seamlessly list products on Etsy and other platforms.
- **Educational Component:** Kids learn about market research, pricing, and business management in a safe, guided environment.

## Tech Stack (Proposed)
- **Frontend:** Next.js (for high-performance, interactive design canvases).
- **Backend:** FastAPI (Python) - Ideal for AI/ML integrations and rapid API development.
- **Database:** PostgreSQL with Prisma/SQLAlchemy.
- **AI Integration:** OpenAI (DALL-E/GPT-4), Stable Diffusion, or similar.
- **Integrations:** Printful/Printify API, Etsy API.

## Project Structure
```text
/
├── apps/
│   ├── droplab-creator/ # Next.js - The kid-focused design interface
│   └── droplab-parent/  # Next.js - The management dashboard
├── services/
│   ├── api/             # FastAPI - Core business logic and orchestration
│   └── ai-worker/       # Python - Specialized AI image/text generation
├── packages/
│   ├── db/              # Shared DB models and migrations
│   └── shared/          # Shared TypeScript/Python schemas
└── docs/                # Architecture and design specs
```
