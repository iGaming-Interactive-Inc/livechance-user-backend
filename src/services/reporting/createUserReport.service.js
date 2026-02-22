import { randomUUID } from 'crypto'
import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'
import sendSlackNotification from '../betterStack/slackNotifier.service'

const schema = {
    type: 'object',
    properties: {
        reportLabel: { type: 'string' },
        description: { type: 'string' }
    },
    required: ['reportLabel', 'description']
}

const constraints = ajv.compile(schema)

export default class CreateUserReportService extends ServiceBase {
    get constraints() {
        return constraints
    }

    async run() {
        const {
            dbModels: { User: UserModel },
            auth: { id: userId }
        } = this.context

        const { reportLabel, description } = this.args
        // get the environment from when slack notification is sent
        const env = process.env.NODE_ENV || 'development'

        const user = await UserModel.findOne({ where: { id: userId } })

        const userName = user?.userName || 'Unknown'
        const reportId = randomUUID()

        const message = `📝 *User Report Submitted*\n*Environment:* ${env}\n*Report ID:* ${reportId}\n*User Name:* ${userName}\n*Report Type:* ${reportLabel}\n*Description:* ${description}`

        await sendSlackNotification(message, 'reporting')

        return {
            message: 'Report submitted successfully',
            reportId
        }
    }
}