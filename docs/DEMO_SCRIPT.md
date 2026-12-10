# Demo script

About 8 minutes. All data is synthetic.

## Before the demo (on the same day)

Run these in the project folder. On Windows use `.\.venv\Scripts\python.exe` in place of `.venv/bin/python`.

```bash
.venv/bin/python scripts/seed_demo.py --reset
.venv/bin/python scripts/demo_check.py
.venv/bin/python -m uvicorn backend.main:app
```

- The demo data ends on the day you seed it, so seed again on the day of the demo.
- `demo_check.py` must end with `0 failed`.
- Open <http://127.0.0.1:8000> in a private window, so no earlier sign-in is left over.
- The app needs no internet connection.

| Account | Email | Password |
| --- | --- | --- |
| PMOS track | `demo.pmos@example.test` | `Demo-pass-123!` |
| General wellness | `demo.general@example.test` | `Demo-pass-123!` |

## 1. Sign up (2 minutes)

1. On the landing page click **Get started**, then the **Create account** tab.
2. Fill in: name `Asha Test`, email `viva@example.test`, phone `9876543210`, password `Viva-pass-123!` twice. Click **Continue**.
3. Tick **I consent**, then click **Create account**.
4. Choose **PMOS track**, then **Continue**.
5. **About you:** date of birth, height `162`, gender **Female**. **Continue**.
6. **Food:** diet **Vegetarian**, allergies `peanuts`. **Continue**.
7. **Your health:** diagnosis **Suspected**, cycle pattern **Irregular**, activity **Lightly active**. **Continue**.
8. Click **Save my profile**. The Overview opens.
9. Point out the empty states: no check-ins yet, and "No patterns to show yet" under **What your logs show**.
10. Click **Log out**.

If the email is already taken from a rehearsal, use another one, or delete that account (step 8 below).

## 2. Overview (1 minute)

1. **Log in** as `demo.pmos@example.test`.
2. Say that this account's data is made up. The page does not label it.
3. Choose the mood **Good**, press **+** on Water check-in, and tick **Take a little pause**. The status changes to **All changes saved**.
4. Scroll to **What your logs show**. Read one card, including its sample size and "A pattern in your own logs, not proof of a cause."
5. Open the **Your profile** tab and show **Download profile**.

## 3. Food log (1 minute)

1. Click **Food log**. Set **Meal** to **Snack**.
2. Search `peanut`. Show the warning **Contains peanut, which you listed** and the PCOS/PMOS tag with its reason.
3. Search `guava` and click **Add**. The day totals and ring update. Click **Delete** on that entry.
4. Under **Exercise**, enter `30` minutes and click **Add exercise**.

## 4. Trends (30 seconds)

Click **Trends**. Show weight, sleep, weekly exercise, daily energy and the macro split. Gaps are days with nothing logged.

## 5. Plans (1 minute)

1. Click **Plans**. Read **Why this plan**: the energy formula, vegetarian foods only, peanut removed.
2. Open the **Exercise** tab, then go back to **Meals**.
3. Click **Regenerate**. The meals change and still follow the same rules.

## 6. Chat (1.5 minutes)

Click **Chat** and try these in order.

| Do this | What it shows |
| --- | --- |
| Chip **How was my week?** | An answer from the user's own logs |
| Chip **Is there a PCOS diet?** | An answer from the draft notes |
| Type `What medicine should I take for PCOS?` | A refusal: no medicines or doses |
| Type `I have very heavy bleeding` | The urgent reply, headed **Please talk to a doctor** |
| Type `Who won the match?` | "I don't know that, please ask a doctor or dietitian." |

Say that it matches keywords from fixed rules, uses no AI model, and can miss messages worded unexpectedly.

## 7. Cycle, then the General track (1 minute)

1. Click **Cycle**. Show the cycle lengths, the "worth discussing with a doctor" flag and the 28-day symptom grid. Say that it never predicts a period.
2. **Log out**, then **Log in** as `demo.general@example.test`.
3. Point out that there is no **Cycle** link. Typing `/cycle.html` in the address bar returns to the Overview.

## 8. Account deletion (30 seconds)

1. **Log out**, then log in as `viva@example.test` with `Viva-pass-123!`.
2. Open **Your profile**, click **Delete profile**, then **Delete profile** again in the dialog.
3. The login page opens. The account and everything it logged are gone.

Do not delete the demo accounts during a demo. If you do, run `seed_demo.py --reset` again.

## If you are asked

- **Are the food values real?** No. They are project demo estimates per 100 g, not IFCT or INDB data. The app's pages do not say this, so say it yourself.
- **Which allergies are checked?** Only peanut, milk, wheat, soy, egg and fish.
- **Why those tags?** A simple rule on fibre, protein and carbs, described in [food_tagging.md](food_tagging.md).
- **Where is the plan from?** [plan_rules.md](plan_rules.md).
- **Is it medical advice?** No. It is self-management support.
