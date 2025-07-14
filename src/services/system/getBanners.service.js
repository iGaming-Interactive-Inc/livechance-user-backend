import ServiceBase from '../../libs/serviceBase'

/**
 * Provides service to show all banner details
 * @export
 * @class GetAllBannersService
 * @extends {ServiceBase}
 */
export default class GetAllBannersService extends ServiceBase {
  async run () {
    const {
      dbModels: {
        Banner: BannerModel
      }
    } = this.context

    const banners = await BannerModel.findAll({
      order: [['id', 'ASC']]
    })

    return { banners: banners.map(banner => banner?.toJSON()) || [] }
  }
}
