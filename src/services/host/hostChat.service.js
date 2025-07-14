import ajv from '../../libs/ajv'
import { MAX_CHAT_CHARACTERS, USER_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'
import LiveChatsEmitter from '../../socket-resources/emitters/chat.emitters'

const schema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
    liveStreamId: { type: 'string' },
    isPrivate: { type: 'boolean' }
  },
  required: ['message', 'liveStreamId']
}

const constraints = ajv.compile(schema)

/**
 * it provides service of chatting for a user
 * @export
 * @class Host Chat service
 * @extends {ServiceBase}
 */
export default class HostChatService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        Chat: ChatModel,
        LiveStreamMetadata: LiveStreamModel,
        Host: HostModel
      },
      sequelizeTransaction,
      auth: { id: hostId }
    } = this.context
    const { message, liveStreamId } = this.args
    if (message.length > MAX_CHAT_CHARACTERS) { return this.addError('ExceedChatLengthErrorType') }

    const liveStreamExist = await LiveStreamModel.count({
      where: { meetingId: liveStreamId, hostId },
      transaction: sequelizeTransaction
    })
    if (liveStreamExist === 0) { return this.addError('LiveStreamNotFoundErrorType') }

    const hostDetails = await HostModel.findOne({
      where: { id: hostId },
      attributes: ['userName', 'profileImageUrl'],
      raw: true,
      transaction: sequelizeTransaction
    })
    const createChat = {
      actioneeId: hostId,
      message,
      hostId: hostId || null,
      isPrivate: false,
      liveStreamId,
      actioneeType: USER_TYPES.HOST
    }
    const hostChat = await ChatModel.create(createChat, { transaction: sequelizeTransaction })

    LiveChatsEmitter.emitLiveChats(
      {
        user: {
          userName: hostDetails.userName,
          profileImageUrl: hostDetails.profileImageUrl
        },
        id: hostChat.id,
        message,
        hostId,
        createdAt: new Date()
      }
    )
    return { message: 'Message sent successfully', data: hostChat.toJSON() }
  }
}
