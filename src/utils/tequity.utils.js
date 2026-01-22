export const getTequityMappedCurrency = (currency) => {
  let tequityMappedCurrency = 'livechance_sc'

    if (currency.toLowerCase() === 'sc') {
      tequityMappedCurrency = 'livechance_sc'
    } else if (currency.toLowerCase() === 'gc') {
      tequityMappedCurrency = 'livechance_gc'
    }
    return tequityMappedCurrency
}

export const getTequityUserNativeId = (userId, currency) => {
  return `tequity_user_${userId.toString()}_${getTequityMappedCurrency(currency.toLowerCase())}`
}

export const getCurrencyViaTequityMapping = {
  'livechance_sc': 'SC',
  'livechance_gc': 'GC'
}
