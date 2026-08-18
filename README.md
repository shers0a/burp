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

Alcoolul pur se calculează din procentajul fiecărei băuturi: `ml × ABV% × 0.789`
(densitatea etanolului), plus echivalentul în unități standard (1 u = 10 g).

Procentajul și volumul sunt **copiate în momentul înregistrării**. Dacă cineva corectează
mai târziu ABV-ul din catalog, consumațiile deja înregistrate rămân cu valorile corecte
de atunci.

### 3. Șase categorii, care nu scot același om primul

| categorie | ce măsoară | pondere |
|---|---|---|
| **Alcool** | alcool pur băut în seara asta; nu scade niciodată | 1.0 |
| **Acum** | alcool aflat în sânge în momentul ăsta | 0.9 |
| **Expunere** | alcoolemia integrată pe timp (g·h) — „cât de beat, cât timp” | 0.8 |
| **Rezistență** | cât a băut raportat la cât l-a lovit | 0.6 |
| **Pahare** | numărul de porții, indiferent de tărie | 0.5 |
| **Diversitate** | câte băuturi diferite a încercat | 0.4 |

Peste ele stă **Scorul**, clasamentul general al serii.

**„Acum”** vine dintr-un model cu două compartimente, cel uzual din farmacocinetica
etanolului: stomacul trece alcoolul în sânge cu absorbție de ordinul I (timp de
înjumătățire ~15 min), iar ficatul îl scoate cu debit **constant**, ~7 g/h — reglabil
pe petrecere. Fiind de ordin zero, eliminarea nu se poate calcula pe fiecare consumație
separat și aduna la final; ficatul e unul singur și îl împart între ele. De aceea se
simulează tot intervalul minut cu minut (`Services/AlcoholModel.cs`).

Rata e aceeași pentru toată lumea, deliberat: diferențele din clasament trebuie să vină
din cât au băut, nu din cât cântăresc.

**Rezistența** e `total băut ÷ cât l-a lovit`, unde numitorul e maximul dintre vârf și cât
are chiar acum în corp (sânge + stomac). Numitorul include ce e încă în stomac tocmai ca să
nu poți urca instant dând trei shoturi: alcoolul e băut, dar vârful nu s-a format încă — nu
ești rezistent la ce nu te-a lovit. La punctaj se ia doar **partea de deasupra lui 1**:
raportul pornește mereu de la 1, așa că normalizat i-ar ieși tuturor 0.9–1.0 și categoria
n-ar mai despărți pe nimeni de nimeni.

**Scorul** normalizează fiecare categorie la liderul ei din seara respectivă (liderul ia 1),
apoi face media **geometrică ponderată**:

```
scor = 100 · Π index(c) ^ (pondere(c) / Σ ponderi)
```

Geometrică, nu aritmetică, pentru că întrebarea e „cine e campionul”, nu „cine are suma cea
mai mare”: nu poți compensa o categorie slabă dominând alta, deci ca să conduci trebuie să
stai bine peste tot. 100 de puncte se iau doar conducând la **toate** categoriile.
Ponderile spun cât de impresionantă e fiecare — se reglează într-un singur loc,
`ScoreModel.Weights`.

Indicii trec întâi printr-un prag de 0.1, altfel produsul s-ar prăbuși la zero când o
categorie e goală — la finalul serii, când s-au trezit toți, ar avea toată lumea 0 puncte și
clasamentul ar rămâne fără ordine. Cu prag, categoria „acum” devine egală pentru toți și
scorul degenerează frumos în clasamentul după cantitate.

Rămâne o estimare de petrecere, nu o măsurătoare: mâncarea, obișnuința și genetica mută
rezultatul serios.

### 4. Seri și clasamentul final

Clasamentele se dau **pe seară**, nu pe tot teambuilding-ul. Altfel „cine e cel mai făcut”
n-ar avea niciodată câștigător: dimineața se trezesc toți și cifra ajunge la zero.

Prima seară pornește singură la prima consumație — nimeni nu trebuie să-și amintească să
apese ceva înainte să bea. La final se apasă **Închide seara**: rezultatul rămâne înghețat
la ora aia și nu se mai schimbă, oricât ar trece. Serile se pot redenumi („Vineri”,
„Cabana”), iar clasamentul se poate comuta între seri sau pe tot.

Tab-ul **Final** adună serile: fiecare seară dă 0–100 de puncte (100 pentru câștigătorul
ei), iar punctele se însumează. Se adună seri, nu se recalculează totul la un loc, tocmai
pentru că metricile de moment au sens doar înăuntrul unei seri. Cine lipsește o seară nu ia
puncte din ea, dar nici nu pierde din celelalte — deci constanța bate o singură seară mare.
Tot acolo stau campionii pe categorii ai fiecărei seri și recordurile teambuilding-ului.

### 5. Băuturi din magazine

În tab-ul Setări e un selector cu sortimentul obișnuit de la Lidl, Kaufland, Carrefour,
Metro și Mega Image, cu procentaje gata completate — mărci naționale plus mărcile proprii
ale fiecărui lanț. Un tap și băutura intră în catalog.

**Nu e stoc live.** Nu există un API public de stocuri la lanțurile astea, deci lista e
sortimentul uzual, nu ce e pe raft diseară. Procentajele sunt cele obișnuite ale produsului
și mai diferă între loturi și variante; dacă vă interesează cifra exactă, luați-o de pe
sticlă și corectați-o din catalog — consumațiile deja înregistrate rămân cu valorile vechi.

### 6. Profiluri publice

Apeși pe cineva — din clasament, din feed-ul live sau din lista de participanți — și îi
vezi profilul: curba alcoolemiei pe toată seara, cât are în sânge, cât mai are pe drum în
stomac, vârful și când a fost, în cât timp se trezește, ritmul pe oră, expunerea totală
(g·h), ce bea de obicei, istoricul și ce a votat.

Sunt publice toate, ca tot restul aplicației: cine are codul petrecerii le vede pe toate.

### 7. Cum arată

Interfața e construită după `inspo.png`: fundal deschis cu degrade fin, carduri cu colțuri
mari și umbre moi, cifre mari ca titluri și câte o tentă pastel pentru fiecare secțiune.

Culoarea nu e decor: **fiecare categorie are culoarea ei**, iar când comuți clasamentul se
recolorează tot ecranul — chip-ul, cardul, podiumul, barele. Cele șapte culori sunt validate
pentru contrast și daltonism, separat pe temă deschisă și întunecată, iar culorile alăturate
în bara de chips-uri trebuie să se distingă între ele. De asta „Diversitate” stă înaintea
„Rezistenței”: verde lângă verde-albăstrui pica testul. Dacă rearanjezi categoriile din
`metrics.ts`, revalidează paleta din `index.css`. Identitatea nu stă niciodată doar în
culoare — fiecare chip are și emoji, și text.

Există și **temă întunecată**, comutabilă din bara de sus (☀️ / 🌙 / 🌗 = ca telefonul), cu
pași proprii, nu o inversare automată. Nu e un moft: aplicația se folosește seara, iar un
ecran alb la 2 noaptea în mână doare. Alegerea se ține minte și se aplică înainte de primul
paint, ca să nu clipească alb la fiecare deschidere.

### 8. Real-time

Orice scriere dă broadcast pe SignalR către toți cei din petrecere — vot, consumație,
băutură nouă. Dacă websocket-ul pică (net prost), aplicația trece automat pe polling la
10 secunde și revine pe push când semnalul se întoarce. Indicatorul din bara de sus arată
starea: `live` / `…` / `offline`.

Alcoolul din sânge scade însă de la sine, fără ca nimeni să apese nimic — pentru
clasamentul „acum” nu există eveniment de așteptat, deci se reîmprospătează pe ceas,
la un minut.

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
    AlcoholModel.cs     absorbție + metabolizare, simulate minut cu minut
    ScoreModel.cs       cele șase categorii, ponderile și formula scorului
    RankingService.cs   clasamentele, profilurile și retrospectiva
    DrinkCatalog.cs     cele 16 băuturi cu care pornește o petrecere nouă
src/burp-web/
  src/api.ts            client REST + identitatea din localStorage
  src/useLiveParty.ts   sincronizare SignalR + fallback pe polling
  src/metrics.ts        cum se afișează și se explică fiecare categorie
  src/storeCatalog.ts   produsele din lanțurile mari (nu e stoc live)
  src/theme.ts          deschis / întunecat / ca telefonul
  src/index.css         sistemul de design: culori, carduri, chips, grafice
  src/components/       Home, PartyView, cele 6 tab-uri, profilul și graficul
```

## Modelul de date

`Party` (cod de 5 caractere) → `Participant`, `Drink`, `Session`
`BallotEntry` (participant × băutură × loc) = topurile
`DrinkLog` (participant × băutură × porții, cu ABV și ml copiate, într-o seară) = consumațiile
`Session` (o seară; `EndedAt = null` înseamnă în desfășurare) = împărțirea pe seri

Nu există parole: intri cu un cod de petrecere și un nume. Reintrarea cu același nume
te duce pe același participant, deci mergi de pe alt telefon fără să pierzi nimic.
Oricine are codul poate vedea și modifica tot, inclusiv profilul și votul oricui — e o
aplicație pentru un grup de prieteni, nu pentru date sensibile.

## Ce se adaugă ușor mai departe

Backend-ul e organizat pe rute + servicii, deci un feature nou înseamnă de obicei
o entitate, un endpoint și un tab:

- **jocuri de băut** (roata, „eu niciodată”) — entitate nouă + tab
- **cine cât datorează** — preț per băutură pe `Drink`, apoi însumare pe participant
- **badge-uri** („primul shot”, „regele berii”) — se calculează din leaderboard
- **o categorie nouă** — se adaugă în `ScoreModel` (cheie + pondere + valoare) și în
  `metrics.ts` (etichetă + explicație); intră singură în scor, în retrospectivă și în
  campionii serii, fără să atingi altceva
- **alcoolemie în ‰** — `AlcoholGrams / (greutate × r)`, formula Widmark; ar avea nevoie
  de greutate și sex per participant, care acum lipsesc intenționat din model

## Migrații

Schema se aplică automat la pornire (`db.Database.Migrate()`). După ce modifici o entitate:

```bash
dotnet ef migrations add NumeleModificarii --project src/Burp.Api --output-dir Data/Migrations
```
