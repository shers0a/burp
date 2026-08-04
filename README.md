# 🍻 Burp

Aplicație de teambuilding: votați ce băuturi se cumpără și țineți scorul cine cât a băut,
în timp real, fiecare de pe telefonul lui.

- **ASP.NET Core 10** (Minimal API + SignalR + EF Core/SQLite)
- **React 19 + TypeScript + Vite**, servit din `wwwroot`-ul aceleiași aplicații
- un singur container de deployat

---

## Ce face

### 1. Ce cumpărăm — votul

Fiecare își face topul lui de băuturi. Din toate topurile iese un clasament final,
calculat în **două moduri, comutabile din UI**:

| mod | cum se calculează | când îl folosești |
|---|---|---|
| **După punctaj** (Borda) | locul 1 dintr-un top aduce *M* puncte, locul 2 aduce *M−1* ș.a.m.d., unde *M* = cel mai lung top depus | contează cât de mult vrea fiecare băutura, nu doar dacă o vrea |
| **După nr. de voturi** | se numără doar câți oameni au inclus băutura, indiferent de poziție | contează doar cât de generală e preferința |

Primele **N** (setabil, implicit 3) se marchează „se cumpără sigur”; restul rămâne
listă de rezervă în ordine. Dacă cele două moduri dau top N diferit, aplicația
vă atenționează explicit — comutați și decideți împreună.

*De ce M și nu lungimea propriului top:* dacă Andrei votează 6 băuturi și Maria 3,
la Borda clasic locul 1 al lui Andrei ar valora dublu cât al Mariei. Cu scala comună,
locul 1 al oricui valorează la fel. Când toți votează exact 3, iese 3/2/1.

### 2. Cine cât a băut — trackingul

Un tap pe o băutură = o porție. Pentru cazuri speciale („halba asta e de 400 ml”,
„am dat trei shoturi deodată”) există „Alt volum”.

Se ține scorul pe două criterii:

- **număr de băuturi**, defalcat pe categorii (bere / shot / tărie / vin / cocktail / cidru)
- **alcool pur efectiv**, din procentajul fiecărei băuturi:
  `ml × ABV% × 0.789` (densitatea etanolului), plus echivalentul în unități standard (1 u = 10 g)

Procentajul și volumul sunt **copiate în momentul înregistrării**. Dacă cineva corectează
mai târziu ABV-ul din catalog, consumațiile deja înregistrate rămân cu valorile corecte
de atunci.

### 3. Real-time

Orice scriere dă broadcast pe SignalR către toți cei din petrecere — vot, consumație,
băutură nouă. Dacă websocket-ul pică (net prost), aplicația trece automat pe polling la
10 secunde și revine pe push când semnalul se întoarce. Indicatorul din bara de sus arată
starea: `live` / `…` / `offline`.

---

## Rulare locală (dezvoltare)

Două procese, cu hot reload pe frontend:

```bash
# terminal 1 — backend
cd src/Burp.Api && PORT=5199 dotnet run --no-launch-profile

# terminal 2 — frontend (proxy către 5199, deci fără CORS)
cd src/burp-web && npm install && npm run dev
```

Deschizi http://localhost:5173.

Ca să rulezi totul dintr-un singur proces (cum e în producție):

```bash
cd src/burp-web && npm run build   # scrie în ../Burp.Api/wwwroot
cd ../Burp.Api && PORT=5199 dotnet run --no-launch-profile
```

---

## Hosting — patru variante

### A. Laptop pe wifi-ul locației — 0 lei, zero conturi

```bash
./run-local.sh
```

Îți afișează adresa pe care o dictezi celorlalți (`http://192.168.x.x:5000`).
Merge cât timp laptopul e pornit și sunteți pe aceeași rețea. Dacă nu se conectează
nimeni, e firewall-ul: `sudo firewall-cmd --add-port=5000/tcp`.

### B. Render.com — free, cel mai simplu deploy

1. Urci repo-ul pe GitHub.
2. Pe render.com: *New → Blueprint*, alegi repo-ul. `render.yaml` e deja aici.
3. Deploy. Primești un URL `https://burp-xxxx.onrender.com`.

**Limitări reale ale planului free**, ca să nu vă surprindă la fața locului:
- serviciul adoarme după ~15 min fără trafic, iar primul request după aceea durează **~50 s**
- planul free **nu permite discuri**, iar containerul e recreat la trezire →
  **baza SQLite se pierde**: petrecerea, voturile și consumațiile dispar

Adică e perfect pentru o seară în care aplicația se folosește continuu, dar nu peste noapte.
Pentru date care rămân: plan starter (7 $/lună) + secțiunea `disk` decomentată din `render.yaml`,
sau varianta C.

### C. Fly.io — ~0–3 $/lună, cu date persistente (recomandat dacă vreți să țină)

```bash
fly launch --no-deploy --copy-config --name burp-<ceva-al-vostru>
fly volumes create burp_data --region otp --size 1
fly deploy
```

Volumul face ca datele să supraviețuiască restarturilor și redeploy-urilor. VM-ul se
suspendă când nu-l folosește nimeni și pornește în ~1–2 s la primul request — mult mai
bine decât cold start-ul de pe Render. Cere card la înscriere.

### D. Orice altceva care rulează containere

```bash
docker build -t burp .
docker run -p 8080:8080 -v burp-data:/data burp
```

Singurele lucruri care contează: portul din `PORT` (sau 8080 implicit) și un volum
montat pe `/data`, unde stă `burp.db`.

---

## Structura

```
Burp.slnx
Dockerfile              multi-stage: node build → dotnet publish → runtime
render.yaml  fly.toml   configurații de deploy
run-local.sh            rulare pe wifi-ul local
src/Burp.Api/
  Program.cs            compunere, migrații la pornire, static files + SPA fallback
  Models/               entități EF Core + DTO-uri
  Data/                 DbContext + migrații
  Endpoints/            toate rutele REST
  Hubs/BurpHub.cs       SignalR, un grup per petrecere
  Services/
    RankingService.cs   ambele clasamente + leaderboard
    DrinkCatalog.cs     cele 16 băuturi cu care pornește o petrecere nouă
src/burp-web/
  src/api.ts            client REST + identitatea din localStorage
  src/useLiveParty.ts   sincronizare SignalR + fallback pe polling
  src/components/       Home, PartyView + cele 5 tab-uri
```

## Modelul de date

`Party` (cod de 5 caractere) → `Participant`, `Drink`
`BallotEntry` (participant × băutură × loc) = topurile
`DrinkLog` (participant × băutură × porții, cu ABV și ml copiate) = consumațiile

Nu există parole: intri cu un cod de petrecere și un nume. Reintrarea cu același nume
te duce pe același participant, deci mergi de pe alt telefon fără să pierzi nimic.
Oricine are codul poate vedea și modifica tot — e o aplicație pentru un grup de prieteni,
nu pentru date sensibile.

## Ce se adaugă ușor mai departe

Backend-ul e organizat pe rute + servicii, deci un feature nou înseamnă de obicei
o entitate, un endpoint și un tab:

- **jocuri de băut** (roata, „eu niciodată”) — entitate nouă + tab
- **cine cât datorează** — preț per băutură pe `Drink`, apoi însumare pe participant
- **grafice pe oră** — datele există deja în `DrinkLog.LoggedAt`
- **badge-uri** („primul shot”, „regele berii”) — se calculează din leaderboard
- **estimare alcoolemie** — formula Widmark peste `AlcoholGrams`, dar are nevoie de
  greutate și sex per participant, și rămâne o estimare, nu o măsurătoare

## Migrații

Schema se aplică automat la pornire (`db.Database.Migrate()`). După ce modifici o entitate:

```bash
dotnet ef migrations add NumeleModificarii --project src/Burp.Api --output-dir Data/Migrations
```
