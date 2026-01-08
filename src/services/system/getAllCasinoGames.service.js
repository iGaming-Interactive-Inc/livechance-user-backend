import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import { Op } from 'sequelize'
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
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { CasinoGame: CasinoGameModel, GameProvider: GameProviderModel, GameCategory: GameCategoryModel, GameAggregator: GameAggregatorModel }
    } = this.context

    const { limit, offset, gameCode, name, providerId, sortBy, gameId } = this.args

    const whereCondition1 = {
      gameCategory: this.args.gameCategory
    }
    const whereCondition2 = {
      id: +gameId,
      status: true,
      gameCode: gameCode ? { [Op.iLike]: `%${gameCode}%` } : null,
      gameName: name ? { [Op.iLike]: `%${name}%` } : null,
      providerId: providerId || null
    }
    const whereCondition3 = { status: true }
    const filterCategory1 = _.omitBy(whereCondition1, _.isNil)
    const filterCategory2 = _.omitBy(whereCondition2, _.isNil)
    const filterCategory3 = _.omitBy(whereCondition3, _.isNil)

    try {
      const casinoGameDetails = await CasinoGameModel.findAndCountAll({
        where: filterCategory2,
        include: [
          { model: GameAggregatorModel, attributes: ['name', 'id', 'status'], as: 'aggregator' },
          { model: GameProviderModel, where: filterCategory3, attributes: ['name', 'gameAggregatorId', 'logo', 'status', 'id'], as: 'provider' },
          { model: GameCategoryModel, where: filterCategory1, attributes: ['gameCategory', 'image', 'status', 'id'], as: 'gameCategory' }
        ],
        offset,
        limit,
        order: [
          sortBy ? ['gameName', sortBy] : ['sortOrder', 'ASC']
        ]
      })

      if (!casinoGameDetails.rows.length) {
        return { rows: [], count: 0 }
      }

      return {
        count: casinoGameDetails.count,
        rows: casinoGameDetails.rows.map(casinoGameDetail => casinoGameDetail?.toJSON()) || []
      }
    } catch (error) {
      console.log(error)
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
  }
}
