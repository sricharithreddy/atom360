# Phone version: product plan and how it is built

The desktop app (the design board at `/`) is drawn for a 1440 px screen and cannot be used on a phone.
This document says who the phone version is for, what it does first, what it leaves out, and how it is put together.

## Who uses it on a phone, and for what

| Who | What they do on a phone | How good it has to be |
| --- | --- | --- |
| Telecaller (Anitha, Harsha) | Find the next lead, understand it in a few seconds, call, record the outcome, send a quote or payment link on WhatsApp, move to the next lead | Excellent. This is most of the phone time. |
| Telecaller | Find a customer who calls back (search), check history, reveal the number, look up what to say (playbook) | Good |
| Manager (Ravi) | Check today's numbers and the leaderboard, see who is behind, move a lead to another caller, mark someone on leave | Good |
| Telecaller, manager | Edit or add a quote, documents, coupons, lessons, the detailed stats tables | Acceptable: complete and clear, not optimised |
| Admin (Vikram) | Targets, rules, message journey, templates, sent log | Reachable and readable. These are desk jobs. |

The phone is a calling tool first and a dashboard second.

## What success looks like

- From Today, a caller logs a "no answer" and is on the next lead in 4 taps: lead, Call, No answer, Save.
- A connected call is logged in 5 taps: lead, Call, Connected, outcome, Save.
- A quote goes out on WhatsApp from an open lead in 3 taps, with a visible confirmation.
- Nothing scrolls sideways on a 360 px wide phone. No text is smaller than 12 px. Every button is at least 44 px tall.
- The phone's Back button closes exactly one thing (a sheet, then the lead) and never drops a live call.
- Every button either does something or says why it cannot.

## How the phone app is organised

- **Top bar on Today:** a search bar with the **filters** and **add a policy** buttons inside it on the right, the **alerts** bell, and the signed-in person's initial.
- **No bottom tabs.** The queue gets the whole screen. Stats, Learn and Admin (manager and admin only) open from the menu behind the initial; on those screens the top bar has a back arrow to Today.
- **Alerts** (the bell, with a count) hold the promised callback that is due (Call now, Snooze), calls made without an outcome, customers who told the AI they want to renew, and callbacks later today. They used to sit on the Today screen.
- **Lead cards** on Today have a thin coloured streak on the left for interest: red Hot, orange Warm, blue Cold, grey when calling is blocked or interest is not known. Small **priority stars** (1 to 5) sit next to the name. The app sets them, callers cannot: a weighted score of days to expiry (or lapsed), interest, a due or late promised callback, NCB at risk, quote value, lead type and stage (payment link sent ranks highest; paid or issued drops to 1). Leads that cannot be called get 1 star. The scoring is in `src/mobile/vals/today.ts` (`priorityOf`) until a real prioritisation service replaces it.
- **Under the name on each Today card**: the renewal type as a small badge (**OD + TP** blue, **OD only** orange, **TP only** purple, "Type not known" grey) and the lead type as on the desktop card (Own renewal, From service, From sales, Winback, Own lost, Other data, with the renewal count).
- **Below that, the previous policy's cover period** (for OD only: the OD period and when TP runs till). With no earlier policy, the card shows the expected expiry date alone.
- **Each Today card says each thing once.** A small **summary box** (pulse icon: green Hot, orange Warm, grey otherwise) holds the reason, the next-call time when the reason does not already name one, and "10 min late" for a late promised callback. The priority stars are set by the app; the badge owns the renewal type, the tags own With AI, KYC and Outcome not logged, and the streak owns interest. Also on the card: and a slim **vehicle line** (model and registration) that opens to the registration, chassis and engine (or motor) numbers, each with Copy. It starts closed.
- **Lead cards** on Today show **OD only** or **TP only** next to the policy end date when the renewal is not the usual OD + TP.
- **Today** starts with a slim strip of four numbers: calls against target, connected, renewed, and the month against target. Then **one line of quick views**, **All · Due 7 days · Payment · Quote sent** (due includes already-expired policies; payment means a link was sent and not paid), and the lead cards. The board's tabs (Due now, Hot, Follow-ups) and pinned key filters are not used on the phone; everything else is in the Filters sheet.
- **Filters** (the button inside the search bar) start with **Stage**: Not contacted, Spoke to customer, Quote shared, Payment link sent, Paid, Policy issued, Inspection pending. Each lead sits at the furthest stage it has reached; sending a quote or saving "Agreed · payment link" moves it on. Stage is a phone-only filter for now (the desktop board does not have it); the other filter groups are the board's.
- **Add a policy** (the add-person icon at the right of the search bar, also in the menu): **Scan policy copy** (camera, photo or PDF; in this sample the figures are examples, marked "read by AI, check") or **Type it in**. The form checks the mobile, registration and chassis numbers, warns when the vehicle is already a lead, and asks before discarding. Saved policies show on Today under **Added by you**; their Call and WhatsApp open the phone's own dialler and WhatsApp. They are kept on the phone until a backend exists.
- **Quote card** (Quotes tab, **Send quote card**): an image in the dealership's colours laid out like an insurer's quote: vehicle and registration, renewal type, the new policy period and last year's insurer; the recommended plan with total payable, IDV, NCB and number of add-ons; the full premium breakup (basic own damage, NCB discount, add-on covers, third party, PA owner-driver cover, net premium, GST 18%, total payable); the add-ons included; a comparison of every option (insurer, IDV, NCB, add-ons, premium); the saving against last year, the NCB kept, and why to renew with the dealer. **Share on WhatsApp** opens the phone's share sheet with the image (a computer saves the image instead). It is logged in History like a text quote and moves the lead to Quote sent. The dealer name and benefits are sample branding in `src/mobile/vals/quote-card.ts` (`DEALER`). **Text** still sends the plain message.
- **Search** opens as a full screen with the keyboard up. It works from every screen.
- **A lead opens as a full-screen page** over the queue, so the queue keeps its place. Four tabs:
  - **Overview**: why to call now and the next call time, a few short tags (Hot, With AI, OD only renewal...), the payment or lapsed-policy steps when there are any, then:
    - **Vehicle** (one line with the model and registration until tapped): registration, chassis and engine (or motor) numbers, each with **Copy**.
    - **Policy**: the renewal type first (**OD only**, **TP only** or **OD + TP**, with what it means for the quote), insurer, policy number with Copy, when OD and TP end, NCB, IDV, whether a claim was made last year, and the financier.
    - rows that lead to the best quote and the last contact (with the number of attempts). No scripts or long explanations, and no fact said twice: the reason drops what the Policy box or a tag already says, and the next-call time shows only when the reason has no time in it.
  - **Quotes**: insurer quotes, edit or add a quote, previous policy, send the chosen quote on WhatsApp.
  - **History**: two views. **Calls & messages** (calls, AI calls, WhatsApp and email), and **Service** (visits to our workshop: periodic service, repairs, claim repairs, with amount and kilometres).
  - **Customer**: contact (hidden until you call or message), language, address, and documents, claims and coupons.
- **The action dock** at the bottom of the lead page always holds the next step of the calling loop:
  - before a call: WhatsApp, Email, Outcome, **Call** (SMS is one tap further: the composer has a WhatsApp · SMS · Email switch)
  - during or after a call: End, **No answer**, **Connected**. Either one opens the outcome sheet with that step already chosen.
- **Sheets** slide up from the bottom for a single task: filters, alerts, call outcome, message composer.
- **A live call follows you.** A green strip under the top bar leads back to the lead you are on a call with.
- **Messages from the app** ("Saved for Kavya. Now on Fatima.") appear at the top and clear by themselves.
- **Back** closes one thing at a time. From Stats, Learn or Admin it returns to Today. It will not leave the app while a call is live.

## Decisions taken for the phone

1. **Queue cards are shorter.** A card shows what decides "call this one or not": name, car, the reason, days left, a few status tags, the best quote in one line, and Call. The star rating, chassis and engine numbers, the previous-policy block and quote editing live inside the lead.
2. **Quotes are edited in one place,** the Quotes tab of the lead. The desktop's older quote dialog (opened from a queue card) is not carried over.
3. **No dead buttons.** Controls that do nothing on desktop are not shown on the phone: Leads, Scan policy, New enquiry, the Play buttons, the Discount box, "View policy copy".
4. **Silent taps now explain themselves.** Where the desktop ignores a tap (calling a blocked lead, a fifth key filter), the phone says why.
5. **Things that cannot be undone ask first:** closing a lead, "do not call", "wrong number", moving leads in bulk, marking a person as left.
6. **Double taps are harmless.** When the buttons under the thumb change (a call starts, a sheet closes), taps are ignored for a moment, so a double tap cannot pick an outcome or start a call on the next lead. Calling a second customer while a call is live asks first.
7. **View-only means no edit controls.** On someone else's lead a telecaller sees a clear "View only" note and no edit buttons, instead of dimmed controls that do nothing. A manager sees admin settings as plain text.
8. **Readable outdoors.** Solid white cards, larger text than desktop (15 px, inputs 16 px), status always written as text as well as colour.

## Added from dealer feedback (Rishi, 22 Nov 2026)

| Feedback | What the phone version does now |
| --- | --- |
| Show "sold by us / external" on the customer profile | Customer tab **Profile**: *Sold by us · year · showroom* or *Bought elsewhere*; also a chip at the top of the lead's Overview |
| Update address, email, profession, DOB, phone | Profile **Edit**: new mobile, email, date of birth, profession (address was already editable). A changed mobile or email is written to History |
| A priority insurer's leads on top | Admin → Targets and rules → **Priority insurer** on the phone, Admin → Lead rules on the desktop (admin sets it). Those leads go first in every list, get a *Sponsored* tag and at least 4 priority stars |
| Renewal year filter up to the 7th year | Sample data now has exact years (1st to 7th); the Filters list them in order |
| Average time per call | Stats → Leads → Calls and contacts: **Avg time per call** next to avg attempts and contacts (also in Calling → Talk time) |
| Breakdown by policy year | Stats → Leads → Breakdown → **Renewal year** |
| Coupons and extra discount by caller | Stats → Overview (manager and admin): coupons issued, average and highest discount, quotes over the 5% limit |
| Move leads by insurer and renewal year | Admin → Team → **Move by insurer or renewal year** (from, to, insurer, year, including 5th to 7th) with a confirm |
| Month-wise data check to stop lead mismatches | Menu → **Data check** (manager and admin): per month, last year vs uploaded vs given to a caller, by category; *Ask operations to check* |
| How a quote was shared | Quotes tab → **Shared with the customer**: quote card or text; WhatsApp, SMS or email; insurer and price, time and caller; quotes told on a call too |

Sample figures: the coupons, data check and profile details are examples until the backend provides them. The manager tools (priority insurer, moves, breakdowns, coupons, data check) are desk work too, so they also belong in the desktop design.

## Desktop parity

Features that started on the phone are on the desktop board too, using the same logic and data:

| Feature | Where on the desktop |
| --- | --- |
| Add a policy (upload or type) | Header **+ Add lead** (one button; it replaced **Scan policy** and **+ New enquiry**, which both opened the same sheet). A desk has no camera, so the first choice reads **Upload policy copy**: the PDF or photo the customer sent. Saved policies show above the queue under **Added by you** |
| Priority stars set by the app | Queue cards (callers can no longer change them) |
| Priority insurer | Admin → Targets and rules; its leads go first on the queue with a **Priority** tag. The customer still chooses the insurer |
| Stage filter | **Stage** selector next to the view tabs |
| Quote card | **Quote card** button next to *Send quote on WhatsApp* |
| Quote share history | Policy & quotes column, **Shared with the customer** |
| Customer profile (sold by us, DOB, profession, edit mobile/email) | Customer column, **Profile** |
| Service history | Records → **Service** tab |
| Move by insurer or renewal year | Admin → Team |
| Coupons and discounts by caller | Stats → Overview (manager and admin) |
| Data check | **Data** on the left rail (manager and admin) |

Phone-only on purpose (space-saving choices for a small screen): the lean cards and summary box, the one-line quick views, the alerts bell, and hiding the owner tag and the duplicate flag.

How it is built: `src/desk/inject.ts` adds these parts to the board's template at named spots, reusing the phone's own markup where it fits (inside `.m-app.m-desk`, styled by `src/desk/desk.css`). The design file itself is not edited for them. If a new board moves one of those spots, the app logs which part could not be placed and `npm test` fails with its name.

### SMS from a lead

A caller can send **WhatsApp, SMS or email** from any lead: the composer has a switch at the top (desktop and phone).
On desktop the queue card and the lead header also have an **SMS** button.

- **SMS uses registered wording only.** In India a business SMS must use a sender ID and a template registered on DLT
  (TRAI). So the SMS text is shown as the customer will get it, with this lead's details filled in, and cannot be edited.
  WhatsApp and email stay editable. The wording is changed in Admin → Messages → Templates (and needs approval there).
- **The same messages as Admin.** The composer reads the SMS list Admin shows (`SMS_T` in the board). A caller picks what
  to send (reminder, quote, payment link, missed call, inspection link, policy issued) and the app picks the registered
  message: the reminder depends on days left and on whether a no-claim bonus is at stake. "Documents needed" has no SMS:
  photos cannot come back by SMS.
- **Cost is shown before sending:** characters, SMS parts and the wallet amount (₹0.15 a part). A Hindi or Telugu SMS
  holds 70 characters a part, not 160, so it usually costs two or three parts; the count says so.
- **Plain characters.** SMS text uses "Rs", not "₹": one rupee sign would turn the whole message into 70-character parts.
- **Same stops as WhatsApp.** Wrong number and "no calls or messages" block SMS too. A sent SMS is logged in History
  ("SMS sent · Payment link"), and an SMS quote goes into the quote share log like any other quote.

## Showing it on a computer

The live site has a **Desktop / Mobile** switch at the bottom of the left rail. **Mobile** opens the phone layout in a phone frame, with buttons for the phone's Back button and for restarting the demo with fresh sample data. Desktop and phone keep separate sample data, so switching back and forth keeps each where you left it. `/?view=mobile` opens straight in phone view. On a real phone the switch is not shown.

## Not in this version

- A real dialler. "Call" starts the same in-app call session as on desktop; it does not ring the customer. The same goes for WhatsApp, SMS and email, which are recorded, not sent.
- A native app, offline use, notifications.
- A landscape or tablet-specific layout. Tablets held upright get the phone layout in a centred column; wider screens get the desktop app.
- Saved data. As on desktop, everything is sample data and resets on reload.
- Real service history. The Service view shows sample workshop visits kept in `src/mobile/vals/lead-history.ts` until the dealer's workshop system is connected. The desktop does not show service history yet.

## Things inherited from the desktop logic (worth fixing there, for both)

The phone shares the desktop's logic on purpose, so these behave the same on both. They are listed here so they are decided once, in the board.

- After "Save", the next lead is chosen by its position in the data, not by its place on screen, and it can be a lead that must not be called.
- "Snooze 10 min" on a callback never ends by itself.
- A telecaller looking at someone else's lead (found by search) can reveal that customer's full number by opening a message. Nothing records it.
- Only one call exists at a time, and an outcome being filled in belongs to one lead at a time.
- A lead closed as lost (renewed elsewhere, vehicle sold...) stays in the queue with a working Call button. Only "wrong number" and "do not call" change the card.
- Details typed with an outcome are not checked (a two-digit mobile is accepted), and a template's wording can be saved empty.
- Marking a person as left says their leads follow the allocation rules, but the leads stay with them until moved.
- Some sentences disagree with the numbers (the claims note says NCB 35% while the quotes use 45%) or lack singular forms ("1 leads lost").
- Filter counts ignore the selected tab and the other filters.
- "Awaiting payment" on the Today strip is a fixed number.

## How it is built

- `prototype/V35.dc.html` is the board: one template drawn for desktop, and the logic. It is not edited by hand.
- `src/proto/runtime.ts` is the engine that runs a board. It can now hold a second template and shows it when the screen is narrower than 900 px. Both templates share one running copy of the logic, so turning a tablet or resizing a window keeps the same lead, tab and filters.
- `src/mobile/` is the phone layout:
  - `tpl/` the phone template in parts, one per screen, stitched together by `index.ts`
  - `css/` the phone styles: `base.css` is the shared set of parts (cards, buttons, sheets...), then one file per screen
  - `logic.ts` and `vals/` a thin layer on top of the board's logic: phone-only values (what is open, shorter lists), the Back button, the confirm dialog, the message at the bottom of the screen. It adds no business rules.
  - `contract.test.ts` checks that every value the phone template asks for still exists in the board's logic.

## When a new board version arrives

1. Add the new board under `prototype/` and change the one import in `src/proto/boot.ts`, as before.
2. Run `npm test`. The contract test lists any value the phone layout uses that the new board renamed or removed. Fix those names in `src/mobile/tpl/` or `src/mobile/vals/`.
3. New desktop features do not appear on the phone by themselves. Each needs a place in the phone template.

Because the phone layout lives in this repository, the next board must be based on the current `main`, or it will overwrite these files.

## Shruthi's questions (Dec 2026)

| # | Question | Verdict | What changed |
|---|---|---|---|
| 1 | "Due now" vs "Today" | Naming problem | The desktop tab is now **Call now**, the same name as the group it filters. "Today" is the whole screen. |
| 2 | "Call now · promised callbacks first, then AI qualified…" caption | Valid | Caption removed on desktop (the phone never showed it). The order still applies. |
| 3 | Scan policy / New enquiry do nothing | Fixed | Merged into one **+ Add lead** button that opens Add policy (upload a policy copy, or type it in). |
| 4 | Callback vs follow-up | Explained | Callback = the customer gave a time (a promise, can be late). Follow-up = we decided to try again, no time promised. |
| 5 | A 2nd renewal can't expire OD and TP together | Valid, real bug | A new car has 1 yr OD + 3 yr TP, so the 1st and 2nd renewals are OD only. Sample data fixed; OD-only quotes no longer charge third party (₹3,416) or PA cover (₹375). |
| 6 | A call script or flow | Not doing | Owner decided to leave it out (no guidance text on screen). |
| 7 | Manager's rail "Leads" can't be clicked | Valid | Dead link removed. The Stats tab "Leads" is now **Lead funnel**. |
| 8 | Split "Still open" by expiring in 7 days | Valid | Under Still open: pick **This week / 2 weeks / 1 month**, or drag a 0–90 day slider over a small chart of when the open leads expire; the row under Still open follows the choice (phone and desktop). Sample leads now arrive 12–45 days before expiry, as they do in practice. |

## Issue policy (Dec 2026)

Opens from **Quotes → Issue policy** on the phone and the green **Issue policy** button in the lead header on the desktop. Three steps, with a live price in a bar at the bottom.

1. **Plan.** The car on a card with its number plate and days to expiry. Insurer cards, each priced for the *same* cover the caller is building (fair comparison; "Lowest" ribbon). IDV slider (±10% of the quote's IDV; the choice carries across insurers). Eight add-ons as switches with price incl. GST, tagged "Had last year" (from last year's policy) or "Recommended" (by car age); Return to invoice is greyed out past 3 years, Zero dep past 7. Voluntary deductible (None / ₹2,500 / ₹5,000) shows the saving on each. Owner-driver accident cover switch (comprehensive only). The price bar shows the total, "₹X less than last year", and opens a full breakup. The first price equals the insurer's quote to the rupee (src/mobile/premium.ts calibrates to it); the rates after that are sample rates.
2. **Details.** "N details filled in for you". Cards for Car, Previous policy (claim question; TP policy no for own damage only, with "Fetch by reg no"), Owner and KYC (PAN + DOB → CKYC), Nominee (only with the accident cover), Car loan. Known cards are folded with a tick; gaps open one at a time. "Send them a link" hands the rest to the customer.
3. **Pay.** Summary (insurer, period, add-ons, total) and how they pay: WhatsApp payment link (status timeline), QR code (sample pattern, not a real payment code) or counter. Then the issued policy as a card, with "Send PDF on WhatsApp".

Inspection (lapsed over 90 days, or TP only to comprehensive) is not in this version.

### Electric cars in Issue policy
A car counts as electric when its model name says so (Electric, EV, Ioniq, Kona, BE 6, XEV, Atto, Comet, Windsor) or its details have a Motor no. Then:
- the car card is green with an "Electric" badge and a green number plate; the policy card says "Private car · Electric"
- Engine protect becomes Battery & motor protect (always recommended if not taken last year), Roadside assistance covers out-of-charge pickup, a new Charger & cable cover is offered, and Consumables is reworded
- the IDV note says the battery is included, and the Car step shows a Fuel row
- prices still start from the insurer's quote; the EV add-on rates are sample rates like the others

### Plan inside the quote card (phone, Dec 2026)
- The Quotes tab card is where the plan is shaped: IDV slider, add-ons as a list (Recommended first: had last year or suits the car; then Other add-ons; the order never follows the switch), deductible, owner-driver cover. The price re-prices live; "quote was ₹X · Undo" shows once it differs from the insurer's figure. The insurer chips above re-price for the same cover once anything is changed.
- Text, Card and Issue are three compact buttons inside the card under the price. The floating quote bar is gone; only the Call bar floats (the quote form's Save bar still floats while editing a manual quote).
- Issue on the phone starts at Details (two steps: Details, Pay). The desktop keeps Plan in the sheet.
- The quote card image and the "Quote details" text both use the edited plan. The payment link from the insurer is marked stale once the cover changes.
- Order matters in `SECTIONS`: `iss` runs before `quotes` and `qcard`, which read `__issTab` / `__issPlan` from it. `allOptions` is cached per lead and quote set.
- Look: the top of the quote card is a deep navy panel (insurer, Live, price, compare-with-last-year pill, Text / Card / Issue; Issue is the white button). Editor sections have coloured icon headings (car value blue, add-ons purple, deductible orange). An added add-on has a solid blue icon tile with a green tick and a tinted row.

### Before the price: car, claim, NCB (Dec 2026)
- Same order as Digit, ACKO and Policybazaar: confirm the car, ask about claims on the last policy, then the NCB, and only then IDV, add-ons and price.
- Phone, Quotes tab: a "Before the price" card above the insurer chips with three steps (Is this the car? / Any claim on the last policy? / NCB on the last policy as IRDAI slabs 0–50%). It shows the NCB this renewal gets: next slab with no claim; 0% after a claim, or the same slab if the last policy had NCB protect.
- Until the car and the claim are checked the quote card shows the price as an estimate, without Text / Card / Issue or the plan editor. "Done · ₹X" folds the card into one line ("Venue S(O) · No claim · NCB 25% · Change"). The NCB row in the editor has Change, which reopens it.
- State: `mIssA[k].carOk`, `ncbPrev`, `confDone`; the claim answer is the board's own `claimOpts` (shared with Customer and the Issue sheet). Once the claim or the NCB is set, every insurer is priced at the new NCB.
- Desktop: the Issue sheet's Plan step has a "Claim and NCB" block above the insurers.
- Car step shows the RC details: model and variant, fuel, model year, reg no, chassis no, engine no (motor no for an electric car), RTO and state. Missing numbers are flagged. Fuel comes from the model name, else the Hyundai engine code (G petrol, D diesel); model year from the 10th character of the chassis no (VIN). A second car on the lead is named ("Also on this lead: i20"). Once confirmed it folds to reg · chassis …last 6 · engine …last 6.
- NCB rules (standard IRDAI slabs 0/20/25/35/45/50):
  - after N renewals the last policy can carry at most slab N (1 → 20%, 2 → 25%, 3 → 35%, 4 → 45%, 5+ → 50%); higher slabs are greyed and explain why when tapped;
  - "NCB from an earlier car?" lifts that limit (NCB belongs to the owner and can move to a new car);
  - a record above the limit is flagged and blocks Done until fixed;
  - no claim → next slab, capped at 50%; claim → 0%, or the same slab with NCB protect;
  - expired up to 90 days: NCB kept, inspection needed; over 90 days: NCB lost;
  - a chassis year that is too recent for the renewal count is flagged.
- Demo chassis numbers now carry a model year that matches each lead's renewals (2025 − renewals done).

### Customer can change the plan from the payment link (Dec 2026)
- Pay step, WhatsApp link: switch "Customer can make changes" (on by default; `mIss.custLock` when off).
- Sending the link stores a snapshot (`mIss.sent`: add-ons, deductible, total, email, address, nominee).
- Wait step: "Their page" opens the customer's page (`mIss.cust`), a preview of what the customer sees: price, add-ons (Recommended / Other), deductible, email, address, nominee; name and car are locked (from the RC). Pay on it completes the demo payment.
- What the customer changes is written to the same plan (`mIssA`), so the price follows everywhere. The caller's timeline shows "<Name> changed the plan" with the list and the new total; the issued screen repeats it.
- With the switch off the page lists the cover read-only and only Pay works.

### Fetch from Vahan and IIB when only the reg no is known (Dec 2026)
- Simulated in `src/mobile/registry.ts` with exactly the fields our API provider returns (spec shared Dec 2026). Input for both: the reg no. For live, swap `vahanFor` and `iibFor` for the provider's calls.
- Vahan returns: engine no, chassis no (VIN), registration date, OEM, make, model, variant, cc, colour, owner on the RC, RTO code.
  - Used for the policy: chassis, engine, reg date (car age → IDV, add-on limits), make/model/variant (IDV, quote), cc (third party premium slab), RTO (price zone), owner (policy must be in the RC owner's name; NCB stays with the owner).
  - Colour and maker: Overview only (helps identify the car at inspection or claim); not in the confirm step.
  - Not returned: fuel (worked out from the variant and engine code), loan / hypothecation (asked in Issue › Car loan), RC status.
- IIB returns, per policy year: OD and TP policy no, OD and TP insurer, previous insurer, IDV, number of claims. Up to 5 years; only the last policy for a car under 2 years old.
  - It does not return the NCB %: the app works it out from claim-free years (standard slabs) and says so.
  - The TP policy no fills the own-damage-only gap in Issue › Previous policy; last year's IDV shows there too.
- Where the buttons are:
  - Overview, Vehicle fold: "Fetch details from Vahan" when the chassis or engine no is missing.
  - Quotes, "Before the price": step 1 offers "Fetch details from Vahan" or "Type in"; step 2 has "Check with IIB" next to the claim question.
  - Issue sheet: "Check with IIB" in Plan › Claim and NCB; "Fetch details from Vahan" in Details › Car; "Fetch from IIB" in Details › Previous policy.
- Records are kept per customer (`mVahan`, `mIib`), so every screen shows the same data with source and time ("Vahan · 1:24 pm").
- Works both ways: with no reg no, the button reads "Find reg no from chassis no" (or engine no) and Vahan returns the reg no with the rest; IIB is then searched by chassis + engine no, as insurers do for a new car. Providers advertise chassis-to-RC and engine-to-RC lookups (Gridlines, IDSPay, Logyfy, PeriOne, RTO Sarthi, SignCare, Surepass); confirm with ours.
- Demo: Fatima Begum (TG13 FB 5521) has only the reg no on file; Anjali Gupta (Aura) has the chassis and engine no but no reg no.
- Assumed (Dec 2026, to build without waiting on the provider; change here if they answer differently):
  - Vahan and IIB can be searched by chassis no or engine no as well as reg no, and Vahan returns the reg no.
  - IIB returns each policy's start and end dates (Previous policy shows Started / Ends; lapse and inspection rules use the end date).
  - IIB claims come per policy year, so the NCB can be worked out year by year.
  - No OTP from the customer: the caller asks on the call, and every lookup is stamped with its time ("Vahan · 1:24 pm").
  - Fuel and loan stay off the provider's list: fuel is worked out, the loan is asked.

### Dec 2026: IndusInd, fuel filter, coupons summary
- Reliance General Insurance is now IndusInd General Insurance (renamed Sep 2025 after IndusInd International Holdings bought Reliance Capital). Demo data says "IndusInd General".
- Filters: new "Fuel type" category after Model, always listing Petrol, Diesel, EV, CNG (board `listCats` and phone `IDS`; filter state key `fuel`). Demo: fuel from the model name; Grand i10 and Aura are CNG. The car's Fuel shows on Overview and feeds Issue policy.
- Stats › Overview, manager only: "Coupons" card. Issued and used are counted separately, each on its own date (a coupon issued in October and used in November counts as used in November). Figures: Issued in the period (count, value, share of policies issued), Used in the period whenever issued (count, value), Still open right now (not used and not past its own expiry: each coupon carries the expiry set when it was given, 30 days to a year). Per coupon type: an issued bar and a used bar. It follows the period, filters and caller picked. "Coupons and discounts by caller" takes its issued counts and value from the same data, so callers add up to the team; discount figures there are still samples.

### Edit vehicle details (Dec 2026)
- One sheet (`tpl/veh-edit.html`, values `m.ved.*` from `src/mobile/vehicle-edit.ts`): model and variant, fuel (Petrol / Diesel / EV / CNG), reg no, chassis no (VIN), engine no (motor no for EV).
- Opens from: Overview › Vehicle ("Edit vehicle details"); Quotes › Before the price, step 1 ("Change" or "Type in"); Issue policy › Details › Car ("Edit"); desktop lead header ("Edit vehicle"). Hidden on view-only leads.
- Checks: reg no as on the RC (TS09 EX 4521, or Bharat series 22 BH 1234 AB), tidied on leaving the field; reg no or chassis no needed; chassis no not 17 characters, or with I / O / Q, gets a note but can still be saved (older cars).
- Saved per customer (`mVehE`). Edits win over the lead data and Vahan, so Overview, the lead header, Quotes and Issue policy all show the corrected car, marked "Edited by you · time".

## Quote sent is an outcome

Sending a quote (quote card, or the quote as text on WhatsApp or email, on phone or desktop) is logged in History as
"Quote sent · insurer ₹X · channel", marked "Outcome · not a call". It never counts as a call attempt, and the lead
moves to the Quote shared stage (the Quotes tile says "Sent on WhatsApp").

- **Outside a call** a sheet asks "When should the next call be?": 10 min, 30 min, 1 hour or Next day (11 am).
  The pick moves the lead in the queue (the board's `nxtSet` state) and is added to the History line.
  "Keep the current next call" leaves the queue as it was.
- **During a call**, or with a call whose outcome is not saved yet, there is no sheet: "Quote sent on WhatsApp" goes
  into that call's outcome note, so the call keeps one outcome with one next call.

Code: `src/mobile/quote-sent.ts` (`afterQuoteSent`, sheet `m.qs`), `tpl/quote-sent.html`; called from the quote card,
the phone composer (`vals/message.ts`) and the desktop composer (`m.dk.sendMsg`).

## Actions on each quote: live vs manual

- **Live quote** (priced by the insurer's system, green dot): Edit the cover (IDV, add-ons, deductible; it re-prices)
  and Issue policy from it. Phone: the cover editor sits inside the quote card, with Text / Card / Issue below.
  Desktop: "Edit cover" opens the Plan step with "Save cover" (the panel then shows "Your cover · ₹X") and
  "Issue policy" opens the 3-step flow on that quote.
- **Manual quote**: its own Edit (the existing form); send it as text or card. No Issue: a renewal done on the
  insurer's portal is recorded with "Renewed with us".
- The header "Issue policy" (desktop) shows only when the lead has a live quote, and opens on the cheapest one.
- Call outcome only records what happened on the call. Policies are issued from the quote (Issue policy), not from the outcome.
- Call outcome: "Lead lost" (was "Close this lead"); "Wrong number" is a Not connected reason (asks first, stops calls and messages to the number).
- Call outcome: "Any claim on last year's policy?" is a must-ask for Agreed to renew and Still deciding; Save stays off until it is answered. The answer is shared with the Claims tab and the NCB note on quotes.
- Extended warranty (Hyundai): basic warranty 3 years from delivery; EW can only be bought while it runs (6th and 7th year: petrol only). Overview shows "No EW · pitch it" only when the car can still get EW; the Vehicle card shows year of sale and EW status. Filters have an Extended warranty category.
- Stats (manager): Coupons card shows coupon impact: renewals and premium with a coupon against those without.
- Lead ownership is shown as Telecaller (Owner means the vehicle owner in automotive).

## Renewed with us

For a renewal paid and issued on the insurer's portal (or at the counter), outside the app.
Opens from Call outcome › Connected › "Renewed with us", from "Mark as renewed" (phone: Quotes tab; desktop: header).

- The caller records the payment (insurer, amount, method, transaction ID / UTR or cheque no, date) and adds the
  policy copy. AI reads it and checks it against the lead: customer name, car (reg and chassis), insurer and
  policy no, no break in cover (starts by the day after the old policy ends), and premium = amount paid.
- All match → "Close as converted": the lead leaves the queue, the renewal is credited to the caller and counted in
  Stats (policies issued, premium), the next expiry comes from the policy, and it comes back ~60 days before.
- Anything off → "Send to manager": the lead shows "Renewed with us · needs a check", and the manager gets it under
  Alerts › Renewals to check, with "Approve as converted" or "Send back" on the lead.
- During a call it is that call's outcome; otherwise History marks it "Outcome · not a call".

Code: `src/mobile/renewal.ts` (`m.ren`), `tpl/renew.html`, `tpl/renew-status.html`; board state `renSet` (queue, Stats).
Demo: the AI read is simulated from the lead (premium = the insurer's quote), so typing a different amount shows a mismatch.

## Desktop clean-up (Dec 2026)
- Lead header: "Why now" and "AI summary" are one row, **Lead summary**: one line on the lead plus the next step.
- Manual (non-live) quote form: no IDV slider. Type the IDV; the allowed range sits in the label.
- Sending bar: one clear **Discount** box (max 5%), a full-width **Coupons with this renewal** picker with a Choose button,
  and two buttons that do different things: **Share quote card** (the image, any app) and **Send on WhatsApp** (the quote as a message).
- The Policy & quotes panel scrolls; insurer tabs and cards never shrink, and the sending bar stays pinned at the bottom.
- Desktop text is about 8% larger (screens 900 px and wider). The demo Desktop/Mobile switch hides while a lead is open.

## Customer column, call history and relationship (Dec 2026)
- **Lead summary** is one line: status and the action in one sentence. The separate "Call now · …" text is gone.
- **Desktop Customer column**, top to bottom: relationship strip, profile folded to one line ("Bought elsewhere · 38 yrs · Salaried", Show/Hide), contact and address, then records.
- **Calls** (was History): each entry is a card with a status chip (Connected, Not connected, AI call, Message, Quote sent, Outcome not logged),
  what happened, the caller's remark, the next call, and the recording (play/pause with progress, download). Filter: All / Calls / Messages.
  Saved outcomes now keep `rmk`, `out` and `nextTxt` as their own fields; seeded calls carry sample remarks.
- **Relationship**: one timeline of sales (cars, accessories, warranty), service visits and insurance (policies with us or elsewhere, claims),
  grouped by year, filter All / Sales / Service / Insurance, with "with us since" and total spent. Sample data in `src/mobile/relationship.ts` (`m.rel`).
  - Desktop: strip at the top of the Customer column (each tile opens the timeline on that kind) and a Relationship tab next to Calls. Replaces the old Service tab.
  - Phone: the same strip on the Customer tab; History has two parts, Calls & messages and Relationship.
- Panel widths are now 1.6 / 1.2 / 1 so the Customer column's tabs fit without scrolling.

## Auto-dialer (Dec 2026)
- Desktop **Start calling** (queue header) works through the queue as shown, filters included (`src/mobile/dialer.ts`, `m.ad`).
- Each lead opens with a 5-second preview ("Calling Priya in 4 s", progress bar), then the call is placed. Call now, Skip, Pause, Stop.
- During the call the dialer shrinks to one line ("Kavya is next · 1 of 8 · Stop"). Saving the outcome opens the next callable lead and starts its countdown.
- Leads that cannot be called (another caller's, do not call, wrong number, outside 8 am–6 pm) are skipped. Closing the lead pauses; the queue header then shows "Resume calling · n of N" and Stop.
- Phone: the Lead summary caller note opens History; the Last contact card shows only when there is no note. Profile folds to one line on the phone too.
- Calls on the phone: chip, time and a play button with the duration in one row; progress bar only while playing; remark as a quoted line. Relationship rows are two lines (title and amount; date, detail, person, tag).

## Desktop admin: Lead rules and AI calling

The desktop admin has six tabs: Team, **Lead rules**, **AI calling**, Targets and alerts, Messages, Activity. The phone keeps its four (Team, Targets and rules, Messages, Activity) and shares the same saved settings: earlier renewer, language match, daily cap, AI start rules and the AI "scheduled call not made" delay.

**Lead rules** follow the sales CRM's Lead Rules (`salescrm_backend` docs/admin_api.md §26):
- A **base rule** (every active telecaller at the branch) that cannot be edited, plus **exception rules** for one branch, matching any mix of **lead type** (Own renewal, Renewal from sales, Renewal from service, Winback, Own lost, Other data), **renewal type** (OD + TP, OD only, TP only, Not known), **model**, and, under "More conditions", policy status (before expiry or expired), renewal number, fuel, language and premium band. An empty condition means all.
- Each rule's mode is **Only to this group** (they get these leads and no others), **These leads + all other leads**, or **Do not allot these leads**. When several rules fit, the most specific wins; on a tie, the newest.
- Order for a new lead: allot it N days before expiry (default 45) → rules → **same telecaller as last year** (only if the rule allows that telecaller) → match the customer's language (optional) → share the rest (**fewest open leads first**, recommended, or equal turns) → daily cap.
- Rules only pick a lead's first telecaller. Later moves are done with Team → Move leads. People on leave or who have left get no new leads.
- **This week's allotment** runs the rules over the week's leads and shows what each telecaller gets and why. **Try a lead** shows, step by step, who a lead would go to.

**AI calling**:
- An on/off switch. Off, AI picks up nothing new and the queue shows no "With AI".
- **Who makes the first call**, by lead type: AI or the telecaller. For AI, the number of days before expiry it starts.
- **When AI steps in** — each delay can be switched off:
  - a scheduled call not made after N days;
  - N calls not answered;
  - the policy ends in N days with no contact;
  - a promised callback N minutes late;
  - not paid N hours after the link was sent;
  - no inspection video after N hours;
  - the telecaller is on leave;
  - the customer calls back after hours.
- **What AI may do at each stage**: a full call then hand-over, a reminder only, or not allowed. Do-not-call and DND are never called.
- AI always says it is automated and that the call is recorded. It never offers a discount, never asks for payment details, and stops when asked.
- **Hand-over**: the lead goes to the top of its telecaller's Call now list. If no one calls within N minutes, the next free telecaller calls or the manager is told. Live transfer is optional.
- **Calling limits**: hours and days, public holidays, the languages AI speaks, tries per customer and the gap between them, and a monthly budget.


## Desktop admin: Insurers, Data upload, Wallet, Security, Daily report (V37)

Desktop only. The phone admin keeps its four tabs.

- **Insurers** (sales CRM "Commissions" for insurance): which insurers you sell, live quotes or PDF upload, payout % on own damage and third party, and payout earned this month. Turning an insurer off hides it from "Add insurer" on every lead. Also: the volume promised to each insurer this month with the month-end pace, October payout due vs received with "Remind insurer", discount limits by role (the telecaller or team-lead limit shows as "Discount max N%" on the lead), and the telecaller incentive (earned so far and at this pace).
- **Data upload** (sales CRM "Upload Files"): the month's renewal list from the DMS, an insurer or Hyundai. Each row is checked before it is added: new lead, already a lead, already renewed, on do-not-contact, bad mobile, or policy end date too far away. Past uploads are listed.
- **Wallet**: one prepaid balance for WhatsApp (updates and offers), SMS and AI calls, with usage by channel, recharge (₹500 to ₹10,00,000 + GST), low-balance alert, auto-recharge, and ₹1,000 kept for payment links and policy copies.
- **Security**: permanent do-not-contact list, who can download and what is hidden in downloads, the MISP agreement with the broker and each person's MISP sales certificate (with expiry), how long recordings, documents and inactive leads are kept (DPDP), the grievance officer, and sign-in rules and sessions.
- **Targets and alerts** gains a **Daily report** for the dealer principal (WhatsApp or email, 7 pm or 9 am), built from the same numbers as Stats.
- **AI calling** lists the next public holidays under "Skip public holidays".

## Service desk login (service advisors and reception)

A separate login, **Naresh · Service advisor** in "View the app as". It opens the **Service desk** app instead of the calling queue, on the phone and on the desktop (same screen, two columns). Built in `src/mobile/service.ts`, `src/mobile/vals/service.ts` (`m.sa.*`) and `src/mobile/tpl/service.html`; the board adds the role and a `svc` value (what the desk may see of each lead, the active telecallers, the Lead rules allot day).

| What | How it works |
| --- | --- |
| **Scan policy** | Camera, photo or PDF; the AI reads the policy (sample figures here). The advisor checks the details and answers two questions: where the customer is (waiting here, back at pickup, not here) and whether they agreed to a renewal call. |
| What a save does | Says it before saving. New car: **lead for an active telecaller by the Lead rules method** (fewest open leads, counting the desk's, or an equal share in turn). Policy ends later than the Lead rules allot day: **saved, goes to a caller on that date**. Customer said no: **saved without calls**. Car already a lead: the copy is **added to that lead** (its mobile is not shown or asked) and its caller is told the customer is here, or that they want no calls. The banner shows once both questions are answered; an expired policy says an inspection is needed. |
| **In the workshop today** | Today's job cards (sample stand-in for the DMS): job, work, in and ready times, advisor. Each car says what to do: *No policy on file → Scan policy*, *Renewal lead · Anitha → Tell Anitha the customer is here*, *Due later*, *Insured through us*. **To do** shows only cars that need something. |
| **Search vehicles** | Reg no, name, job card, or a full 10-digit mobile (+91 or 0 is fine; part of a number finds nothing), across the workshop, every lead and the desk's scans. An unknown reg no offers Scan policy. |
| What the advisor sees | Vehicle and policy status, and which telecaller has the lead. No CRM mobile numbers, quotes or premiums; the advisor only types a number for a car we do not have. |
| Your numbers | Scanned today, leads this month, renewed this month (month figures are sample). |

Telecaller side (the only additions to the existing screens; they show only when the desk has done something):
- Today gets a **From the service desk** group (phone and desktop) with the desk's leads for that caller; manager and admin see all of them. "Waiting here" leads get 5 stars and an *At workshop now* tag.
- A lead whose customer the desk says is at the workshop moves to a **Customer at the workshop** group at the top of Today, with an *At workshop now* tag (or *In for service* when the customer collects the car later), a line in its History, and an alert.
- A telecaller can remove a desk lead from Today; the desk keeps its record and shows *Removed by Anitha*.
- Admin → Team lists Naresh as a service advisor.

Not yet: desk leads have no full lead screen (like *Added by you*, they are phone-layer records until a backend exists) and the custom Lead rules (for example "Expired → Harsha") are not applied to them. Needs the backend: DMS job cards for the workshop list, the real policy reader, the referral bonus for advisors, and the desk's leads in Stats by advisor.

## Payment pickups (Dec 2026)

A customer who agrees to renew but wants to pay by cheque or cash at home or office gets a pickup booked to a field executive.

**Who can take pickups.** Admin → Team has a "Payment pickups" switch on every Service advisor and Field executive. It is on by default for field executives and off for service advisors. That switch is the only difference between the two logins: both use the same app (titled "Field app" or "Service desk"). Anyone with the switch on, or still holding an open or unhanded pickup, sees a **Pickups** tab beside **Workshop**.

**What the telecaller enters** (Call outcome → Connected → Agreed to renew → Send payment by: *Collect from customer*):
- Field executive. The default is whoever has the fewest pickups that day, and each chip shows that load.
- Day (today if a slot is left, then the next two days) and the slot the customer agreed to (10–1, 1–4, 4–7). Slots that have passed are hidden.
- Home or office, the address (prefilled from the customer record), and who to meet.
- How they will pay (cheque, cash or UPI). For a cheque, the payee is shown as the insurer's legal name.
- The amount, prefilled from the checked quote (or the cheapest one).
- Documents to collect. Signed proposal form is ticked by default, plus PAN copy when KYC is incomplete.
- An optional note.
Save checks slot, place, address and amount. The lead is marked Hot and the history line reads "pickup booked · Prakash · today 4 pm – 7 pm · ₹31,200".

**Field app.** The Pickups tab lists To collect today, Coming up and Done today, plus a "With you" banner with a Hand over button for cheques and cash not yet given to accounts. After hand-over the payment still shows in the executive's name until a manager confirms that accounts has it. Each card shows the amount, mode, slot, address, who to meet, the documents and the note. There is a Call button (through the dealer line, so no number is shown), Maps, and **Collect payment**. The collect sheet asks:
- **Collected.** For a cheque, take a photo. The AI reads the cheque number, bank, date, payee, drawer and signature, then checks that the amount matches, the payee is the insurer, the date is not post-dated or older than 90 days, and that the cheque is signed. For cash, enter the receipt number; for UPI, the 12-digit reference. Then tick the documents received.
- **Couldn't collect.** Choose a reason: not at home or office, asked for another day (choose a new day and slot, and the pickup stays open), will pay online, not renewing, or address not found.

**Where it shows.**
- Telecaller: a tag on the queue card ("Pickup today", "Cheque collected", "Pickup failed"), a pickup panel on the lead with the cheque photo and details, Cancel, and *Record the renewal*, which opens Renewed with us prefilled with insurer, amount, mode, cheque number and date. Collected and failed pickups also appear in Alerts.
- Manager: Stats → Payment pickups shows To collect, Collected and Not yet with accounts, plus every pickup with its executive and caller. A collected payment has an **Accounts has it** button; only that confirmation moves it to "With accounts".

**Scan, upload or type in a customer.** Every service-desk and field login starts with "Add a customer", which offers Scan policy (camera), Upload copy (photo or PDF) and Type it in.

## Owner view, downloads and who sees what (Dec 2026 review)

**Stats → All outlets (Admin only, desktop and phone).** The first tab the Admin sees. Eight numbers for the whole business, this month so far: renewed today (with the month against target and the pace), premium, income (insurer payout, with what insurers still owe for last month), own customers kept (of own customers whose policy ended this month), lost (and how many went online or to another dealer or agent), policies ending in 3 days that nobody has spoken to, cash and cheques not yet confirmed by accounts, and spend (messages and AI calls, coupons used, caller incentive) with income per rupee spent. Under it, the same columns outlet by outlet. The daily report carries the same lines. The other Stats tabs cover one outlet and now say which. Each tile is a number and one short line. In the outlet table the month column has a bar against target (green when level with the month so far), and red marks only the outlet with the most uncalled leads. On the phone the tiles sit two to a row.

**Download.** Every Stats tab has a Download button that saves what is on screen as a spreadsheet file (CSV). Who may use it is Admin → Security → Downloads ("Who can download Stats and lead lists"); each download is written to Activity.

**Managers** no longer see Admin → Insurers, Wallet or Security: payouts, the wallet and security settings are the Admin's alone.

**Saved.** Every change in Admin shows a short "Saved." note and is written to Activity.

**Insurance wording.** A discount is the insurer's own, inside what it allows for the car, and is never paid from the dealership's payout. The dealership sells as a MISP under its insurance broker, so payout is described as paid through the broker and there is no 9-insurer limit. Outside lists do not get an AI first call by default, and the upload check marks numbers on the national do-not-disturb register. Call recordings can be played on a lead but not downloaded.

**Sample data.** Stats, Wallet, AI calling and the sent log share one day (8 Nov 2026) and one set of calls. Wallet AI minutes are counted from the calls Stats shows; the wallet statement adds up to the balance. First and second renewals are own damage only. The hand-built sample leads (12) and the generated Stats data are still two sets, so "open leads" on Team does not match Stats.

## Discount and coupon approvals (Dec 2026)

Callers can no longer give any discount or coupon they like. The rules sit in one place, `src/mobile/approvals.ts` (pure, with tests), and the settings are on **Admin → Approvals**.

**Rules.** A caller gives up to their own discount limit (5% by default) and up to a free amount of coupons (1, worth up to ₹1,000) without asking. Above that the manager decides, up to their limit (10%); above that a manager with admin access decides, up to the last limit (15%). More than the cap (3 coupons, 15%) is not allowed at all. A manager giving a discount above their own limit asks a manager with admin access. Two switches turn each kind of approval off: with discount approval off nobody can go above their own limit; with coupon approval off telecallers choose freely up to the cap. "Callers must say why" adds a reason to every request.

**Where the settings live.** Discount limits and the discount switch are the board's existing `state.payo` (`disc`, `over`, `cap`), moved from Insurers to the new Approvals tab. Coupon rules and the reason switch are `state.aprS`. Only a manager with admin access can change them; other managers see them read-only, with a note saying so. Every change is written to Activity. The phone has no settings screen for this (like the other desktop-only Admin tabs).

**Caller flow.** The Discount field in the send bar is real now (phone: Quotes tab, above Coupons). A strip under it says where things stand: inside the limit, needs Ravi's OK (with the reason field and "Ask Ravi"), waiting, approved, declined or not allowed. Send waits until the discount and coupons are free or approved: the board's `sendReason` calls `aprGate` (in `logic.ts`), so every send path (WhatsApp, quote card, SMS) is held. The composer (drawer header WhatsApp/SMS/Email and the phone's bottom bar) holds the "Quote details" and "Payment link" templates the same way (`msgGate`). Until the caller changes anything, a lead shows the discount and coupons of their latest request, so a waiting or approved request is visible on the lead itself; asking for more than was approved says "Ravi approved 5%… Use that, or ask again". An approval covers what was approved and anything lower; asking for more needs a new request. A newer request for the same lead replaces an older waiting one; "Withdraw" cancels. The bell tells the caller when a request was decided.

**Approver flow.** Manager and admin no longer start on the renewal call queue. Their home is **Approvals** (rail on the desktop, first entry of the menu on the phone, with a count): three tiles (waiting for you with the oldest, decided today, approved this month for the viewer's scope: outlet for a manager, every outlet with admin access), Waiting and Decided tabs, and a card per request with the customer, car, insurer, premium, days left, who asked, what it is worth, why it is over the limit, and the reason. The approver can lower the discount or drop coupons ("Approve with changes"), add a note (quick chips), approve, or decline. Waiting cards are sorted by urgency (expired first, then fewest days left, then longest waiting). The reason lines name the caller ("above Anitha's 5% limit"). The approver can give up to what was asked, not more; declining needs a note. A manager sees the requests of their outlet; those above their limit (also when the limit was lowered after the ask) show "Waiting for Vikram". With admin access you see every outlet, and each card names the outlet. The ₹ estimate is on own damage only: premium before GST, less third party (none on an own-damage-only policy) and the usual ₹3,567 of add-ons (zero dep, RSA, engine protect), shown as what the customer saves including GST. "Open lead" opens the lead; search still reaches every lead.

**State.** `aprQ` requests (the sample queue until the first change), `aprS` coupon rules, `aprEd` approver drafts, `aprW` the discount each caller typed per lead, `aprWhy` reasons, `aprTab`. The sample requests are raised by the owner of each lead and agree with its call history (Arjun, Venkat, Fatima and Sunita waiting; Rahul, Suresh approved; Lakshmi declined), so the demo works as Anitha, Harsha, Ravi and Vikram. Stats → "Coupons and discounts by caller" counts approved requests in the highest discount and the count over the limit.

**Insurer lists.** The Admin pickers (Priority insurer, Move leads by insurer) now list every insurer the broker works with (`src/mobile/insurers.ts`), not just those found on sample leads; "New India" on an old policy matches "New India Assurance".

### The discount goes on the quote (Dec 2026)

In India the own-damage discount is the insurer's: the insurer re-prices the policy with it and issues a new payment link. So an approved (or inside-the-limit) discount is not just a number on the lead. Once a discount may be given, the strip under the send bar asks to put it on the quote being sent:

- **Live quote (insurer API, Cholamandalam):** "Re-price at 6%" re-prices it online (sample: our own estimate) with a new payment link.
- **Quote from an insurer portal:** re-quote on the portal with the discount, then type the new premium and payment link. We check it is below the old premium, not more than 40% off, and warn when it is more than 5% from our estimate.

The quote keeps `base`, `disc`, and the old link (`baseLink`, `baseExp`) so "Take the discount off" restores it. The premium split shows an "Own-damage discount" line after NCB, and the message, quote card and payment link carry the new premium. Send (and the composer's quote and payment templates) wait until the quote carries the discount the caller set (`quoteReason`). Each re-price is written to the lead's history. Suresh's sample quote already carries Ravi's approved 5%.

The ₹ estimate takes the discount off own damage only: premium before GST, less third party (none on an own-damage-only policy), PA cover and the usual ₹3,567 of add-ons, then adds GST back. On the lead itself the board works the estimate out from the quote's own split (`send.est`): the discount is a share of own damage after NCB.

**Lapsed policies.** For a break-in, Send waits until the insurer approves the inspection, and the live quote reads "link after the inspection".

**Insurer names.** Bajaj Allianz is Bajaj General Insurance Ltd (from 7 Oct 2025) and Future Generali is Generali Central Insurance Co Ltd (2025); old names on older policies still match (`insKey`). "Renewed with us" offers only the broker's insurers.

**Compliance.** The customer quote card no longer promises a coupon; a reward for buying a policy can be a rebate under section 41 of the Insurance Act. Coupons stay as the workshop's own offer, never money off the premium. The broker's compliance team should sign off the coupon scheme.

### Review fixes (Dec 2026, third round)

Three reviews (telecaller journey, manager and admin, insurance practice) found these; all are fixed.

- **Requests belong to the lead**, not to the caller who asked: a moved lead, or a manager opening it, sees the same request. The manager approver is the caller's own manager (Admin → Team → Reports to, `state.adRep`).
- **Sample requests match the leads.** Each is on the lead's live Cholamandalam quote with the right premium, and the reasons agree with the lead (Arjun: Acko's ₹16,400 against our ₹16,550 at 8%; Fatima: New India's ₹14,900 against ours at 11%). Lakshmi's declined request is against last year's Digit premium, because her lead has no quote yet; a caller cannot ask without a quote.
- **Approver.** Approving nothing at all is a decline. Approving with changes needs a note. A request the current rules no longer allow cannot be approved, and requests the new limits already allow leave the queue with a line saying so. Changing a rule says how many requests are still waiting. Cards are compact: Decline, Change, Approve; Change opens the discount, coupons, note and separate chips for approving and declining. One money figure everywhere: what the customer saves, including GST.
- **Caller.** "Ravi approved 6% (you asked 8%)" when the approval was changed. Re-pricing inside your own limit withdraws an open request for more. A re-price is an internal "Quote updated" entry in History: not a call, not an attempt, not "shared with the customer", and call durations no longer shift when entries are added.
- **Premium split.** Basic own damage and NCB stay as they were; the discount is its own line (live and portal quotes alike). PA owner-driver cover is ₹750 (₹15 lakh, IRDAI 2018). A live quote's payment link changes with the discount.
- **Payment link holds.** The link waits for the inspection on a lapsed policy everywhere: Send, the composer's Payment link template (all channels), Issue policy → Pay → Send link, "Customer busy? Send them a link", and Copy on the live quote. The composer also refuses a missing or expired link, and while an approval is open it refuses free text with a price or a link. Issue policy shows a lapsed policy's cover as starting after the inspection and payment, with the gap not covered. "Customer busy" is written to History. Sample portal links use each insurer's own site.
- **Save cover** in Issue policy now changes the quote itself (premium, IDV, add-ons), so the quote tab, split, message and card agree; any discount has to be put on again, and a portal quote needs a new link.
- **Coupons stay out of the quote.** The WhatsApp/SMS/email quote no longer lists coupons; call scripts and the thank-you message no longer tie a coupon to buying the policy; Admin → Approvals carries a section 41 note. The ₹500 renewal coupon a returning customer has already earned does not use up the caller's free coupons.
- **Settings.** Whole numbers only, each discount limit above the one below it, free coupons never more than the most per renewal, and a value that had to change says why. The "Never go above the insurer's limit" switch did nothing and is gone. AI calls start at 10 am at the earliest.
- **Sample data.** Arjun asked on 5 Nov for a call on 8 Nov after 3:30 pm (his 3:40 pm slot); Kavya's attempts match her history and the AI conversation counts as connected; Ramesh's "after 3 pm" comes from his past renewals; Suresh's summary matches his approval. Kavya's first renewal is not compared with last year's new-car bundle. The quote card footer carries the solicitation disclosure on two lines that fit.

**Not done yet (needs a decision or the backend):** alerts for approvers on the desktop bell; the manager's clickable team pipeline; add-on prices by IDV and per-insurer zero-dep age limits; owner-driver cover on own-damage-only renewals; DPDP consent and source per lead; WhatsApp Business API as the default; cash at the dealer and the 24-hour remittance rule; calling from 140/1600 series numbers and declaring AI calls; whether the coupon scheme stays at all (broker compliance).

### Admin is access, not a login (Dec 2026)

There is no separate Admin login. Admin is an entitlement added to a manager's own login, as in a sales CRM. Vikram and Ravi are both managers; Vikram has admin access by default. Admin → Team has an "Admin access" switch on each manager's row (only someone with admin access can change it, and at least one person must keep it). State: `state.admAcc`. The board derives the effective role from it (`meR.role` is `Admin` for a manager with the entitlement), so every admin-only screen and the top approval tier follow the switch. The demo picker reads "Vikram · Manager · admin access". The domain model and mock backend follow the same idea: `Role` is `telecaller | manager`, and `User.adminAccess` is the entitlement. "Team lead" is now "Manager" everywhere: it was the same login.

## Coupon wallet (Dec 2026)

Rules in `src/mobile/coupons.ts`, screen in `src/mobile/vals/coupons.ts` (`m.cpw`) and `tpl/coupon-wallet.html`. The same
wallet shows on the phone (Customer → Coupons) and on the desktop Coupons tab (inject rule "records: coupon wallet").

- **Issued with the policy.** Coupons picked on a quote are only a promise ("On the quote"). When the policy is issued
  (pay stage 3, from the Issue sheet or the board's demo button) they are issued: each gets its own code (`KKP-XXXXX`),
  an expiry (a year; 90 days for interior cleaning; or the date the caller set), and an SMS with the codes is logged in
  History. The issued list is kept per lead (`state.cpIss`), so another lead's pick cannot change it. After issue the
  quote's coupon picker is locked.
- **Used with the customer's OTP.** Redeem (or "Use on this renewal" for the ₹500 renewal coupon the customer already
  holds) sends a 6-digit OTP by SMS to the registered mobile. Staff type the OTP the customer reads out and, for service
  coupons, the job card or bill number. Three wrong tries lock it until a new OTP is sent; after three sends the coupon
  is locked for 30 minutes. The counts are kept per coupon, so closing the panel does not reset them, and every new OTP
  differs from the earlier ones. The OTP goes only to the mobile on the customer record; a changed number must be
  verified before it is used for OTPs. (The backend must use random OTPs that expire in 10 minutes.)
  A redeemed coupon shows when, who and against what. The renewal coupon can no longer be ticked on the quote directly:
  it goes on only after the OTP, and only before the payment link is sent. It is then **held** ("On this renewal") and
  counts as used when the customer pays; until then "Take it off this renewal" puts it back in the wallet (say the
  customer renews elsewhere). Demo: the OTP is shown under the box.
- **Removed only by a manager.** Nobody can delete an issued coupon. Anyone working the lead can ask to remove one, with a
  reason; the request goes to the Approvals queue as "Coupon removal". Any manager except the one who asked decides
  (a manager's own request goes to the other manager). Keeping it needs a note. While a removal is pending the coupon
  cannot be used; the asker can withdraw. Removal requests do not count in the month's approved figures and are never read
  as a discount request on the lead. Nobody can approve their own request of any kind.
- Sample wallets: customers who renewed or bought with us hold last year's ₹500 renewal coupon; Priya, Sunita, Ramesh and
  Venkat also show a redeemed free car wash.

- **Redeem anywhere, any year.** Every usable coupon has Redeem, for anyone signed in (the customer's OTP is the check),
  including coupons from earlier policies, car sales and service visits (sample: Ramesh's service coupon ends 14 Nov,
  Kavya's accessories coupon came with the car, Suresh's cleaning coupon has expired). The renewal coupon asks what it
  is used on: this renewal (before the payment link, on a quote) or a job card or bill. Coupons past their date show Expired.
  Codes include the issue date, so two coupons of the same kind each have their own.
- **Service desk: Redeem a coupon.** A card on the service desk finds a customer's coupons by code, reg no, name or the
  last 4 digits of the mobile; with nothing typed it lists coupons ending in the next 7 days.
- **Reminders.** Coupons within 30 days of their end show "Ends in N days" and a Remind customer button (WhatsApp
  "Coupon reminder", or "Coupon ending soon" in the last week). Telecallers get "Coupons ending this week" in Alerts. Automatic reminders already sent count, so nobody reminds twice.

### Coupon messages (Admin → Messages)

A new journey stage, **Coupons**, with 12 steps and 16 templates (9 WhatsApp, 7 SMS) (search "coupon" in Templates):

| When | WhatsApp | SMS (DLT) | Mode |
| --- | --- | --- | --- |
| Policy issued with coupons | Coupons issued with the policy | Coupon issued | Automatic |
| Staff tap Send OTP | (none: WhatsApp's fixed OTP wording says never to share the code, but here the customer reads it out) | Coupon OTP: "Share it only at our counter or on a call from {desk number}" | Always on |
| Coupon redeemed | Coupon used ("This was not me" button) | Coupon used | Always on |
| Wrong OTP 3 times | | Coupon OTP tried 3 times | Always on |
| 30 days before a coupon ends | Coupon reminder | | Automatic |
| 7 days before | Coupon ending soon | Coupon ending · 7 days (service explicit: needs consent) | Automatic |
| 1 day before | | Coupon ends tomorrow (service explicit) | Automatic |
| Service due, coupon unused | Service due · coupon to use | | Automatic |
| Renewal coupon held, 15 days before expiry | Renewal coupon to use | | Automatic |
| A manager removes a coupon | Coupon withdrawn | Coupon withdrawn | Always on |
| New or lost customer, first call | Welcome offer (only with WhatsApp consent) | | One tap |
| 2 days after a coupon is used | Thanks for using your coupon | | Off |

"Always on" steps protect the customer, so they cannot be switched off. The OTP goes by SMS only. The "Coupon
withdrawn" message gives no reason (the reason is the staff's note to the manager). Reminders and offers are Marketing templates on WhatsApp, so
they follow the quiet hours and caps in Sending rules. Each event is logged in the lead's History under the template's
name (Coupon OTP, Coupon used, Coupon issued, Coupon withdrawn, Coupon reminder).

Not done yet: real SMS sending and OTP expiry (the backend), automatic sending of the dated reminders (the journey
shows them; the backend schedules them), and the service desk's redeem button on a car card.

## Locations, modules and bulk changes (Dec 2026)

Rules live in `src/mobile/locations.ts` (tested in `locations.test.ts`). The board reads them via `this.loc()`.

**Locations** (Admin → Locations, desktop and phone). Every location has a **type**: Showroom, Workshop or Insurance. The sample has a showroom, a workshop and an insurance desk in each of Kukatpally, Gachibowli and Secunderabad. Miyapur workshop opened in Oct 2026.
- A showroom or workshop makes renewal leads (cars sold, cars serviced). It **sends them to one insurance location** ("Leads go to"). The telecallers mapped to that insurance location then call them, by the lead rules.
- Miyapur workshop starts unmapped, so its leads wait. The page warns about this, and Lead rules and Data upload say why the leads are waiting.
- Where a lead comes from: service leads come from the area's workshop, sales leads from its showroom, and the rest (own renewals, winbacks) from its insurance desk. An area without that kind of location uses the one it has.
- The lead rules are now set per insurance location (they were per branch). The base rule is "every active telecaller at the insurance location".
- Guards:
  - An insurance location cannot change type while showrooms or workshops send leads to it, or while it is the only insurance location for some telecaller.
  - A workshop cannot change type while it is the only workshop for some service advisor.
  - A new location needs a name that is not already used, and an area.
- Changing where leads go affects new leads only. Leads already given out stay where they are. Every change is logged in Activity.
- Managers without admin access can read this page but cannot change it.

**Modules**. One login per person, with modules switched on per person: **Sales** (showroom enquiries and bookings), **Insurance** (renewals, quotes, payments) and **Service** (service desk, job cards, coupons).
- Each module needs a location of its kind: Sales needs a showroom, Insurance needs an insurance location, Service needs a workshop.
- A telecaller needs Insurance, and a service advisor needs Service.
- Only telecallers with the Insurance module get leads.
- Defaults:
  - Telecallers, Ravi and the field executives: Insurance.
  - Naresh: Service.
  - Vikram (general manager): all three modules, at every location.
- In this prototype a module is recorded and checked, but it does not yet hide screens. That needs real sign-in.

**Location details** (modelled on the sales CRM). Each location has an address (required), a Google Maps link (must start with https), contact numbers 1 and 2, WhatsApp numbers 1 and 2, and an email ID. Phone numbers are 10 digits, with an optional +91 or 0 in front. **Edit** on a row, or **+ Add a location**, opens a full form in place of the list, with "← Back to locations". The list can be filtered by type (All, Showrooms, Workshops, Insurance).

**People** (Admin → Team). The Branch column is replaced by Modules and Locations. A person can work at several locations; Gopi, for example, collects payments in Kukatpally and Miyapur. More than three locations show as counts, such as "All: 3 showrooms, 4 workshops, 3 insurance desks".
- Filters: search by name or mobile, role, location and module, with a count ("2 of 8 people").
- **+ Add a person** and **Edit** open a full form in place of the list:
  - name, role and reports to (new people only)
  - mobile (they sign in with it; 10 digits, not already used) and email ID
  - privileges, modules, and locations grouped by type
- **Deactivate / Reactivate** is in the form. A deactivated person cannot sign in and shows as Inactive. You cannot deactivate yourself or the last person with admin access.

**Privileges.** On top of the role, a person can have:

| Privilege | What it allows | Who can have it |
|---|---|---|
| Admin | The Admin menu: team, locations, lead rules, targets, messages, payouts, wallet and security | Managers only |
| Uploader | Data upload: add renewal lists. Without it the Data upload tab is view only | Anyone |
| Reports | Download Stats and lead lists as spreadsheets | Anyone |

- Sample: Vikram has all three; Ravi has Uploader and Reports.
- The Team table has Uploader and Reports chips that an admin can switch on and off; Admin keeps its switch.
- Security → Downloads is now "People with the Reports privilege" or "Nobody".
- There is always at least one person with admin access. Every change is logged in Activity.
- A new telecaller is added to the lead rules, targets and Move leads straight away. Their languages default to Telugu and English.
- The phone's team list shows each person's modules and locations under their role.

**Bulk changes.** Tick rows, pick one change, then Apply. Anyone the change does not suit is skipped, and the skip message says why, for example "Naresh: pick at least one location". The rest are changed and logged in one line. What is built now:

| Section | Bulk change |
|---|---|
| Team | Add or remove a location, add or remove a module, give or take away a privilege, set status (Active / On leave), set who they report to, payment pickups on or off |
| Locations | Send the leads of several showrooms or workshops to one insurance location |
| Targets and alerts | "Same for everyone": one policy target and call target, applied to every telecaller |

Proposed for the other sections, not built yet:

| Section | Proposed bulk change |
|---|---|
| Team | Import people from a CSV file (name, mobile, role, modules, locations), checked row by row like Data upload |
| Lead rules | Replace one telecaller with another in every rule (when someone leaves); pause or resume several rules |
| Approvals | Approve several discount requests at once, all within the limits. Coupon removals stay one at a time because each needs a note |
| AI calling | One start day for every lead type |
| Targets | Raise or lower every target by a percentage |
| Insurers | Tick insurers to turn them on or off, or set one payout % for several |
| Messages | Tick journey steps to turn them on or off, or move them from WhatsApp to SMS |
| Security | Sign one person out of every device, or sign everyone out |
| Activity | Download the log as a CSV file |

## Left menu and your account (Dec 2026)

Modelled on the sales CRM's Leads menu (All Leads, Call Queue, Follow-Ups, Recent Activity) and its My Account menu (Profile, Password, Language, Email ID, Logout). Today is our call queue and follow-ups, so the rail adds the other two.

**Rail (desktop):** Today (Approvals for managers), **All leads**, **Recent calls**, Stats, Learn, Admin. The dead "Leads" link is gone.

**All leads.** Every lead a person can see: a telecaller sees their own, a manager sees the team's. Renewed leads are included.
- Status chips with counts: All, Hot, Callback, Follow-up, Not connected, Not contacted, Renewed.
- Search by name, model, reg no, mobile or policy no.
- Filters: telecaller (managers only), when the policy ends (already expired, in 15 days, in 16 to 30 days, after 30 days), and sort (policy end, status, name).
- Columns: customer and car, policy end and days left, insurer and policy type, source and renewal number, status, telecaller (managers), last call, next step.
- Open (or the name) opens the lead in Today.
- Download is there only with the Reports privilege.

**Recent calls.** Every call on those leads, by people and by the AI, newest first. Messages are left out.
- Outcome chips: Spoke, Not reached, Not logged.
- Search by customer or remark; filter by who called and by day (today, yesterday, earlier).
- Each row shows the time, duration when known, customer, outcome, remark, and who called. A row opens the lead.

**Account menu.** Clicking the avatar (the initial at top right) opens a menu:
- your name, role, location, mobile and email
- My profile, Password (with when it last changed), Language
- Log out

**My account** has four parts:
- **Profile:** mobile (you sign in with it), email ID (you can change it; it is checked), reports to, modules, locations and privileges. Everything except the email ID is set by an admin in Admin → Team.
- **Password:** current, new and again. It needs 8 or more characters with a letter and a number. Changing it signs out your other devices.
- **Language:** English, Telugu or Hindi for menus and buttons. Customer messages still follow the customer's language. In this sample version the screens stay in English.
- **Signed in on:** this computer and the phone app, with "Sign out of other devices". It also shows the idle sign-out time and the office-only rule from Admin → Security.

**Log out** shows the sign-in screen. Sign-in uses mobile and password. A manager also enters an OTP when Admin → Security has "OTP for managers" on. Signing in with another team member's mobile signs in as that person. An unknown mobile or a deactivated login is refused with a reason.

The phone has all of this too; see the next section.

## Phone: lists, account and admin locations (Dec 2026)

What moved to the phone from the desktop work above, and what did not.

**Menu.** The top of the Menu sheet shows who is signed in (initial, name, role and location) with "My profile, password, language". Tapping it opens **My account**. Below Today (Approvals for managers) come **All leads** and **Recent calls**, then Stats, Learn and Admin. A red **Log out** sits under the list. The service desk app (service advisors and field executives) has the same account row and Log out in its own menu.

**All leads** (phone page). Search, status chips with counts, telecaller (managers only), policy end and order. Cards show the name, car, status tag, policy end with days left, insurer, type and source, the telecaller for managers, the last call and the next step. Clear filters and Download (Reports privilege) work as on the desktop. Tapping a card opens the lead; Back returns to All leads, not to Today.

**Recent calls** (phone page). Search, outcome chips (All, Spoke, Not reached, and Not logged when there are any), called by and when. Cards show the outcome and caller as tags, the outcome text and the remark. Tapping one opens the lead; Back returns to Recent calls.

Selects on these two pages drop "Sort:" and "Called by" from their options, because the label above the select already says it.

**My account** (phone page). The same profile, email ID, password, language and devices as the desktop, with "This phone · Autoprism app" listed first. **Log out** asks first ("Log out?"), then shows the sign-in screen.

**Sign-in** (phone). Full screen: mobile and password, then the OTP for a manager when Admin → Security asks for it. "Use another number" goes back. Signing in closes any open lead, sheet or menu so the new person starts on their own home.

**Admin → Locations** (phone tab, after Team). The warning when a workshop or showroom is not mapped, "Where leads go" (each insurance desk, its leads this week, what feeds it and who calls), type chips and a card per location with its address, contacts and people. An admin sets **Leads go to** right on the card and can **Edit** or **+ Add** a location in a full-page form with every field the desktop has. A manager without admin access sees the same page read-only.

**Admin → Team on the phone.** "+ Add" opens a full-page **Add a person** form (name, role, reports to, mobile, email ID, privileges, modules and locations), and each person card has **Edit details**. The form checks the same things as the desktop (name, 10-digit mobile, at least one location) and Deactivate asks first.

**Desktop only, on purpose:**
- **Bulk changes** (tick many people or locations, then change them together). They need a wide table to see what you are changing; on a phone the risk of changing the wrong rows is high, and admins do this rarely, at a desk.
- **Downloads** other than All leads: a spreadsheet is not much use on a phone.
- The Insurers, Data upload, Wallet, Security and Daily report admin tabs (as before).

## Board and Approvals for managers (Dec 2026)

A first separate Board page (key numbers, renewals, funnel, upsell, team and approvals on one screen) was too much at once and sat beside the
Stats dashboard instead of building on it. It is replaced by this:

- **Board is the Stats dashboard.** For the manager and the admin the rail shows **Board** (it opens Stats; the separate Stats link is hidden)
  and **Approvals**. They land on Board. Telecallers keep Today and Stats as before.
- **Two tabs:** **Lead status** and **Calling performance** (Team today, Calling, Leaderboard; Kukatpally outlet). The admin's separate All outlets
  tab is gone from the desktop; the phone keeps it. Old tab links open the tab that now holds them.
- **Lead status, top to bottom:** two key numbers (**Total policies issued** against target; **Premium collected** split into Gross premium,
  Add-ons and Taxes; premiums include GST, so tax is premium minus premium ÷ 1.18), then **Lead status** of the policies due (Due, Attempted,
  Contacted, Follow-up, Converted, Lost, Not reachable, each as number and share of Due, in total and by lead type, with target renewal rate
  and achievement), then **Outlets** (admin access, same columns), then mix and upsell and add-on take-up, then the older overview sections
  (for the admin under "Kukatpally outlet in detail"). The admin's numbers cover all three outlets; a manager's cover their own.
- **Attempted** is at least one call; **Follow-up** is spoke and still open; **Not reachable** is called, never answered. Due = Converted + Lost +
  Follow-up + Not reachable + not called yet. Converted counts policies due in the period; policies issued also counts early and late renewals.
- **Every filter applies:** Today, This month, Last month, **Custom** dates, lead type, AI assisted, policy type and caller.
- **No income or cash-with-accounts figures** are shown (desktop and phone): the product does not have that data. Payment pickups keep
  their rows and the "Accounts has it" action.
- **Approvals is its own page**, a table: Customer, Policy (insurer, premium, days to expiry), Asked for, Why it needs approval, Caller's reason
  (with who asked and when), and the decision (Approve, Decline, Change; or who it waits for). Clicking a row opens the lead.
- **One panel per action.** Nothing to fill in until a button is pressed. **Decline** opens the reason box with reasons for declining only, and
  declines on a second press once a reason is there. **Change** shows the discount and coupons you approve, with an optional note that becomes
  required once you change something, and notes for approvals only. Cancel closes either. The phone cards work the same way.
- Ready-made notes name the action or condition ("Offer up to your own 5% first, then ask again"), and only appear when they apply.
  Waiting and Decided tabs; the approved-this-month line at the bottom.
- Both pages sit in a centred white sheet (up to 1320px) with the page tint on each side. Below about 1480px the approvals table wraps text and the buttons.
- On the phone the manager's home is the dashboard; Back on it does not bounce to Today.
- Telecallers keep their four overview tiles. Files: `src/desk/lead-status.html`, `upsell.html`, `team-today.html` and `approvals-page.html`, placed by rules in `src/desk/inject.ts`; numbers
  from the `bd` block in `prototype/V35.dc.html` (it follows `stPer`, `stFrom`, `stTo` and `stF`).

## Admin brought in line with the sales CRM (Dec 2026)

A side-by-side review of the sales CRM's admin and ours found that ours goes further in lead rules, locations, AI calling, approvals and insurers, but was missing some basics. This round adds them:

- **Page header on every admin tab**: the tab's name and one line on what it is for, like the sales CRM's page header. "Team" is now **Users and roles**; "Activity" is now **Recent changes** (phone too).
- **Confirmations for steps that are hard to undo.** They use the same dialog as the rest of the app:
  - Deactivating a login (from the person form) says how many open leads the person has and where they will go, and suggests Move leads first.
  - Marking a telecaller as left from the status column does the same.
  - Move leads says who the leads go to.
  - Turning off a template used in the journey lists the steps it stops.
  - Deleting a template.
- **Recent changes**:
  - Each entry records the admin area it was made in. Older entries get one from their wording.
  - Filter by area and by person, 25 at a time with "Show more", and download what is shown as CSV.
- **Templates**:
  - **+ New template** (name, channel, category, wording).
  - An **Email** channel, with a subject line and two built-in emails: the policy copy and the quote.
  - Each SMS template has its **DLT template ID** (19 digits, checked). Each WhatsApp template has its **WhatsApp template name** (used once on WhatsApp Business).
  - **Turn off / Turn on**. Messages that protect the customer cannot be turned off. A step whose templates are all off shows "Not sent: template turned off".
  - Templates you added can be deleted.
- **Messages → Sender details** (the sales CRM's provider details). Each channel shows Ready or Incomplete, with the reason:
  - **SMS**: provider, DLT portal, entity ID, sender ID.
  - **WhatsApp**: own numbers, or the WhatsApp Business account, number and display name.
  - **Email**: from name, from address, reply-to, and a domain check (SPF and DKIM).
- **Security**: the grievance officer now has a phone and an email as well as a name.
- **Targets and alerts**: renewal rate targets by lead type (see the Board).

Still open from the review:
- bulk user import
- campaigns to a filtered list
- signing other people out
- a dealership details page (broker, MISP, IRDAI)
- editable add-on and coupon lists
- leave dates and working hours
- scheduled reports
- side sheets in place of inline forms
