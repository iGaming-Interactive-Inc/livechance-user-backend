import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    offset: { type: 'string' }
    // name: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**
 * Provides service to get all favourite games
 * @class GetRecentPlayedGameService
 * @extends {ServiceBase}
 */
export default class GetRecentPlayedGameService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        CasinoTransaction: CasinoTransactionModel,
        CasinoGame: CasinoGameModel,
        Transaction: TransactionModel,
        Game: GameModel,
        // Include GameProvider model to return provider info for Vegas/Tequity game differentiation
        GameProvider: GameProviderModel
      },
      auth: { id: userId }
    } = this.context
    const { limit } = this.args

    try {
      const recentPlayedCasinoGames = await CasinoTransactionModel.findAndCountAll({
        where: { actioneeId: userId },
        attributes: ['gameId', 'createdAt'],
        // Include provider association so frontend can distinguish Vegas vs Tequity games
        group: ['gameId', 'game.id', 'game->provider.id', 'CasinoTransaction.created_at'],
        include: [
          {
            model: CasinoGameModel,
            as: 'game',
            // Nested include to fetch the GameProvider associated with each CasinoGame
            include: [
              {
                model: GameProviderModel,
                as: 'provider',
                attributes: ['id', 'name', 'logo']
              }
            ]
          }
        ],
        limit
      })

      const recentPlayedCustomGames = await TransactionModel.findAndCountAll({
        where: { actioneeId: userId },
        attributes: ['gameId', 'createdAt'],
        group: ['gameId', 'game.id', 'Transaction.created_at'],
        // where: { id },
        include: [
          {
            model: GameModel,
            as: 'game'

          }
        ],
        limit
      })

      const combinedResults = [
        ...recentPlayedCasinoGames.rows
          .filter(record => record.game)
          .map(record => ({
            gameId: record.gameId,
            gameName: record.game.gameName,
            gameCode: record.game.gameCode,
            image: record.game.image,
            title: record.game.title,
            status: record.game.status,
            // Include hasDemo flag for Vegas games demo mode support
            hasDemo: record.game.hasDemo,
            date: record.createdAt,
            type: 'casino',
            // Include provider info so frontend can differentiate Vegas vs Tequity games
            provider: record.game.provider
              ? { id: record.game.provider.id, name: record.game.provider.name, logo: record.game.provider.logo }
              : null
          })),
        ...recentPlayedCustomGames.rows
          .filter(record => record.game)
          .map(record => ({
            gameId: record.gameId,
            gameName: record.game.name,
            status: record.game.status,
            date: record.createdAt,
            type: 'custom'

          }))
      ]

      const sortedResults = combinedResults.sort((a, b) => new Date(b.date) - new Date(a.date))
      const topResults = sortedResults.slice(0, limit)

      return { rows: topResults, count: topResults.length }
    } catch (error) {
      console.error('Error fetching recent played games:', error)
      throw new Error('Internal Server Error')
    }
  }
}
