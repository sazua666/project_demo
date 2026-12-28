# Demo script

About 11 minutes. All data is synthetic, including the Bloom Circle posts.

## Before the demo (on the same day)

Run these in the project folder. On Windows use `.\.venv\Scripts\python.exe` in place of `.venv/bin/python`.

```bash
.venv/bin/python scripts/seed_demo.py --reset
(cd frontend && npm run build)
.venv/bin/python scripts/demo_check.py
.venv/bin/python -m uvicorn backend.main:app
```

- The demo account refreshes itself to end today. The other accounts end on the day you seed them, so seed again on the day of the demo.
- `demo_check.py` must end with `0 failed`.
- Open <http://127.0.0.1:8000> in a private window, so no earlier sign-in is left over and the intro animation plays.
- The app needs no internet connection.

Every seeded account uses the password `Demo-pass-123!`.

| Account | Email | What it shows |
| --- | --- | --- |
| PMOS track | `demo.pmos@example.test` | 105 days of logs, regular cycles with an estimate of the next period, meals and exercise |
| General wellness | `demo.general@example.test` | No cycle data; chat refuses medical topics |
| From the dataset | `diya.nair@example.test` | Irregular cycle, "Book a clinician visit" |
| From the dataset | `shreya.ghosh@example.test` | No period for over 90 days |

The other 28 people in `database/pmos_users_synthetic.csv` can sign in the same way.

## 1. Home, Lifestyle and Bloom Circle (2 minutes)

1. The logo blooms in, then the home page shows the rename: **Polyendocrine Metabolic Ovarian Syndrome**. Explain the logo: three petals for polyendocrine, metabolic and ovarian, an open circle for the cycle, and two arms for *sathi*, the companion.
2. Show the feature strip under the hero, then scroll through **Your data is yours** (the privacy promises), the **Bloom Circle** band and **Ask**. Click **Explore questions** to show the questions for a doctor.
3. Click **Lifestyle** in the navigation and jump to **Food and the Indian plate**. Say that it is guideline-informed, with no "PCOS diet".
4. Point out that the Bloom Circle band on the home page shows made-up examples: the real Circle opens only after signing in (step 8).

## 2. My Dashboard and sign-in (30 seconds)

1. Click **My Dashboard**. Click **Use demo account**, then **Sign in**.
2. The workspace opens on **Overview**, greeting **Good morning, Aanya** (or afternoon or evening). The profile button at the bottom of the sidebar shows who is signed in, **View profile** (the setup answers, with **Edit profile**), **Data & privacy** and **Log out**.

To show browser-only use instead, sign out and click **Continue without an account**: the dashboard starts empty, and nothing leaves the browser. To show sign-up, click **Create account**.

## 3. Overview and check-in (2 minutes)

1. Click **Overview**. Point out the check-in banner, then the four cards (sleep, water, movement, mood), **Today's plan** (food and movement in short), **Your week at a glance** (switch **Sleep**, **Water**, **Stress**, **Movement** and **7 days**, **4 weeks**, **3 months**, and point at a day), the **Cycle snapshot** with its estimate of the next period, and the note at the bottom. The bell at the top lists reminders.
2. Click **Edit today's check-in**. Change sleep to `5`, pick stress **4**, then click **Continue**.
3. On **Cycle & symptoms**, tick **Cramps**. Open **Check for symptoms that need medical care** and show the list without ticking anything.
4. Click **Save & view guidance**. The toast says **Check-in saved to your database**.

## 4. Insights, today's plan and food (2 minutes)

1. Saving opens **Your insights** on **Your plan for today**. The meals are quick ones and the movement is gentler, and each says why: a short night, a stressful day and cramps. Click a meal to open its recipe.
2. Scroll to **Your week**: pick a day, click **Show other meals**, and open **Why this plan** to show how the calorie aim was worked out.
3. Go on to **Your last 7 days**, **Your cycle so far** and **Body and symptoms**. Under **Everyday next steps**, switch topics one at a time. Click a source number to jump to the **Evidence library**. To show **Book a clinician visit** with **What prompted this guidance**, use `diya.nair@example.test`.
4. Tick two **Questions for your doctor**, then click **Download visit summary**: the summary ends with the ticked questions.
5. Click **Food guide**. Today's three ideas follow the vegetarian diet, and every card shows protein, carbs, fat and the GI level. The collection opens on **Veg**. Switch to **Egg**, **Non-veg** and **All**: the tabs never overlap, and All is the three together.

## 5. Cycle tracker (30 seconds)

Click **Cycle tracker**. Show the period days on the calendar and the **Period started** button (tap a day first to record another date), click a logged day to see its symptoms and markers, click the right arrow to show the dashed days when the next period may start, and scroll to **Check-in history**. Say that it is an estimate from the last three cycles, not medical advice or contraception, and that it is hidden without two complete cycles.

## 6. Trends (1 minute)

Click **Your insights** in the sidebar, then the **Trends** tab. Show the sleep, water, stress and weight lines (gaps are days with nothing logged), weekly exercise against the 150-minute line, the **Symptoms you logged** donut and **Where your energy came from** (from the account's meal logs). Change the range to **90 days**. Point at a day, or use the arrow keys, to see its value.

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

**Delete personal logs** clears every log in the signed-in account. If you use it on the demo account, click **Reset demo** in the profile menu. For the other accounts, run `seed_demo.py --reset` again.

## If you are asked

- **Is the data real?** No. All accounts and logs are synthetic, from `scripts/seed_demo.py` and `database/pmos_users_synthetic.csv`.
- **Are the food values real?** No. They are project demo estimates per 100 g, not IFCT or INDB data. The recipes' macros and GI levels are estimates too, worked out in `docs/recipe_nutrition.md`.
- **Is Bloom Circle moderated by people?** No. Keyword rules hold unsafe posts and refuse unkind words, and three reports hide a post. A real launch would need human moderators.
- **Why React?** One component per screen, typed with TypeScript, styled with Tailwind, and built by Vite into plain files that FastAPI serves. Nothing loads from outside hosts.
- **Where does the guidance come from?** The **Evidence library** lists the PCOS/PMOS guidelines and research and how it is diagnosed. General safety and healthy-living tips are not cited there.
- **Is it medical advice?** No. It is self-management support.
- **Where are the photos from?** Wikimedia Commons and Flickr, under Creative Commons licences. Each recipe window names the photographer and licence, and so does a line under the Food guide photo. The illustrations are cropped from our own design mock-ups.
