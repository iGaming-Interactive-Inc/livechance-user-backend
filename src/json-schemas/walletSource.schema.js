import ajv from '../libs/ajv'

const walletSource = {
  $id: '/walletSource.json',
  type: 'object',
  properties: {
    id: { type: 'number' },
    userId: { type: 'number' },
    walletId: { type: 'number' },
    sourceType: {
      type: 'string',
      enum: ['welcome', 'cashback', 'festive', 'referral', 'deposit']
    },
    initialAmount: { type: 'number' },
    currentBalance: { type: 'number' },
    turnaroundMultiplier: { type: 'number' },
    requiredPlaythrough: { type: 'number' },
    completedPlaythrough: { type: 'number' },
    redeemableAmount: { type: 'number' },
    status: {
      type: 'string',
      enum: ['active', 'completed', 'redeemed', 'expired']
    },
    bonusId: { type: ['number', 'null'] },
    transactionId: { type: ['string', 'null'] },
    expiresAt: { type: ['string', 'null'] },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' }
  }
}

ajv.addSchema(walletSource)

export default walletSource
