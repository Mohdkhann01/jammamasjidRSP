# Sunni Jama Masjid · Ruaza Saifan Patti

Masjid aur Madrasa ka MERN accounting project do folders mein hai. Dono ke liye alag package.json, package-lock.json, tests aur setup guide hain.

| Folder | Ismein kya milega |
| --- | --- |
| [frontend](frontend/README.md) | React, Vite, 16 pages, Hindi aur English UI, forms, admin dashboard, rental screens aur CSS |
| [backend](backend/README.md) | Node.js, Express, MongoDB, login, permissions, ledger, rental calculations, PDF, WhatsApp aur Razorpay |

**Pichhle version se upgrade kar rahe hain?** Pehle purane project ka .env nayi directory mein backend/.env ke naam se rakhein. Purana MONGODB_URI aur DB_NAME use karein. Login, records aur receipt IDs usi database mein rahenge. Purane server ko band karke naya server start karein. Frontend aur backend ka yahi version saath use karein.

## Windows par shuru karein

1. Node.js 24 LTS aur npm install karein. Minimum Node.js 22.14 hai. Local MongoDB service start karein ya apna MongoDB Atlas connection ready rakhein.
2. Puri ZIP extract karke **Start-Windows.cmd** kholen. Pehli baar dependencies install karne ke liye internet chahiye.
3. Agar backend/.env nahi mili, launcher use bana kar rukega. Atlas ke liye backend/.env mein connection URI aur database name set karein. Local MongoDB ke liye default rakh sakte hain. Setup apna admin username aur 12 ya zyada characters ka password banane ko kahega. Existing admin dobara create nahi hota.
4. Server ka address kholen. Default [http://localhost:5000](http://localhost:5000) hai. Server ki window khuli rakhein.

## Development ke liye do PowerShell terminals

Dono terminals main project folder se kholen. Agar frontend aur backend ki alag ZIP li hain to dono ko ek hi folder mein extract karein. Folder ke andar frontend aur backend side by side hone chahiye.

### Terminal 1 · Backend

```powershell
Set-Location backend
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
notepad.exe .env
npm.cmd ci
npm.cmd run setup
npm.cmd run dev
```

### Terminal 2 · Frontend

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Ab [http://127.0.0.1:5173](http://127.0.0.1:5173) kholen. Vite /api requests ko Express par bhejta hai. Agar backend ka port badlein to backend/.env mein APP_URL aur PORT ke saath frontend/.env mein API_PROXY_TARGET bhi badlein. Credentials sirf backend/.env mein rakhein.

Agli baar development ke liye har terminal mein sirf `npm.cmd run dev` chalana hai. Dependencies change hone par us folder mein `npm.cmd ci` dobara chalayein.

## Combined build

Project root mein ye PowerShell commands chalayein. Inke pehle backend setup complete hona chahiye.

```powershell
npm.cmd --prefix frontend ci --include=dev
npm.cmd --prefix frontend run build
npm.cmd --prefix backend ci
npm.cmd --prefix backend start
```

Express automatically serves frontend/dist and /api on one address. If you use Docker, build with the project root as the context. Configure production secrets at runtime and run the backend setup once against your own database. Use an HTTPS origin for production.

## Tests

```powershell
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017"
npm.cmd --prefix backend test
Remove-Item Env:TEST_MONGODB_URI
```

Use a separate local MongoDB for integration tests. No user entries are seeded. The source ZIP excludes node_modules, generated builds, passwords and .env. Each build generates the frontend output locally. Online checkout requires credentials; WhatsApp sharing is manual and needs no API. See the [backend guide](backend/README.md) for details.

## Atlas DNS error (querySrv ECONNREFUSED)
Keep your existing backend/.env and database name to preserve records. From backend run `npm run db:check`. If SRV fails, verify your Atlas cluster hostname and try adding `MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8` to .env if permitted by your network. If still blocked, use the standard mongodb:// connection string supplied by Atlas, with TLS and all original options. Check Atlas Network Access and database user permissions. Do not disable TLS or expose credentials. Run `npm run setup` then `npm start` after the check succeeds.

## Manual receipt workflow
Admin → Receipts & vouchers → New entry → enter name, mobile, amount, purpose, payment mode and consent → Save & create receipt → PDF → Open WhatsApp → attach PDF and send. Existing MongoDB records remain unchanged.
