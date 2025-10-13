// /src/socket-resources/listener/livechat.listener.js
import { validateData } from '../../helpers/ajv.helpers'
import ajv from '../../libs/ajv'
import { SOCKET_LISTENERS } from '../../libs/constants'
import Logger from '../../libs/logger'
import UserChatService from '../../services/game/atomicRoulette/userChat.service'

const liveChatSchema = {
  type: 'object',
  properties: {
    userId: { type: 'string' },
    message: { type: 'string' },
    meetingId: { type: 'string' }
  },
  required: ['userId', 'message', 'meetingId']
}

ajv.addSchema(liveChatSchema, 'listenLiveChatData')

export default class LiveChatListener {
  static async listenLiveChatData (socket) {
    socket.on(SOCKET_LISTENERS.LIVE_CHAT_DATA, async (args) => {
      const { payload, context } = args
      const { message, userId, meetingId } = payload

      try {
        const [isValid, errors] = validateData('listenLiveChatData', payload)
        if (!isValid) {
          Logger.warn('Live Chat Validation failed', { errors })
          return
        }

        const userChatService = new UserChatService({ message, liveStreamId: meetingId, userId }, context)
        const result = await userChatService.run()

        if (context.sequelizeTransaction && !context.sequelizeTransaction.finished) {
          await context.sequelizeTransaction.commit()
        }
        socket.emit('chat:ack', result)// Acknowledge the sender
      } catch (error) {
        if (context.sequelizeTransaction && !context.sequelizeTransaction.finished) {
          await context.sequelizeTransaction.rollback()
        }
        Logger.error('Error processing LIVE_CHAT_DATA', { error })
      }
    })
  }
}
