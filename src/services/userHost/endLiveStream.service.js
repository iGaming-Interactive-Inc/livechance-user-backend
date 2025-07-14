import ServiceBase from '../../libs/serviceBase'
import AtomicRouletteEmitter from '../../socket-resources/emitters/atomicRoulette.emitter'

export default class EndLiveStreamService extends ServiceBase {
  async run () {
    const {
      dbModels: { User: UserModel, LiveStreamMetadata: LiveStreamMetadataModel },
      sequelizeTransaction,
      auth: { id: userId }
    } = this.context
    const userDetails = await UserModel.findOne({
      where: { id: userId, isLiveStreamingActive: true }, // isLiveStream:active
      include: {
        model: LiveStreamMetadataModel,
        where: { isLiveStreamActive: true },
        as: 'liveStreams'
      },
      transaction: sequelizeTransaction
    })
    if (!userDetails) return this.addError('userNotFoundErrorType')

    const liveStream = userDetails?.liveStreams?.length ? userDetails?.liveStreams[0] : null
    console.log('livestream--------------------', liveStream)
    userDetails.isLiveStreamingActive = false
    // liveStream.isLiveStreamActive = false
    // liveStream.updatedAt = new Date()
    // liveStream.endTime = new Date()
    // console.log('Ending live stream:', liveStream)
    // console.log(liveStream.isLiveStreamActive, '---------------------------')
    // console.log(liveStream.endTime, '---------------------------')
    // await liveStream.save({ transaction: sequelizeTransaction })
    await LiveStreamMetadataModel.update(
      {
        isLiveStreamActive: false,
        updatedAt: new Date(),
        endTime: new Date()
      },
      {
        where: { id: liveStream.id },
        transaction: sequelizeTransaction
      }
    )
    console.log(liveStream, '---------------------------')
    await userDetails.save({ transaction: sequelizeTransaction })
    AtomicRouletteEmitter.emitAtomicRouletteStreamEnded({ meetingId: liveStream.dataValues.meetingId, message: 'stream ended' })

    return { message: 'Meeting is ended' }
  }
}
