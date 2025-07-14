import ajv from '../libs/ajv'

const user = {
  $id: '/user.json',
  type: 'object',
  properties: {
    id: { type: 'string' },
    firstName: { type: ['string', 'null'] },
    lastName: { type: ['string', 'null'] },
    email: { type: ['string', 'null'] },
    emailVerified: { type: 'boolean' },
    phone: { type: ['string', 'null'] },
    phoneCode: { type: ['string', 'null'] },
    phoneVerified: { type: 'boolean' },
    dateOfBirth: { type: ['string', 'null'] },
    gender: { type: ['string', 'null'] },
    locale: { type: ['string', 'null'] },
    signInCount: { type: 'number' },
    // TODO: It shoud be ipv4
    signInIp: { type: ['string', 'null'] },
    parentType: { type: ['string', 'null'] },
    parentId: { type: ['number', 'null'] },
    userName: { type: ['string', 'null'] },
    countryCode: { type: ['string', 'null'] },
    active: { type: 'boolean' },
    selfExclusion: { type: ['string', 'null'] },
    deletedAt: { type: ['string', 'null'], format: 'date-time' },
    vipLevel: { type: 'number' },
    nickName: { type: ['string', 'null'] },
    disabledAt: { type: ['string', 'null'], format: 'date-time' },
    disabledByType: { type: ['string', 'null'] },
    disabledById: { type: ['number', 'null'] },
    profilePicture: { type: 'string' },
    expireIn: { type: 'string', format: 'date-time' },
    nonce: { type: ['string', 'null'] },
    ethereumAddress: { type: ['string', 'null'] },
    twoFactorSecretKey: { type: ['string', 'null'] },
    twoFactorEnabled: { type: 'boolean' },
    referralCode: { type: ['string', 'null'] },
    referrerCode: { type: ['string', 'null'] },
    profileImageUrl: { type: ['string', 'null'] },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' },
    lastLogin: { type: ['string', 'null'], format: 'date-time' },
    wallets: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { $ref: '/wallet.json#/properties/id' },
          amount: { $ref: '/wallet.json#/properties/amount' },
          primary: { $ref: '/wallet.json#/properties/primary' },
          currencyId: { $ref: '/wallet.json#/properties/currencyId' },
          ownerType: { $ref: '/wallet.json#/properties/ownerType' },
          ownerId: { $ref: '/wallet.json#/properties/ownerId' },
          nonCashAmount: { $ref: '/wallet.json#/properties/nonCashAmount' },
          walletAddress: {
            $ref: '/wallet.json#/properties/walletAddress'
          },
          createdAt: { $ref: '/wallet.json#/properties/createdAt' },
          updatedAt: { $ref: '/wallet.json#/properties/updatedAt' },
          currency: {
            type: 'object',
            properties: {
              id: { $ref: '/currency.json#/properties/id' },
              name: { $ref: '/currency.json#/properties/name' },
              code: { $ref: '/currency.json#/properties/code' },
              primary: { $ref: '/currency.json#/properties/primary' },
              exchangeRate: {
                $ref: '/currency.json#/properties/exchangeRate'
              },
              isFiat: { $ref: '/currency.json#/properties/isFiat' },
              units: { $ref: '/currency.json#/properties/units' },
              createdAt: { $ref: '/currency.json#/properties/createdAt' },
              updatedAt: { $ref: '/currency.json#/properties/updatedAt' }
            }
          }
        }
      }
    }
  }
}

ajv.addSchema(user)
