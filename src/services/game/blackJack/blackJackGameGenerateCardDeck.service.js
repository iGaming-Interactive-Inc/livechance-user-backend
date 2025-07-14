import ajv from '../../../libs/ajv'
import { BLACKJACK_TOTAL_DECKS, CARD_DECK } from '../../../libs/constants'
import ServiceBase from '../../../libs/serviceBase'
import BlackJackGameGenerateResultService from './blackJackGameGenerateResult.service'

const schema = {
  type: 'object',
  properties: {
    clientSeed: { type: 'string' },
    serverSeed: { type: 'string' },
    deckSize: { type: 'number' }
  }
}

const constraints = ajv.compile(schema)
/**
 * @export
 * @class BlackJackGameGenerateCardDeckService
 * @extends {ServiceBase}
 */
export default class BlackJackGameGenerateCardDeckService extends ServiceBase {
  get constraints () {
    return constraints
  }

  async run () {
    const cardDeck = [...Array(BLACKJACK_TOTAL_DECKS * 52)].map((_, index) => { return CARD_DECK[(index % 52) + 1] })

    const deckSize = this.args.deckSize || cardDeck.length

    for (let currentCard = 0; currentCard < deckSize; currentCard++) {
      const hashValue = (await BlackJackGameGenerateResultService.execute({
        clientSeed: this.args.clientSeed,
        serverSeed: this.args.serverSeed,
        nonce: currentCard
      })).result

      const randomCard = currentCard + parseInt(hashValue * (cardDeck.length - currentCard))

      if (currentCard !== randomCard) {
        [cardDeck[currentCard], cardDeck[randomCard]] = [cardDeck[randomCard], cardDeck[currentCard]]
      }
    }

    return cardDeck.slice(0, deckSize)
  }
}
