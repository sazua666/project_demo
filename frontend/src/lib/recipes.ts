// Home-style Indian recipes. Today's plan (plan.ts) and the Food guide pick from this list.
// Everyday cooking only: no health claims, no "PCOS diet" wording.
// nutrition is an estimate per serving and gi is the level for the whole dish: docs/recipe_nutrition.md shows how both were worked out.

export type Diet = 'vegan' | 'vegetarian' | 'eggetarian' | 'non-vegetarian';
export type FoodType = 'Veg' | 'Egg' | 'Non-veg';
export const MEALS = ['Breakfast', 'Lunch', 'Dinner'] as const;
export type Recipe = {
  id: string;
  title: string;
  meal: (typeof MEALS)[number];
  diet: Diet;
  image: string;
  nutrition: { kcal: number; protein: number; carbs: number; fat: number };
  gi: 'Low' | 'Medium' | 'High';
  tags: string[]; // the check-in's food preferences it suits
  time: string;
  serves: string;
  ingredients: string[];
  steps: string[];
  contains: string[];
  tip?: string;
};

export const recipes: Recipe[] = [
  {
    id: 'poha-chana', title: 'Vegetable poha with roasted chana', meal: 'Breakfast', diet: 'vegan',
    image: '/assets/photos/food/poha.webp', time: '20 min', serves: '2',
    nutrition: { kcal: 370, protein: 13, carbs: 68, fat: 5 }, gi: 'Medium', tags: ['quick-meals', 'budget-friendly'],
    ingredients: [
      '1½ cups thick poha', '1 small onion, chopped', '½ cup green peas', '1 small carrot, finely chopped',
      '1 tsp oil', '½ tsp mustard seeds', '8–10 curry leaves', '1 green chilli, slit (optional)', '¼ tsp turmeric',
      'Salt to taste', 'Juice of ½ lemon', '2 tbsp chopped coriander', '½ cup roasted chana, to serve',
    ],
    steps: [
      'Rinse the poha in a strainer under running water for a few seconds, then leave it to soften for 5 minutes.',
      'Heat the oil and add the mustard seeds. When they crackle, add the curry leaves, chilli and onion, and cook until the onion is soft.',
      'Add the peas, carrot and turmeric. Cover and cook for 4–5 minutes, until the vegetables are tender.',
      'Fold in the poha and salt, cover, and steam on low heat for 2 minutes.',
      'Finish with lemon juice and coriander. Serve with roasted chana on the side.',
    ],
    contains: [],
  },
  {
    id: 'idli-sambar', title: 'Idli with vegetable sambar', meal: 'Breakfast', diet: 'vegan',
    image: '/assets/photos/food/idli-sambar.webp', time: '40 min, with ready batter', serves: '3',
    nutrition: { kcal: 360, protein: 16, carbs: 67, fat: 3 }, gi: 'Medium', tags: ['south-indian', 'budget-friendly'],
    ingredients: [
      '2 cups idli batter (rice and urad dal)', '½ cup toor dal', '2 cups mixed vegetables: drumstick, pumpkin, carrot, beans',
      '1 small onion, cut in chunks', '1 tomato, chopped', '1½ tbsp sambar powder', 'Tamarind the size of a small lemon, soaked in ½ cup warm water',
      '¼ tsp turmeric', '½ tsp mustard seeds', 'A pinch of hing', '8–10 curry leaves', '1 tsp oil', 'Salt to taste',
    ],
    steps: [
      'Pressure-cook the toor dal with the turmeric and 1½ cups of water for 3–4 whistles, then mash it smooth.',
      'Grease the idli moulds, fill them with batter and steam for 10–12 minutes, until a toothpick comes out clean.',
      'Meanwhile, simmer the vegetables, onion and tomato in 1½ cups of water until just tender.',
      'Squeeze the tamarind and add its water, the sambar powder and salt. Simmer for 5 minutes, stir in the dal, and simmer 5 minutes more, adding water to the thickness you like.',
      'Heat the oil, add the mustard seeds, hing and curry leaves, and pour this tempering over the sambar. Serve the idlis with the hot sambar.',
    ],
    contains: [],
    tip: 'Some hing is mixed with wheat flour: check the label if you avoid gluten.',
  },
  {
    id: 'besan-chilla-bhurji', title: 'Besan chilla with egg bhurji', meal: 'Breakfast', diet: 'eggetarian',
    image: '/assets/photos/food/egg-bhurji.webp', time: '25 min', serves: '2',
    nutrition: { kcal: 340, protein: 21, carbs: 27, fat: 17 }, gi: 'Low', tags: ['quick-meals', 'north-indian', 'high-protein'],
    ingredients: [
      'For the chilla: 1 cup besan, ½ tsp ajwain, ¼ tsp turmeric, salt, about ¾ cup water, oil for the pan',
      'For the bhurji: 3 eggs, beaten with a pinch of salt', '1 small onion, chopped', '1 tomato, chopped', '1 cup chopped spinach',
      '½ tsp cumin seeds', '¼ tsp turmeric', '1 tsp oil', 'Black pepper and coriander to finish',
    ],
    steps: [
      'Whisk the besan, ajwain, turmeric and salt with the water into a smooth, pourable batter. Let it rest for 5 minutes.',
      'For the bhurji, heat the oil, add the cumin seeds, then the onion, and cook until soft.',
      'Add the tomato, spinach and turmeric and cook until the tomato softens. Pour in the eggs and stir gently on low heat until just set.',
      'Heat a non-stick tawa, brush it with oil and spread a ladle of batter into a thin round. Cook for about 2 minutes on each side.',
      'Fill each chilla with bhurji, fold it over and serve warm.',
    ],
    contains: ['Egg'],
    tip: 'Besan is made from chickpeas, so the chilla itself has no wheat.',
  },
  {
    id: 'egg-bhurji-roti', title: 'Egg bhurji with roti', meal: 'Breakfast', diet: 'eggetarian',
    image: '/assets/photos/food/egg-bhurji-roti.webp', time: '20 min', serves: '2',
    nutrition: { kcal: 370, protein: 21, carbs: 43, fat: 13 }, gi: 'Low', tags: ['quick-meals', 'north-indian', 'high-protein'],
    ingredients: [
      '4 eggs, beaten with a pinch of salt', '1 onion, finely chopped', '1 tomato, chopped', '1 green chilli, chopped (optional)',
      '½ tsp cumin seeds', '¼ tsp turmeric', '½ tsp chilli powder', '1 tsp oil', '2 tbsp chopped coriander',
      'For the roti: 1 cup whole-wheat atta or jowar flour, water, a pinch of salt',
    ],
    steps: [
      'Knead the flour with water into a soft dough and let it rest while you make the bhurji.',
      'Heat the oil, add the cumin seeds, then the onion and chilli, and cook until the onion is soft.',
      'Add the tomato, turmeric and chilli powder and cook until the tomato softens.',
      'Pour in the eggs and stir gently on low heat until just set. Finish with coriander.',
      'Roll thin rotis and cook them on a hot tawa on both sides. Serve them with the bhurji.',
    ],
    contains: ['Egg', 'Gluten (wheat roti)'],
    tip: 'Make jowar rotis for a meal without gluten.',
  },
  {
    id: 'moong-chilla', title: 'Moong dal chilla', meal: 'Breakfast', diet: 'vegan',
    image: '/assets/photos/food/moong-chilla.webp', time: '25 min, plus 3 hours soaking', serves: '2',
    nutrition: { kcal: 330, protein: 24, carbs: 48, fat: 5 }, gi: 'Low', tags: ['north-indian', 'budget-friendly', 'high-protein'],
    ingredients: [
      '1 cup yellow or green moong dal, soaked for 3–4 hours', '1 inch ginger', '1 green chilli (optional)', '½ tsp cumin seeds',
      'Salt to taste', '½ cup finely chopped vegetables: onion, capsicum, grated carrot', '2 tbsp chopped coriander', '1–2 tsp oil',
      'Coriander chutney, plain dahi or unsweetened soy yogurt, to serve',
    ],
    steps: [
      'Drain the dal and grind it with the ginger, chilli, cumin and a little water into a smooth batter. Stir in the salt.',
      'Heat a tawa, grease it lightly, pour a ladle of batter and spread it into a thin round.',
      'Sprinkle the vegetables and coriander over the top and press them in gently. Drizzle a few drops of oil around the edge.',
      'Cook until the underside is golden, flip, and cook for a minute more.',
      'Serve hot with chutney, dahi or soy yogurt.',
    ],
    contains: [],
  },
  {
    id: 'fish-curry-poriyal', title: 'Fish curry with beans poriyal', meal: 'Lunch', diet: 'non-vegetarian',
    image: '/assets/photos/food/fish-curry.webp', time: '40 min', serves: '3',
    nutrition: { kcal: 450, protein: 32, carbs: 43, fat: 17 }, gi: 'Medium', tags: ['south-indian', 'high-protein'],
    ingredients: [
      '400 g firm fish such as rohu, surmai or pomfret, in pieces', '1 onion, sliced', '2 tomatoes, chopped', '1 tsp ginger-garlic paste',
      '½ tsp turmeric', '1½ tsp Kashmiri chilli powder', '1 tsp coriander powder', 'A small piece of tamarind or 2 kokum, soaked in ½ cup water',
      '½ cup thin coconut milk', '10 curry leaves', '1 tbsp oil', 'Salt to taste',
      'For the poriyal: 2 cups finely chopped beans and carrot, ½ tsp mustard seeds, 1 tsp urad dal, 2 tbsp grated coconut, 1 tsp oil',
      'Cooked brown rice and a lemon, to serve',
    ],
    steps: [
      'Rub the fish with a pinch of turmeric and salt and set it aside.',
      'Heat the oil, add the curry leaves and onion and cook until golden. Add the ginger-garlic paste, then the tomatoes and spice powders, and cook until the oil separates.',
      'Add the tamarind water and ¾ cup of water and bring to a simmer. Slide in the fish and cook for 8–10 minutes, moving it as little as possible.',
      'Stir in the coconut milk and warm it through without boiling hard.',
      'For the poriyal, crackle the mustard seeds and urad dal in oil, add the vegetables, salt and a splash of water, cover and cook until tender, then add the coconut.',
      'Serve the curry and poriyal with brown rice and a squeeze of lemon.',
    ],
    contains: ['Fish', 'Coconut'],
  },
  {
    id: 'chicken-tikka-bowl', title: 'Chicken tikka bowl', meal: 'Lunch', diet: 'non-vegetarian',
    image: '/assets/photos/food/chicken-tikka.webp', time: '35 min, plus 30 min marinating', serves: '2',
    nutrition: { kcal: 460, protein: 40, carbs: 43, fat: 14 }, gi: 'Medium', tags: ['north-indian', 'high-protein'],
    ingredients: [
      '300 g boneless chicken, cubed', '½ cup thick plain dahi', '1 tsp ginger-garlic paste', '1 tsp chilli powder', '½ tsp garam masala',
      '½ tsp roasted cumin powder', 'Juice of ½ lemon', 'Salt to taste', '1 tsp oil',
      '1½ cups cooked brown rice', 'Kachumber: 1 cucumber, 1 tomato and 1 small onion, chopped, with lemon and salt',
      '2 cups spinach or methi leaves, sautéed with a little garlic',
    ],
    steps: [
      'Mix the dahi, ginger-garlic paste, spices, lemon juice and salt. Coat the chicken and leave it in the fridge for at least 30 minutes.',
      'Spread the chicken on a tray and grill or bake at 220 °C for 15–18 minutes, turning once, until it is cooked through with no pink inside. A hot pan with the oil works too.',
      'Toss together the kachumber and sauté the greens.',
      'Fill each bowl with brown rice, chicken tikka, kachumber and greens.',
    ],
    contains: ['Dairy'],
  },
  {
    id: 'chicken-keema-matar', title: 'Chicken keema with peas', meal: 'Lunch', diet: 'non-vegetarian',
    image: '/assets/photos/food/keema-matar.webp', time: '35 min', serves: '3',
    nutrition: { kcal: 480, protein: 35, carbs: 46, fat: 17 }, gi: 'Low', tags: ['north-indian', 'high-protein'],
    ingredients: [
      '400 g chicken mince (keema)', '1 cup green peas, fresh or frozen', '1 onion, finely chopped', '2 tomatoes, chopped',
      '1 tsp ginger-garlic paste', '½ tsp turmeric', '1 tsp coriander powder', '½ tsp chilli powder', '½ tsp garam masala',
      '1 tbsp oil', 'Salt and chopped coriander', 'Whole-wheat roti or brown rice, to serve',
    ],
    steps: [
      'Heat the oil and cook the onion until golden. Add the ginger-garlic paste and stir for a minute.',
      'Add the tomatoes, turmeric, coriander and chilli powders and cook until soft, about 5 minutes.',
      'Add the mince and cook on high heat, breaking it up, until it is no longer pink, about 8 minutes.',
      'Add the peas, salt and ½ cup of water. Cover and simmer for 10 minutes, until the chicken is cooked through.',
      'Finish with garam masala and coriander, and serve with roti or brown rice.',
    ],
    contains: [],
  },
  {
    id: 'poriyal-dal-rice', title: 'Beans poriyal and dal rice', meal: 'Lunch', diet: 'vegan',
    image: '/assets/photos/food/poriyal-dal-rice.webp', time: '35 min', serves: '3',
    nutrition: { kcal: 310, protein: 16, carbs: 49, fat: 6 }, gi: 'Low', tags: ['south-indian', 'budget-friendly'],
    ingredients: [
      '¾ cup moong dal', '½ tsp turmeric', '1 tomato, chopped', '½ tsp cumin seeds', 'A pinch of hing', '2 tsp oil',
      '2 cups finely chopped beans and carrot (frozen is fine)', '½ tsp mustard seeds', '1 tsp urad dal', '8 curry leaves',
      '2 tbsp grated coconut', 'Salt to taste', '1½ cups cooked brown rice',
    ],
    steps: [
      'Pressure-cook the moong dal with the turmeric, tomato and 2 cups of water for 3 whistles. Whisk it smooth and add salt.',
      'Heat 1 tsp oil, add the cumin seeds and hing, and pour this over the dal.',
      'For the poriyal, heat the remaining oil, crackle the mustard seeds and urad dal, then add the curry leaves, vegetables, salt and a splash of water.',
      'Cover and cook for 6–8 minutes until tender, then stir in the coconut.',
      'Serve the dal and poriyal with brown rice.',
    ],
    contains: ['Coconut'],
  },
  {
    id: 'dal-sabzi-roti', title: 'Dal, seasonal sabzi and roti', meal: 'Lunch', diet: 'vegan',
    image: '/assets/photos/food/dal-sabzi-roti.webp', time: '40 min', serves: '3',
    nutrition: { kcal: 410, protein: 21, carbs: 70, fat: 5 }, gi: 'Low', tags: ['north-indian', 'budget-friendly', 'high-protein'],
    ingredients: [
      'For the dal: ¾ cup masoor dal, ½ tsp turmeric, 1 onion, 1 tomato, 1 tsp grated ginger, ½ tsp cumin seeds, ½ tsp chilli powder, 1 tsp oil, salt, lemon',
      'For the sabzi: 3 cups of a seasonal vegetable (bhindi, lauki, cabbage or beans), ½ tsp cumin seeds, ¼ tsp turmeric, 1 tsp coriander powder, 1 tsp oil, salt',
      'For the roti: 1½ cups whole-wheat atta or jowar flour, water, a pinch of salt',
      'Cucumber slices, to serve',
    ],
    steps: [
      'Cook the masoor dal with the turmeric and 2½ cups of water until soft: about 15 minutes in a pan or 2 whistles.',
      'Heat the oil, add the cumin, then the onion and ginger; when golden, add the tomato and chilli powder. Stir this into the dal, simmer for 5 minutes and finish with lemon.',
      'For the sabzi, crackle the cumin in oil, add the vegetable, turmeric, coriander powder and salt, and cook covered until tender. Cook bhindi uncovered so it stays crisp.',
      'Knead the flour with water into a soft dough, rest it for 10 minutes, roll thin rounds and cook them on a hot tawa on both sides.',
      'Serve the dal, sabzi and rotis with cucumber.',
    ],
    contains: ['Gluten (wheat roti)'],
    tip: 'Make jowar rotis for a meal without gluten.',
  },
  {
    id: 'moong-khichdi', title: 'Moong dal and vegetable khichdi', meal: 'Dinner', diet: 'vegan',
    image: '/assets/photos/food/khichdi.webp', time: '35 min', serves: '3',
    nutrition: { kcal: 240, protein: 11, carbs: 44, fat: 2 }, gi: 'Medium', tags: ['north-indian', 'budget-friendly'],
    ingredients: [
      '½ cup rice', '½ cup yellow moong dal', '2 cups chopped vegetables: carrot, peas, beans, spinach', '1 tsp oil or ghee',
      '1 tsp cumin seeds', 'A pinch of hing', '1 tsp grated ginger', '½ tsp turmeric', 'Salt to taste', '4 cups water',
      'Plain dahi, soy yogurt or cooked greens, to serve',
    ],
    steps: [
      'Rinse the rice and dal together, and soak them for 15 minutes if you have time.',
      'In a pressure cooker, heat the oil or ghee and add the cumin, hing and ginger.',
      'Add the vegetables and turmeric and stir for 2 minutes.',
      'Add the rice, dal, salt and water. Cook for 3 whistles, or simmer covered for about 25 minutes, stirring and adding water as needed.',
      'Let the pressure settle, mash lightly for a soft texture, and serve with dahi, soy yogurt or greens.',
    ],
    contains: [],
    tip: 'Use oil instead of ghee to keep it vegan.',
  },
  {
    id: 'palak-chicken', title: 'Palak chicken', meal: 'Dinner', diet: 'non-vegetarian',
    image: '/assets/photos/food/palak-chicken.webp', time: '45 min', serves: '3',
    nutrition: { kcal: 410, protein: 35, carbs: 38, fat: 13 }, gi: 'Medium', tags: ['north-indian', 'high-protein'],
    ingredients: [
      '400 g boneless chicken, in pieces', '1 large bunch palak (about 300 g), washed', '1 onion, finely chopped', '1 tomato, chopped',
      '1 tsp ginger-garlic paste', '1 green chilli (optional)', '½ tsp cumin seeds', '½ tsp turmeric', '1 tsp coriander powder',
      '½ tsp garam masala', '1 tbsp oil', 'Salt to taste', 'Brown rice or whole-wheat roti, to serve',
    ],
    steps: [
      'Blanch the palak in boiling water for 2 minutes, cool it in cold water, and blend it with the chilli into a smooth purée.',
      'Heat the oil, add the cumin seeds, then the onion, and cook until golden. Add the ginger-garlic paste and stir for a minute.',
      'Add the tomato, turmeric and coriander powder and cook until soft.',
      'Add the chicken and salt and cook for 8–10 minutes, stirring, until it is white all over.',
      'Stir in the palak purée with ¼ cup of water, cover and simmer for 10 minutes, until the chicken is cooked through.',
      'Finish with garam masala and serve with brown rice or roti.',
    ],
    contains: [],
  },
  ...curryBowls(),
];

// The dinner curry bowl, with five different fillings.
function curryBowls(): Recipe[] {
  const base = (extra: string[]) => [
    '1 onion, finely chopped', '2 tomatoes, puréed', '1 tsp ginger-garlic paste', '½ tsp turmeric', '1 tsp coriander powder',
    '½ tsp chilli powder', '½ tsp garam masala', '1 tbsp oil', 'Salt and chopped coriander', ...extra,
    'Cooked brown rice, jowar roti or whole-wheat roti, to serve',
  ];
  const masala = 'Heat the oil and cook the onion until golden. Add the ginger-garlic paste for a minute, then the tomato purée, turmeric, coriander and chilli powders, and cook until the masala thickens and the oil separates, about 8 minutes.';
  const serve = 'Finish with garam masala and coriander, and serve with brown rice or roti.';
  return [
    {
      id: 'chana-curry-bowl', title: 'Vegetable and chana curry bowl', meal: 'Dinner', diet: 'vegan',
      image: '/assets/photos/food/chana-curry.webp', time: '35 min, with cooked chana', serves: '3',
      nutrition: { kcal: 350, protein: 13, carbs: 56, fat: 8 }, gi: 'Low', tags: ['north-indian', 'budget-friendly'],
      ingredients: base(['1½ cups cooked kabuli chana (soaked overnight and pressure-cooked)', '1 cup chopped capsicum and carrot', '1 cup spinach']),
      steps: [masala, 'Add the chana, capsicum and carrot with 1 cup of water and simmer for 10 minutes. Mash a few chana against the pan to thicken the gravy.', 'Stir in the spinach until it wilts.', serve],
      contains: [],
    },
    {
      id: 'chicken-curry-bowl', title: 'Vegetable and chicken curry bowl', meal: 'Dinner', diet: 'non-vegetarian',
      image: '/assets/photos/food/chicken-curry.webp', time: '45 min', serves: '3',
      nutrition: { kcal: 400, protein: 33, carbs: 39, fat: 13 }, gi: 'Medium', tags: ['north-indian', 'high-protein'],
      ingredients: base(['400 g chicken, curry cut or boneless', '1 cup chopped beans, carrot and capsicum']),
      steps: ['Heat the oil and sear the chicken with the turmeric for 5 minutes, then lift it out.', masala, 'Return the chicken with the vegetables and ¾ cup of water. Cover and simmer for 15–20 minutes, until the chicken is cooked through with no pink near the bone.', serve],
      contains: [],
    },
    {
      id: 'egg-curry-bowl', title: 'Vegetable and egg curry bowl', meal: 'Dinner', diet: 'eggetarian',
      image: '/assets/photos/food/egg-curry.webp', time: '30 min', serves: '2–3',
      nutrition: { kcal: 360, protein: 16, carbs: 41, fat: 15 }, gi: 'Medium', tags: ['quick-meals', 'north-indian', 'budget-friendly'],
      ingredients: base(['4 eggs', '1 cup peas, capsicum or spinach']),
      steps: ['Boil the eggs for 10 minutes, cool them in water, peel, and cut 2–3 shallow slits in each.', masala, 'Add the vegetables and 1 cup of water and simmer for 6–8 minutes.', 'Add the eggs and simmer for 5 minutes so they take on the flavour.', serve],
      contains: ['Egg'],
    },
    {
      id: 'tofu-curry-bowl', title: 'Vegetable and tofu curry bowl', meal: 'Dinner', diet: 'vegan',
      image: '/assets/photos/food/tofu-curry.webp', time: '30 min', serves: '2–3',
      nutrition: { kcal: 380, protein: 19, carbs: 45, fat: 14 }, gi: 'Medium', tags: ['quick-meals', 'high-protein'],
      ingredients: base(['200 g firm tofu, pressed and cubed', '1 capsicum, chopped', '½ cup green peas', '¼ cup unsweetened soy milk (optional)']),
      steps: ['Wrap the tofu in a clean cloth under a weight for 15 minutes, cube it, and pan-fry it in 1 tsp of the oil until golden. Set it aside.', masala, 'Add the capsicum, peas and ½ cup of water and simmer for 5 minutes.', 'Add the tofu and the soy milk, if using, and simmer for 3–4 minutes.', serve],
      contains: ['Soy'],
    },
    {
      id: 'paneer-curry-bowl', title: 'Vegetable and paneer curry bowl', meal: 'Dinner', diet: 'vegetarian',
      image: '/assets/photos/food/paneer-curry.webp', time: '30 min', serves: '2–3',
      nutrition: { kcal: 500, protein: 23, carbs: 46, fat: 25 }, gi: 'Medium', tags: ['quick-meals', 'north-indian', 'high-protein'],
      ingredients: base(['200 g paneer, cubed', '1 cup peas or capsicum', '1 cup spinach (optional)', '1 tsp kasuri methi']),
      steps: ['Soak the paneer cubes in warm salted water for 10 minutes so they stay soft.', masala, 'Add the peas or capsicum with ¾ cup of water and simmer for 5 minutes.', 'Add the paneer and spinach and simmer for 3 minutes. Crush in the kasuri methi.', serve],
      contains: ['Dairy'],
    },
  ];
}

// Which diets each logged diet can eat.
const allowed: Record<Diet, Diet[]> = {
  vegan: ['vegan'],
  vegetarian: ['vegan', 'vegetarian'],
  eggetarian: ['vegan', 'vegetarian', 'eggetarian'],
  'non-vegetarian': ['vegan', 'vegetarian', 'eggetarian', 'non-vegetarian'],
};

export function isDiet(value: string | null | undefined): value is Diet {
  return Boolean(value) && Object.hasOwn(allowed, value!);
}

export function fitsDiet(recipe: Recipe, diet: Diet): boolean {
  return allowed[diet].includes(recipe.diet);
}

export const isVegDiet = (diet: Diet | null) => diet === 'vegan' || diet === 'vegetarian';

// Every recipe has exactly one type, so the Food guide's tabs never overlap. Vegan dishes are Veg.
export function foodType(recipe: Recipe): FoodType {
  if (recipe.diet === 'non-vegetarian') return 'Non-veg';
  return recipe.diet === 'eggetarian' ? 'Egg' : 'Veg';
}
