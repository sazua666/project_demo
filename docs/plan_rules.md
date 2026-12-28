# How the weekly plan is worked out

The plan comes from fixed rules in `backend/services/plan_engine.py`. All its numbers are in one block at the top of that file. The same inputs always give the same plan. It is general guidance, not medical advice, and no single PCOS diet is claimed.

## Daily energy

`BMR = 10 x weight_kg + 6.25 x height_cm - 5 x age + s`

`s` is +5 for male and -161 for female (Mifflin-St Jeor 1990, derived from adults aged 19 to 78). For non-binary, or when no gender is saved, the app uses -78, the midpoint. That midpoint is a project choice with no published source.

`target = BMR x activity x (1 + goal)`, rounded to 10 kcal, never below 1200.

| Number | Value | Where it comes from |
| --- | --- | --- |
| Activity | mostly seated 1.2, light 1.375, moderate 1.55, very active 1.725 | A widely used convention. **No primary source for these four values was found.** |
| Goal (General track) | fat loss -15%, maintain 0, eat healthier 0, muscle gain +10% | Project design choice, not from a guideline |
| PMOS track | 0 (maintenance) | The 2023 PCOS guideline treats weight loss as an optional, tailored goal. The app does not prescribe it. |
| Floor | 1200 kcal | Project rule. One expert panel table lists 1200-1500 for women and 1500-1800 for men, so it is low for men. |

Age is whole years at the start of the week. Weight is the latest logged weight, however old.

### Safety rules
- Under 18: no calorie target or plan. The formula comes from adults.
- BMI under 18.5 (WHO underweight cut-off): no calorie reduction, with a note to see a doctor.

## Protein and fibre aims

These are aims. The page says when a plan misses them.

| Who | Aim | Source |
| --- | --- | --- |
| PMOS, maintain, eat healthier | protein 0.83 g per kg | ICMR-NIN 2020 |
| Fat loss | protein 1.2 g per kg | Leidy 2015 (1.2-1.6) |
| Muscle gain | protein 1.4 g per kg | ISSN 2017 (1.4-2.0) |
| PMOS | fibre 25 g a day | WHO 2023 carbohydrate guideline (adults generally) |

## Meals

- Breakfast; lunch and dinner each of one grain, one protein and one vegetable; one snack. Eight items a day.
- Foods outside the diet, or containing a listed allergen, are removed first and never come back. Only peanut, milk, wheat, soy, egg, fish and coconut can be recognised, and no food in the demo list is marked with coconut. The app asks everyone who listed an allergy to check the ingredients too.
- For each day the engine builds 150 random menus, using a random generator seeded from the week, variant and profile.
- Each menu starts at one serving per item. One portion at a time is moved by 0.25 (limits 0.75 to 1.5) while that brings the day closer to the target.
- The best menu is chosen by: within 10% of target, then the fibre (PMOS) or protein (General) shortfall in 5 g steps, then the fewest foods already used that week.
- PMOS track: at least 6 of the 8 items each day are tagged friendly (see [food_tagging.md](food_tagging.md)).
- Yesterday's breakfast and protein dishes are not used again today. Lunch and dinner proteins differ.

With 36 demo foods, a day averages about 1,260 kcal at one serving each and cannot go much above 2,500. Larger targets are reported as not met.

## Exercise

Aerobic minutes are "moderate-equivalent": a vigorous minute counts as two.

| Who | Weekly target |
| --- | --- |
| PMOS, mostly seated or light / moderate / very active | 150 / 180 / 210 |
| General: maintain, eat healthier, muscle gain / fat loss | 150 / 250 |
| General, if higher: moderate / very active | 180 / 210 |

- Strength sessions are extra and do not count toward the aerobic target: Tuesday and Friday, or Monday, Wednesday and Friday for muscle gain. 20 minutes, 15 if mostly seated.
- Aerobic minutes are split over Monday, Wednesday, Thursday and Saturday, plus Tuesday when the target is 180 or more. Sunday is rest or gentle yoga.
- Very active people have one vigorous session.
- Mostly seated: the target is the first step of 90, 120, 150, 180, 210, 250 above what was logged in the previous 7 days, at least 90 and never above the goal.
- The plan always says: check with a doctor before starting if you have a heart or joint condition.

The 2023 PCOS guideline gives at least 150-300 moderate (or 75-150 vigorous) minutes a week plus strengthening on 2 non-consecutive days, and 250 moderate minutes for modest weight loss. WHO 2020 gives the same range and says to start small and build up.

## Sources
- Mifflin MD, St Jeor ST et al. A new predictive equation for resting energy expenditure in healthy individuals. Am J Clin Nutr 1990. https://agris.fao.org/search/ar/records/65de26fe7c7033e84be9ee76
- International Evidence-based Guideline for PCOS, 2023. https://pmc.ncbi.nlm.nih.gov/articles/PMC10505534/
- WHO 2020 physical activity guidelines (Bull et al.). https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/
- WHO carbohydrate intake guideline, 2023. https://www.who.int/publications/i/item/9789240073593
- Calorie level table (expert panel). https://pmc.ncbi.nlm.nih.gov/articles/PMC5819889/table/T4
- ICMR-NIN RDA 2020 brief note. https://www.nin.res.in/rdabook/brief_note.pdf
- Leidy HJ et al. 2015. https://pubmed.ncbi.nlm.nih.gov/25926512/
- ISSN position stand 2017. https://pubmed.ncbi.nlm.nih.gov/28642676/
- WHO BMI cut-offs. https://apps.who.int/nutrition/landscape/help.aspx?helpid=420

The protein and BMI figures were checked against search summaries of these sources, not by reading each paper in full.
