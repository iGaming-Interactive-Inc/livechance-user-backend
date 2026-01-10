import ajv from '../libs/ajv'

const atomicRouletteBet = {
  $id: '/atomicRouletteBet.json',
  type: 'object',
  properties: {
    id: { type: 'string' },
    userId: { type: 'string' },
    gameId: { type: 'string' },
    roundId: { type: ['string', 'null'] },
    betDetails: { type: 'array' },
    betAmount: { type: 'string' },
    winningNumber: { type: ['number', 'null'] },
    winningAmount: { type: ['number', 'null'] },
    result: { type: 'string' },
    currencyId: { type: 'string' },
    currentGameSettings: { type: 'object' },
    betType: { type: 'string' },
    extraData: { type: ['object', 'null'] },
    meetingId: { type: ['string', 'null'] },
    clientSeed: { type: ['string', 'null'] },
    serverSeed: { type: ['string', 'null'] },
    nonce: { type: ['number', 'null'] },
    nextServerSeedHash: { type: ['string', 'null'] },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
    user: { $ref: '/user.json' }
  }
}

ajv.addSchema(atomicRouletteBet)
