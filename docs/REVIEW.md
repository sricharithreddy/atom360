# Product review, December 2026

A review of the whole product, not only the code: what each screen is for, whether Admin and Stats cover what a dealership needs, and whether the words are plain. Five roles looked at the running app and argued it out. This file records the discussion, what was changed, and what is still open.

**How it was done.** The CEO, product manager and insurance-market view are one reviewer. The designer, the insurance manager and the dealer owner are separate reviewers who each used the running app (desktop and phone) in that role and reported back. They are role-played reviews, not interviews with real people. Their strongest lines are quoted below. Three more reviewers covered the telecaller desktop, the manager and admin screens, and the phone, service desk and field app.

## 1. The discussion

### "Why is Scan policy on the desktop? And where is SMS?"

**CEO:** Two questions from the owner started this. A camera button on a desktop is odd, and a renewal tool in India with no SMS is missing its fallback.

**Product manager:** Scan policy on the desktop is really "upload the PDF the customer sent on WhatsApp". It sat beside "New enquiry", so there were two doors into the same room. One button, "+ Add lead", with two choices inside: upload the policy copy, or type it in.

**Insurance manager:** SMS is not optional. Half my older customers read SMS first, and the payment link must reach them when WhatsApp fails.

**CEO:** SMS in India is not free text. The sender ID and every template are registered on DLT, so the caller cannot edit the words. The composer shows the registered wording, the character count and the cost, and sends from the dealership's sender ID with one desk number in it.

**Decision:** done. One "+ Add lead" button. SMS is a channel on every lead (card, lead header, composer) on desktop and phone.

### "Is the Admin login covering everything?"

**Dealer owner:** "There is no screen for me. Stats shows one outlet, it does not say which, and it never shows my income."

**Product manager:** He is right. Payout and what insurers owe sat inside Admin → Insurers, which is a settings page. The owner's first questions were answered in settings.

**Dealer owner:** I want one screen, all outlets: renewed today and this month against target, premium, my income and what insurers still owe me, how many of my own customers I kept, how many I lost and to whom, policies ending in 3 days that nobody has called, cash and cheques with my staff, and what I spent to earn it.

**Designer:** Eight numbers, each with one plain sentence under it, then the same columns outlet by outlet. It must work on his phone, because that is where he will look.

**Decision:** done. Stats → **All outlets** is the first tab the Admin sees, on desktop and phone. The daily report carries the same lines. The other tabs now name the outlet they show.

### "Are the reports truly covering everything?"

**Insurance manager:** "Good calling tool, but it stops at 'agreed'. My job starts there." Paid but not issued, premium collected against premium remitted, endorsements, cancellations. None of it is here.

**Insurance manager:** "I cannot send the principal or Hyundai anything. No export anywhere in Stats."

**Insurance manager:** "The field boy marks his own cash as handed over. No."

**CEO:** Three different sizes of problem. Export is small: do it now. Cash confirmation is small and important: the person who carried the cash must not be the one who closes it. The money trail after "agreed" (collected, received by accounts, remitted to the insurer with UTR, policy issued, with ageing) is a real module and needs the backend.

**Product manager:** One related fault we found ourselves: issuing a policy from the phone-style sheet did not change the lead at all. That one is fixed, so the lead now shows link sent, paid, policy issued and copy sent, with history.

**Decision:** Download on every Stats tab, done. Accounts confirmation by a team lead or admin, done. Issue policy writes to the lead, done. The full money trail is next, and needs an accounts login.

### "Would this pass an IRDAI audit?"

**Insurance manager:** "Discount from our payout, sponsored insurer, 10 insurers on a corporate agency: IRDAI audit would hurt."

**CEO:** Agreed on all three, and they are wording as much as logic.
- "A bigger discount lowers your payout" reads as giving the customer part of the commission, which the Insurance Act does not allow. The discount is the insurer's own.
- "Sponsored insurer" suggests an insurer pays for the calling. What the dealer actually does is put one insurer's renewals first because of a monthly commitment. It is now "Priority insurer", and it says the customer still chooses.
- The first pass assumed a corporate agent (at most 9 general insurers). The owner has since said the dealer sells as a MISP under an insurance broker, so that limit is gone. See section 4.

**Insurance manager:** "Why does my team lead see payout slabs?" And AI is making the first call to outside lists with no do-not-disturb check.

**Decision:** done for wording, the 9-insurer limit, team leads no longer seeing Insurers, Wallet or Security, AI first call off by default for outside lists, a do-not-disturb row in the upload check, and no download of call recordings. Still for a compliance officer: see section 4.

### "Simplify the wording?"

**Designer:** "We call one person telecaller, caller and owner. Pick telecaller." And "Renewal type means two things on two screens. Reports will be misread."

**Dealer owner:** I do not know what "EXITS AND OPEN · POLICY ISSUED + LOST + STILL OPEN = ALLOTTED" means. Or "round robin".

**Designer:** "Nothing in Admin says Saved. Managers will change a number twice."

**Decision:** about forty strings changed in Admin and Stats (list in section 2), and every Admin change now says "Saved." A full pass to one word per idea across every screen (telecaller or caller; connected or picked up) is next, because it touches the telecaller screens the team already knows.

### "Three screens, three numbers"

**Insurance manager:** "Three screens, three open-lead counts. Which do I quote?" And "26% retention in the demo? Show a desk I'd want to run."

**Dealer owner:** The wallet recharges and spend do not add up to the balance. AI minutes in the wallet are sixteen times what Stats shows.

**CEO:** A demo with numbers that disagree loses the room. Stats said 11 Nov while the leads and wallet said 8 Nov.

**Decision:** done for the date, the wallet, AI minutes, the sent log and retention (own customers kept is now a little over half). Still open: the 12 hand-built sample leads and the generated Stats data are two sets, so "open leads" on Team does not match Stats.

### "Ten tabs"

**Designer:** "Ten tabs follow our features. Seven would follow Vikram's jobs." Team, Leads, AI calling, Messages, Insurers, Wallet, Privacy and sign-in.

**Product manager:** I agree with the direction. It moves things people have learned, so it should be done once, with the owner's say, not piecemeal.

**Decision:** not done. It is the first item in section 4.

### Would they buy it?

**Dealer owner:** "Yes for the manager's desk. Not for me until the one screen exists." That screen now exists.

**Insurance manager:** Not until premium collected equals premium remitted on one screen.

## 2. What changed

**Telecaller**
- One "+ Add lead" button on the desktop; "Scan policy" is gone from the header. Inside: "Upload policy copy" or "Type it in".
- SMS on every lead: registered wording only, character and part count, cost, "Rs" in amounts, one desk number.
- Messages carry the signed-in caller's name and the dealership name. The template list shows only what fits the lead's stage.
- Issue policy updates the lead (payment strip, history, stage), remembers where it stopped, and sends the payment link on WhatsApp and SMS. The sample-only "customer paid" button is marked as a demo control.

**Owner and manager**
- Stats → All outlets (Admin only): eight numbers and an outlet-by-outlet table. Same lines in the daily report.
- Download on every Stats tab, controlled by Security → Downloads, logged in Activity.
- Payment pickups: a collected payment stays in the executive's name until a team lead or admin confirms that accounts has it.
- Team leads no longer see Insurers, Wallet or Security.
- Every Admin change says "Saved."

**Insurance wording**
- Discount limits: "The discount is the insurer's own... never paid from your payout." The switch is now "Never go above the insurer's limit".
- "Sponsored insurer" is "Priority insurer".
- Payout reaches the dealer through the broker: the Insurers card, the income tile, the daily report and the October chase all say so ("Ask broker to chase").
- AI does not make the first call to outside lists by default. Upload check marks numbers on the national do-not-disturb register.
- AI retry line reads as one rule: "at most 3 times in all, at least 4 hours apart, and no more than once a day".
- Call recordings can be played, not downloaded, as Security already said.

**Plain words** (old → new)
- EXITS AND OPEN · POLICY ISSUED + LOST + STILL OPEN = ALLOTTED → WHERE THEY ARE NOW · RENEWED + LOST + STILL OPEN = ALL LEADS
- Avg attempts / lead → Calls per lead
- Outcome logged → Outcome saved
- Right now, whatever period is picked. → Today's count. It does not change with the period.
- Renewal type (for Own renewal, Winback) → Lead type
- To round robin → To the others, in turn
- Earlier renewer first → Same telecaller as last year
- Nothing to move → No leads match. Change the filters.
- Business promised to insurers, and payouts owed → Insurer targets and unpaid payouts
- Recharge on its own → Auto-recharge
- Keep ₹1,000 for customers who are paying → Keep ₹1,000 for payment messages
- Tell the team lead when → Alerts for the team lead
- Recent activity (Wallet) → Wallet statement
- When AI steps in → When AI calls for the telecaller
- Add a detail that fills itself in → Add name, car or date
- Already leads → Already in the CRM
- Still open (coupons) → Unused
- Not handed over → Not yet with accounts
- "Per lead means divided by all leads allotted..." → removed

**Sample data**
- One day (8 Nov 2026) across Stats, leads, wallet and pickups.
- Wallet AI minutes are counted from the calls Stats shows. The statement adds up to the balance.
- AI calling headline figures and the sent log total come from the same data.
- First and second renewals are own damage only. Own customers kept is about half.
- The outlet with no telecaller is now Miyapur, since Stats shows callers at Gachibowli.

## 3. Next (in order)

1. Money trail after "agreed": collected → received by accounts → remitted to the insurer (UTR) → policy issued, with ageing, and an accounts login.
2. Team lead desk on Today: approvals, renewals to check, untouched leads per telecaller.
3. Expiry table by telecaller (45, 30, 15, 7 days, expired, inspection due, bonus lost after 90 days), each cell opening the leads. "Needs attention" and "Why we lost" rows opening their leads.
4. Add a person and add an outlet in Admin. "Left" should move the person's leads. One Move leads tool, with a confirmation.
5. Calling hours set by the Admin, default 9 am to 7 pm (the sample still allows 8 am).
6. Phone Admin: Insurers, Wallet and Security are missing there, with no note saying so.
7. One word per idea on every screen (telecaller, connected, lead type).
8. Telecaller screen faults from the review: view-only leads can still be messaged, "Save and call next" follows data order, empty queue state, retry presets after no answer, quote log uses the edited plan total.
9. One sample data set, so open-lead counts agree between Team, Lead rules and Stats.

## 4. Decisions for the owner

Decided. The owner chose the first two and, with "Make your own decisions", left the rest to the product team:

- **How dealers sell: a MISP under an insurance broker.** Security now shows "MISP under your insurance broker" with a designated person, and "Who may sell insurance" lists each person's MISP sales certificate. The 9-insurer limit is removed (it applies to corporate agents), Future Generali is back on, any insurer the broker works with can be quoted, and payout wording says it is paid through the broker. Third-party payout defaults to nil, with a note to enter the rates from the broker agreement. The broker's name is not invented; it is left for the dealer to enter.
- **WhatsApp is personal.** It goes from each telecaller's own number and every WhatsApp step waits for one tap on the lead. Consequences now in the product: the wallet bills only SMS and AI calls (WhatsApp from a personal phone costs nothing); the sent log shows no delivered, read or replied figures for WhatsApp, because a personal number does not report them; a WhatsApp-only step cannot be set to Automatic; templates show no reply buttons; every WhatsApp message ends with the renewal desk number so the customer keeps the dealership's line when a telecaller leaves; marking someone as Left says their WhatsApp chats stay on their phone. Switching to WhatsApp Business brings back the old behaviour.
- **Admin tabs stay at ten.** Regrouping into seven is clearer but moves things people already know; it is a later change once real users have used the ten.
- **Demo controls stay visible for now.** They are needed to show the roles; they move behind a demo setting before a dealer sees the product.
- **The sample's "today" stays Sunday 8 Nov 2026** (Stats treats it as a working day). Re-dating every lead and history line is too invasive for the value.
- **Payout rates.** The fixed MISP fee caps were withdrawn in 2023 and now follow each insurer's board policy, and IRDAI proposed new commission limits in 2026. A compliance officer should confirm what the payout table may show, including any payout on third party.
- **Discounts and coupons.** Service and accessory coupons given with a policy should be checked against the rebating rule. The product now enforces a ceiling: discount and coupon limits by role, an approval step above them, and a log of every decision (Admin → Approvals). The compliance question of whether coupons are allowed at all stays with the officer.
- **Personal WhatsApp risk.** The insurance manager's point stands: "the customer leaves with her." The desk number on every message reduces it, but a WhatsApp Business number would remove it. Worth revisiting once a dealer has used the product.

Sources for the regulation points: [IRDAI press note on tie-up limits](https://policyholder.gov.in/documents/38105/0/IRDAI%20Press%20Note%20-%20Insuring%20India%20by%202047-%20New%20Landscape%20for%20Insurance%20Sector/a4903e22-02a3-cd63-058f-47808c75a42f), [Corporate agents can now tie up with 9 insurers](https://www.compliancecalendar.in/learn/corporate-agents-can-now-tie-up-with-9-insurers-irdai), [Mondaq notes on MISP distribution fees](https://mondaq.co.uk/india/insurance-laws-and-products/822978/key-notes-general-insurer-|-corporate-agency-and-remuneration--commission), [Business Today on the 2026 distribution proposals](https://businesstoday.in/personal-finance/story/insurance-commissions-may-fall-what-irdais-new-distribution-rules-mean-for-policyholders-557491-2026-09-24).
