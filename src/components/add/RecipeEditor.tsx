import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { AmountForm } from './AmountForm'
import { Field, NumberInput, SearchField, TextInput, numberText, parseNumber } from '../fields'
import { FoodAvatar } from '../FoodAvatar'
import { ListRow } from '../ListRow'
import { NutritionSummary } from '../NutritionSummary'
import { Accent, SheetHeader } from '../Sheet'
import { useToast } from '../Toast'
import { Card, GhostButton, PrimaryButton, SectionHeader } from '../ui'
import type { Food, ItemSnapshot } from '../../db/db'
import { archiveFood, createRecipe, refFromFood, restoreFood, updateRecipe, useMyFoods } from '../../db/foods'
import { summariseRecipe } from '../../lib/recipes'
import { describeBasis, formatAmount, formatEnergy, totalsOf, unitsFor, withServing, type EnergyUnit } from '../../lib/nutrition'
import { formatInt } from '../../lib/format'

type Mode = { name: 'main' } | { name: 'pick' } | { name: 'amount'; index: number | null; item: ItemSnapshot }

interface Props {
  titleId: string
  recipe?: Food
  initialName?: string
  energyUnit: EnergyUnit
  onBack: () => void
  onClose: () => void
  onSaved: (foodId: string) => void
  onRemoved?: () => void
}

/** Ingredients start at one usual size for database foods ("1 medium onion"), else by weight where possible. */
function startingAmount(food: Food): ItemSnapshot {
  const ref = refFromFood(food)
  const byWeight = !(food.measures?.length && ref.servingSize) && unitsFor(ref).includes(ref.unit)
  return { name: food.name, foodId: food.id, ref, amount: byWeight ? 100 : 1, amountUnit: byWeight ? ref.unit : 'serving' }
}

/**
 * Recipe builder: foods with amounts plus a number of servings. Saving works out nutrition per
 * serving and puts the recipe in My Foods.
 */
export function RecipeEditor({ titleId, recipe, initialName, energyUnit, onBack, onClose, onSaved, onRemoved }: Props) {
  const toast = useToast()
  const [mode, setMode] = useState<Mode>({ name: 'main' })
  const [name, setName] = useState(recipe?.name ?? initialName ?? '')
  const [servings, setServings] = useState(numberText(recipe?.recipe?.servings ?? 4))
  const [ingredients, setIngredients] = useState<ItemSnapshot[]>(recipe?.recipe?.ingredients ?? [])
  const [errors, setErrors] = useState<{ name?: string; servings?: string; ingredients?: string }>({})
  const rootRef = useRef<HTMLDivElement>(null)
  const firstMode = useRef(true)

  useEffect(() => {
    if (firstMode.current) {
      firstMode.current = false
      return
    }
    rootRef.current?.closest('.sheet-panel')?.scrollTo({ top: 0 })
    document.getElementById(titleId)?.focus({ preventScroll: true })
  }, [mode, titleId])

  const servingCount = parseNumber(servings)
  const validServings = servingCount !== null && !Number.isNaN(servingCount) && servingCount > 0 ? servingCount : null
  const summary = summariseRecipe(ingredients, validServings ?? 1)

  const save = async () => {
    const e: typeof errors = {}
    if (!name.trim()) e.name = 'Give the recipe a name'
    if (validServings === null) e.servings = 'How many servings does it make? Above 0'
    if (ingredients.length === 0) e.ingredients = 'Add at least one ingredient'
    setErrors(e)
    if (Object.keys(e).length || validServings === null) return
    if (recipe) {
      await updateRecipe(recipe.id, name, validServings, ingredients)
      toast({ message: 'Recipe updated. Past entries keep their original values.' })
      onSaved(recipe.id)
    } else {
      const food = await createRecipe(name, validServings, ingredients)
      toast({ message: `Saved ${food.name} to My Foods` })
      onSaved(food.id)
    }
  }

  if (mode.name === 'pick') {
    return (
      <div ref={rootRef} className="flex flex-col gap-5">
        <IngredientPicker
          titleId={titleId}
          excludeId={recipe?.id}
          energyUnit={energyUnit}
          onBack={() => setMode({ name: 'main' })}
          onClose={onClose}
          onPick={(food) => setMode({ name: 'amount', index: null, item: startingAmount(food) })}
        />
      </div>
    )
  }

  if (mode.name === 'amount') {
    const { index, item } = mode
    return (
      <div ref={rootRef} className="flex flex-col gap-5">
        <SheetHeader id={titleId} onBack={() => setMode(index === null ? { name: 'pick' } : { name: 'main' })} onClose={onClose} title={item.name} />
        <p className="-mt-3 px-1 text-[14px] text-muted">
          {formatEnergy(item.ref.per.kcal, energyUnit)} {describeBasis(item.ref)}
        </p>
        <AmountForm
          foodRef={item.ref}
          energyUnit={energyUnit}
          showMeal={false}
          initial={{ amount: item.amount, unit: item.amountUnit, meal: 'snacks' }}
          submitLabel={() => (index === null ? 'Add to recipe' : 'Update amount')}
          onSubmit={({ amount, unit, serving }) => {
            const next = { ...item, amount, amountUnit: unit, ref: serving ? withServing(item.ref, serving) : item.ref }
            setIngredients((list) => (index === null ? [...list, next] : list.map((x, i) => (i === index ? next : x))))
            setErrors((er) => ({ ...er, ingredients: undefined }))
            setMode({ name: 'main' })
          }}
          footer={
            index !== null && (
              <GhostButton
                onClick={() => {
                  setIngredients((list) => list.filter((_, i) => i !== index))
                  setMode({ name: 'main' })
                }}
              >
                <Trash2 size={18} aria-hidden /> Remove ingredient
              </GhostButton>
            )
          }
        />
      </div>
    )
  }

  return (
    <div ref={rootRef}>
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(ev) => {
        ev.preventDefault()
        void save()
      }}
    >
      <SheetHeader id={titleId} onBack={onBack} onClose={onClose} title={<>{recipe ? 'Edit' : 'New'} <Accent>recipe</Accent></>} />

      <Field label="Name" error={errors.name}>
        {({ inputId, describedBy, invalid }) => (
          <TextInput
            id={inputId}
            aria-describedby={describedBy}
            invalid={invalid}
            value={name}
            onChange={setName}
            placeholder="e.g. Chicken curry"
            autoComplete="off"
            enterKeyHint="next"
          />
        )}
      </Field>

      <Field label="Makes how many servings?" error={errors.servings}>
        {({ inputId, describedBy, invalid }) => (
          <NumberInput id={inputId} aria-describedby={describedBy} invalid={invalid} value={servings} onChange={setServings} suffix="serves" />
        )}
      </Field>

      <section className="flex flex-col gap-3">
        <SectionHeader title="Ingredients" aside={summary.weight ? `${formatInt(summary.weight)} g total` : undefined} />
        <Card className="divide-y divide-line">
          {ingredients.map((ing, i) => (
            <ListRow
              key={`${ing.foodId ?? ing.name}-${i}`}
              compact
              leadingBare
              leading={<FoodAvatar name={ing.name} size="sm" />}
              title={ing.name}
              subtitle={formatAmount(ing.ref, ing.amount, ing.amountUnit)}
              value={formatEnergy(totalsOf(ing).kcal, energyUnit)}
              onClick={() => setMode({ name: 'amount', index: i, item: ing })}
              ariaLabel={`${ing.name}, ${formatAmount(ing.ref, ing.amount, ing.amountUnit)}. Change amount`}
            />
          ))}
          <ListRow
            leading={<Plus size={20} strokeWidth={2} />}
            leadingClassName="bg-sage"
            title="Add ingredient"
            subtitle="From My Foods"
            onClick={() => setMode({ name: 'pick' })}
          />
        </Card>
        {errors.ingredients && <p className="px-1 text-[13px] font-medium text-warn">{errors.ingredients}</p>}
      </section>

      {ingredients.length > 0 && (
        <NutritionSummary
          totals={summary.perServing}
          energyUnit={energyUnit}
          caption={
            summary.servingSize
              ? `per serving · about ${formatInt(summary.servingSize)} g each`
              : 'per serving'
          }
        />
      )}

      <div className="flex flex-col gap-2 pt-1">
        <PrimaryButton type="submit">Save recipe</PrimaryButton>
        {recipe && (
          <GhostButton
            onClick={async () => {
              await archiveFood(recipe.id)
              toast({ message: `Removed ${recipe.name} from My Foods`, action: { label: 'Undo', onAction: () => void restoreFood(recipe.id) } })
              onRemoved?.()
            }}
          >
            <Trash2 size={18} aria-hidden /> Remove recipe
          </GhostButton>
        )}
      </div>
    </form>
    </div>
  )
}

interface PickerProps {
  titleId: string
  excludeId?: string
  energyUnit: EnergyUnit
  onBack: () => void
  onClose: () => void
  onPick: (food: Food) => void
}

function IngredientPicker({ titleId, excludeId, energyUnit, onBack, onClose, onPick }: PickerProps) {
  const [query, setQuery] = useState('')
  const foods = useMyFoods({ query, excludeId })

  return (
    <>
      <SheetHeader id={titleId} onBack={onBack} onClose={onClose} title={<>Add <Accent>ingredient</Accent></>} />
      <SearchField value={query} onChange={setQuery} placeholder="Search My Foods" />
      {foods && foods.length > 0 && (
        <Card className="divide-y divide-line">
          {foods.map((f) => (
            <ListRow
              key={f.id}
              leadingBare
              leading={<FoodAvatar name={f.name} />}
              title={f.name}
              subtitle={`${formatEnergy(f.kcal, energyUnit)} ${describeBasis(refFromFood(f))}`}
              onClick={() => onPick(f)}
            />
          ))}
        </Card>
      )}
      {foods && foods.length === 0 && (
        <p className="px-1 text-[15px] text-muted">
          {query.trim() ? 'No match in My Foods. Create the food first, then add it here.' : 'My Foods is empty. Create a few foods first.'}
        </p>
      )}
    </>
  )
}
