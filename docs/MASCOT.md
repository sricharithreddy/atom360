# Kiran, the Autoprism mascot (Dec 2026)

![Kiran waving](../public/brand/mascot/kiran-hello.svg)

## Name and story

**Kiran** (said *KI-run*) means "ray of light" in Telugu, Hindi and Sanskrit. Light goes into a prism and comes out as every colour. Kiran is that ray: the small, friendly helper inside Autoprism who points to the next right call and cheers when a car gets covered.

The name works the same in English, Telugu and Hindi, which suits a Hyderabad dealership and its customers. Kiran is also a common person's name, so wherever the AI acted the app says **"Kiran · AI"**, never just "Kiran". That way nobody mistakes it for a teammate who happens to be called Kiran.

## How it is drawn

- **Body:** the logo's prism as a soft, rounded triangle, filled with the logo gradient running left to right: Ray blue `#4154F9`, Violet `#7B2FF0`, Magenta `#DE1885`, Sunset `#F68D4C`. A light sheen along the left edge echoes the fold in the logo.
- **Face, arms and feet:** Navy `#0B1A47`, the colour of "Auto" in the wordmark.
- **On top:** a short antenna with a four-point spark in Glint `#FFB547`, the "ray" of the name.
- **Cheeks:** a soft pink, `#FF8FB8` at 60%.

## Files

All are SVG, 240 × 240, in `public/brand/mascot/`. Once deployed they are served at `/brand/mascot/<file>`.

| File | Pose | Use it for |
|---|---|---|
| `kiran-hello.svg` | Waving | Sign-in, someone's first day, the Learn page |
| `kiran-call.svg` | Headset | The AI caller: calls the AI made, AI calling settings |
| `kiran-shield.svg` | Shield with a tick | A policy renewed or a payment received; the customer's payment link once paid |
| `kiran-cheer.svg` | Arms up, confetti | Daily target hit, month closed. At most once a day per person |
| `kiran-search.svg` | Magnifying glass | Empty lists and no search results |
| `kiran-oops.svg` | Worried | Could not save, offline, a Vahan or IIB fetch failed |
| `kiran-badge.svg` | Bust on a light disc | The AI's avatar, next to text, and on dark screens |

The badge is cropped to the head and shoulders so the face still reads at 28 px.

To change the drawing, edit `scripts/mascot.py` (one body, face and palette shared by every pose) and run:

```
python3 scripts/mascot.py public/brand/mascot
```

## How Kiran talks

Short, kind, plain words, the same voice as the rest of the app. One useful thing, then out of the way.

- Empty Today list: "All caught up for now. New renewals show up here."
- Renewal done: "Covered! Sunita's Venue is renewed for another year."
- Could not save: "That didn't save. Check your network and tap Save again."
- AI call, first line: "Namaste, I'm Kiran, an AI assistant calling from Autoprism Motors about your car insurance."

## Rules

**Do**
- Show Kiran in moments: an empty list, a renewal done, a target hit, sign-in, Learn.
- Keep Kiran small in the app: 96 px at most, 28 to 40 px next to text.
- Write "Kiran · AI" wherever the AI acted.
- On dark backgrounds use the badge, because the navy arms disappear on navy.

**Don't**
- Put Kiran on money, OTP, coupon approval or failed-payment screens. Those stay plain and serious.
- Let Kiran pretend to be a person. On calls the AI always says it is an AI assistant.
- Stretch, recolour or rotate Kiran, or block work with it. No pop-ups just for Kiran.
- Use Kiran in place of the logo. The prism logo stays the app icon and favicon.

## Where Kiran would go in the app (not built yet)

| Place | Pose | Size |
|---|---|---|
| Sign-in screen, phone and desktop | Hello | 96 px above the form |
| Today all caught up; All leads or Recent calls with no match | Looking | 96 px with the empty-state line |
| AI calls in Recent calls, the lead's call history, Admin → AI calling | Badge + "Kiran · AI" | 20 to 28 px |
| Renewal marked done, payment received | Covered | 64 px in the confirmation |
| Daily target hit (Stats) | Cheer | 64 px, once a day |
| Save failed, offline, Vahan or IIB fetch failed | Oops | 64 px with the fix |
| Learn page header | Hello | 96 px |
| Customer payment link, once they have paid | Covered | 96 px |
