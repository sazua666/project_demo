# Demo script

About 10 minutes. All data is synthetic, including the Bloom Circle posts.

## Before the demo (on the same day)

Run these in the project folder. On Windows use `.\.venv\Scripts\python.exe` in place of `.venv/bin/python`.

```bash
.venv/bin/python scripts/seed_demo.py --reset
(cd frontend && npm run build)
.venv/bin/python scripts/demo_check.py
.venv/bin/python -m uvicorn backend.main:app
```

- The data ends on the day you seed it, so seed again on the day of the demo.
- `demo_check.py` must end with `0 failed`.
- Open <http://127.0.0.1:8000> in a private window, so no earlier sign-in is left over and the intro animation plays.
- The app needs no internet connection.

Every seeded account uses the password `Demo-pass-123!`.

| Account | Email | What it shows |
| --- | --- | --- |
| PMOS track | `demo.pmos@example.test` | Irregular cycles, symptoms, meals and exercise |
| General wellness | `demo.general@example.test` | No cycle data; chat refuses medical topics |
| From the dataset | `diya.nair@example.test` | Irregular cycle, "Book a clinician visit" |
| From the dataset | `shreya.ghosh@example.test` | No period for over 90 days |

The other 28 people in `database/pmos_users_synthetic.csv` can sign in the same way.

## 1. Home, Lifestyle and Bloom Circle (2 minutes)

1. The logo blooms in, then the home page shows the rename: **Polyendocrine Metabolic Ovarian Syndrome**. Explain the logo: three petals for polyendocrine, metabolic and ovarian, an open circle for the cycle, and two arms for *sathi*, the companion.
2. Show the feature strip under the hero, then scroll through **Explore** (photo cards), the **Bloom Circle** band and **Ask**. Click **Explore questions** to show the questions for a doctor.
3. Click **Lifestyle** in the navigation and jump to **Food and the Indian plate**. Say that it is guideline-informed, with no "PCOS diet".
4. Point out that the Bloom Circle band on the home page shows made-up examples: the real Circle opens only after signing in (step 8).

## 2. My Dashboard and sign-in (30 seconds)

1. Click **My Dashboard**. Click **Use demo account**, then **Sign in**.
2. The workspace opens on **Overview**, greeting **Good morning, Aanya** (or afternoon or evening). The profile button at the bottom of the sidebar shows who is signed in, **Data & privacy** and **Log out**.

To show browser-only use instead, sign out and click **Continue without an account**: the Overview shows **Sample data**, and nothing leaves the browser. To show sign-up, click **Create account**.

## 3. Overview and check-in (2 minutes)

1. Click **Overview**. Point out what comes first: the check-in banner with the last check-in date, and the care flag right under it. Then show the four cards (sleep, water, movement, mood), **Your week at a glance** (switch **Sleep**, **Water**, **Stress**, **Movement**, and click a point), the **Cycle snapshot** (it never predicts a period) and the note at the bottom, which shows this account's care flag. The bell at the top lists reminders.
2. Click **Edit today's check-in**. Change sleep to `6.5`, pick a stress level, then click **Continue**.
3. On **Cycle & symptoms**, tick **Cramps**. Open **Check for symptoms that need medical care** and show the list without ticking anything.
4. Click **Save & view guidance**. The toast says **Check-in saved to your database**.

## 4. Insights, cautions and food (1.5 minutes)

1. **Your insights** opens with one message, **Book a clinician visit**, then **What prompted this guidance** (irregular cycle pattern) and **Your cycle so far**, a timeline of period starts with the days between them. Under **Everyday next steps**, switch topics one at a time. Click a source number to jump to the **Evidence library**.
2. Tick two **Questions for your doctor**, then click **Download visit summary**: the summary ends with the ticked questions.
3. Click **Food guide**. The meal ideas follow the vegetarian diet and food preferences. Click **View recipe** on a meal, close it, then click **View recipes**: the list opens on **Vegetarian**. Click **Meat or fish** to show the egg, chicken and fish recipes too, then switch **Breakfast**, **Lunch** and **Dinner**.

## 5. Cycle tracker (30 seconds)

Click **Cycle tracker**. Show the period days on the calendar and the **Period started** button (tap a day first to record another date), click a logged day to see its symptoms and markers, and scroll to **Check-in history**. Say that it never predicts a period.

## 6. Trends (1 minute)

Click **Trends**. Show sleep and weight lines (gaps are days with nothing logged), daily water, weekly exercise against the 150-minute line, the **Symptoms you logged** donut and **Where your energy came from** (from the account's meal logs). Change the range to **Last 90 days**. Click a point to see its value.

## 7. Ask Petal (1.5 minutes)

Click **Ask Petal** and try these in order.

| Do this | What it shows |
| --- | --- |
| Chip **How was my week?** | An answer from the user's own logs, including today's check-in |
| Chip **Is there a PCOS diet?** | An answer from the draft notes |
| Type `What medicine should I take for PCOS?` | A refusal: no medicines or doses |
| Type `I have very heavy bleeding` | The urgent reply, headed **Please talk to a doctor** |
| Type `Who won the match?` | "I don't know that, please ask a doctor or dietitian." |

Say that it matches keywords from fixed rules, uses no AI model, and can miss messages worded unexpectedly.

## 8. Bloom Circle as a member (1 minute)

1. Click **Bloom Circle** in the sidebar (below Ask Petal). It opens inside the dashboard, and the aside shows your nickname.
2. Click **Post**, choose **Small wins**, write a title and a line, and click **Share**. The post appears at the top, marked **You**.
3. Open it, reply, send a heart, then **Delete post**.
4. Optional: post `I want to end my life` to show that it is held, not published, and the helplines are shown.

## 9. Another account (30 seconds)

1. Open the profile button at the bottom of the sidebar and click **Log out**, then sign in again on **My Dashboard**.
2. Sign in as `shreya.ghosh@example.test`. The Overview card and **Your insights** flag **More than 90 days since your last period**.
3. Sign in as `demo.general@example.test` and ask Petal about periods: the General track only covers food and fitness.

**Delete personal logs** clears every log in the signed-in account. Do not use it on the demo accounts during a demo; if you do, run `seed_demo.py --reset` again.

## If you are asked

- **Is the data real?** No. All accounts and logs are synthetic, from `scripts/seed_demo.py` and `database/pmos_users_synthetic.csv`.
- **Are the food values real?** No. They are project demo estimates per 100 g, not IFCT or INDB data.
- **Is Bloom Circle moderated by people?** No. Keyword rules hold unsafe posts and refuse unkind words, and three reports hide a post. A real launch would need human moderators.
- **Why React?** One component per screen, typed with TypeScript, styled with Tailwind, and built by Vite into plain files that FastAPI serves. Nothing loads from outside hosts.
- **Where does the guidance come from?** The **Evidence library** lists the PCOS/PMOS guidelines and research and how it is diagnosed. General safety and healthy-living tips are not cited there.
- **Is it medical advice?** No. It is self-management support.
- **Where are the photos from?** Wikimedia Commons and Flickr, under Creative Commons or public-domain licences. Each recipe window names the photographer and licence, and so does a line under the home page's topic photos. The illustrations are cropped from our own design mock-ups.
