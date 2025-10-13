import ajv from '../../../libs/ajv'
import { MAX_CHAT_CHARACTERS, USER_TYPES } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import LiveChatsEmitter from '../../../socket-resources/emitters/chat.emitters'

const schema = {
  type: 'object',
  properties: {
    message: { type: 'string' },
    liveStreamId: { type: 'string' },
    isPrivate: { type: 'boolean' },
    userId: { type: 'string' }
  },
  required: ['message', 'liveStreamId', 'userId']
}

const constraints = ajv.compile(schema)

/**
 * it provides service of chatting for a user
 * @export
 * @class Chat service
 * @extends {ServiceBase}
 */
export default class UserChatService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        Chat: UserChatModel,
        User: UserModel,
        LiveStreamMetadata: LiveStreamModel
      },
      sequelizeTransaction
      // auth: { id: userId }
    } = this.context
    const { message, liveStreamId, userId } = this.args
    if (message.length > MAX_CHAT_CHARACTERS) { return this.addError('ExceedChatLengthErrorType') }

    const liveStreamExist = await LiveStreamModel.count({
      where: { meetingId: liveStreamId /* , userId: userId  */ }, // Currently not using userId here , since we r fetching user from args not context<auth>
      transaction: sequelizeTransaction
    })

    if (!liveStreamExist) return this.addError('LiveStreamNotFoundErrorType')

    const userDetails = await UserModel.findOne({
      where: { id: userId },
      attributes: ['userName', 'profileImageUrl'],
      raw: true
    })

    const createChat = {
      actioneeId: userId,
      message,
      userId: userId || null,
      isPrivate: false,
      liveStreamId,
      actioneeType: USER_TYPES.USER
    }
    const userChat = await UserChatModel.create(createChat, { transaction: sequelizeTransaction })

    LiveChatsEmitter.emitLiveChats(
      {
        user: {
          userName: userDetails.userName,
          profileImageUrl: userDetails.profileImageUrl
        },
        id: userChat.id,
        message,
        userId,
        meetingId: liveStreamId,
        createdAt: new Date()
      }
    )
    return { message: 'Message sent successfully', data: userChat.toJSON() }
  }
}
