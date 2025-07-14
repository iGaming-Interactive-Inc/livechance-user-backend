import ajv from '../libs/ajv'

const hostSchema = {
  $id: '/host.json',
  type: 'object',
  properties: {
    id: { type: 'string' },
    firstName: { type: ['string', 'null'] },
    lastName: { type: ['string', 'null'] },
    userName: { type: 'string' },
    phone: { type: ['string', 'null'] },
    phoneVerified: { type: 'boolean' },
    email: { type: 'string' },
    emailVerified: { type: 'boolean' },
    active: { type: 'boolean' },
    encryptedPassword: { type: 'string' },
    dateOfBirth: { type: ['string', 'null'] },
    countryCode: { type: ['string', 'null'] },
    meetingId: { type: ['string', 'null'] },
    createdAt: { type: 'string', format: 'date-time' },
    updatedAt: { type: 'string', format: 'date-time' }
  }
}

ajv.addSchema(hostSchema)
