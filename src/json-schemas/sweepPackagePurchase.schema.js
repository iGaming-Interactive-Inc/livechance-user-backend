import ajv from '../libs/ajv'

const sweepPackagePurchase = {
  $id: '/sweepPackagePurchase.json',
  type: 'object',
  properties: {
    id: { type: 'number' },
    userId: { type: 'number' },
    packageId: { type: 'number' },
    amountInUsd: { type: 'number' },
    goldCoin: { type: 'number' },
    sweepCoin: { type: 'number' },
    bonusSweepCoin: { type: 'number' },
    totalSweepCoin: { type: 'number' },
    status: {
      type: 'string',
      enum: ['pending', 'completed', 'failed', 'cancelled']
    },
    paymentGatewayTxnId: { type: ['string', 'null'] },
    transactionId: { type: 'string' },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' }
  }
}

ajv.addSchema(sweepPackagePurchase)

export default sweepPackagePurchase
