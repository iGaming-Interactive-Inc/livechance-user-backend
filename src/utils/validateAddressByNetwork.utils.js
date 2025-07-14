export const validateAddressByNetwork = (address, currencyCode, network) => {
  if (typeof currencyCode !== 'string') {
    console.error('Invalid currencyCode:', currencyCode)
    return false
  }

  const networkArr = network
  // console.log('Validating address:', address, 'on network:', networkArr);

  switch (currencyCode.toUpperCase()) {
    case 'BTC': {
      if (networkArr.includes('bitcoin')) {
        return /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(address)
      } else if (networkArr.includes('bnb_smart_chain')) {
        return /^0x[a-fA-F0-9]{40}$/.test(address)
      }
      break
    }

    case 'ETH': {
      if (networkArr.includes('ethereum')) {
        return /^0x[a-fA-F0-9]{40}$/.test(address)
      } else if (networkArr.includes('bnb_smart_chain')) {
        return /^0x[a-fA-F0-9]{40}$/.test(address)
      }
      break
    }

    case 'USDT': {
      if (networkArr.includes('ethereum')) {
        return /^0x[a-fA-F0-9]{40}$/.test(address)
      } else if (networkArr.includes('tron')) {
        return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)
      } else if (networkArr.includes('bnb_smart_chain')) {
        return /^0x[a-fA-F0-9]{40}$/.test(address)
      } else if (networkArr.includes('solana')) {
        return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)
      }
      break
    }

    default:
      return false
  }
  return false
}

export default validateAddressByNetwork
