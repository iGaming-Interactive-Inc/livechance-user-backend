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
        GameImage: GameImageModel,
        GameProvider: GameProviderModel
      },
      auth: { id: userId }
    } = this.context
    const { limit } = this.args

    try {
      const recentPlayedCasinoGames = await CasinoTransactionModel.findAndCountAll({
        where: { actioneeId: userId },
        attributes: ['gameId', 'createdAt'],
        group: ['gameId', 'game.id', 'CasinoTransaction.created_at'],
        // where: { id },
        include: [
          {
            model: CasinoGameModel,
            as: 'game',
            include: [
              {
                model: GameProviderModel,
                as: 'provider',
                attributes: ['name']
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

      let gameImages = []
      if (recentPlayedCasinoGames.rows.length) {
        gameImages = await GameImageModel.findAll({
          attributes: {
            exclude: ['gameId', 'enabled', 'createAt', 'updatedAt']
          }
        })
      }

      const combinedResults = [
        ...recentPlayedCasinoGames.rows.map(record => {
          let image = record.game.image
          if (record.game && record.game.provider && record.game.provider.name === 'tequity') {
            image = gameImages.find(img => img.name === record.game.gameCode)?.imageUrl || image
          }
          return {
            gameId: record.gameId,
            gameName: record.game.gameName,
            gameCode: record.game.gameCode,
            image,
            title: record.game.title,
            status: record.game.status,
            date: record.createdAt,
            type: 'casino'
          }
        }),
        ...recentPlayedCustomGames.rows.map(record => ({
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
