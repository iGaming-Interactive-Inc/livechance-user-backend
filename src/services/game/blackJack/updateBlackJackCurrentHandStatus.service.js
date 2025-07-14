import ajv from '../../../libs/ajv'
import ServiceBase from '../../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    currentHandStatus: { type: 'boolean' },
    betId: { type: 'number' }
  },
  required: ['currentHandStatus', 'betId']
}

const constraints = ajv.compile(schema)

/**
 * Provides service for the updating current hand status
 * @export
 * @class UpdateBlackJackCurrentHandStatusService
 * @extends {ServiceBase}
 */
export default class UpdateBlackJackCurrentHandStatusService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { BlackJackGameBet: BlackJackGameBetModel },
      sequelizeTransaction,
      auth: {
        id: userId
      }
    } = this.context

    const { currentHandStatus, betId } = this.args

    await BlackJackGameBetModel.update({
      currentHandIsSplit: currentHandStatus,
      isSplit: true
    }, {
      where: { id: betId, userId },
      transaction: sequelizeTransaction
    })

    return { message: 'current hand status updated' }
  }
}
