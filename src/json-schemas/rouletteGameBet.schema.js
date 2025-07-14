import ajv from '../libs/ajv'

const rouletteGameBet = {
  $id: '/rouletteGameBet.json',
  type: 'object',
  properties: {
    id: { type: 'string' },
    userId: { type: 'string' },
    betDetails: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          amount: { type: 'number' },
          betType: { type: ['number', 'string'] },
          typeDetail: { type: 'number' }
        },
        required: ['amount', 'betType', 'typeDetail']
      }
    },
    winningNumber: { type: 'number' },
    betAmount: { type: 'string' },
    winningAmount: { type: 'string' },
    result: { type: ['string'] },
    clientSeed: { type: ['string'] },
    serverSeed: { type: ['string'] },
    nextServerSeedHash: { type: 'string' },
    currencyId: { type: 'string' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
    user: { $ref: '/user.json' },
    game: { $ref: '/games.json' },
    currentGameSettings: { type: 'string' }
  }
}

ajv.addSchema(rouletteGameBet)
