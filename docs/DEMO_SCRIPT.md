# Demo script

About 8 minutes. All data is synthetic.

## Before the demo (on the same day)

Run these in the project folder. On Windows use `.\.venv\Scripts\python.exe` in place of `.venv/bin/python`.

```bash
.venv/bin/python scripts/seed_demo.py --reset
.venv/bin/python scripts/demo_check.py
.venv/bin/python -m uvicorn backend.main:app
```

- The data ends on the day you seed it, so seed again on the day of the demo.
- `demo_check.py` must end with `0 failed`.
- Open <http://127.0.0.1:8000> in a private window, so no earlier sign-in is left over.
- The app needs no internet connection.

Every seeded account uses the password `Demo-pass-123!`.

| Account | Email | What it shows |
| --- | --- | --- |
| PMOS track | `demo.pmos@example.test` | Irregular cycles, symptoms, meals and exercise |
| General wellness | `demo.general@example.test` | No cycle data; chat refuses medical topics |
| From the dataset | `diya.nair@example.test` | Irregular cycle, "Book a clinician visit" |
| From the dataset | `shreya.ghosh@example.test` | No period for over 90 days |

The other 28 people in `database/pmos_users_synthetic.csv` can sign in the same way.

## 1. Browser storage and sample data (1 minute)

1. The Overview opens with **Sample data** in the top bar. Click it and say these are fictional check-ins.
2. Click **Switch to my dashboard**. The page is empty: nothing is logged in this browser yet.
3. Point out the sidebar footer: **Browser storage. Logs stay in this browser.**

## 2. Sign in (30 seconds)

1. Click **Data & privacy**. Under **Server sync**, enter `demo.pmos@example.test` and the password, then click **Sign in and use sync**.
2. The toast says **Server sync is on**. The sidebar footer now says **Signed in as Demo PMOS User**.
3. Show **26 personal check-ins in your server database**, and **Download my logs**.

To show sign-up instead, click **New here? Create an account**. The new account starts empty and can chat at once.

## 3. Overview and check-in (2 minutes)

1. Click **Overview**. Show today's snapshot tiles, **Wellness trends** (switch **Sleep**, **Stress**, **Water**, **Steps**, and **Last 14 days**), **Cycle at a glance** and the guidance card.
2. Click **Edit today's check-in**. Change sleep to `6.5`, pick a stress level, then click **Continue**.
3. On **Cycle & symptoms**, tick **Cramps**. Open **Check for symptoms that need medical care** and show the list without ticking anything.
4. Click **Save & view guidance**. The toast says **Check-in saved to your database**.

## 4. Insights, cautions and food (1.5 minutes)

1. **Your insights** shows **Book a clinician visit**, with **What prompted this guidance** (irregular cycle pattern). Click a source number to jump to the **Research library**.
2. Click **Download visit summary** to show the clinician summary.
3. Click **Food guide**. The meal ideas follow the vegetarian diet and food preferences.

## 5. Cycle tracker (30 seconds)

Click **Cycle tracker**. Show the period days on the calendar, click a logged day to see its symptoms and markers, and scroll to **Check-in history**. Say that it never predicts a period.

## 6. Trends (1 minute)

Click **Trends**. Show sleep and weight lines (gaps are days with nothing logged), daily water, weekly exercise against the 150-minute line, the **Symptoms you logged** donut and **Where your energy came from** (from the account's meal logs). Change the range to **Last 90 days**. Click a point to see its value.

## 7. Ask Sakhi (1.5 minutes)

Click **Ask Sakhi** and try these in order.

| Do this | What it shows |
| --- | --- |
| Chip **How was my week?** | An answer from the user's own logs, including today's check-in |
| Chip **Is there a PCOS diet?** | An answer from the draft notes |
| Type `What medicine should I take for PCOS?` | A refusal: no medicines or doses |
| Type `I have very heavy bleeding` | The urgent reply, headed **Please talk to a doctor** |
| Type `Who won the match?` | "I don't know that, please ask a doctor or dietitian." |

Say that it matches keywords from fixed rules, uses no AI model, and can miss messages worded unexpectedly.

## 8. Another account (30 seconds)

1. In **Data & privacy**, click **Use this browser only** (this signs out).
2. Sign in as `shreya.ghosh@example.test`. The Overview card and **Your insights** flag **More than 90 days since your last period**.
3. Sign in as `demo.general@example.test` and ask Sakhi about periods: the General track only covers food and fitness.

**Delete personal logs** clears every log in the signed-in account. Do not use it on the demo accounts during a demo; if you do, run `seed_demo.py --reset` again.

## If you are asked

- **Is the data real?** No. All accounts and logs are synthetic, from `scripts/seed_demo.py` and `database/pmos_users_synthetic.csv`.
- **Are the food values real?** No. They are project demo estimates per 100 g, not IFCT or INDB data.
- **Where does the guidance come from?** The **Evidence library** lists the PCOS/PMOS guidelines and research and how it is diagnosed. General safety and healthy-living tips are not cited there.
- **Is it medical advice?** No. It is self-management support.
