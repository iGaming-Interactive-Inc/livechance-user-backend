import ServiceBase from '../../libs/serviceBase'

export default class GetLiveStreamDetailsService extends ServiceBase {
  async run () {
    const {
      dbModels: { LiveStreamMetadata, Rating, LiveStreamFeedback },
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
      // case 'most-popular':
      //   order.push([sequelize.literal('500'), 'DESC'])
      //   break
      default:
        order.push(['createdAt', 'DESC'])
    }

    const liveStreamDetails = await LiveStreamMetadata.findAll({
      where: {
        is_live_stream_active: true
      },
      include: [
        {
          model: Rating,
          attributes: ['ratings', 'description'],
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

    // sanitize: drop password & add isPrivate
    const sanitizedData = liveStreamDetails.map(item => {
      const raw = item.get({ plain: true }) // safer than toJSON
      
      // remove password but add isPrivate
      const isPrivate = Boolean(raw.password && raw.password.trim() !== '')
      delete raw.password
      
      return {
        ...raw,
        isPrivate
      }
    })

    let liveChanceSpecial = {}
    let lobbyListing

    if (sanitizedData?.length && sanitizedData[0].defaultStreamUrl !== '') {
      liveChanceSpecial = sanitizedData.filter(
        item => item.defaultStreamUrl !== '' && item.defaultStreamUrl !== null
      )

      lobbyListing = sanitizedData.filter(
        item => item.defaultStreamUrl === '' || item.defaultStreamUrl === null
      )
    } else {
      lobbyListing = sanitizedData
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
