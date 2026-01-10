import ServiceBase from '../../../libs/serviceBase'
import ajv from '../../../libs/ajv'
import AtomicRouletteGameGenerateResultService from './atomicRouletteGameGenerateResult.service'
import config from '../../../configs/app.config'

const schema = {
  type: 'object',
  properties: {
    serverSeedHash: { type: 'string' },
  },
  required: ['serverSeedHash'],
}

const constraints = ajv.compile(schema)

/**
 * Provides service to check atomic roulette game provable fairness
 * Verifies that the result was generated fairly using server seed and all client seeds
 *
 * @export
 * @class AtomicRouletteCheckProvableFairService
 * @extends {ServiceBase}
 */
export default class AtomicRouletteCheckProvableFairService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { serverSeedHash } = this.args
    const {
      dbModels: {
        AtomicRouletteRoundDetail: AtomicRouletteRoundDetailModel,
        AtomicRouletteBet: AtomicRouletteBetModel
      },
      sequelizeTransaction
    } = this.context

    // Build dynamic where condition - prefer serverSeedHash (industry standard)
    const whereCondition = { serverSeedHash }

    // Get the round details
    const round = await AtomicRouletteRoundDetailModel.findOne({
      where: whereCondition,
      transaction: sequelizeTransaction
    })

    if (!round) {
      return this.addError('RoundNotFoundErrorType', 'No round found with the provided server seed hash')
    }

    // Check if round has server seed (only new rounds will have it)
    if (!round.serverSeed) {
      return {
        verified: false,
        message: 'This round was played before provable fairness was implemented',
        roundId: round.roundId,
        winningNumber: round.winningNumber,
        legacy: true
      }
    }

    // Get all bets for this round to collect client seeds
    const bets = await AtomicRouletteBetModel.findAll({
      where: { roundId: round.roundId },
      attributes: ['clientSeed'],
      transaction: sequelizeTransaction
    })

    // Collect unique client seeds
    const clientSeeds = [...new Set(
      bets
        .map(bet => bet.clientSeed)
        .filter(seed => seed !== null && seed !== undefined && seed !== '')
    )]

    // If no client seeds, use default
    if (clientSeeds.length === 0) {
      clientSeeds.push(config.get('atomic_roulette_game.default_client_seed'))
    }

    // Regenerate the result using the same algorithm
    const calculatedResult = await AtomicRouletteGameGenerateResultService.run({
      serverSeed: round.serverSeed,
      clientSeeds,
      nonce: 0
    })

    // Verify the result matches
    const verified = calculatedResult === round.winningNumber

    return {
      verified,
      roundId: round.roundId,
      serverSeed: round.serverSeed,
      serverSeedHash: round.serverSeedHash,
      clientSeeds,
      nonce: 0,
      expectedResult: calculatedResult,
      actualResult: round.winningNumber,
      message: verified ? 'Result verified successfully' : 'Result verification failed',
      betsCount: bets.length,
      playersContributed: clientSeeds.length
    }
  }
}
