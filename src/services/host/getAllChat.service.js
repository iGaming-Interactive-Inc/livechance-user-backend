import { USER_TYPES } from '../../libs/constants'
import ServiceBase from '../../libs/serviceBase'

export default class GetUserChatService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        Chat: ChatModel,
        LiveStreamMetadata: LiveStreamModel,
        Host: HostModel,
        User: UserModel
      },
      sequelizeTransaction
    } = this.context

    const { liveStreamId, limit, offset } = this.args
    const liveStreamExist = await LiveStreamModel.count({
      where: { meetingId: liveStreamId }
    })
    if (liveStreamExist === 0) { return this.addError('LiveStreamNotFoundErrorType') }

    const chatDetails = await ChatModel.findAndCountAll({
      where: { liveStreamId },
      include: [
        {
          model: HostModel,
          attributes: ['userName'],
          as: 'hostDetail',
          required: false
        },
        {
          model: UserModel,
          attributes: ['userName'],
          as: 'user',
          required: false
        }
      ],
      limit: limit || 10,
      offset: offset || 0,
      order: [['createdAt', 'DESC']],
      raw: true,
      nest: true,
      transaction: sequelizeTransaction
    })

    if (chatDetails.rows.length === 0) return chatDetails

    const transformedChatDetails = chatDetails?.rows.map(chat => {
      const userName = chat.actioneeType === USER_TYPES.HOST && chat.hostDetail
        ? chat.hostDetail.userName
        : chat.user
          ? chat.user.userName
          : null
      delete chat.hostDetail
      return {
        ...chat,
        user: { userName }
      }
    })

    return {
      rows: transformedChatDetails,
      count: chatDetails.count
    }
  }
}
