import APIError from '../../../errors/api.error'
import { DEFAULT_GAME_ID, TRANSACTION_STATUS } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import GameSettingsService from './gameSettings.service'

export default class CreateHostWalletTransactionCredit extends ServiceBase {
  async run () {
    const {
      dbModels: {
        HostWalletTransaction: HostWalletTransactionModel
      },
      sequelizeTransaction
    } = this.context

    const {
      amount,
      userId,
      hostId,
      sourceWalletId,
      targetWalletId,
      debitTransactionId,
      transactionType,
      meetingId
    } = this.args
    let creditTransactionData
    const gameSettings = (await GameSettingsService.execute({ gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE.toString() }, this.context)).result
    try {
      creditTransactionData = await HostWalletTransactionModel.create({
        sourceWalletId,
        targetWalletId,
        amount,
        userId,
        hostId,
        debitTransactionId,
        status: TRANSACTION_STATUS.COMPLETED,
        transactionType,
        tipHouseEdge: gameSettings.dataValues.tipHouseEdge,
        meetingId: meetingId || null
      }, { transaction: sequelizeTransaction })
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
    return creditTransactionData
  }
}
