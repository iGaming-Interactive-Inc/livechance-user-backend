import ServiceBase from '../../libs/serviceBase'
import { Op } from 'sequelize'

export default class GetLiveStreamDetailsService extends ServiceBase {
  async run () {
    const {
      dbModels: { LiveStreamMetadata, Rating, LiveStreamFeedback, User },
      sequelize,
      sequelizeTransaction
    } = this.context
    const { filterBy, search } = this.args
    let order = []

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

    // Build where with optional search across lobby name and host (user) names
    const where = {
      is_live_stream_active: true
    }
    if (search) {
      const pattern = `%${search}%`
      where[Op.or] = [
        { name: { [Op.iLike]: pattern } },
        // host firstName / lastName / userName
        // Use sequelize.col to reference included user columns
        // Note: user model is underscored in DB, so columns are first_name, last_name, user_name
        // eslint-disable-next-line no-undef
        { [Op.and]: [Op.ne] } // placeholder to maintain array structure if needed
      ]
      // Replace the placeholder with actual Sequelize.where conditions (added this way to keep lint quiet in patch context)
      where[Op.or].pop()
      where[Op.or].push(
        this.context.sequelize.where(this.context.sequelize.col('user.first_name'), { [Op.iLike]: pattern }),
        this.context.sequelize.where(this.context.sequelize.col('user.last_name'), { [Op.iLike]: pattern }),
        this.context.sequelize.where(this.context.sequelize.col('user.user_name'), { [Op.iLike]: pattern })
      )
    }

    // If searching, prioritize matches in this order:
    // 1) Lobby Name, 2) Host First Name, 3) Host Last Name, 4) Host Username
    if (search) {
      const esc = String(search).replace(/'/g, "''")
      const priorityOrder = [
        this.context.sequelize.literal(`CASE WHEN "LiveStreamMetadata"."name" ILIKE '%${esc}%' THEN 0 ELSE 1 END`),
        this.context.sequelize.literal(`CASE WHEN "user"."first_name" ILIKE '%${esc}%' THEN 0 ELSE 1 END`),
        this.context.sequelize.literal(`CASE WHEN "user"."last_name" ILIKE '%${esc}%' THEN 0 ELSE 1 END`),
        this.context.sequelize.literal(`CASE WHEN "user"."user_name" ILIKE '%${esc}%' THEN 0 ELSE 1 END`)
      ]
      // Put priority first, then existing sort as tiebreaker
      order = [...priorityOrder.map(lit => [lit, 'ASC']), ...order]
    }

    const liveStreamDetails = await LiveStreamMetadata.findAll({
      where,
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
        },
        {
          model: User,
          attributes: ['firstName', 'lastName', 'userName'],
          required: false,
          as: 'user'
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

      // derive hostName from associated user when possible
      const firstName = raw?.user?.firstName?.trim?.() || ''
      const lastName = raw?.user?.lastName?.trim?.() || ''
      const fullName = `${firstName} ${lastName}`.trim()
      const userName = raw?.user?.userName || ''
      const computedHostName = (fullName || userName || raw.hostName || '').trim()

      return {
        ...raw,
        hostName: computedHostName || null,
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
