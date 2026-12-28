# Cycle insight rules (for review)

The code is in `backend/services/cycle.py`. The app records periods and describes them. This code does not predict the next period. The dashboard shows a labelled estimate worked out in `frontend/src/lib/prediction.ts` (last start plus the average of the last three cycles, from two complete cycles). Nothing estimates ovulation or fertility, or diagnoses anything.

## What counts as a cycle

A cycle is the number of days from one logged period start to the next. Four logged starts make three cycles.

## Statistics

Count, mean, sample standard deviation (divides by n − 1), shortest and longest, over all logged cycles. They are shown from 3 cycles. Before that the page says "Log at least 3 cycles for insights."

A period that was not logged makes one cycle look long. The page says so next to the chart.

## Flags and notes

| Rule | When | Shown from |
| --- | --- | --- |
| Outside the commonly cited range | any cycle shorter than 21 or longer than 35 days | 1 cycle |
| Long gap | the last logged period **started** more than 90 days ago | 1 period |
| Bleeding note | the latest period is marked heavy, or lasted more than 7 days (counting both ends) | 1 period |

Flags are not held back until there are 3 cycles.

Bleeding note: "Soaking through a pad or tampon every hour, or bleeding longer than 7 days, means you should contact a doctor."

## Input limits

Dates cannot be in the future or before 2000. The end cannot be before the start. A period longer than 90 days is refused as a typing mistake. Two periods cannot share a day; a period with no end date counts as its start day only.

## Basis, and what is not covered

The 2023 international PCOS guideline, recommendation 1.1.1 (<https://pmc.ncbi.nlm.nih.gov/articles/PMC10505534/>), describes irregular cycles as:

- 1 to under 3 years after the first period: under 21 or over **45** days
- 3 years after the first period to perimenopause: under 21 or over **35** days, or fewer than 8 cycles a year
- from 1 year after the first period: over 90 days for any one cycle

Where this app differs:

- It does not ask when periods started, so it uses 21–35 days for everyone. Some teenagers may be flagged when the guideline would not flag them.
- It does not apply the "fewer than 8 cycles a year" test.
- The 90-day flag here looks at the time since the last logged period. A completed cycle over 90 days is already caught by the range flag.
- The 7-day and every-hour bleeding wording was specified for this project and has not been checked against a source.
- The app does not account for pregnancy, breastfeeding, hormonal treatment or menopause, all of which change cycles.
