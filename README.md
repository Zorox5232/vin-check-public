# VIN Check

A Windows app that checks a used car before you contact the seller. It is made for the Lithuanian market (autoplius.lt, Regitra). Paste a VIN or an autoplius advert link and press **Check everything**.

It collects, in this order:
- the US factory decode
- the advert with its photos
- US owner complaints
- prices of similar cars
- the number plate, read from the photos
- stat.vin and bid.cars auctions
- open recalls
- the free autoDNA and Autoistorija previews
- pages that mention the VIN
- CAB, bidfax and Regitra

Claude then judges the car: likely faults with their costs, what the photos show, a verdict, an offer, a walk-away price, and what to check when you see the car. You can save a viewing pack as a PDF to take with you.

## Car search

VIN Check can also search autoplius for you, by hand or once a day, even when the app is closed:
- You pick the makes and models, years, price, gearbox and towns.
- Searches use no AI. The app reads each new advert itself and scores it on price against similar cars, mileage, inspection date, known weak engines, the seller's words and your budget. It can't judge photos, so the best verdict it gives is "check first".
- For a car you like, press **Check everything** (uses AI). You can also tick **Use AI in searches too**, so that AI looks at the photos of up to 5 new cars per search and deep-scans the best.
- Each car shows how its price compares with similar adverts, its price history and warning signs such as reused photos. It also shows the seller (private, or a dealer with their other adverts) and roughly what it costs to run for a year.
- You can watch an advert to see price changes and whether it was sold or relisted.
- If Notion is connected, a weekly market report shows price trends, how fast cars sell and the best deals still listed.

## What you need

- **Windows 10 or 11.**
- **An AI for the full verdicts, either of these** (car searches work without one; pick it on first launch, or later under **Settings**):
  - **[Claude Code](https://claude.com/claude-code)**, installed and signed in (best results). It uses your Claude Pro or Max plan, or a pay-as-you-go Anthropic Console account. To sign in, open a terminal, run `claude` once and follow the steps.
  - **Google Gemini, free.** Make a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey) with a Google account and paste it in Settings. VIN Check picks the newest free Flash model. On the free plan:
    - No deep check: it searches the web, which the free plan can't, so it needs Claude (Pro or Max).
    - Answers take longer, from a few seconds to a few minutes, because Google queues free requests. When a model is busy or its daily quota runs out, VIN Check moves on to the next free Flash model.
    - Daily limits are small (a few dozen requests per model). When every model has run out, try again the next day.
    - Google may use what you send (advert text and photos) to improve its products.

  **Settings** and **Car search** show how many checks you have left: on Gemini, today's requests per free model (the count resets at midnight Pacific time); on Claude, a rough guide per 5-hour window until you first hit your limit, then your real numbers.

  Without either, car searches and scores still work, and the app still collects a car's data, but it gives no full verdict. The Notion updates that run through Claude's own Notion connection need Claude; with Gemini, use a Notion secret.
- **An autoplius.lt account (optional).** Log in once in the app's site viewer and VIN Check can read the VIN that an advert shows to logged-in users. Your login stays inside the app.
- **Notion (optional).** Matches, watched cars and each car's full results go to a "Cars (VIN Check)" database in a Notion page you pick, so you can read them on your phone. To connect it:
  1. Make an internal connection at notion.so/profile/integrations.
  2. Share your page with it.
  3. Paste the page link and the connection's secret in **Car search**. The secret is stored encrypted by Windows.

## Install

Download `VIN-Check-Setup-x.y.z.exe` from [Releases](../../releases) and run it. The installer isn't code-signed, so Windows SmartScreen may warn you: choose **More info → Run anyway**.

On first launch, VIN Check asks for:
- your budget, including repairs
- what the car is for
- how many km you drive a year
- the fuel price
- the towns to search

## How it behaves

- **Robot checks.** The VIN and the plate are typed into the sites' forms. Sites with a robot check (Regitra, bidfax, CAB) are left for you to answer. Nothing is bypassed.
- **Paid data.** It is only read from reports you bought, as a PDF or a page open in the app.
- **Claude's limits.** Claude Code runs with no file or command tools. Only the deep check may search the web, and it gets car facts, not the seller's text.
- **The offer** is plain arithmetic: see `money()` in `renderer/auto.js`.
- **The daily search** is off until you turn it on. When on, it runs at 03:30, or when you first log in that day if the PC was off. It reads up to 60 new adverts and uses no AI unless you tick **Use AI in searches too**.
- **Messages to sellers** are only written for you to copy. VIN Check never sends anything.

## Development

- `npm install`, then `npm start`.
- `npm test` checks the renderer scripts for name clashes. It then runs the offline self-test, but only if saved autoplius pages are in `tests/fixtures/` (`search.html`, `listing.html`, `tax.html`). Those pages aren't published here; save your own from the site to use it. The app also runs a live self-test before each daily search.
- `npm run dist` builds the installer into `dist/`.
- `python scripts/make-icon.py` redraws the icon (it needs Pillow).

## Licence

MIT, see [LICENSE](LICENSE). VIN Check isn't affiliated with autoplius.lt, Regitra, Notion or Anthropic. Use the sites it opens according to their own terms.
