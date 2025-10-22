import { sendResponse } from '../../helpers/response.helpers'
import AllSweepPackageService from '../../services/sweepPackage/allSweepPackage.service'
import PurchaseSweepPackageService from '../../services/sweepPackage/purchaseSweepPackage.service'

/**
 * SweepPackage Controller for handling all the request of /sweep-package path
 *
 * @export
 * @class SweepPackageController
 */
export default class SweepPackageController {
  /**
   * Controller method to for SweepPackages
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof SweepPackageController
  */
  static async getAllSweepPackages (req, res, next) {
    try {
      const { result, successful, errors } = await AllSweepPackageService.execute(req.query, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }

  /**
   * Controller method to purchase sweep package
   *
   * @static
   * @param {object} req - object contains all the request params sent from the client
   * @param {object} res - object contains all the response params sent to the client
   * @param {function} next - function to execute next middleware
   * @memberof SweepPackageController
  */
  static async purchaseSweepPackage (req, res, next) {
    try {
      const { result, successful, errors } = await PurchaseSweepPackageService.execute(req.body, req.context)
      sendResponse({ req, res, next }, { result, successful, serviceErrors: errors })
    } catch (error) {
      next(error)
    }
  }
}
