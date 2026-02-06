import ServiceBase from '../../libs/serviceBase'
import { Op } from 'sequelize'

export default class GetBetDetails extends ServiceBase {
  async run () {
    const {
      dbModels: { AtomicRouletteBet, LiveStreamMetadata },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context
    const { limit: argLimit, offset: argOffset } = this.args || {}
    const limit = Number.isFinite(Number(argLimit)) ? Number(argLimit) : 5
    const offset = Number.isFinite(Number(argOffset)) ? Number(argOffset) : 0
    // 1) Get all meetings for the host (ended/inactive)
    const meetings = await LiveStreamMetadata.findAll({
      attributes: ['meetingId', 'createdAt', 'endTime', 'isLiveStreamActive'],
      where: {
        userId,
        [Op.or]: [{ isLiveStreamActive: false }, { endTime: { [Op.ne]: null } }]
      },
      order: [['createdAt', 'DESC']],
      limit,
      offset,
      raw: true,
      transaction: sequelizeTransaction
    })

    const meetingIds = meetings.map(m => m.meetingId)

    // 2) Aggregate player-only bets per meeting (exclude host)
    const aggregates = meetingIds.length > 0
      ? await AtomicRouletteBet.findAll({
          attributes: [
            'meetingId',
            [
              AtomicRouletteBet.sequelize.fn(
                'SUM',
                AtomicRouletteBet.sequelize.col('bet_amount')
              ),
              'totalWinAmount'
            ],
            [
              AtomicRouletteBet.sequelize.literal(
                'SUM(CASE WHEN "AtomicRouletteBet"."currency_id" = 1 THEN "AtomicRouletteBet"."bet_amount" ELSE 0 END)'
              ),
              'sweepsWinningAmount'
            ],
            [
              AtomicRouletteBet.sequelize.literal(
                'SUM(CASE WHEN "AtomicRouletteBet"."currency_id" = 2 THEN "AtomicRouletteBet"."bet_amount" ELSE 0 END)'
              ),
              'blueChipWinningAmount'
            ],
            [
              AtomicRouletteBet.sequelize.literal(
                'COUNT(DISTINCT "AtomicRouletteBet"."user_id")'
              ),
              'noOfUsers'
            ]
          ],
          where: {
            meetingId: { [Op.in]: meetingIds },
            userId: { [Op.ne]: userId }
          },
          group: ['AtomicRouletteBet.meeting_id'],
          raw: true,
          transaction: sequelizeTransaction
        })
      : []

    const aggByMeeting = aggregates.reduce((acc, row) => {
      acc[row.meetingId] = {
        totalWinAmount: parseFloat(row.totalWinAmount || 0),
        sweepsWinningAmount: parseFloat(row.sweepsWinningAmount || 0),
        blueChipWinningAmount: parseFloat(row.blueChipWinningAmount || 0),
        noOfUsers: parseInt(row.noOfUsers || 0, 10)
      }
      return acc
    }, {})

    // 3) Merge meetings with aggregates, default to zeros if no bets
    const data = meetings.map(meeting => {
      const agg = aggByMeeting[meeting.meetingId] || {
        totalWinAmount: 0,
        sweepsWinningAmount: 0,
        blueChipWinningAmount: 0,
        noOfUsers: 0
      }
      return {
        meetingId: meeting.meetingId,
        totalWinAmount: agg.totalWinAmount,
        sweepsWinningAmount: agg.sweepsWinningAmount,
        blueChipWinningAmount: agg.blueChipWinningAmount,
        noOfUsers: agg.noOfUsers,
        createdAt: meeting.createdAt,
        deletedAt: meeting.endTime
      }
    })

    return { data }
  }
}
