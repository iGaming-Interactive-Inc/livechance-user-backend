import ServiceBase from '../../libs/serviceBase'

export default class GetLiveStreamDetailsService extends ServiceBase {
  async run () {
    const {
      dbModels: { LiveStreamMetadata, Rating, LiveStreamFeedback },
      // auth: { id: userId },
      sequelize,
      sequelizeTransaction
    } = this.context
    const { filterBy } = this.args
    const order = []

    switch (filterBy) {
      case 'atoz':
        order.push(['name', 'ASC'])
        break
      case 'ztoa':
        order.push(['name', 'DESC'])
        break
      case 'gtox':
        order.push([sequelize.literal('5'), 'ASC'])
        break
      case 'xtoz':
        order.push([sequelize.literal('5'), 'DESC'])
        break
      case 'most-popular':
        order.push([sequelize.literal('500'), 'DESC'])
        break
      default:
        order.push(['createdAt', 'DESC'])
    }

    const liveStreamDetails = await LiveStreamMetadata.findAll({
      where: {
        is_live_stream_active: true
      },
      include: [
        // {
        //   model: User,
        //   attributes: ['userName', 'profileImageUrl'],
        //   required: false,
        //   as: 'user'
        // },
        {
          model: Rating,
          attributes: ['ratings', 'description'], // <- match column name exactly
          required: false,
          as: 'rating'
        },
        {
          model: LiveStreamFeedback,
          attributes: ['isLike', 'report'],
          required: false,
          as: 'feedbacks'
        }
      ],
      order,
      transaction: sequelizeTransaction
    })
    // if (!liveStreamDetails && !liveStreamDetails?.length) {
    //   return this.addError('LiveStreamNotFoundError', `No active live stream found for user ${userId}`)
    // }

    let liveChanceSpecial = {}
    let lobbyListing
    if (liveStreamDetails?.length && liveStreamDetails[0].dataValues.defaultStreamUrl !== '') {
      liveChanceSpecial = liveStreamDetails
        .filter(item => item.dataValues?.defaultStreamUrl !== '' && item.dataValues?.defaultStreamUrl !== null)
        .map(item => item.toJSON())

      lobbyListing = liveStreamDetails
        .filter(item => item.dataValues?.defaultStreamUrl === '' || item.dataValues?.defaultStreamUrl === null)
        .map(item => item.toJSON())
    } else {
      // If no default stream URL, return all live streams as lobby listing
      lobbyListing = liveStreamDetails.map(item => item.toJSON())
      liveChanceSpecial = null
    }

    return {
      data: {
        lobbyListing,
        liveChanceSpecial
      }
    }
  }
}
