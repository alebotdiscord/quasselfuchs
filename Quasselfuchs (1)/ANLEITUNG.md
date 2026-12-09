# Quasselfuchs – So bringst du die App aufs iPhone

Du brauchst: einen kostenlosen **Supabase**-Account (für die Konten) und einen kostenlosen **Netlify**-Account (für die Website). Insgesamt dauert das etwa 15 Minuten.

---

## 1. Supabase einrichten (Konten & Fortschritt in der Cloud)

1. Geh auf **supabase.com** → *Start your project* → mit GitHub oder E-Mail anmelden.
2. **New project** anlegen: Name z. B. `quasselfuchs`, Passwort ausdenken (das brauchst du für die App nicht), Region **Frankfurt (eu-central-1)**.
3. Links auf **SQL Editor** → *New query* → den kompletten Inhalt von `supabase-setup.sql` einfügen → **Run**. Wenn „Success“ erscheint, hat es geklappt.
4. **E-Mail-Bestätigung (optional, empfohlen zum Start):** Links unter **Authentication** findest du bei den E-Mail-Einstellungen den Schalter **„Confirm email“**.
   - **Aus:** Man kann sich sofort nach dem Registrieren anmelden.
   - **An:** Nach dem Registrieren kommt erst eine E-Mail mit Bestätigungslink.
5. Deine Schlüssel holen: **Project Settings → API** (bzw. *API Keys*). Kopiere
   - die **Project URL** (sieht aus wie `https://abcdefgh.supabase.co`)
   - den **anon public key** (oder den neuen **publishable key**, beginnt mit `sb_publishable_…`)
6. Öffne `js/config.js` und trag beides ein:
   ```js
   const CONFIG = {
     SUPABASE_URL: 'https://abcdefgh.supabase.co',
     SUPABASE_ANON_KEY: 'dein-anon-oder-publishable-key',
   };
   ```
   Keine Sorge: Dieser Key darf öffentlich sein. Die Regeln aus dem SQL sorgen dafür, dass jeder nur seine eigenen Daten sehen kann. Den **service_role**- oder **secret**-Key trägst du dagegen **niemals** hier ein.

> Ohne Schritt 6 läuft die App im **lokalen Modus**: Konten mit Passwort funktionieren dann auch, aber nur auf dem jeweiligen Gerät.

## 2. Online stellen mit Netlify

1. Geh auf **app.netlify.com/drop** (vorher kostenlos registrieren).
2. Zieh den **ganzen Ordner `quasselfuchs`** (in dem `index.html` liegt) in das Feld.
3. Nach ein paar Sekunden bekommst du eine Adresse wie `https://zufallsname-123.netlify.app`.
4. Den Namen kannst du unter **Site configuration → Change site name** ändern, z. B. `quasselfuchs-alex.netlify.app`.
5. Zurück in Supabase: Trag unter **Authentication → URL Configuration** bei **Site URL** deine Netlify-Adresse ein (damit die Links in den E-Mails richtig funktionieren).

## 3. Aufs iPhone holen

1. Öffne deine Netlify-Adresse in **Safari**.
2. Tippe unten auf **Teilen** (Quadrat mit Pfeil nach oben).
3. Wähle **„Zum Home-Bildschirm“** → **Hinzufügen**.
4. Fertig! Quasselfuchs startet jetzt wie eine richtige App im Vollbild.

## Tipps

- **Bessere Aussprache:** Die App nutzt die Stimmen deines iPhones. Unter *Einstellungen → Bedienungshilfen → Gesprochene Inhalte → Stimmen* kannst du für Spanisch und Niederländisch eine „Erweitert“- oder „Premium“-Stimme herunterladen. Das klingt deutlich natürlicher.
- **Sprechübungen:** Beim ersten Mal fragt das iPhone nach dem Mikrofon und der Spracherkennung, bitte erlauben. In der installierten Home-Bildschirm-App ist die Spracherkennung von Apple manchmal unzuverlässig. Dann tippe auf „Ich kann gerade nicht sprechen“ (das kostet kein Herz) oder schalte die Sprechübungen im Profil aus.
- **Updates:** Wenn du etwas änderst, lade den Ordner bei Netlify einfach neu hoch (*Deploys* → Ordner reinziehen). Erhöhe dabei in `sw.js` die Zeile `const VERSION = 'qf-v1'` auf `'qf-v2'` usw., damit alle Geräte die neue Version laden.
- **Eigene Domain:** Kannst du später unter Netlify → *Domain management* verbinden. Das ist optional.

## Was steckt drin?

| Datei | Inhalt |
|---|---|
| `index.html`, `style.css` | Grundgerüst und Design |
| `js/content.js` | Alle 24 Stages pro Sprache (Wörter + Sätze) und die Charaktere – hier kannst du neue Stages ergänzen |
| `js/app.js` | Die ganze App-Logik (Lektionen, Streak, Truhen, Shop, Konten) |
| `js/art.js` | Fips, die Charaktere, Avatare und Truhen als Grafiken |
| `js/config.js` | Deine Supabase-Daten |
| `sw.js`, `manifest.webmanifest`, `icons/` | Damit es sich wie eine App installieren lässt und offline läuft |
| `supabase-setup.sql` | Datenbank-Tabelle für die Konten |
