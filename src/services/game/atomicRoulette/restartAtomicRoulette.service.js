import axios from 'axios'
import config from '../../../configs/app.config'
import { createHMACSignature } from '../../../helpers/encryption.helpers'
import { DEFAULT_GAME_ID } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'

export default class RestartAtomicRouletteService extends ServiceBase {
  async run () {
    const { dbModels: { Game: GameModel, GameSetting: GameSettingModel } } = this.context
    const { userId, isLiveStreamingActive, meetingId, isCreatorMode } = this.args
    const gameId = DEFAULT_GAME_ID.ATOMIC_ROULETTE

    if (!isLiveStreamingActive) return this.addError('HostLiveStreamingIsNotActiveErrorType')

    const gameSettingDetail = await GameSettingModel.findOne({
      attributes: ['isActive', 'maintenanceMode'],
      include: [{
        attributes: ['status'],
        model: GameModel,
        as: 'gameDetails'
      }],
      where: { gameId }
    })

    if (!gameSettingDetail) return this.addError('GameNotFoundErrorType')
    if (!gameSettingDetail.isActive) return this.addError('GameIsNotActivatedErrorType')
    if (!gameSettingDetail.gameDetails.status) return this.addError('GameIsNotActivatedErrorType')
    if (gameSettingDetail.maintenanceMode) return this.addError('GameIsUnderMaintenanceErrorType')

    const data = { userId, meetingId, isCreatorMode }
    try {
      await axios.post(`${config.get('game_engine_url')}/atomic-roulette/restart`, data, {
        headers: { 'x-request-sign': createHMACSignature(data, config.get('game_engine_request_validation_security_key')) }
      })
    } catch (error) {
      return this.addError('SomethingWentWrongErrorType', 'Something Went Wrong')
    }
    return { success: 'true' }
  }
}
