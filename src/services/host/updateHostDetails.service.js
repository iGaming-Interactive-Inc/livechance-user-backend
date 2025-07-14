import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    firstName: { type: 'string' },
    lastName: { type: 'string' },
    userName: { type: 'string' },
    phone: { type: 'string' },
    email: { type: 'string' },
    dateOfBirth: { type: 'string' },
    countryCode: { type: 'string' },
    active: { type: 'boolean' },
    emailVerified: { type: 'boolean' }
  }
}
const constraints = ajv.compile(schema)
export default class UpdateHostDetailsService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        Host: HostModel
      },
      auth: { id }
    } = this.context

    const host = await HostModel.findByPk(id)

    if (!host) return this.addError('InvalidHostErrorType')

    await host.update({ ...this.args })

    return { message: 'Host details updated.' }
  }
}
