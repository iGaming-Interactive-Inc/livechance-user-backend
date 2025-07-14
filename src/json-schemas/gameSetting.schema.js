import ajv from '../libs/ajv'

const gameSetting = {
  $id: '/gameSetting.json',
  type: 'object',
  properties: {
    id: { type: 'string' },
    gameId: { type: 'string' },
    minBet: { type: 'object' },
    maxBet: { type: 'object' },
    maxProfit: { type: 'object' },
    houseEdge: { type: 'number' },
    minOdds: { type: 'number' },
    maxOdds: { type: 'number' },
    minAutoRate: { type: 'number' },
    tipHouseEdge: { type: 'number' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' }
  }
}

ajv.addSchema(gameSetting)
