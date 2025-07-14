import ServiceBase from '../../libs/serviceBase'

export default class GetAllSponsorService extends ServiceBase {
  async run () {
    const {
      dbModels: { AdSponsor: AdSponsorModel },
      sequelizeTransaction
    } = this.context

    const allAdSponsors = await AdSponsorModel.findAll({
      where: { enabled: true },
      transaction: sequelizeTransaction
    })
    return allAdSponsors.map(allAdSponsor => allAdSponsor?.toJSON()) || []
  }
}
