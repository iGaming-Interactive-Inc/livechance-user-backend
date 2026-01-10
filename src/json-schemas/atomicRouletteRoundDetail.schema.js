import ajv from '../libs/ajv'

const atomicRouletteRoundDetail = {
  $id: '/atomicRouletteRoundDetail.json',
  type: 'object',
  properties: {
    id: { type: 'string' },
    roundId: { type: 'string' },
    userId: { type: 'string' },
    winningNumber: { type: ['number', 'null'] },
    roundState: { type: 'string' },
    roundHash: { type: 'string' },
    roundSignature: { type: 'string' },
    serverSeed: { type: ['string', 'null'] },
    serverSeedHash: { type: ['string', 'null'] },
    nextServerSeedHash: { type: ['string', 'null'] },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' }
  }
}

ajv.addSchema(atomicRouletteRoundDetail)
