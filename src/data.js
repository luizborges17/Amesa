export const restaurantStatuses = { active: 'Ativo', inactive: 'Inativo', suspended: 'Suspenso' }
export const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
export const price = cents => money.format(cents / 100)
export const categoryOrder = ['Entradas', 'Principais', 'Sobremesas', 'Bebidas']
export const hasAR = dish => Boolean(dish.diameter_cm && (dish.glb_url || dish.usdz_url))
