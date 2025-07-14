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
 * Provides service to show all game images details
 * @export
 * @class GetAllGameImageService
 * @extends {ServiceBase}
 */
export default class GetAllGameImageService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        GameImage: GameImageModel
      }
    } = this.context

    const { offset, limit } = this.args

    try {
      const gameImages = await GameImageModel.findAll({
        limit,
        offset
      })

      return {
        gameImages: gameImages.map(gameImage => gameImage?.toJSON()) || []
      }
    } catch (error) {
      return this.addError('RecordNotFoundErrorType', 'Record Not Found')
    }
  }
}
