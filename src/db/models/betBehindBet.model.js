export default (sequelize, DataTypes) => {
  const BetBehindBet = sequelize.define('BetBehindBet', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
      primaryKey: true
    },
    roundId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'round_id'
    },
    sessionId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'session_id'
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      field: 'user_id'
    },
    betAmount: {
      type: DataTypes.DECIMAL(18, 4),
      allowNull: false,
      field: 'bet_amount'
    },
    winAmount: {
      type: DataTypes.DECIMAL(18, 4),
      allowNull: true,
      field: 'win_amount'
    },
    status: {
      type: DataTypes.ENUM('pending', 'won', 'lost', 'refunded'),
      allowNull: false,
      defaultValue: 'pending'
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'bet_behind_bets',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'idx_bet_behind_bets_round_user',
        unique: true,
        fields: [{ name: 'round_id' }, { name: 'user_id' }]
      }
    ]
  })

  BetBehindBet.associate = (models) => {
    BetBehindBet.belongsTo(models.BetBehindRound, {
      foreignKey: 'roundId',
      as: 'round'
    })
    BetBehindBet.belongsTo(models.BetBehindSession, {
      foreignKey: 'sessionId',
      as: 'session'
    })
    BetBehindBet.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user'
    })
  }

  return BetBehindBet
}
