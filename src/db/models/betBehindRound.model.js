export default (sequelize, DataTypes) => {
  const BetBehindRound = sequelize.define('BetBehindRound', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
      primaryKey: true
    },
    streamerId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      field: 'streamer_id'
    },
    meetingId: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'meeting_id'
    },
    provider: {
      type: DataTypes.ENUM('tequity', 'vegas'),
      allowNull: false
    },
    gameCode: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'game_code'
    },
    providerRoundId: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'provider_round_id'
    },
    streamerBetAmount: {
      type: DataTypes.DECIMAL(18, 4),
      allowNull: false,
      field: 'streamer_bet_amount'
    },
    streamerWinAmount: {
      type: DataTypes.DECIMAL(18, 4),
      allowNull: true,
      field: 'streamer_win_amount'
    },
    multiplier: {
      type: DataTypes.DECIMAL(18, 8),
      allowNull: true
    },
    status: {
      type: DataTypes.ENUM('pending', 'resolved', 'failed'),
      allowNull: false,
      defaultValue: 'pending'
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'bet_behind_rounds',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'idx_bet_behind_rounds_streamer_round_provider',
        unique: true,
        fields: [{ name: 'streamer_id' }, { name: 'provider_round_id' }, { name: 'provider' }]
      }
    ]
  })

  BetBehindRound.associate = (models) => {
    BetBehindRound.belongsTo(models.User, {
      foreignKey: 'streamerId',
      as: 'streamer'
    })
    BetBehindRound.hasMany(models.BetBehindBet, {
      foreignKey: 'roundId',
      as: 'bets'
    })
  }

  return BetBehindRound
}
