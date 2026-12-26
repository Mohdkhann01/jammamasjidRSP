# Sunni Jama Masjid · React frontend

Install Node.js 24 LTS. With this folder open in PowerShell, run the following commands.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open [the development site](http://127.0.0.1:5173). Start the backend in another terminal. Vite forwards /api requests to http://127.0.0.1:5000. To change the API host for development, copy .env.example to .env and set API_PROXY_TARGET. All payment, WhatsApp and MongoDB secrets belong on the backend.

- `html/` contains the 16 page entry points that keep existing URLs and receipt links working.
- `src/main.jsx` starts React. `src/App.jsx` selects the page and requests data.
- `src/pages/` contains the public pages and login. `src/pages/admin/` holds Dashboard, Ledger, Rentals and Settings.
- `src/components/` holds forms, receipts, registers, financial cards, report downloads and navigation.
- `src/api/client.js` handles API calls. `src/hooks/` handles loading and errors.
- `src/styles/`, `src/utils/` and `public/` contain CSS, display helpers, fonts, licences and images.

Run `npm.cmd test` to test the components. Run `npm.cmd run build` to generate dist. For a combined deployment place the frontend and backend folders side by side. The Express server will serve frontend/dist. For separate hosting, proxy /api to the backend on the same public origin so that login cookies and payment URLs keep working.
