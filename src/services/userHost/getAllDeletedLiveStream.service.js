import ServiceBase from '../../libs/serviceBase'
import AtomicRouletteEmitter from '../../socket-resources/emitters/atomicRoulette.emitter'

export default class DeleteLiveStreamService extends ServiceBase {
  async run () {
    const {
      dbModels: { User: UserModel, LiveStreamMetadata: LiveStreamMetadataModel },
      sequelizeTransaction
    } = this.context

    // const userDetails = await UserModel.findOne({
    //   where: { id: this.args.userId },
    //   transaction: sequelizeTransaction
    // })

    const userDetails = await UserModel.findOne({
      where: { id: this.args.userId }, // isLiveStream:active
      include: {
        model: LiveStreamMetadataModel,
        where: { isLiveStreamActive: true },
        as: 'liveStreams',
        attributes: ['id', 'meetingId', 'userId']
      },
      transaction: sequelizeTransaction
    })
    if (!userDetails) return this.addError('UserNotFoundErrorType')

    const liveStream = userDetails?.liveStreams?.length ? userDetails?.liveStreams[0] : null

    // await liveStream?.save({ transaction: sequelizeTransaction })
    // await hostDetails?.save({ transaction: sequelizeTransaction })
    AtomicRouletteEmitter.emitAtomicRouletteStreamEnded({ meetingId: liveStream.dataValues.meetingId, message: 'stream ended' })

    return { message: 'Meeting is ended' }
  }
}
