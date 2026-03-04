export default (sequelize, DataTypes) => {
  const BetBehindSession = sequelize.define('BetBehindSession', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      allowNull: false,
      primaryKey: true
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      field: 'user_id'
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
    betAmount: {
      type: DataTypes.DECIMAL(18, 4),
      allowNull: false,
      field: 'bet_amount'
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'is_active'
    },
    currencyId: {
      type: DataTypes.BIGINT,
      allowNull: true,
      field: 'currency_id'
    },
    maxRounds: {
      type: DataTypes.INTEGER,
      allowNull: true,
      defaultValue: null,
      field: 'max_rounds'
    },
    roundsPlayed: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'rounds_played'
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'bet_behind_sessions',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'idx_bet_behind_sessions_streamer_meeting_active',
        fields: [{ name: 'streamer_id' }, { name: 'meeting_id' }, { name: 'is_active' }]
      },
      {
        name: 'idx_bet_behind_sessions_user_meeting',
        fields: [{ name: 'user_id' }, { name: 'meeting_id' }]
      }
    ]
  })

  BetBehindSession.associate = (models) => {
    BetBehindSession.belongsTo(models.User, {
      foreignKey: 'userId',
      as: 'user'
    })
    BetBehindSession.belongsTo(models.User, {
      foreignKey: 'streamerId',
      as: 'streamer'
    })
    BetBehindSession.belongsTo(models.Currency, {
      foreignKey: 'currencyId',
      as: 'currency'
    })
    BetBehindSession.hasMany(models.BetBehindBet, {
      foreignKey: 'sessionId',
      as: 'bets'
    })
  }

  return BetBehindSession
}
