import crypto from 'crypto'
import ajv from '../../../libs/ajv'
import { ATOMIC_ROULETTE_GAME } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import { atomicRouletteResult } from '../../../utils/game.utils'

const schema = {
  type: 'object',
  properties: {
    roundHash: { type: 'string' }
  },
  required: ['roundHash']
}

const constraints = ajv.compile(schema)

/**
 * Provides service to check atomic roulette game provable fair
 * @export
 * @class CheckProvableFairXRouletteService
 * @extends {ServiceBase}
 */
export default class AtomicRouletteCheckProvableFairService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { roundHash } = this.args

    const result = atomicRouletteResult(roundHash, ATOMIC_ROULETTE_GAME.CLIENT_SEED)
    const hashStr = `${Number(result)}-${roundHash}`
    const sign = crypto.createHash('sha256').update(hashStr).digest('hex')

    return { winningNumber: result, signature: sign }
  }
}
