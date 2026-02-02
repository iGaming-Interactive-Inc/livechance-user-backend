import ServiceBase from '../../libs/serviceBase'
import { Op } from 'sequelize'

export default class GetBetDetails extends ServiceBase {
  async run () {
    const {
      dbModels: { AtomicRouletteBet, LiveStreamMetadata },
      auth: { id: userId },
      sequelizeTransaction
    } = this.context
    const result = await AtomicRouletteBet.findAll({
      attributes: [
        'meetingId',
        [
          AtomicRouletteBet.sequelize.fn(
            'SUM',
            AtomicRouletteBet.sequelize.col('winning_amount')
          ),
          'totalWinAmount'
        ],
        [
          AtomicRouletteBet.sequelize.literal(
            'SUM(CASE WHEN "AtomicRouletteBet"."currency_id" = 1 THEN "AtomicRouletteBet"."winning_amount" ELSE 0 END)'
          ),
          'sweepsWinningAmount'
        ],
        [
          AtomicRouletteBet.sequelize.literal(
            'SUM(CASE WHEN "AtomicRouletteBet"."currency_id" = 2 THEN "AtomicRouletteBet"."winning_amount" ELSE 0 END)'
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
        userId
      },
      include: [
        {
          model: LiveStreamMetadata,
          as: 'meeting',
          attributes: ['createdAt', 'updatedAt', 'endTime', 'isLiveStreamActive'],
          where: {
            [Op.or]: [
              { isLiveStreamActive: false },
              { endTime: { [Op.ne]: null } }
            ]
          },
          required: true
        }
      ],
      group: ['AtomicRouletteBet.meeting_id', 'meeting.id'],
      raw: true,
      order: [[{ model: LiveStreamMetadata, as: 'meeting' }, 'createdAt', 'DESC']], // ✅ Sort by createdAt DESC
      transaction: sequelizeTransaction
    })
    // Convert betAmount string to float for clarity
    const data = result.map(row => ({
      meetingId: row.meetingId,
      totalWinAmount: parseFloat(row.totalWinAmount || 0),
      sweepsWinningAmount: parseFloat(row.sweepsWinningAmount || 0),
      blueChipWinningAmount: parseFloat(row.blueChipWinningAmount || 0),
      noOfUsers: parseInt(row.noOfUsers, 10),
      createdAt: row['meeting.createdAt'],
      deletedAt: row['meeting.endTime']
    }))

    return { data }
  }
}
