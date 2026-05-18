# NYC DDC Risk Management System - Web UI

Production-quality Next.js 16 dashboard for AI-powered risk identification and management.

## Features

- **Dashboard**: Real-time KPIs, charts, and workflow status
- **SME Review Queue**: Review, approve, edit, or reject extracted risks
- **Golden Risk Library**: Searchable, filterable catalog of QC-approved risks
- **Risk Identification**: Match new projects against historical risk patterns
- **Dark Mode**: Polished light and dark themes
- **Mock API**: Fully functional without backend (default mode)

## Quick Start

### Development

```bash
# Install dependencies
npm install

# Run development server (uses mock data by default)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

```bash
# Build for production
npm run build

# Start production server
npm start
```

### Docker

```bash
# Build Docker image
docker build -t nyc-ddc-web .

# Run container
docker run -p 3000:3000 nyc-ddc-web
```

## Environment Variables

Create a `.env.local` file in the project root:

```env
# API Configuration
NEXT_PUBLIC_API_BASE=http://localhost:8000

# Mock Mode (default: enabled if not set)
# Set to "0" to use real backend API
NEXT_PUBLIC_USE_MOCKS=1
```

### Environment Variable Details

- **`NEXT_PUBLIC_API_BASE`**: Base URL for the backend API
  - Default: `http://localhost:8000`
  - Example: `https://api.ddc.nyc.gov`

- **`NEXT_PUBLIC_USE_MOCKS`**: Enable/disable mock data
  - `1` or unset: Use mock data (default)
  - `0`: Use real backend API
  - Mock mode allows the UI to run fully functional without a backend

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS v4
- **UI Components**: shadcn/ui
- **Data Fetching**: React Query (@tanstack/react-query)
- **Charts**: Recharts
- **Animation**: Framer Motion
- **Icons**: Lucide React
- **Theming**: next-themes
- **Notifications**: Sonner

## Project Structure

```
web/
├── app/
│   ├── layout.tsx          # Root layout with fonts, providers
│   ├── page.tsx            # Dashboard page
│   ├── providers.tsx       # Client-side providers (Query, Theme)
│   ├── sme-review/         # SME review queue page
│   ├── golden/             # Golden risk library page
│   └── identify/           # Risk identification page
├── components/
│   ├── layout/             # Nav, sidebar, breadcrumbs
│   ├── dashboard/          # Dashboard-specific components
│   ├── sme-review/         # Review queue components
│   ├── golden/             # Golden library table
│   ├── identify/           # Identify form
│   └── ui/                 # shadcn/ui primitives
├── lib/
│   ├── api.ts              # API client with real/mock toggle
│   ├── mock-api.ts         # Mock data implementation
│   └── utils.ts            # Utility functions
├── types/
│   └── index.ts            # TypeScript type definitions
└── Dockerfile              # Production Docker image
```

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint errors

## Color Palette

- **Primary (DDC Navy)**: `#0A2540`
- **Accent (NYC Orange)**: `#FF6B35`
- **Success**: `#10B981`
- **Warning**: `#F59E0B`
- **Danger**: `#EF4444`
- **Background**: `#FAFBFC` (light) / `#0F172A` (dark)

## Fonts

- **Body**: Inter (via next/font)
- **Monospace**: IBM Plex Mono (for IDs, code-like text)

## API Endpoints (Backend Contract)

When `NEXT_PUBLIC_USE_MOCKS=0`, the app expects these endpoints:

- `GET /api/v1/health` → `{status: "ok"}`
- `GET /api/v1/risks/v1?status=pending` → List of pending risks
- `POST /api/v1/risks/v1/{id}/action` → Approve/reject/edit risk
- `GET /api/v1/risks/golden` → Golden risk library
- `POST /api/v1/identify` → Identify risks from project description
- `GET /api/v1/workflows/recent` → Recent workflow runs
- `POST /api/v1/pipeline/trigger` → Trigger new pipeline
- `GET /api/v1/stats` → Dashboard statistics

See `types/index.ts` for full type definitions.

## License

NYC DDC Internal Use
