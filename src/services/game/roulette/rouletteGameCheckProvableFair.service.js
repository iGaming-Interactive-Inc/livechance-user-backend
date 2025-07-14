import ServiceBase from '../../../libs/serviceBase'
import ajv from '../../../libs/ajv'
import RouletteGameGenerateResult from './rouletteGameGenerateResult.service'

const schema = {
  type: 'object',
  properties: {
    serverSeed: { type: 'string' },
    clientSeed: { type: 'string' }
  },
  required: ['serverSeed', 'clientSeed']
}

const constraints = ajv.compile(schema)

/**
 * Provides service to check roulette game provable fair
 * @export
 * @class RouletteGameCheckProvableFairService
 * @extends {ServiceBase}
 */
export default class RouletteGameCheckProvableFairService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { serverSeed, clientSeed } = this.args

    const rouletteGameResult = (await RouletteGameGenerateResult.execute({ serverSeed, clientSeed })).result

    return { result: rouletteGameResult }
  }
}
