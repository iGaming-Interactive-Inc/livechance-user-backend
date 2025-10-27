import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    gameId: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**
 * Provides service to remove favourite game
 * @class RemoveFavoriteGameService
 * @extends {ServiceBase}
 */
export default class RemoveFavoriteGameService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { FavouriteGame: FavouriteGameModel },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context
    const { gameId } = this.args

    const checkFavoriteGameExists = await FavouriteGameModel.findOne({
      where: { userId, gameId },
      attributes: ['id']
    })

    if (!checkFavoriteGameExists) return this.addError('FavoriteGameNotFoundErrorType')

    await FavouriteGameModel.destroy({
      where: { userId, gameId },
      transaction: sequelizeTransaction
    })
    return {
      message: 'Favorite Game Removed Successfully'
    }
  }
}
