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

export const getTequityGameThemeBasedOnCurrency = (currency) => {
  let gameTheme = 'livechance'
  if (currency.toLowerCase() === 'livechance_sc') {
    gameTheme = 'livechance-green'
  } else if (currency.toLowerCase() === 'livechance_gc') {
    gameTheme = 'livechance-blue'
  }
  console.log('Tequity Game Theme:', gameTheme, currency)
  return gameTheme
}
