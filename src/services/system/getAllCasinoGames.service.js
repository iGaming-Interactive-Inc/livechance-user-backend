import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { Op, literal } from 'sequelize'
import _ from 'lodash'

const schema = {
  type: 'object',
  properties: {
    gameId: { type: 'string' },
    gameCategory: { type: 'string' },
    limit: { type: 'string' },
    offset: { type: 'string' },
    gameCode: { type: 'string' },
    name: { type: 'string' },
    providerId: { type: 'string' },
    sortBy: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

export default class GetCasinoGamesService extends ServiceBase {
  get constraints() {
    return constraints
  }

  async run() {
    const {
      dbModels: {
        CasinoGame: CasinoGameModel,
        GameProvider: GameProviderModel,
        GameCategory: GameCategoryModel,
        GameAggregator: GameAggregatorModel
      }
    } = this.context

    const {
      limit,
      offset,
      gameCode,
      name,
      providerId,
      sortBy,
      gameId,
      gameCategory
    } = this.args

    /**
     * Game-level filters
     */
    const gameWhere = {
      status: true,
      gameCode: gameCode ? { [Op.iLike]: `%${gameCode}%` } : null,
      gameName: name ? { [Op.iLike]: `%${name}%` } : null,
      providerId: providerId || null
    }

    // add gameId only when provided
    if (gameId) {
      gameWhere.id = Number(gameId)
    }

    let categoryWhere = null
    if (gameCategory) {
      /**
       * Category-level filters
       */
      categoryWhere = _.omitBy(
        { gameCategory },
        _.isNil
      )
    }

    /**
     * Provider-level filters
     */
    const providerWhere = {
      status: true
    }

    try {
      const casinoGameDetails = await CasinoGameModel.findAndCountAll({
        where: _.omitBy(gameWhere, _.isNil),
        include: [
          {
            model: GameAggregatorModel,
            as: 'aggregator',
            attributes: ['id', 'name', 'status']
          },
          {
            model: GameProviderModel,
            as: 'provider',
            where: providerWhere,
            attributes: ['id', 'name', 'logo', 'status', 'gameAggregatorId']
          },
          {
            model: GameCategoryModel,
            as: 'gameCategory',
            ...(categoryWhere ? { where: categoryWhere } : {}),
            attributes: ['id', 'gameCategory', 'image', 'status']
          }
        ],
        limit: limit ? Number(limit) : undefined,
        offset: offset ? Number(offset) : undefined,
        // SortOrder: use NULLS LAST to ensure games without sortOrder appear at the end
        order: sortBy
          ? [['gameName', sortBy]]
          : [literal('"CasinoGame"."sort_order" ASC NULLS LAST'), ['id', 'ASC']]
      })

      if (!casinoGameDetails.rows.length) {
        return { rows: [], count: 0 }
      }

      return {
        count: casinoGameDetails.count,
        rows: casinoGameDetails.rows.map(game => game.toJSON())
      }
    } catch (error) {
      console.error(error)
      return this.addError(
        'SomethingWentWrongErrorType',
        'Something Went Wrong'
      )
    }
  }
}