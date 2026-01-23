import { BET_RESULT, DEFAULT_GAME_ID } from '../../libs/constants'

export default (sequelize, DataTypes) => {
  const AtomicRouletteBet = sequelize.define('AtomicRouletteBet', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    hostId: {
      type: DataTypes.BIGINT,
      allowNull: true
    },
    gameId: {
      allowNull: false,
      type: DataTypes.BIGINT
    },
    roundId: {
      type: DataTypes.STRING,
      allowNull: false
    },
    betDetails: {
      type: DataTypes.ARRAY(DataTypes.JSON),
      allowNull: false
    },
    betAmount: {
      type: DataTypes.DECIMAL(20, 8),
      allowNull: false
    },
    winningNumber: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    winningAmount: {
      type: DataTypes.DECIMAL,
      allowNull: true
    },
    result: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: BET_RESULT.PENDING
    },
    currencyId: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    currentGameSettings: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    betType: {
      type: DataTypes.STRING,
      allowNull: true
    },
    extraData: {
      type: DataTypes.JSONB,
      allowNull: true
    },
    meetingId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    xpEarned: {
      type: DataTypes.DECIMAL(20, 8),
      allowNull: true,
      defaultValue: 0
    },
    xpProcessedAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    clientSeed: {
      type: DataTypes.STRING,
      allowNull: true
    },
    serverSeed: {
      type: DataTypes.STRING,
      allowNull: true
    },
    nonce: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: 0
    },
    nextServerSeedHash: {
      type: DataTypes.STRING,
      allowNull: true
    },
    transactionId: {
      type: DataTypes.UUID,
      allowNull: false,
      defaultValue: DataTypes.UUIDV4,
      unique: true
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'atomic_roulette_bets',
    timestamps: true,
    schema: 'public',
    indexes: [
      {
        name: 'atomic_roulette_bets_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      },
      {
        name: 'index_atomic_roulette_bets_on_user_id',
        fields: [
          { name: 'user_id' }
        ]
      },
      {
        name: 'index_atomic_roulette_bets_on_round_id',
        fields: [
          { name: 'round_id' }
        ]
      },
      {
        name: 'index_atomic_roulette_bets_on_result',
        fields: [
          { name: 'result' }
        ]
      },
      {
        name: 'index_atomic_roulette_bets_on_bet_type',
        fields: [
          { name: 'bet_type' }
        ]
      }
    ]
  })

  AtomicRouletteBet.associate = function (models) {
    AtomicRouletteBet.belongsTo(models.AtomicRouletteRoundDetail, { as: 'atomicRouletteRoundDetail', foreignKey: 'roundId', targetKey: 'roundId' })
    AtomicRouletteBet.belongsTo(models.User, { as: 'user', foreignKey: 'userId' })
    AtomicRouletteBet.belongsTo(models.Currency, { as: 'currency', foreignKey: 'currencyId' })
    AtomicRouletteBet.belongsTo(models.Game, { as: 'game', foreignKey: 'gameId' })
    AtomicRouletteBet.belongsTo(models.Host, { as: 'host', foreignKey: 'hostId' })
    AtomicRouletteBet.hasMany(models.Transaction, { as: 'transactions', foreignKey: 'betId', constraints: false, scope: { gameId: DEFAULT_GAME_ID.ATOMIC_ROULETTE } })
    AtomicRouletteBet.belongsTo(models.LiveStreamMetadata, { as: 'meeting', foreignKey: 'meetingId', targetKey: 'meetingId' })
  }

  return AtomicRouletteBet
}
