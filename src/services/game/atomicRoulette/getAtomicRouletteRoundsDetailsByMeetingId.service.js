import ajv from '../../../libs/ajv'
import ServiceBase from '../../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string' },
    offset: { type: 'string' },
    liveStreamId: { type: 'string' }
  }
}

const constraints = ajv.compile(schema)

/**
 *
 *
 * @export
 * @class GetAtomicRouletteRoundsDetailsByMeetingId
 * @extends {ServiceBase}
 */
export default class GetAtomicRouletteRoundsDetailsByMeetingIdService extends ServiceBase {
   get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        AtomicRouletteRoundDetail: AtomicRouletteRoundDetailModel,
        AtomicRouletteBet: AtomicRouletteBetModel,
        User: UserModel,
      },
      sequelizeTransaction
    } = this.context

    const { limit, offset, liveStreamId } = this.args

    const atomicRouletteRounds = await AtomicRouletteRoundDetailModel.findAndCountAll({
      where: { meetingId: liveStreamId },
      order: [['createdAt', 'DESC']],
      limit: limit || 10,
      offset: offset || 0,
      include: [
        {
          model: AtomicRouletteBetModel,
          as: 'bets',
        },
        {
          model: UserModel,
          as: 'user',
          attributes: ['id', 'user_name', 'email', 'lifetimeXp', 'currentXp', 'nextLevelXp', 'level', 'betCount', 'sumsubKycStatus'],
        }
      ],
      transaction: sequelizeTransaction
    })

    return {
      count: atomicRouletteRounds.count,
      rows: atomicRouletteRounds.rows.map(atomicRouletteRound => atomicRouletteRound?.toJSON()) || []
    }
  }
}
