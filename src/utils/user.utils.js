export const getUserTokenCacheKey = (userId) => {
  return `UserToken-${userId}`
}

export const getHostTokenCacheKey = (hostId) => {
  return `HostToken-${hostId}`
}

export const getServerSeedCacheKey = (userId, gameId) => {
  return `ServerSeed-UserId-${userId}-GameId-${gameId}`
}

export const getOperatorUserOAuthTokenCacheKey = (userID) => {
  return `OperatorUserFinancialToken-${userID}`
}
