import ajv from '../libs/ajv'

const redemption = {
  $id: '/redemption.json',
  type: 'object',
  properties: {
    id: { type: 'number' },
    userId: { type: 'number' },
    amount: { type: 'number' },
    status: {
      type: 'string',
      enum: ['pending', 'processing', 'completed', 'failed', 'cancelled']
    },
    transactionId: { type: 'string' },
    withdrawRequestId: { type: ['number', 'null'] },
    walletSourcesSnapshot: { type: 'object' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' }
  }
}

const redemptionEligibility = {
  $id: '/redemptionEligibility.json',
  type: 'object',
  properties: {
    isEligible: { type: 'boolean' },
    totalBalance: { type: 'number' },
    redeemableBalance: { type: 'number' },
    lockedBalance: { type: 'number' },
    minimumRequired: { type: 'number' },
    message: { type: 'string' },
    breakdown: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          sourceType: { type: 'string' },
          initialAmount: { type: 'number' },
          redeemableAmount: { type: 'number' },
          lockedAmount: { type: 'number' },
          progress: { type: 'string' },
          requiredPlaythrough: { type: 'number' },
          completedPlaythrough: { type: 'number' }
        }
      }
    }
  }
}

ajv.addSchema(redemption)
ajv.addSchema(redemptionEligibility)

export { redemption, redemptionEligibility }
export default redemption
