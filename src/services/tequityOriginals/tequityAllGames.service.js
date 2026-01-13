import ServiceBase from '../../libs/serviceBase'

/**
 * Provides service to show all Tequity games Category
 * @export
 * @class TequityAllGamesService
 * @extends {ServiceBase}
 */
export default class TequityAllGamesService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        CasinoGame: CasinoGameModel,
        GameProvider: GameProviderModel,
        GameAggregator: GameAggregatorModel,
        GameCategory: GameCategoryModel,
      },
      sequelizeTransaction,
      sequelize
    } = this.context

    const tequityProvider = await GameProviderModel.findOne({
      where: { name: 'tequity' },
      transaction: sequelizeTransaction
    })

    if (!tequityProvider) {
      return this.addError('TequityProviderNotFound', 'Tequity provider not found')
    }

    const tequityGames = await CasinoGameModel.findAll({
      where: { providerId: tequityProvider.id },
      include: [
        {
          model: GameAggregatorModel,
          as: 'aggregator',
        },
        {
          model: GameProviderModel,
          as: 'provider',
        },
        {
          model: GameCategoryModel,
          as: 'gameCategory',
        }
      ],
      transaction: sequelizeTransaction
    })

    return { count: tequityGames.length, rows: tequityGames }
  }
}
