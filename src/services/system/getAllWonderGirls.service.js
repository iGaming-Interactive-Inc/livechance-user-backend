import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    offset: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**
 * Provides service to show all wonder girls details
 * @export
 * @class GetAllWonderGirlsService
 * @extends {ServiceBase}
 */
export default class GetAllWonderGirlsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        WonderGirl: WonderGirlModel
      }
    } = this.context

    const { offset, limit } = this.args

    try {
      const wonderGirls = await WonderGirlModel.findAll({
        limit,
        offset
      })

      return {
        wonderGirls: wonderGirls.map(wonderGirl => wonderGirl?.toJSON()) || []
      }
    } catch (error) {
      return this.addError('RecordNotFoundErrorType', 'Record Not Found')
    }
  }
}
