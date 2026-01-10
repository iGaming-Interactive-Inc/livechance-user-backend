import crypto from 'crypto'
import ajv from '../../../libs/ajv'
import ServiceBase from '../../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    serverSeed: { type: 'string' },
    clientSeeds: {
      type: 'array',
      items: { type: 'string' }
    },
    nonce: { type: 'number' }
  },
  required: ['serverSeed', 'clientSeeds']
}

const constraints = ajv.compile(schema)

/**
 * Generate provably fair result for Atomic Roulette verification
 * Combines multiple client seeds to ensure fairness for all players
 *
 * @export
 * @class AtomicRouletteGameGenerateResultService
 * @extends {ServiceBase}
 */
export default class AtomicRouletteGameGenerateResultService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { serverSeed, clientSeeds, nonce = 0 } = this.args
    const nBits = 32

    // Combine all client seeds - this ensures all players contribute to the result
    const combinedClientSeed = clientSeeds.sort().join(':')

    // Combine with nonce for sequential results
    const message = `${combinedClientSeed}:${nonce}`

    // Generate HMAC-SHA256
    const hmac = crypto.createHmac('sha256', serverSeed)
    hmac.update(message)

    let seed = hmac.digest('hex')

    // Take the first nBits/4 characters (8 chars for 32 bits)
    seed = seed.slice(0, nBits / 4)

    // Convert hex to integer
    const r = parseInt(seed, 16)

    // Convert to uniform distribution [0, 1)
    const X = r / Math.pow(2, nBits)

    // Map to roulette numbers [0-37] (0-36 + extra slot)
    const result = Math.floor(X * 38)

    return parseInt(result)
  }
}
