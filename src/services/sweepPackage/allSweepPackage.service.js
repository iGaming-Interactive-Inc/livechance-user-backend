import ajv from '../../libs/ajv'
import ServiceBase from '../../libs/serviceBase'

const schema = {
  type: 'object',
  properties: {
    limit: { type: 'string', default: '10' },
    offset: { type: 'string', default: '0' }
  }
}

const constraints = ajv.compile(schema)

/**
 * @export
 * @class AllSweepPackageService
 * @extends {ServiceBase}
 */
export default class AllSweepPackageService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const {
      dbModels: {
        SweepPackage: SweepPackageModel
      }
    } = this.context

    const limit = this.args.limit || 100
    const offset = this.args.offset || 0

    // 1️⃣ Fetch all packages
    const allPackages = await SweepPackageModel.findAndCountAll({
      limit,
      offset,
      order: [['amountInUsd', 'ASC']]
    })

    // Calculate pagination info
    const totalRecords = allPackages.count
    const totalPages = Math.ceil(totalRecords / limit)
    const page = Math.floor(offset / limit) + 1

    return {
      page,
      limit,
      totalRecords,
      totalPages,
      rows: allPackages.rows
    }
  }
}
