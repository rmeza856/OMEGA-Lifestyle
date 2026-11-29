// Product lookups by barcode in Open Food Facts (openfoodfacts.org), a free public food database (data under the
// Open Database License; the app credits it on the result). Used directly by demo mode; in live mode the
// "avrix" edge function does the same lookup so the daily scan limit can be counted on the server.
// The edge function has a copy of fromOFF(); keep the two in step.
const FIELDS = 'product_name,brands,serving_size,serving_quantity,product_quantity,nutriments';

export function fromOFF(p) {
  if (!p) return null;
  const n = p.nutriments || {}, sq = Number(p.serving_quantity) || 0, num = v => (v == null || v === '' ? null : Number(v));
  let kcal = num(n['energy-kcal_serving']), prot = num(n.proteins_serving), carb = num(n.carbohydrates_serving), fat = num(n.fat_serving), serving = p.serving_size || '';
  if (kcal == null && num(n['energy_serving']) != null) kcal = num(n['energy_serving']) / 4.184;
  if (kcal == null) {
    let k100 = num(n['energy-kcal_100g']);
    if (k100 == null && num(n['energy_100g']) != null) k100 = num(n['energy_100g']) / 4.184;
    if (k100 == null) return null;
    const f = sq > 0 ? sq / 100 : 1;
    kcal = k100 * f; prot = (num(n.proteins_100g) || 0) * f; carb = (num(n.carbohydrates_100g) || 0) * f; fat = (num(n.fat_100g) || 0) * f;
    if (!(sq > 0)) serving = '100 g';
  }
  const brand = String(p.brands || '').split(',')[0].trim(), name = String(p.product_name || '').trim() || 'Packaged food';
  const pq = Number(p.product_quantity) || 0;
  return {
    kind: 'label', source: 'barcode', name: (brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name).slice(0, 60),
    description: 'From the barcode', serving_size: serving, servings_per_container: pq > 0 && sq > 0 ? Math.round(pq / sq) : 0,
    calories: Math.round(kcal), protein_g: Math.round(prot || 0), carbs_g: Math.round(carb || 0), fat_g: Math.round(fat || 0)
  };
}

// Returns a result, null when the product isn't in the database, or 'offline'. UPC-A codes (12 digits) are also
// tried with a leading 0, the way the database often stores them.
export async function lookupBarcode(code) {
  const tries = code.length === 12 ? [code, `0${code}`] : [code];
  try {
    for (const c of tries) {
      const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${c}.json?fields=${FIELDS}`);
      if (!res.ok && res.status !== 404) return 'offline';
      const data = res.ok ? await res.json() : null;
      if (data && data.status === 1) return fromOFF(data.product);
    }
    return null;
  } catch { return 'offline'; }
}
