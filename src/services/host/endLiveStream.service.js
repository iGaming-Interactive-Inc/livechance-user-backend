import ServiceBase from '../../libs/serviceBase'
import AtomicRouletteEmitter from '../../socket-resources/emitters/atomicRoulette.emitter'

export default class EndLiveStreamService extends ServiceBase {
  async run () {
    const {
      dbModels: { Host: HostModel, LiveStreamMetadata: LiveStreamMetadataModel },
      sequelizeTransaction,
      auth: { id: hostId }
    } = this.context

    const hostDetails = await HostModel.findOne({
      where: { id: hostId },
      include: {
        model: LiveStreamMetadataModel,
        where: { isLiveStreamActive: true },
        as: 'liveStreams'
      },
      transaction: sequelizeTransaction
    })
    if (!hostDetails) return this.addError('HostNotFoundErrorType')

    const liveStream = hostDetails?.liveStreams?.length ? hostDetails?.liveStreams[0] : null
    hostDetails.isLiveStreamingActive = false
    liveStream.isLiveStreamActive = false

    await liveStream?.save({ transaction: sequelizeTransaction })
    await hostDetails?.save({ transaction: sequelizeTransaction })
    AtomicRouletteEmitter.emitAtomicRouletteStreamEnded({ hostId, message: 'stream ended' })

    return { message: 'Meeting is ended' }
  }
}
