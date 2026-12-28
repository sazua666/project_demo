// One recipe: the small card with its macros, and the window with the ingredients and method.
import { useEffect, useRef } from 'react';
import { Icon } from '../../components/Icon';
import { photo } from '../../lib/credits';
import type { Diet, Recipe } from '../../lib/recipes';

const dietLabels: Record<Diet, string> = { vegan: 'Vegan', vegetarian: 'Vegetarian', eggetarian: 'Contains egg', 'non-vegetarian': 'Non-vegetarian' };

function Macros({ recipe }: { recipe: Recipe }) {
  const { protein, carbs, fat } = recipe.nutrition;
  return (
    <span className="macros">
      {([['Protein', protein], ['Carbs', carbs], ['Fat', fat]] as const).map(([name, grams]) => <span key={name}>{name} <strong>{grams} g</strong></span>)}
    </span>
  );
}

type CardProps = { recipe: Recipe; label?: string; why?: string; note?: string; onOpen: (recipe: Recipe) => void };

// With a label (Breakfast, Lunch or Dinner) the photo sits beside the text; in the collection it sits above.
export function RecipeCard({ recipe, label, why, note, onOpen }: CardProps) {
  return (
    <button type="button" className={`recipe-card${label ? ' recipe-card--wide' : ''}`} onClick={() => onOpen(recipe)}>
      <img src={recipe.image} alt="" width={800} height={600} loading="lazy" />
      <span className="recipe-card-text">
        <span className="recipe-kicker">{label && `${label} · `}{recipe.time.split(',')[0]}{!label && recipe.diet === 'vegan' && ' · Vegan'}</span>
        <strong className="recipe-card-title">{recipe.title}</strong>
        <Macros recipe={recipe} />
        <span className="recipe-card-energy">{recipe.nutrition.kcal} kcal <span className="gi">{recipe.gi} GI</span></span>
        {why && <span className="recipe-card-why">{why}</span>}
        {note && <span className="recipe-card-note"><Icon name="info" size={15} /> {note}</span>}
      </span>
    </button>
  );
}

export function RecipeDialog({ recipe, onClose }: { recipe: Recipe | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current;
    if (!modal) return;
    if (recipe && !modal.open) modal.showModal();
    if (!recipe && modal.open) modal.close();
  }, [recipe]);
  const credit = recipe ? photo(recipe.image) : null;
  return (
    <dialog ref={ref} className="aara-dialog recipe-dialog" aria-labelledby="recipe-title" onClose={onClose}
      onClick={event => { if (event.target === event.currentTarget) ref.current?.close(); }}>
      {recipe && credit && (
        <>
          <img className="recipe-dialog-photo" src={recipe.image} alt={credit.shows} width={800} height={600} />
          <div className="recipe-dialog-body">
            <div className="dialog-head">
              <div><p className="recipe-kicker">{recipe.meal} · {dietLabels[recipe.diet]}</p><h2 id="recipe-title">{recipe.title}</h2></div>
              <button className="icon-button" type="button" aria-label="Close recipe" onClick={() => ref.current?.close()}><Icon name="close" size={21} /></button>
            </div>
            <p className="recipe-facts"><span><Icon name="clock" size={16} /> {recipe.time}</span><span><Icon name="users" size={16} /> Serves {recipe.serves}</span></p>
            <h3>Estimated per serving</h3>
            <p className="recipe-nutrition"><strong>{recipe.nutrition.kcal} kcal</strong> <Macros recipe={recipe} /> <span className="gi">{recipe.gi} GI</span></p>
            <h3>Ingredients</h3>
            <ul className="recipe-ingredients">{recipe.ingredients.map(item => <li key={item}>{item}</li>)}</ul>
            <h3>Method</h3>
            <ol className="recipe-steps">{recipe.steps.map(step => <li key={step}>{step}</li>)}</ol>
            {recipe.contains.length > 0 && <p className="recipe-contains"><strong>Contains:</strong> {recipe.contains.join(', ')}</p>}
            {recipe.tip && <p className="recipe-tip"><Icon name="info" size={15} /> {recipe.tip}</p>}
            <p className="recipe-note">Adapt portions and ingredients to your appetite, allergies and dietary needs. Photo: {credit.creator}, {credit.licence}.</p>
          </div>
        </>
      )}
    </dialog>
  );
}
