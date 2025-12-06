import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import RestartAtomicRouletteService from '../game/atomicRoulette/restartAtomicRoulette.service'

const schemas = {
  type: 'object',
  properties: {
    hostId: { type: 'number' },
    name: { type: 'string' },
    startTime: { type: 'string' },
    endTime: { type: 'string' },
    meetingId: { type: 'string' },
    isCreatorMode: { type: 'boolean' }
  },
  required: ['hostId', 'meetingId']
}

const constraints = ajv.compile(schemas)
export default class PublishLiveStreamService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { LiveStreamMetadata: LiveStreamModel, Host: HostModel },
      auth: { id: hostId },
      sequelizeTransaction
    } = this.context
    const isCreatorMode = this.args?.isCreatorMode || false

    const hostDetails = await HostModel.findOne({ where: { id: hostId }, attributes: ['id', 'userName', 'email', 'active', 'isLiveStreamingActive'] })
    if (!hostDetails) return this.addError('InvalidHostErrorType')
    if (!hostDetails.active) return this.addError('HostIsNotActiveErrorType')

    const liveStreamExist = await LiveStreamModel.count({
      where: { meetingId: this.args.meetingId }
    })
    if (liveStreamExist) return this.addError('LiveStreamAlreadyExistErrorType')

    await LiveStreamModel.create({ ...this.args, isLiveStreamActive: true }, { transaction: sequelizeTransaction })

    hostDetails.isLiveStreamingActive = true
    hostDetails.betCount = 0
    await hostDetails.save({ transaction: sequelizeTransaction })

    const restartRound = await RestartAtomicRouletteService.run({ hostId, isLiveStreamingActive: hostDetails.isLiveStreamingActive, isCreatorMode }, this.context)
    if (!restartRound) return this.addError('SomethingWentWrongErrorType', 'Unable to start game round')

    return { message: 'Live stream is created' }
  }
}
