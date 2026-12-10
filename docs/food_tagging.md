# Food data and the PMOS tag

## Data
`database/foods_demo.csv` holds 36 foods. The values are **project demo estimates, assumed per 100 g**. They are not IFCT or INDB data, and real values depend on the recipe. The app's pages do not carry this note, so anyone showing the app should say it.

`database/load_foods.py` runs at every startup. It checks every row first (one bad row loads nothing and stops startup), then updates foods by name. A food removed or renamed in the CSV stays in the database so that old meal entries still make sense.

## Tag rule
Each food gets three yes/no checks per 100 g.

| Check | Passes when |
| --- | --- |
| High fibre | fibre is 3 g or more |
| High protein | protein is 7 g or more |
| Low refined carbs | carbs are 10 g or less, or carbs ÷ fibre is 17 or less |

Two or three passes is **friendly**, one is **moderate**, none is **limit**.

The "low refined carbs" check is a proxy: the data does not record refining. A common whole-grain yardstick is a carbs-to-fibre ratio of 10 or less. This project uses 17, because at 10 cooked brown rice (16.25), vegetable poha (11.5) and vegetable upma (11.5) scored the same as white rice. Any cut-off from 16.3 to 19.3 gives the same tags for the current foods. It was chosen to fit this demo data and is not a clinical threshold.

## Resulting tags
| Tag | Foods |
| --- | --- |
| Limit (2) | Idli, Cooked white rice |
| Moderate (11) | Vegetable poha, Vegetable upma, Oats porridge with milk, Cooked brown rice, Vegetable khichdi, Cucumber tomato salad, Lauki sabzi, Apple, Orange, Plain curd, Papaya |
| Friendly (23) | Moong chilla, Besan chilla, Egg bhurji, Vegetable dalia, Whole wheat roti, Ragi roti, Bajra roti, Masoor dal, Moong dal, Rajma curry, Chana curry, Tofu curry, Paneer curry, Chicken curry, Fish curry, Soy chunks curry, Mixed vegetables, Bhindi sabzi, Cabbage peas sabzi, Palak sabzi, Guava, Roasted chana, Peanuts |

## What the rule does not consider
- Fat and total energy. Paneer curry and peanuts are "friendly" although they are energy-dense.
- Portion size, cooking method and what the food is eaten with.
- Low-fibre salads and watery vegetables can only reach "moderate".

The tag is a simple guideline-informed hint, not medical advice and not a "PCOS diet".

## Default serving sizes (assumptions)
The CSV has no serving size. These are assumed in `DEFAULT_SERVING_G` in the loader.

| Food | Grams |
| --- | --- |
| Breakfast dishes | 200 |
| Protein dishes, including curry and dal | 150 |
| Grains | 150 |
| Rotis (whole wheat, ragi, bajra) | 70 |
| Vegetables | 100 |
| Fruit and snacks | 100 |
| Peanuts, roasted chana | 25 |

## Allergy warnings
Words in the profile's allergy text are matched to the allergens in the CSV: peanut (peanut, groundnut, ground nut, nut), milk (milk, dairy, lactose), wheat (wheat, gluten), soy (soy, soya), egg and fish. What happens to a matching food depends on the page:

- **Food log** shows it with a warning. It can still be added.
- **Plans** leaves it out. If nothing in the note can be matched, the page says so and removes no food.

Other allergies are not detected, and a food without a warning is not guaranteed to be safe. The app's pages do not say that only these six are checked.
