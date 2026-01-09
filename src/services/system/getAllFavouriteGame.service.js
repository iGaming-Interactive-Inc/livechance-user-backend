import ajv from '../../libs/ajv'
import { Op } from 'sequelize'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    offset: { type: 'string' },
    name: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**
 * Provides service to get all favourite games
 * @class GetFavoriteGameService
 * @extends {ServiceBase}
 */
export default class GetFavoriteGameService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        FavouriteGame: FavouriteGameModel,
        CustomFavouriteGame: CustomFavouriteGameModel,
        GameCategory: GameCategoryModel,
        GameAggregator: GameAggregatorModel,
        CasinoGame: CasinoGameModel,
        GameImage: GameImageModel,
        GameProvider: GameProviderModel,
        Game: GameModel
      },
      auth: { id: userId }
    } = this.context
    const { limit, offset, name } = this.args
    let gameQuery = { status: true }
    const customGameQuery = { status: true }
    const providerQuery = { status: true }

    if (name) {
      gameQuery = { gameName: { [Op.iLike]: `%${name}%` }, status: true }
    }

    const casinoFavouriteGames = await FavouriteGameModel.findAndCountAll({
      where: { userId },
      include: [{
        model: CasinoGameModel,
        where: gameQuery,
        required: false,
        attributes: {
          exclude: ['createdAt', 'updatedAt']
        },
        include: [
          {
            model: GameProviderModel,
            where: providerQuery,
            attributes: ['name', 'gameAggregatorId', 'logo', 'status', 'id'],
            as: 'provider',
            required: false
          },
          { model: GameAggregatorModel, attributes: ['name', 'id', 'status'], as: 'aggregator', required: false },
          { model: GameCategoryModel, attributes: ['gameCategory', 'image', 'status', 'id'], as: 'gameCategory', required: false }
        ]
      }],
      attributes: {
        exclude: ['createdAt', 'updatedAt', 'id', 'userId', 'gameId']
      },
      limit,
      offset,
      order: [
        ['id', 'DESC']
      ]
    })

    const customFavouriteGames = await CustomFavouriteGameModel.findAndCountAll({
      where: { userId },
      include: [{
        model: GameModel,
        where: customGameQuery,
        required: false,
        attributes: ['name', 'id', 'status']
      }],
      attributes: {
        exclude: ['createdAt', 'updatedAt', 'id', 'userId', 'customGameId']
      },
      limit,
      offset,
      order: [
        ['id', 'DESC']
      ]
    })

    const gameImages = await GameImageModel.findAll({
      attributes: {
        exclude: ['gameId', 'enabled', 'createAt', 'updatedAt']
      }
    })

    return {
      customGames: {
        count: customFavouriteGames.count,
        rows: customFavouriteGames.rows.map(customFavouriteGame => {
          if (customFavouriteGame.provider.name === 'tequity') {
            return {
              ...customFavouriteGame?.toJSON(),
              image: gameImages?.find(image => image.name === customFavouriteGame.gameCode)?.imageUrl
            }
          } else {
            return customFavouriteGame?.toJSON()
          }
        }) || []
      },
      casinoGames: {
        count: casinoFavouriteGames.count,
        rows: casinoFavouriteGames.rows.map(casinoFavouriteGame => casinoFavouriteGame?.toJSON()) || []
      }
    }
  }
}
