import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import { TRANSACTION_TYPES, USER_TYPES } from '../../libs/constants'
import { dateOptionsFilter } from '../../utils/common.utils'
import { getCachedData, setData } from '../../helpers/redis.helpers'
import { Op } from 'sequelize'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    page: { type: 'string' },
    dateOptions: {
      type: ['string', 'null'],
      enum: ['day', 'week', 'month']
    }
  },
  required: ['dateOptions']
}

const constraints = ajv.compile(schema)

export default class GetWinnersService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    let { limit, page, dateOptions } = this.args
    const {
      dbModels: {
        CasinoTransaction: CasinoTransactionModel,
        Transaction: TransactionModel,
        User: UserModel,
        CasinoGame: CasinoGameModel,
        GameImage: GameImageModel
      }
    } = this.context

    limit = parseInt(limit) || 15
    page = parseInt(page) || 1

    // casino winners query
    let casinoQuery = {
      transactionType: TRANSACTION_TYPES.CREDIT,
      amount: { [Op.gt]: 0 }
    }
    casinoQuery = dateOptionsFilter(casinoQuery, dateOptions)

    // regular transaction query
    let transactionQuery = {
      amount: { [Op.gt]: 0 }
    }
    transactionQuery = dateOptionsFilter(transactionQuery, dateOptions)

    try {
      // Run casino winners and regular transactions in parallel
      const [casinoWinners, transactions] = await Promise.all([
        CasinoTransactionModel.findAndCountAll({
          where: casinoQuery,
          limit,
          include: [
            {
              model: UserModel,
              as: 'user',
              required: true,
              attributes: ['firstName', 'lastName', 'userName']
            }
          ],
          attributes: ['amount', 'gameId', 'createdAt', 'currencyId'],
          offset: (page - 1) * limit,
          order: [['createdAt', 'DESC']]
        }),
        TransactionModel.findAndCountAll({
          where: {
            ...transactionQuery,
            actioneeType: USER_TYPES.USER
          },
          limit,
          attributes: ['id', 'amount', 'status', 'transactionType', 'gameId', 'createdAt', 'currencyId'],
          offset: (page - 1) * limit,
          order: [['createdAt', 'DESC']]
        })
      ])

      // STEP 2 — Collect all gameIds from winners
      const gameIds = [
        ...new Set(casinoWinners.rows.map(w => w.gameId).filter(Boolean))
      ]

      // STEP 3 — Fetch all game details in ONE query
      let gamesMap = {}
      let gameImages = []
      if (gameIds.length) {
        // Cache game images to avoid fetching ALL images on every request
        let cachedGameImages = await getCachedData('system:gameImages')
        if (cachedGameImages) {
          gameImages = JSON.parse(cachedGameImages)
        } else {
          gameImages = await GameImageModel.findAll({
            attributes: {
              exclude: ['gameId', 'enabled', 'createAt', 'updatedAt']
            },
            raw: true
          })
          await setData('system:gameImages', JSON.stringify(gameImages), 600)
        }

        const games = await CasinoGameModel.findAll({
          where: { id: { [Op.in]: gameIds } },
          attributes: [
            'id', 'title', 'image', 'gameCategoryId', 'gameName', 'gameCode',
            'hasDemo', 'providerId', 'gameAggregatorId', 'rtp', 'volatility',
            'hitRatio', 'features', 'themes', 'bonusTypes', 'releaseDate'
          ],
          include: [
            { model: this.context.dbModels.GameProvider, as: 'provider' },
            { model: this.context.dbModels.GameAggregator, as: 'aggregator' },
            { model: this.context.dbModels.GameCategory, as: 'gameCategory' }
          ]
        })

        gamesMap = games.reduce((acc, g) => {
          acc[g.id] = g
          return acc
        }, {})
      }

      // STEP 4 — Attach the game info inside casino winners
      casinoWinners.rows = casinoWinners.rows.map(winner => {
        const game = gamesMap[winner.gameId] ? gamesMap[winner.gameId].toJSON() : null

        if (game && game.provider && game.provider.name === 'tequity') {
          game.image = gameImages.find(image => image.name === game.gameCode)?.imageUrl || game.image
        }

        return {
          ...winner.toJSON(),
          game
        }
      })

      return {
        casinoWinners,
        transactions
      }
    } catch (error) {
      console.log('GetWinnersService error:', error)
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
  }
}
