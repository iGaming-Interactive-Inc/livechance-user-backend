import crypto from 'crypto'

export default (sequelize, DataTypes) => {
  const AtomicRouletteRoundDetail = sequelize.define('AtomicRouletteRoundDetail', {
    id: {
      autoIncrement: true,
      type: DataTypes.BIGINT,
      allowNull: false,
      primaryKey: true
    },
    roundId: {
      type: DataTypes.UUID,
      allowNull: true,
      unique: true,
      defaultValue: DataTypes.UUIDV4
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: false
    },
    winningNumber: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    roundState: {
      type: DataTypes.STRING,
      allowNull: true,
      comment: '0=Stopped and 1=Started'
    },
    roundHash: {
      type: DataTypes.STRING,
      allowNull: true
    },
    roundSignature: {
      type: DataTypes.STRING,
      allowNull: true
    },
    meetingId: {
      type: DataTypes.STRING,
      allowNull: true
    },
    serverSeed: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true
    },
    serverSeedHash: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true
    },
    nextServerSeed: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
      comment: 'Pre-generated seed for next round - stored securely in database'
    },
    nextServerSeedHash: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
      comment: 'Hash of next server seed - shown to players for pre-commitment'
    }
  }, {
    sequelize,
    underscored: true,
    tableName: 'atomic_roulette_round_details',
    schema: 'public',
    timestamps: true,
    indexes: [
      {
        name: 'atomic_roulette_round_details_pkey',
        unique: true,
        fields: [
          { name: 'id' }
        ]
      },
      {
        name: 'index_atomic_roulette_round_details_on_round_id',
        fields: [
          { name: 'round_id' }
        ]
      },
      {
        name: 'index_atomic_roulette_round_details_on_round_state',
        fields: [
          { name: 'round_state' }
        ]
      },
      {
        name: 'index_atomic_roulette_round_details_on_user_id',
        fields: [
          { name: 'user_id' }
        ]
      },
      {
        name: 'index_atomic_roulette_round_details_on_meeting_id',
        fields: [
          { name: 'meeting_id' }
        ]
      }
    ]
  })

  AtomicRouletteRoundDetail.beforeValidate((round) => {
    round.roundSignature = crypto.createHash('sha256').update(`${Number(round.winningNumber)}-${round.roundHash}`).digest('hex')
  })

  AtomicRouletteRoundDetail.associate = function (models) {
    AtomicRouletteRoundDetail.hasMany(models.AtomicRouletteBet, { as: 'bets', foreignKey: 'roundId', sourceKey: 'roundId' })
    AtomicRouletteRoundDetail.belongsTo(models.User, { as: 'user', foreignKey: 'userId' })
    AtomicRouletteRoundDetail.belongsTo(models.LiveStreamMetadata, { as: 'liveStreamData', foreignKey: 'meetingId' })
  }

  return AtomicRouletteRoundDetail
}
