import { v4 as uuidv4 } from 'uuid'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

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
    maxSpins: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        value: { type: 'string' },
        label: { type: 'string' }
      }
    },
    defaultBetAmount: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        value: { type: 'string' },
        label: { type: 'string' }
      }
    }
  }
}

const constraints = ajv.compile(schema)

export default class CreatePlayerDefaultBetSettingsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        AtomicRoulettePlayerBetSetting: PlayerBetSettingModel
      },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context

    const {
      maxSpins,
      defaultBet,
      defaultBetAmount
    } = this.args

    try {
      const playerBetSetting = await PlayerBetSettingModel.findOne({
        where: { userId: userId },
        transaction: sequelizeTransaction
      })
      if (playerBetSetting) {
        await PlayerBetSettingModel.destroy({
          where: { userId },
          transaction: sequelizeTransaction
        })
      }
      console.log('Previous Player Bet Settings Deleted for userId:', userId)

      const newPlayerBetSetting = await PlayerBetSettingModel.create({
        betId: userId,
        userId: userId,
        maxSpins: maxSpins,
        defaultBet: defaultBet,
        defaultBetAmount: defaultBetAmount
      }, { transaction: sequelizeTransaction })

      return { data: newPlayerBetSetting }
    } catch (error) {
      console.error('CreatePlayerDefaultBetSettingsService Error:', error)
      return this.addError(
        'CreatePlayerDefaultBetSettingsError',
        'Something went wrong while creating player bet setting'
      )
    }
  }
}
