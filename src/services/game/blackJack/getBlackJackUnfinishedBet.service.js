import ServiceBase from '../../../libs/serviceBase'
import APIError from '../../../errors/api.error'
import { canDoubleBet, canInsuranceBet, canSplitBet } from '../../../utils/game.utils'

/**
 * Provides service to show blackJack game unfinished bet
 * @export
 * @class GetBlackJackUnfinishedBetService
 * @extends {ServiceBase}
 */
export default class GetBlackJackUnfinishedBetService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        BlackJackGameBet: BlackJackGameBetModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    try {
      const unfinishedBets = await BlackJackGameBetModel.findOne({
        where: {
          userId, result: null, gameResult: null, parentBetId: null
        },
        attributes: [
          'id', 'betAmount', 'playerHand', 'dealerHand', 'playersPoint', 'playersAcePoint', 'isDouble',
          'isSplit', 'result', 'gameResult', 'parentBetId', 'roundId', 'currentHandIsSplit', 'isInsurance'],
        transaction: sequelizeTransaction
      })

      const splitBets = await BlackJackGameBetModel.findAll({
        where: { userId, result: null, gameResult: null, parentBetId: unfinishedBets?.id || null },
        attributes: [
          'id', 'betAmount', 'playerHand', 'playersPoint', 'playersAcePoint', 'isDouble',
          'isSplit', 'result', 'gameResult', 'parentBetId', 'roundId'],
        transaction: sequelizeTransaction
      })

      const unfinishedBet = unfinishedBets?.toJSON()

      const canInsurance = canInsuranceBet(unfinishedBet?.dealerHand)

      unfinishedBet?.dealerHand.splice(1, 1)

      return {
        ...unfinishedBet,
        splitBets,
        canInsurance,
        canDouble: canDoubleBet(unfinishedBet?.playerHand),
        canSplit: canSplitBet(unfinishedBet?.playerHand)
      }
    } catch (error) {
      throw new APIError({ name: 'Internal', description: error.message })
    }
  }
}
