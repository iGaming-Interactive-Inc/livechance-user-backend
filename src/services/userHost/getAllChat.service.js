import ServiceBase from '../../libs/serviceBase'

export default class GetUserChatService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        Chat: ChatModel,
        LiveStreamMetadata: LiveStreamModel,
        User: UserModel
      },
      sequelizeTransaction
    } = this.context

    const { meetingId, limit, offset } = this.args
    const liveStreamExist = await LiveStreamModel.count({
      where: { meetingId: meetingId }
    })
    if (liveStreamExist === 0) { return this.addError('LiveStreamNotFoundErrorType') }

    const chatDetails = await ChatModel.findAndCountAll({
      where: { liveStreamId: meetingId },
      include: [
        {
          model: UserModel,
          attributes: ['userName', 'id'],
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
      const userName = chat.user ? chat.user.userName : null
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
