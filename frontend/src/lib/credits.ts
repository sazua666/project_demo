// Openly licensed photos used in the app, with the attribution their licences require (shown in each recipe
// window and under the Food guide photo).
// Each file was cropped to 4:3 and resized to 800x600 WebP.
export type PhotoCredit = { file: string; shows: string; title: string; creator: string; licence: string; link: string };

export const photoCredits: PhotoCredit[] = [
  { file: "/assets/photos/food/poha.webp", shows: "Vegetable poha", title: "Poha (Fried flattened rice)", creator: "rovingI", licence: "CC BY 2.0", link: "https://www.flickr.com/photos/70522326@N00/305698269" },
  { file: "/assets/photos/food/idli-sambar.webp", shows: "Idli with sambar and chutney", title: "Idli Sambar-Noida-UP-SP004.jpg", creator: "Sutapa Pal", licence: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:Idli_Sambar-Noida-UP-SP004.jpg" },
  { file: "/assets/photos/food/egg-bhurji.webp", shows: "Egg bhurji", title: "Spicy egg bhurji @ the eggfactory", creator: "h0lydevil", licence: "CC BY 2.0", link: "https://www.flickr.com/photos/45516485@N00/5572083738" },
  { file: "/assets/photos/food/moong-chilla.webp", shows: "Moong dal chilla (pesarattu) with chutney", title: "Pesarattu and Ginger chutney", creator: "ukanda", licence: "CC BY 2.0", link: "https://www.flickr.com/photos/99613680@N00/1861391009" },
  { file: "/assets/photos/food/fish-curry.webp", shows: "Kerala fish curry", title: "Meen curry 2.JPG", creator: "Kalakki at Malayalam Wikipedia", licence: "CC BY-SA 2.5", link: "https://commons.wikimedia.org/wiki/File:Meen_curry_2.JPG" },
  { file: "/assets/photos/food/chicken-tikka.webp", shows: "Chicken tikka", title: "Chicken Tikka", creator: "Umair Mohsin", licence: "CC BY 2.0", link: "https://www.flickr.com/photos/97409368@N00/3372859810" },
  { file: "/assets/photos/food/poriyal-dal-rice.webp", shows: "South Indian meal with poriyal, dal and rice", title: "A traditional south Indian home cooked meal.jpg", creator: "ManasaRao", licence: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:A_traditional_south_Indian_home_cooked_meal.jpg" },
  { file: "/assets/photos/food/dal-sabzi-roti.webp", shows: "Dal, bhindi sabzi and roti", title: "A thali with daal roti bhindi ki sabzi and mango pickle.jpg", creator: "Devika", licence: "CC BY-SA 2.0", link: "https://commons.wikimedia.org/wiki/File:A_thali_with_daal_roti_bhindi_ki_sabzi_and_mango_pickle.jpg" },
  { file: "/assets/photos/food/khichdi.webp", shows: "Khichdi", title: "Shahjahani Khichdi", creator: "Devika_smile", licence: "CC BY-SA 2.0", link: "https://www.flickr.com/photos/75531279@N05/9307081572" },
  { file: "/assets/photos/food/chana-curry.webp", shows: "Chana masala with rice", title: "Saffron Rice and Chana Masala", creator: "Tobyotter", licence: "CC BY 2.0", link: "https://www.flickr.com/photos/78428166@N00/11077572663" },
  { file: "/assets/photos/food/chicken-curry.webp", shows: "Chicken curry with rice", title: "Chicken tikka masala", creator: "secretlondon123", licence: "CC BY-SA 2.0", link: "https://www.flickr.com/photos/25834786@N03/2895455410" },
  { file: "/assets/photos/food/egg-curry.webp", shows: "Egg curry", title: "Egg Curry 1", creator: "Rameshng", licence: "CC BY-SA 2.0", link: "https://www.flickr.com/photos/39107352@N08/5931058622" },
  { file: "/assets/photos/food/tofu-curry.webp", shows: "Tofu and vegetable curry", title: "Indian-Asian Fusion", creator: "Tobyotter", licence: "CC BY 2.0", link: "https://www.flickr.com/photos/78428166@N00/8400614200" },
  { file: "/assets/photos/food/paneer-curry.webp", shows: "Paneer curry", title: "Instant Paneer Curry", creator: "easycooking", licence: "CC BY 2.0", link: "https://www.flickr.com/photos/63585301@N08/8015554592" },
  { file: "/assets/photos/food/egg-bhurji-roti.webp", shows: "Egg bhurji with roti", title: "Egg bhurji(anda bhurji).jpg", creator: "Siddb6", licence: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:Egg_bhurji(anda_bhurji).jpg" },
  { file: "/assets/photos/food/keema-matar.webp", shows: "Keema matar", title: "Keema Matar", creator: "ravimadhuscooking", licence: "CC BY 2.0", link: "https://www.flickr.com/photos/153337965@N04/38460041161" },
  { file: "/assets/photos/food/palak-chicken.webp", shows: "Saag (palak) chicken", title: "Saag Chicken", creator: "jules:stonesoup", licence: "CC BY 2.0", link: "https://www.flickr.com/photos/58367355@N00/29178668841" },
  { file: "/assets/photos/explore/indian-plate.webp", shows: "Vegetarian thali", title: "Vegetarian thali-MB47.jpg", creator: "Rajeeb Dutta", licence: "CC BY-SA 4.0", link: "https://commons.wikimedia.org/wiki/File:Vegetarian_thali-MB47.jpg" },
];

export function photo(file: string): PhotoCredit {
  const found = photoCredits.find(item => item.file === file);
  if (!found) throw new Error(`No credit recorded for ${file}`);
  return found;
}
