import ServiceBase from '../../libs/serviceBase'
import AtomicRouletteEmitter from '../../socket-resources/emitters/atomicRoulette.emitter'

export default class DeleteLiveStreamService extends ServiceBase {
  async run () {
    const {
      dbModels: { Host: HostModel },
      sequelizeTransaction
    } = this.context

    const hostDetails = await HostModel.findOne({
      where: { id: this.args.hostId },
      transaction: sequelizeTransaction
    })
    console.log('hostDetails------------------------', hostDetails)
    if (!hostDetails) return this.addError('HostNotFoundErrorType')
    console.log('1111111111111111111111111')
    // const liveStream = hostDetails?.liveStreams?.length ? hostDetails?.liveStreams[0] : null
    // console.log('liveStream----------', liveStream)

    // await liveStream?.save({ transaction: sequelizeTransaction })
    // await hostDetails?.save({ transaction: sequelizeTransaction })
    AtomicRouletteEmitter.emitAtomicRouletteStreamEnded({ hostId: this.args.hostId, message: 'stream ended' })

    return { message: 'Meeting is ended' }
  }
}
