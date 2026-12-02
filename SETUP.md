# CFE Exam Trainer: messa online

Questa guida serve una volta sola. I passi segnati con 👤 li fai tu, perché richiedono i tuoi account. Quelli segnati con 🤖 li faccio io (Claude) appena hai finito i tuoi.

## Come funziona
- **App** (cartella `app/`): pubblicata gratis su **GitHub Pages**.
- **Supabase** (cartella `supabase/`): login, database, storico di ogni utente e invio email.
- **Contenuti** (cartella `content/`): domande e spiegazioni. **Non** vanno su GitHub: si caricano nel database e solo gli utenti approvati li possono leggere.
- La cartella `materials/` (PDF ACFE) resta solo sul tuo PC.

Flusso di registrazione:
1. L'utente si registra con username, email e password.
2. Riceve una mail di verifica e clicca il link.
3. **Ti arriva una mail** con i pulsanti **Conferma utente** e **Rifiuta**.
4. L'utente riceve una mail con l'esito. Se non decidi entro **24 ore**, la richiesta viene rifiutata automaticamente e l'account eliminato.

Finché non è approvato, l'utente vede solo la pagina di login.

---

## 1. 👤 Email per l'invio (Gmail)
Le email (verifica, reset password, approvazione) partono da un indirizzo Gmail tramite una **App Password**.
1. Sul tuo account Google attiva la **Verifica in 2 passaggi**.
2. Vai su <https://myaccount.google.com/apppasswords> e crea una password per l'app "CFE". È un codice di 16 lettere: **non** è la tua password Google.
3. Tienila pronta per il passo 2 e non scriverla in chat.

> Nota: gli utenti vedranno come mittente questo indirizzo Gmail. Se in futuro vuoi un mittente tipo `noreply@tuodominio.com`, servono un dominio tuo e un servizio come Resend: il codice funziona uguale, cambiano solo le impostazioni SMTP.

## 2. 👤 Progetto Supabase
1. Vai su <https://supabase.com>, entra con **GitHub** e crea un progetto: nome `cfe`, regione **Central EU (Frankfurt)**, password del database a tua scelta (salvala).
2. **Authentication → Sign In / Providers → Email**: verifica che **Confirm email** sia attivo.
3. **Authentication → Emails → SMTP Settings** → abilita il custom SMTP:
   - Host `smtp.gmail.com`, Port `465`
   - Username: il tuo indirizzo Gmail
   - Password: la App Password del passo 1
   - Sender email: lo stesso Gmail; Sender name `CFE Exam Trainer`
4. Nel terminale, dalla cartella CFE:
   ```powershell
   npx supabase login
   ```
   Si apre il browser per autorizzare. Poi dimmi "fatto", insieme al **Reference ID** del progetto (lo trovi in Project Settings → General).

## 3. 🤖 Database e funzioni (lo faccio io)
- `supabase link` al tuo progetto, poi `supabase db push`: crea tabelle, regole di sicurezza e il controllo ogni 15 minuti delle richieste scadute.
- `supabase functions deploy login approval admin-notify`.
- Imposto i segreti delle funzioni: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `ADMIN_EMAIL`, `APP_URL`, `JOB_SECRET`. Per `SMTP_PASS` ti chiederò di lanciare tu il comando, così la password non passa dalla chat.
- Collego il database alle funzioni (`private.config`: `functions_url` e `job_secret`).
- Carico domande e spiegazioni con `node scripts/upload-content.mjs`.

## 4. 👤 Repository GitHub
1. Crea un repository su GitHub, per esempio `cfe`. Può essere **pubblico**: i contenuti protetti non ci finiscono.
2. **Settings → Pages → Source: GitHub Actions**.
3. **Settings → Secrets and variables → Actions**, aggiungi:
   - `VITE_SUPABASE_URL`: Project URL di Supabase (Project Settings → API)
   - `VITE_SUPABASE_ANON_KEY`: la chiave **anon / publishable**. È pubblica per natura: la protezione dei dati sta nelle regole del database.
4. Dimmi il nome del repository: 🤖 faccio il primo commit e il push. L'app sarà su `https://<tuo-utente>.github.io/cfe/`.

## 5. 👤 Ultimo collegamento
In Supabase, **Authentication → URL Configuration**:
- **Site URL**: `https://<tuo-utente>.github.io/cfe/`
- **Redirect URLs**: aggiungi lo stesso indirizzo

## Dopo
- **Nuove domande o spiegazioni**: le aggiungo in `content/` e lancio `node scripts/upload-content.mjs`. Non serve ripubblicare l'app.
- **Modifiche all'app**: commit e push su `main`, e GitHub la ripubblica da solo.
- **Pausa del piano Free**: l'azione `keepalive` fa una piccola richiesta al giorno, così il progetto non si mette mai in pausa.
