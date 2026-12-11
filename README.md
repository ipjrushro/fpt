# FairPlay Roleplay – Cloudflare Workers

Proiectul este adaptat pentru **Cloudflare Workers + Static Assets**. Paginile publice sunt servite din asset-uri, iar API-urile existente rulează în Worker. Supabase rămâne baza de date și serviciul de autentificare; integrarea Discord folosește Discord REST API.

## Ce s-a schimbat față de Render
- Eliminat serverul HTTP Node (`http.createServer`) și pornirea prin `npm start`.
- API-urile existente sunt rulate prin `worker.js` pe Cloudflare Workers.
- Fișierele publice HTML/CSS/JS și imaginile sunt în `public/` și sunt servite prin binding-ul `ASSETS`. Codul serverului și secretele nu sunt publicate ca asset-uri.
- Configurația se citește din Worker environment bindings.
- Sincronizarea evenimentelor Discord are și un Cron Trigger la fiecare 6 ore.
- Eliminat workflow-ul GitHub Pages, ca să nu existe un deploy separat/în paralel.
- `discord.js` nu mai este necesar pentru serverul web; sincronizarea actuală a evenimentelor folosește Discord REST.

## 1. Deploy prin GitHub în Cloudflare
1. Pune conținutul acestei arhive în repository-ul GitHub (înlocuiește fișierele vechi).
2. Intră în Cloudflare Dashboard → **Workers & Pages** → **Create** → **Worker**.
3. Alege conectarea la GitHub și selectează repository-ul FairPlay.
4. Verifică să fie detectat `wrangler.toml` din rădăcina proiectului.
5. Setează comanda de deploy `npx wrangler deploy` dacă interfața o cere.
6. După deploy, Worker-ul va servi atât paginile, cât și rutele `/api/...`.

Alternativ, din terminal, în folderul proiectului:
```bash
npm install
npx wrangler login
npx wrangler deploy
```

## 2. Variabile și secrete

În Cloudflare → Worker → **Settings → Variables and Secrets** configurează:

### Variables (text)
- `SUPABASE_URL` – URL-ul proiectului Supabase.
- `SUPABASE_ANON_KEY` – cheia anon/publishable Supabase.
- `DISCORD_GUILD_ID` – ID-ul serverului Discord FairPlay.

### Secrets (sensibile)
Adaugă separat, ca **Secret**, nu ca text public:
- `SUPABASE_SERVICE_ROLE_KEY`
- `DISCORD_BOT_TOKEN`
- `FAIRPLAY_BOOTSTRAP_DISCORD_IDS` – opțional, ID-uri separate prin virgulă, doar pentru recuperare de urgență.

Nu pune valorile reale în GitHub și nu publica niciodată `SUPABASE_SERVICE_ROLE_KEY` sau `DISCORD_BOT_TOKEN`.

Poți seta secretele și din terminal:
```bash
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler secret put DISCORD_BOT_TOKEN
npx wrangler secret put FAIRPLAY_BOOTSTRAP_DISCORD_IDS
```
Pentru variabilele text folosește dashboard-ul Cloudflare sau secțiunea `[vars]` din `wrangler.toml` (nu introduce secrete acolo).

## 3. Supabase și Discord
- Păstrează proiectul Supabase existent și tabelele deja folosite de site.
- În Supabase Auth → URL Configuration adaugă URL-ul Worker-ului la Site URL / Redirect URLs.
- În Discord Developer Portal, păstrează OAuth2 callback URL-ul Supabase (nu URL-ul Cloudflare).
- Botul trebuie să fie în server și să aibă acces la canalele pe care site-ul le sincronizează.
- Activează **Server Members Intent** dacă este necesar pentru operațiunile de membri/roluri.
- Pentru citirea conținutului mesajelor, activează **Message Content Intent** dacă setările botului/API o cer.

## 4. Cron pentru evenimente
`wrangler.toml` configurează sincronizarea evenimentelor la fiecare 6 ore (`0 */6 * * *`). Cloudflare va apela handlerul `scheduled` din `worker.js`. Poți modifica intervalul în `[triggers]` din `wrangler.toml`.

## 5. Verificări după deploy
1. Deschide domeniul Worker-ului și verifică pagina principală.
2. Deschide `/config.js` și verifică dacă URL-ul Supabase și cheia publică sunt încărcate (cheia anon este publică).
3. Testează autentificarea Discord, `/admin.html`, `/evenimente`, `/magazin` și `/media`.
4. Verifică Cloudflare → Worker → Logs pentru erori API.

## Important despre arhiva primită
Arhiva inițială nu conținea directorul `supabase/` sau fișierele SQL menționate în vechiul README. Nu am inventat și nu am generat migrații SQL. Dacă proiectul Supabase existent are deja tabelele necesare, păstrează-le. Dacă nu, trebuie recuperate fișierele SQL originale înainte de a configura o bază nouă.

## Securitate
- `SUPABASE_SERVICE_ROLE_KEY` și `DISCORD_BOT_TOKEN` trebuie să rămână Worker Secrets.
- `SUPABASE_ANON_KEY` este cheia publică folosită de browser.
- Verificările administrative rămân pe server/Worker; nu muta cheile private în fișierele JavaScript din browser.


## Activități Staff (concediu și învoire)

1. Rulează `SUPABASE_STAFF_ACTIVITIES.sql` o singură dată în Supabase SQL Editor.
2. În Discord, botul trebuie să aibă `Manage Roles`, să fie deasupra rolurilor temporare în ierarhia rolurilor și să poată trimite DM-uri membrilor.
3. Roluri temporare folosite de sistem:
   - Concediu: `1576710284679315737`
   - Învoire: `1576761983456256213`
4. Cron-ul `* * * * *` verifică în fiecare minut activarea și expirarea rolurilor. Învoirea expiră la 24 de ore de la aprobare; concediul expiră la data de sfârșit aprobată.
5. Conducerea (Coordonator Staff și gradele superioare) poate accepta sau respinge cererile. Botul trimite DM pentru decizie și la expirarea rolului. Dacă utilizatorul are DM-urile închise, decizia rămâne salvată, dar DM-ul poate eșua.
