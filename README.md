# Hackathon Website

```
.
├── frontend/   # React + Vite + TypeScript + Tailwind v4 + Motion (the landing page)
├── backend/    # reserved for a future API (empty for now)
└── docs/       # SETUP_GUIDE.md: conventions, theme tokens, Git rules, deployment, checklist
```

## Run the frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build (run before every PR)
npm run lint
```

Details, ownership, and team rules: [`frontend/README.md`](frontend/README.md) and [`docs/SETUP_GUIDE.md`](docs/SETUP_GUIDE.md).

## Deploy

Vercel: import the repo and set **Root Directory** to `frontend` (Vite preset). `frontend/vercel.json` handles the `/register` refresh fallback.
