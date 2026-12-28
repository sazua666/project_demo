# How the recipe nutrition was worked out

The Food guide and Today's plan show calories, protein, carbs, fat and a glycemic index (GI) level for each of the 17 recipes in `frontend/src/lib/recipes.ts`. They are **project estimates per serving**. Nobody has weighed or lab-tested the dishes, and a dietitian has not checked the numbers.

## Method

1. Each listed ingredient was turned into grams of raw or cooked food (below). Spices, herbs, lemon and water were left out.
2. The totals were divided by the number of servings.
3. Calories are 4 x protein + 4 x carbs + 9 x fat, rounded to 10. Carbs do not include fibre, and fibre is not counted.
4. GI level: the average GI of the main grains and pulses in the dish, weighted by the carbs each one brings. Low is 55 or less, Medium 56 to 69, High 70 or more. Vegetables, dahi, meat, eggs, paneer and tofu bring few carbs and were left out.

The app shows only the level, because one GI number for a home-cooked dish would look more exact than it is. Cooking time, variety and what else is on the plate all change it.

## Assumptions

- "Brown rice, to serve" is 150 g cooked, about ¾ cup. When a recipe offers rice or roti, the first one listed is used. Roti to serve is two, from 60 g of atta.
- Rotis are counted as whole wheat. Published values for jowar roti disagree, from low to high.
- Optional sides (dahi, soy yogurt, chutney, extra greens) and optional soy milk are not counted.
- 1 cup is about 120 g of atta or chopped vegetables, 95 g of besan, 190 to 200 g of dry dal or rice, and 165 g of cooked chana. 1 tsp of oil is 4.5 g and 1 tbsp is 13.5 g.

## Results per serving

| Recipe | Serves | kcal | Protein g | Carbs g | Fat g | GI level (average) |
| --- | --- | --- | --- | --- | --- | --- |
| Vegetable poha with roasted chana | 2 | 370 | 13 | 68 | 5 | Medium (63) |
| Idli with vegetable sambar | 3 | 360 | 16 | 67 | 3 | Medium (66) |
| Besan chilla with egg bhurji | 2 | 340 | 21 | 27 | 17 | Low (44) |
| Egg bhurji with roti | 2 | 370 | 21 | 43 | 13 | Low (52) |
| Moong dal chilla | 2 | 330 | 24 | 48 | 5 | Low (38) |
| Fish curry with beans poriyal | 3 | 450 | 32 | 43 | 17 | Medium (68) |
| Chicken tikka bowl | 2 | 460 | 40 | 43 | 14 | Medium (68) |
| Chicken keema with peas | 3 | 480 | 35 | 46 | 17 | Low (52) |
| Beans poriyal and dal rice | 3 | 310 | 16 | 49 | 6 | Low (53) |
| Dal, seasonal sabzi and roti | 3 | 410 | 21 | 70 | 5 | Low (44) |
| Moong dal and vegetable khichdi | 3 | 240 | 11 | 44 | 2 | Medium (60) |
| Palak chicken | 3 | 410 | 35 | 38 | 13 | Medium (68) |
| Vegetable and chana curry bowl | 3 | 350 | 13 | 56 | 8 | Low (55) |
| Vegetable and chicken curry bowl | 3 | 400 | 33 | 39 | 13 | Medium (68) |
| Vegetable and egg curry bowl | 2–3 (2.5) | 360 | 16 | 41 | 15 | Medium (68) |
| Vegetable and tofu curry bowl | 2–3 (2.5) | 380 | 19 | 45 | 14 | Medium (68) |
| Vegetable and paneer curry bowl | 2–3 (2.5) | 500 | 23 | 46 | 25 | Medium (68) |

The chana curry bowl (55) and poriyal with dal rice (53) are close to the limit: a larger helping of rice makes them Medium.

## Values used per 100 g

Protein, carbs and fat are rounded typical values, of the kind found in food composition tables such as USDA FoodData Central and IFCT 2017. They were not copied from either table.

| Food | Protein g | Carbs g | Fat g | GI |
| --- | --- | --- | --- | --- |
| Thick poha | 7 | 77 | 1 | 74 |
| Onion | 1 | 8 | 0 |  |
| Green peas | 5.4 | 9 | 0.4 |  |
| Carrot | 1 | 7 | 0.2 |  |
| Oil | 0 | 0 | 100 |  |
| Roasted chana | 20 | 47 | 5.5 | 28 |
| Idli batter | 4.5 | 27.5 | 0.5 | 78 |
| Toor dal | 22 | 48 | 1.5 | 32 |
| Mixed vegetables | 1.5 | 5 | 0.2 |  |
| Tomato | 0.9 | 2.7 | 0.2 |  |
| Spinach | 2.9 | 1.4 | 0.4 |  |
| Besan | 22 | 47 | 6.5 | 44 |
| Egg | 12.6 | 0.7 | 9.5 |  |
| Whole-wheat atta | 12 | 62 | 2 | 52 |
| Moong dal | 24 | 46 | 1.2 | 38 |
| Masoor dal | 24 | 49 | 1 | 32 |
| Fish | 19 | 0 | 4 |  |
| Thin coconut milk | 0.8 | 2 | 8 |  |
| Grated coconut | 3.3 | 6 | 33 |  |
| Cooked brown rice | 2.6 | 22 | 0.9 | 68 |
| Boneless chicken | 21 | 0 | 5 |  |
| Chicken mince | 18 | 0 | 8 |  |
| Dahi | 3.5 | 4.5 | 4 |  |
| Cucumber | 0.6 | 2.5 | 0.1 |  |
| White rice | 7 | 78 | 0.6 | 73 |
| Cooked kabuli chana | 9 | 20 | 2.6 | 28 |
| Firm tofu | 14 | 2 | 8 |  |
| Paneer | 19 | 3 | 22 |  |

## Where the GI values come from

Where sources differ, the highest value found was used, so a level is more likely to be too high than too low.

- Brown rice 68, white rice 73, chapati 52, lentils 32 (used for toor and masoor dal) and chickpeas 28 (used for chana): average values in the International Tables of Glycemic Index, [Atkinson, Foster-Powell and Brand-Miller 2008](https://pmc.ncbi.nlm.nih.gov/articles/PMC2584181/), Table 1. The table itself could not be opened: the brown rice, lentil and chickpea values were seen in search results, and the white rice and chapati values still need checking against it.
- Idli 78: rice idli in a study with people who have type 2 diabetes. Other sources give 62 and 67.
- Poha 74 and moong dal 38: a secondary table of Indian foods. Guides give 38 to 64 for poha.
- Besan 44: a food company's guide. No study of besan chilla itself was found.

## Grams used per recipe (all servings)

- **Vegetable poha with roasted chana:** thick poha 120, onion 70, green peas 75, carrot 50, oil 4.5, roasted chana 60
- **Idli with vegetable sambar:** idli batter 480, toor dal 100, mixed vegetables 240, onion 70, tomato 100, oil 4.5
- **Besan chilla with egg bhurji:** besan 95, egg 150, onion 70, tomato 100, spinach 30, oil 13.5
- **Egg bhurji with roti:** egg 200, onion 100, tomato 100, whole-wheat atta 120, oil 4.5
- **Moong dal chilla:** moong dal 200, mixed vegetables 60, oil 7
- **Fish curry with beans poriyal:** fish 400, onion 100, tomato 200, thin coconut milk 120, mixed vegetables 240, grated coconut 12, oil 18, cooked brown rice 450
- **Chicken tikka bowl:** boneless chicken 300, dahi 120, oil 4.5, cooked brown rice 300, cucumber 200, tomato 100, onion 70, spinach 60
- **Chicken keema with peas:** chicken mince 400, green peas 150, onion 100, tomato 200, oil 13.5, whole-wheat atta 180
- **Beans poriyal and dal rice:** moong dal 145, tomato 100, mixed vegetables 240, grated coconut 12, oil 9, cooked brown rice 300
- **Dal, seasonal sabzi and roti:** masoor dal 145, onion 100, tomato 100, mixed vegetables 350, oil 9, whole-wheat atta 180
- **Moong dal and vegetable khichdi:** white rice 95, moong dal 100, mixed vegetables 240, oil 4.5
- **Palak chicken:** boneless chicken 400, spinach 300, onion 100, tomato 100, oil 13.5, cooked brown rice 450
- **Vegetable and chana curry bowl:** onion 100, tomato 200, oil 13.5, cooked kabuli chana 245, mixed vegetables 120, spinach 30, cooked brown rice 450
- **Vegetable and chicken curry bowl:** onion 100, tomato 200, oil 13.5, boneless chicken 400, mixed vegetables 120, cooked brown rice 450
- **Vegetable and egg curry bowl:** onion 100, tomato 200, oil 13.5, egg 200, mixed vegetables 120, cooked brown rice 375
- **Vegetable and tofu curry bowl:** onion 100, tomato 200, oil 13.5, firm tofu 200, mixed vegetables 120, green peas 75, cooked brown rice 375
- **Vegetable and paneer curry bowl:** onion 100, tomato 200, oil 13.5, paneer 200, green peas 150, cooked brown rice 375
