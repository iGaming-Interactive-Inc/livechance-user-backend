import crypto from 'crypto'
import ajv from '../../../libs/ajv'
import ServiceBase from '../../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    clientSeed: { type: 'string' },
    serverSeed: { type: 'string' },
    nonce: { type: 'number' }
  }
}

const constraints = ajv.compile(schema)
/**
 * @export
 * @class BlackJackGameGenerateResultService
 * @extends {ServiceBase}
 */
export default class BlackJackGameGenerateResultService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { clientSeed, serverSeed, nonce } = this.args

    const nBits = 52

    // Combine the client seed and nonce
    const combinedSeed = clientSeed + ':' + nonce

    // Generate a hash using SHA-256
    const hmac = crypto.createHmac('sha256', serverSeed)
    hmac.update(combinedSeed)

    const seed = hmac.digest('hex').slice(0, nBits / 4)

    // Convert the hash to a number between 0 and 1 exclusive
    const hashValue = parseInt(seed, 16) / Math.pow(2, nBits)

    return hashValue
  }
}
