import ServiceBase from '../../../libs/serviceBase'
import ajv from '../../../libs/ajv'
import BlackJackGameGenerateCardDeckService from './blackJackGameGenerateCardDeck.service'
import { BLACKJACK_DECK_SIZE } from '../../../libs/constants'

const schema = {
  type: 'object',
  properties: {
    serverSeed: { type: 'string' },
    clientSeed: { type: 'string' }
  },
  required: ['serverSeed', 'clientSeed']
}

const constraints = ajv.compile(schema)

/**
 * Provides service to check blackJack game provable fair
 * @export
 * @class CheckProvableFairService
 * @extends {ServiceBase}
 */
export default class CheckProvableFairService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const { serverSeed, clientSeed } = this.args

    const cardDeck = (await BlackJackGameGenerateCardDeckService.execute({ clientSeed, serverSeed, deckSize: BLACKJACK_DECK_SIZE })).result

    return { cardDeck }
  }
}
