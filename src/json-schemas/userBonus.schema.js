import ajv from '../libs/ajv'

const userBonus = {
  $id: '/userBonus.json',
  type: 'object',
  properties: {
    id: { type: 'number' },
    status: { enum: ['active', 'claimed', 'cancelled', 'expired'] },
    bonusAmount: { type: 'number' },
    rolloverBalance: { type: 'number' },
    userId: { type: 'number' },
    bonusId: { type: 'number' },
    kind: { type: 'string' },
    expiresAt: { type: 'number', format: 'date-time' },
    claimedAt: { type: 'number', format: 'date-time' },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
    transactionId: { type: 'number' }
  }
}

ajv.addSchema(userBonus)
