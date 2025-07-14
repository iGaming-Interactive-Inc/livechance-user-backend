import APIError from '../../../errors/api.error'
import { DEFAULT_GAME_ID, TRANSACTION_STATUS } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import GameSettingsService from './gameSettings.service'

export default class CreateHostWalletTransactionDebit extends ServiceBase {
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
      transactionType,
      meetingId
    } = this.args
    let debitTransactionData
    const gameSettings = (await GameSettingsService.execute({ gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE.toString() }, this.context)).result
    try {
      debitTransactionData = await HostWalletTransactionModel.create({
        sourceWalletId,
        targetWalletId,
        amount,
        userId,
        hostId,
        status: TRANSACTION_STATUS.COMPLETED,
        transactionType,
        tipHouseEdge: gameSettings.dataValues.tipHouseEdge,
        meetingId: meetingId || null
      },
      { transaction: sequelizeTransaction }
      )
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
    return debitTransactionData
  }
}
