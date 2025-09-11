import { Op } from 'sequelize'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    userName: { type: 'string' },
    email: { type: 'string' },
    status: { type: 'string' },
    limit: { type: 'string' },
    offset: { type: 'string' },
    isLiveStreamingActive: { type: 'string' }
  },
  required: ['isLiveStreamingActive']
}

const constraints = ajv.compile(schema)

export default class GetListOfHostService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        Host: HostModel,
        LiveStreamMetadata: LiveStreamMetadataModel
      }
    } = this.context
    const { userName, email, limit, offset, isLiveStreamingActive } = this.args
    const whereClause = {}

    if (userName) whereClause.userName = { [Op.like]: `%${userName}%` }
    if (email) whereClause.email = { [Op.like]: `%${email}%` }
    if (isLiveStreamingActive) whereClause.isLiveStreamingActive = isLiveStreamingActive

    const hostList = await HostModel.findAndCountAll({
      where: whereClause,
      order: [['createdAt', 'DESC']],
      limit: limit || 10,
      offset: offset || 0,
      include: [{
        model: LiveStreamMetadataModel,
        as: 'liveStreams',
        required: false,
        attributes: ['id', 'name', 'startTime', 'endTime', 'meetingId', 'defaultStreamUrl'],
        limit: 1,
        order: [['createdAt', 'DESC']]
      }]
    })
    return {
      result: hostList.rows,
      count: hostList.count
    }
  }
}
