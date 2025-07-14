import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'

const schema = {
  type: 'object',
  properties: {
    defaultBet: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        value: { type: 'string' },
        label: { type: 'string' },
        betDetail: { type: 'string' },
        betNumber: { type: 'integer' }
      }
    },
    userId: { type: 'string' },
    defaultBetAmount: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        value: { type: 'string' },
        label: { type: 'string' }
      }
    },
    agreedToTnc: { type: 'boolean' },
    lobbyName: { type: 'string' },
    lobbyDescription: { type: 'string' },
    lobbyPassword: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

export default class CreateAtomicRouletteBetSettingService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        AtomicRouletteBetSetting: BetSettingModel
      },
      sequelizeTransaction
    } = this.context

    const {
      defaultBetAmount,
      userId,
      defaultBet,
      agreedToTnc,
      lobbyName,
      lobbyDescription,
      lobbyPassword
    } = this.args
    console.log('CreateAtomicRouletteBetSettingService args:', this.args)
    try {
      const newBetSetting = await BetSettingModel.create({
        betId: defaultBet.id,
        value: defaultBet.value,
        userId: userId,
        label: defaultBet.label,
        betDetails: defaultBet.betDetail,
        betNumber: defaultBet.betNumber,
        defaultBetAmount: defaultBetAmount,
        agreedToTnc: agreedToTnc,
        lobbyName: lobbyName,
        lobbyDescription: lobbyDescription,
        lobbyPassword: lobbyPassword
      }, { transaction: sequelizeTransaction })
      console.log('New Bet Setting Created:', newBetSetting)
      return { data: newBetSetting }
    } catch (error) {
      console.error('CreateAtomicRouletteBetSettingService Error:', error)
      return this.addError('CreateAtomicRouletteBetSettingError', 'Something went wrong while creating bet setting')
    }
  }
}
