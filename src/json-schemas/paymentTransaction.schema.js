import ajv from '../libs/ajv'

const transaction = {
  $id: '/paymentTransaction.json',
  type: 'object',
  properties: {
    id: { type: 'string' },
    actioneeType: { type: 'string' },
    actioneeId: { type: 'string' },
    actioneeIp: { type: ['string', 'null'] },
    amount: { type: 'number' },
    convertedAmount: { type: 'number' },
    sourceWalletId: { type: ['string', 'null'] },
    targetWalletId: { type: ['string', 'null'] },
    status: { type: 'string' },
    paymentMethod: { type: 'string' },
    paymentGateway: { type: 'string' },
    transactionId: { type: 'string' },
    transactionType: { type: 'string' },
    transactionDateTime: { type: ['string', 'null'] },
    currencyId: { type: 'string' },
    isSuccess: { type: ['boolean', 'null'] },
    accountType: { type: ['string', 'null'] },
    accountNum: { type: ['string', 'null'] },
    moreDetails: { type: 'object' },
    paymentGatewayTxnId: { type: ['string', 'null'] },
    comments: { type: ['string', 'null'] },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' }
  }
}
ajv.addSchema(transaction)
