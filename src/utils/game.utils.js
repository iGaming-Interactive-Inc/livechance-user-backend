import crypto from 'crypto'

// BlackJack Game
export const getCardPoints = (cardList) => {
  let cardPoints = 0
  let acePoints = 0

  cardList.forEach(card => {
    if (card[0] === 1) {
      acePoints += 11
    } else {
      acePoints += card[0]
    }
    cardPoints += card[0]
  })

  if (acePoints > 21) {
    acePoints = cardPoints
  }

  return { acePoints, cardPoints }
}

export const canDoubleBet = (playerHand) => {
  if (playerHand?.length === 2) return true
  else return false
}

export const canSplitBet = (playerHand) => {
  if (playerHand?.length !== 2) return false
  if (playerHand[0][0] === 10 && playerHand[1][0] === 10) {
    return playerHand[0][2].split(' ')[0] === playerHand[1][2].split(' ')[0]
  }
  return playerHand[0][0] === playerHand[1][0]
}

export const canInsuranceBet = (dealerHand) => {
  if (dealerHand?.[0][0] === 1) { return true } else { return false }
}

export const getTotalCards = (allBets) => {
  let drawnCards = 0

  allBets.forEach(bet => {
    if (bet.parentBetId === null) {
      drawnCards += bet.dealerHand.length
    }
    drawnCards += bet.playerHand.length
  })

  return drawnCards
}

export const crashGameResult = (seed, salt, settings) => {
  const nBits = 52 // number of most significant bits to use

  // 1. HMAC_SHA256(key=salt, message=seed)
  const hmac = crypto.createHmac('sha256', salt)
  hmac.update(seed)
  seed = hmac.digest('hex')

  // 2. r = 52 most significant bits
  seed = seed.slice(0, nBits / 4)
  const r = parseInt(seed, 16)

  // 3. X = r / 2^52
  let X = r / Math.pow(2, nBits) // uniformly distributed in [0; 1)

  // 4. X = 99 / (1-X)
  X = (100 - settings.houseEdge) / (X)

  // 5. return max(trunc(X), 100)
  const result = Math.floor(X)
  return Math.max(settings.minOdd, Math.min(settings.maxOdd, result / 100))
}


export const atomicRouletteResult = (seed, salt) => {
  const nBits = 32 // number of most significant bits to use

  // 1. HMAC_SHA256(key=salt, message=seed)
  const hmac = crypto.createHmac('sha256', salt)
  hmac.update(seed)
  seed = hmac.digest('hex')

  // 2. r = 52 most significant bits
  seed = seed.slice(0, nBits / 4)
  const r = parseInt(seed, 16)

  // 3. X = r / 2^52
  const X = r / Math.pow(2, nBits) // uniformly distributed in [0; 1)

  // 4. return max(trunc(X), 100)
  const result = parseInt(X * 38)
  return result
}


export const getMode = (currency) => {
  if (currency === "SC") return "sweepcoins"
  if (currency === "GC") return "goldcoins"
  return "real"
}