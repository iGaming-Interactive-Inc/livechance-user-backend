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
 * Provides service to add favourite game
 * @class AddFavoriteGameService
 * @extends {ServiceBase}
 */
export default class AddFavoriteGameService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        FavouriteGame: FavouriteGameModel,
        CasinoGame: CasinoGameModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context
    const { gameId } = this.args

    const checkCasinoGameExists = await CasinoGameModel.findOne({
      where: { id: gameId, status: true }
    })

    if (!checkCasinoGameExists) return { message: 'Game Not Found' }

    const checkFavoriteGameExists = await FavouriteGameModel.findOne({
      where: { userId, gameId },
      attributes: ['id']
    })

    if (checkFavoriteGameExists) return this.addError('FavoriteGameExistsErrorType')

    await FavouriteGameModel.create(
      {
        userId,
        gameId
      },
      {
        transaction: sequelizeTransaction
      })
    return { success: true, message: 'Game Added successfully' }
  }
}
