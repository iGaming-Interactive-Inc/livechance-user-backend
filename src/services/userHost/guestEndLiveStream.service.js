import ServiceBase from '../../libs/serviceBase'
import ajv from '../../libs/ajv'
import AtomicRouletteEmitter from '../../socket-resources/emitters/atomicRoulette.emitter'
import Logger from '../../libs/logger'

const schema = {
  type: 'object',
  properties: {
    meetingId: { type: 'string' },
    guestId: { type: 'string' }
  },
  required: ['meetingId', 'guestId']
}

const constraints = ajv.compile(schema)

export default class GuestEndLiveStreamService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: { LiveStreamMetadata: LiveStreamModel },
      sequelizeTransaction
    } = this.context

    const { meetingId, guestId } = this.args

    const liveStream = await LiveStreamModel.findOne({
      where: { meetingId, isLiveStreamActive: true },
      transaction: sequelizeTransaction
    })

    if (!liveStream) return this.addError('ActiveLiveStreamNotFoundErrorType')

    // Verify the guest owns this stream
    if (liveStream.moreDetails?.guestId !== guestId) {
      return this.addError('UnauthorizedErrorType', 'Guest ID does not match stream owner')
    }

    try {
      await liveStream.update(
        {
          isLiveStreamActive: false,
          activeGameId: null,
          endTime: new Date(),
          moreDetails: {
            ...(liveStream.moreDetails || {}),
            streamEndedBy: 'guest'
          }
        },
        { transaction: sequelizeTransaction }
      )
    } catch (error) {
      Logger.info('Error in ending guest stream', { exception: error })
    } finally {
      AtomicRouletteEmitter.emitAtomicRouletteStreamEnded({
        meetingId,
        message: 'Guest stream ended'
      })
    }

    return { message: 'Guest stream ended successfully' }
  }
}
